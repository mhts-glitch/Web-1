"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PrivyProvider, useAddFunds, usePrivy, useSendTransaction, useWallets } from "@privy-io/react-auth";
import { createPublicClient, erc20Abi, http } from "viem";
import { base } from "viem/chains";
import { CheckCircle2, ExternalLink, Loader2, ShieldCheck, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  encodeUsdcTransfer,
  PRIVY_APP_ID,
  USDC_CHAIN_CAIP2,
  USDC_CHAIN_ID,
  USDC_EXPLORER_TX,
  USDC_TOKEN_ADDRESS
} from "@/lib/usdc-shared";

type Payment = {
  to: `0x${string}`;
  amountUnits: string;
  amountUsd: number;
  status: "awaiting" | "submitted" | "confirmed";
  txHash: string | null;
};

type Phase =
  | { name: "loading" }
  | { name: "ready" }
  | { name: "funding"; detail: string }
  | { name: "sending" }
  | { name: "verifying"; txHash: string; detail: string }
  | { name: "paid"; txHash: string | null }
  | { name: "error"; message: string };

const chain = createPublicClient({ chain: base, transport: http() });
const storageKey = (reference: string) => `mts-usdc-${reference}`;

/** Saves what this browser needs to finish paying after a reload (see /pay/[reference]). */
export function rememberUsdcOrder(reference: string, token: string) {
  try {
    const previous = JSON.parse(localStorage.getItem(storageKey(reference)) ?? "{}") as Record<string, string>;
    localStorage.setItem(storageKey(reference), JSON.stringify({ ...previous, token }));
  } catch {
    // Private mode: the payment still works in this tab.
  }
}

export function readUsdcOrder(reference: string): { token?: string; txHash?: string } {
  try {
    return JSON.parse(localStorage.getItem(storageKey(reference)) ?? "{}");
  } catch {
    return {};
  }
}

function rememberTx(reference: string, txHash: string) {
  try {
    const previous = readUsdcOrder(reference);
    localStorage.setItem(storageKey(reference), JSON.stringify({ ...previous, txHash }));
  } catch {
    // ignore
  }
}

const usd = (value: number) => value.toLocaleString("en-US", { style: "currency", currency: "USD" });
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Pay an order in USDC on Base. The buyer signs in (email, Google or their own
 * wallet); Privy creates a wallet for them if they have none. If it holds too
 * little USDC they top up with a card or Apple Pay, then confirm one transfer
 * to our wallet. The server marks the order paid only after it finds that
 * transfer on the blockchain.
 */
export function UsdcPay(props: { reference: string; token: string }) {
  return (
    <PrivyProvider
      appId={PRIVY_APP_ID}
      config={{
        loginMethods: ["email", "google", "wallet"],
        appearance: { theme: "dark", accentColor: "#c9a96e", walletChainType: "ethereum-only" },
        embeddedWallets: { ethereum: { createOnLogin: "users-without-wallets" } },
        defaultChain: base,
        supportedChains: [base]
      }}
    >
      <UsdcPayInner {...props} />
    </PrivyProvider>
  );
}

function UsdcPayInner({ reference, token }: { reference: string; token: string }) {
  const { ready, authenticated, login, logout } = usePrivy();
  const { wallets } = useWallets();
  const { sendTransaction } = useSendTransaction();
  const { addFunds } = useAddFunds();
  const [payment, setPayment] = useState<Payment | null>(null);
  const [phase, setPhase] = useState<Phase>({ name: "loading" });
  const pendingPay = useRef(false);

  const wallet = useMemo(
    () => wallets.find((entry) => entry.walletClientType === "privy" || entry.walletClientType === "privy-v2") ?? wallets[0] ?? null,
    [wallets]
  );
  const isEmbedded = wallet ? wallet.walletClientType === "privy" || wallet.walletClientType === "privy-v2" : false;

  const verify = useCallback(
    async (txHash: string) => {
      setPhase({ name: "verifying", txHash, detail: "Checking your payment on the blockchain…" });
      for (let attempt = 0; attempt < 90; attempt += 1) {
        const response = await fetch("/api/payments/usdc", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "verify", reference, token, txHash })
        }).catch(() => null);
        const data = (await response?.json().catch(() => null)) as { state?: string; error?: string; reason?: string } | null;
        if (data?.state === "confirmed") {
          setPhase({ name: "paid", txHash });
          return;
        }
        if (data?.state === "rejected" || response?.status === 404) {
          setPhase({ name: "error", message: data?.error ?? "This payment could not be matched to your order." });
          return;
        }
        setPhase({ name: "verifying", txHash, detail: data?.reason ?? "Waiting for the payment to be final…" });
        await wait(4000);
      }
      setPhase({
        name: "error",
        message: "Your payment is taking longer than usual to confirm. It is safe: reopen this page later, or message us with your reference."
      });
    },
    [reference, token]
  );

  // Load the order's amount, and resume a payment this browser already sent.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const response = await fetch(`/api/payments/usdc?reference=${encodeURIComponent(reference)}`, {
        headers: { "x-usdc-token": token },
        cache: "no-store"
      }).catch(() => null);
      const data = (await response?.json().catch(() => null)) as { payment?: Payment } | null;
      if (cancelled) return;
      if (!data?.payment) {
        setPhase({ name: "error", message: "We could not load this payment. Message us with your order reference." });
        return;
      }
      setPayment(data.payment);
      if (data.payment.status === "confirmed") return setPhase({ name: "paid", txHash: data.payment.txHash });
      const sent = readUsdcOrder(reference).txHash ?? data.payment.txHash;
      if (sent) return void verify(sent);
      setPhase({ name: "ready" });
    })();
    return () => {
      cancelled = true;
    };
  }, [reference, token, verify]);

  const balanceOf = useCallback(
    (address: string) =>
      chain.readContract({ address: USDC_TOKEN_ADDRESS, abi: erc20Abi, functionName: "balanceOf", args: [address as `0x${string}`] }),
    []
  );

  const pay = useCallback(async () => {
    if (!payment || !wallet) return;
    const needed = BigInt(payment.amountUnits);
    try {
      // 1. Top up if the wallet holds too little USDC.
      let balance = await balanceOf(wallet.address);
      if (balance < needed) {
        if (!isEmbedded) {
          setPhase({
            name: "error",
            message: `This wallet holds less than ${usd(payment.amountUsd)} in USDC on Base. Add USDC to it, or sign out and pay with email to top up by card.`
          });
          return;
        }
        const shortfall = Number(needed - balance) / 1e6;
        setPhase({ name: "funding", detail: "Complete your top-up in the window that opened." });
        await addFunds({
          destination: { address: wallet.address, chain: USDC_CHAIN_CAIP2, asset: USDC_TOKEN_ADDRESS },
          fiat: { defaultAmount: (Math.ceil(shortfall * 1.02 * 100) / 100 + 1).toFixed(2), source: { defaultAsset: "usd" } }
        });
        for (let attempt = 0; attempt < 120 && balance < needed; attempt += 1) {
          setPhase({ name: "funding", detail: "Waiting for your top-up to arrive. This usually takes a minute or two." });
          await wait(5000);
          balance = await balanceOf(wallet.address);
        }
        if (balance < needed) {
          setPhase({ name: "error", message: "Your top-up has not arrived yet. Keep this page open, or come back to it later and press Pay again." });
          return;
        }
      }

      // 2. Register the paying wallet, then send.
      setPhase({ name: "sending" });
      const start = await fetch("/api/payments/usdc", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "start", reference, token, payer: wallet.address })
      });
      if (!start.ok) {
        const data = (await start.json().catch(() => null)) as { error?: string } | null;
        throw new Error(data?.error ?? "Could not start the payment.");
      }
      const data = encodeUsdcTransfer(payment.to, needed);
      let hash: string;
      if (isEmbedded) {
        ({ hash } = await sendTransaction(
          { to: USDC_TOKEN_ADDRESS, data, chainId: USDC_CHAIN_ID },
          { sponsor: true, uiOptions: { description: `Pay ${usd(payment.amountUsd)} to MAHANDI TECH SUPPLIERS for order ${reference}` } }
        ));
      } else {
        await wallet.switchChain(USDC_CHAIN_ID);
        const provider = await wallet.getEthereumProvider();
        hash = (await provider.request({
          method: "eth_sendTransaction",
          params: [{ from: wallet.address, to: USDC_TOKEN_ADDRESS, data }]
        })) as string;
      }
      rememberTx(reference, hash);
      await verify(hash);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setPhase({
        name: "error",
        message: /reject|denied|cancel|exited|closed/i.test(message)
          ? "Payment cancelled. Nothing was sent. You can try again."
          : `The payment did not go through: ${message.slice(0, 160)}`
      });
    }
  }, [payment, wallet, isEmbedded, balanceOf, addFunds, reference, token, sendTransaction, verify]);

  // After sign-in the wallet appears a moment later: continue the payment then.
  useEffect(() => {
    if (pendingPay.current && authenticated && wallet && phase.name === "ready") {
      pendingPay.current = false;
      void pay();
    }
  }, [authenticated, wallet, phase.name, pay]);

  function start() {
    if (!authenticated) {
      pendingPay.current = true;
      login();
      return;
    }
    void pay();
  }

  const amount = payment ? usd(payment.amountUsd) : "";

  return (
    <div className="rounded-2xl border border-champagne/25 bg-champagne/[0.04] p-5">
      <p className="flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-champagne">
        <Wallet className="size-3.5" /> Pay now with USDC
      </p>

      {phase.name === "paid" ? (
        <div className="mt-4">
          <p className="flex items-center gap-2 text-[15px] text-emerald-300">
            <CheckCircle2 className="size-5" /> Payment received{payment ? `: ${amount} USDC` : ""}
          </p>
          <p className="mt-2 text-[12.5px] leading-relaxed text-ivory/55">
            Your order is paid. Our team will confirm delivery with you on WhatsApp. You can follow it on the tracking page.
          </p>
          {phase.txHash ? (
            <a href={`${USDC_EXPLORER_TX}${phase.txHash}`} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-[12px] text-champagne hover:text-champagne-light">
              View payment receipt <ExternalLink className="size-3" />
            </a>
          ) : null}
        </div>
      ) : (
        <>
          <p className="mt-3 text-[13px] leading-relaxed text-ivory/65">
            {payment ? <>Total: <span className="text-ivory">{amount}</span> in USDC, a digital US dollar (1 USDC = $1). </> : null}
            Sign in with your email or Google and pay with a card or Apple Pay, or pay from your own crypto wallet.
          </p>

          {phase.name === "error" ? (
            <p className="mt-3 rounded-xl border border-amber-400/25 bg-amber-400/[0.06] px-3.5 py-2.5 text-[12px] leading-relaxed text-amber-100/80">{phase.message}</p>
          ) : null}

          {phase.name === "funding" || phase.name === "sending" || phase.name === "verifying" ? (
            <p className="mt-4 flex items-center gap-2 text-[12.5px] text-ivory/70">
              <Loader2 className="size-4 animate-spin text-champagne" />
              {phase.name === "funding" ? phase.detail : phase.name === "sending" ? "Confirm the payment in the window that opened…" : phase.detail}
            </p>
          ) : (
            <Button
              type="button"
              variant="gold"
              className="mt-4 w-full"
              disabled={!ready || !payment || phase.name === "loading"}
              onClick={start}
            >
              {phase.name === "loading" || !ready ? <Loader2 className="size-4 animate-spin" /> : `Pay ${amount}`}
            </Button>
          )}

          {phase.name === "verifying" ? (
            <a href={`${USDC_EXPLORER_TX}${phase.txHash}`} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1.5 text-[11.5px] text-champagne/80 hover:text-champagne">
              View transaction <ExternalLink className="size-3" />
            </a>
          ) : null}

          <p className="mt-4 flex items-start gap-2 text-[11px] leading-relaxed text-ivory/40">
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-champagne/70" />
            Processed securely as USDC on Base via Privy and Stripe. Your order is marked paid only when the payment is confirmed on the
            blockchain. We never ask you to send crypto to an address by message.
          </p>
          {authenticated && wallet ? (
            <p className="mt-2 text-[10.5px] text-ivory/30">
              Paying from {wallet.address.slice(0, 6)}…{wallet.address.slice(-4)} ·{" "}
              <button type="button" onClick={() => void logout()} className="underline-offset-2 hover:underline">
                use a different account
              </button>
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}
