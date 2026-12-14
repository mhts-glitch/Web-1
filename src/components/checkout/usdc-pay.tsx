"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PrivyProvider, useAddFunds, usePrivy, useSendTransaction, useWallets } from "@privy-io/react-auth";
import { createPublicClient, erc20Abi, http } from "viem";
import { base, baseSepolia } from "viem/chains";
import { CheckCircle2, CreditCard, ExternalLink, Landmark, Loader2, ShieldCheck, Smartphone, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { COMPANY } from "@/lib/constants";
import { readSavedPayment, reportPaymentEvent, savePayment, type SavedPayment } from "@/lib/pay-client";
import { PaymentTips } from "@/components/checkout/payment-tips";
import { encodeUsdcTransfer, PRIVY_APP_ID, USDC_NETWORKS, type UsdcNetwork } from "@/lib/usdc-shared";

type Payment = {
  to: `0x${string}`;
  network: UsdcNetwork;
  test: boolean;
  amountUnits: string;
  amountUsd: number;
  status: "awaiting" | "submitted" | "confirmed";
  txHash: string | null;
};

type TopUpMethod = "APPLE_PAY" | "GOOGLE_PAY" | "CREDIT_DEBIT_CARD" | "BANK";
type Provider = "stripe" | "coinbase" | "moonpay";
/** Tried in this order: if one provider declines or fails, the next one gets the buyer's next attempt. */
const PROVIDERS: Provider[] = ["stripe", "coinbase", "moonpay"];
const PROVIDER_LABEL: Record<Provider, string> = { stripe: "Stripe", coinbase: "Coinbase", moonpay: "MoonPay" };

type Phase =
  | { name: "loading" }
  | { name: "ready" }
  | { name: "choose"; haveUnits: bigint }
  | { name: "funding"; detail: string }
  | { name: "bank-pending" }
  | { name: "sending" }
  | { name: "verifying"; txHash: string; detail: string }
  | { name: "paid"; txHash: string | null }
  | { name: "recover"; message: string; stage: "funding" | "send" | "verify" | "login" }
  | { name: "error"; message: string };

const clients = {
  base: createPublicClient({ chain: base, transport: http() }),
  "base-sepolia": createPublicClient({ chain: baseSepolia, transport: http() })
} as const;

/** Saves what this browser needs to finish paying after a reload (see /pay/[reference]). */
export function rememberUsdcOrder(reference: string, token: string | undefined, extra: Omit<SavedPayment, "token" | "txHash"> = {}) {
  savePayment(reference, { ...extra, token });
}
export const readUsdcOrder = readSavedPayment;
const rememberTx = (reference: string, txHash: string) => savePayment(reference, { txHash });

const usd = (value: number) => value.toLocaleString("en-US", { style: "currency", currency: "USD" });
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const isCancel = (message: string) => /reject|denied|cancel|exited|closed|abort/i.test(message);

/** Apple Pay on iPhone, iPad and Mac Safari; Google Pay elsewhere. */
function walletPayFirst(): "APPLE_PAY" | "GOOGLE_PAY" {
  if (typeof navigator === "undefined") return "GOOGLE_PAY";
  const ua = navigator.userAgent;
  const apple = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && /Safari/.test(ua) && !/Chrome|Chromium|Edg|Firefox/.test(ua));
  return apple ? "APPLE_PAY" : "GOOGLE_PAY";
}

/**
 * Pay an order in USDC on Base. The buyer signs in (email, Google or their own
 * wallet); Privy creates a wallet for them if they have none. If it holds too
 * little USDC they top up (Apple Pay / Google Pay, card or bank), then confirm
 * one transfer to our wallet. The server marks the order paid only after it
 * finds that transfer on the blockchain.
 */
export function UsdcPay(props: { reference: string; token: string; email?: string; onPayByCard?: () => void }) {
  return (
    <PrivyProvider
      appId={PRIVY_APP_ID}
      config={{
        loginMethods: ["email", "google", "wallet"],
        appearance: { theme: "dark", accentColor: "#c9a96e", walletChainType: "ethereum-only" },
        embeddedWallets: { ethereum: { createOnLogin: "users-without-wallets" } },
        defaultChain: base,
        supportedChains: [base, baseSepolia]
      }}
    >
      <UsdcPayInner {...props} />
    </PrivyProvider>
  );
}

function UsdcPayInner({ reference, token, email, onPayByCard }: { reference: string; token: string; email?: string; onPayByCard?: () => void }) {
  const { ready, authenticated, login, logout } = usePrivy();
  const { wallets } = useWallets();
  const { sendTransaction } = useSendTransaction();
  const { addFunds } = useAddFunds();
  const [payment, setPayment] = useState<Payment | null>(null);
  const [phase, setPhase] = useState<Phase>({ name: "loading" });
  const [providerIndex, setProviderIndex] = useState(0);
  const [lastMethod, setLastMethod] = useState<TopUpMethod | null>(null);
  const pendingPay = useRef(false);

  const wallet = useMemo(
    () => wallets.find((entry) => entry.walletClientType === "privy" || entry.walletClientType === "privy-v2") ?? wallets[0] ?? null,
    [wallets]
  );
  const isEmbedded = wallet ? wallet.walletClientType === "privy" || wallet.walletClientType === "privy-v2" : false;
  const network = USDC_NETWORKS[payment?.network ?? "base"];
  const provider: Provider = PROVIDERS[providerIndex % PROVIDERS.length] ?? "stripe";

  const report = useCallback(
    (event: Omit<Parameters<typeof reportPaymentEvent>[0], "reference" | "method">) => reportPaymentEvent({ reference, method: "usdc", ...event }),
    [reference]
  );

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
          setPhase({ name: "recover", stage: "verify", message: data?.error ?? "This payment could not be matched to your order." });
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
    (address: string) => {
      const net = payment?.network ?? "base";
      return clients[net].readContract({
        address: USDC_NETWORKS[net].token,
        abi: erc20Abi,
        functionName: "balanceOf",
        args: [address as `0x${string}`]
      });
    },
    [payment?.network]
  );

  /** Sends the USDC once the wallet holds enough. */
  const send = useCallback(async () => {
    if (!payment || !wallet) return;
    const needed = BigInt(payment.amountUnits);
    try {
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
          { to: network.token, data, chainId: network.chainId },
          { sponsor: true, uiOptions: { description: `Pay ${usd(payment.amountUsd)} to MAHANDI TECH SUPPLIERS for order ${reference}` } }
        ));
      } else {
        await wallet.switchChain(network.chainId);
        const ethereum = await wallet.getEthereumProvider();
        hash = (await ethereum.request({ method: "eth_sendTransaction", params: [{ from: wallet.address, to: network.token, data }] })) as string;
      }
      rememberTx(reference, hash);
      await verify(hash);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const cancelledByBuyer = isCancel(message);
      report({ stage: "send", outcome: cancelledByBuyer ? "cancelled" : "failed", reason: message });
      setPhase({
        name: "recover",
        stage: "send",
        message: cancelledByBuyer
          ? "Payment cancelled. Nothing was sent, and the money stays in your wallet. You can pay again."
          : `The payment did not go through: ${message.slice(0, 160)}`
      });
    }
  }, [payment, wallet, isEmbedded, network, reference, token, sendTransaction, verify, report]);

  /** Checks the wallet: pay straight away if it holds enough, otherwise offer top-up choices. */
  const pay = useCallback(async () => {
    if (!payment || !wallet) return;
    const needed = BigInt(payment.amountUnits);
    try {
      const balance = await balanceOf(wallet.address);
      if (balance >= needed) return void send();
      if (!isEmbedded) {
        setPhase({
          name: "recover",
          stage: "funding",
          message: `This wallet holds less than ${usd(payment.amountUsd)} in USDC on ${network.label}. Add USDC to it, or sign out and continue with email to top up by Apple Pay, Google Pay, card or bank.`
        });
        return;
      }
      setPhase({ name: "choose", haveUnits: balance });
    } catch (error) {
      setPhase({ name: "error", message: `Could not read your wallet balance. Please try again. (${String(error).slice(0, 80)})` });
    }
  }, [payment, wallet, isEmbedded, balanceOf, send, network.label]);

  /** Opens the top-up window with the chosen method and the current provider, then waits for the money. */
  const topUp = useCallback(
    async (method: TopUpMethod) => {
      if (!payment || !wallet) return;
      const needed = BigInt(payment.amountUnits);
      setLastMethod(method);
      try {
        let balance = await balanceOf(wallet.address);
        const shortfall = Number(needed - balance) / 1e6;
        // A small cushion covers the provider's rounding; anything left over stays in the buyer's own wallet.
        const amount = (Math.ceil(shortfall * 1.02 * 100) / 100 + 1).toFixed(2);
        setPhase({ name: "funding", detail: "Complete your top-up in the window that opened." });
        report({ stage: "funding", outcome: "started", provider, paymentMethod: method });
        const result = await addFunds({
          destination: { address: wallet.address, chain: network.caip2, asset: network.token },
          fiat: {
            defaultAmount: amount,
            source: { defaultAsset: "usd" },
            environment: payment.test ? "sandbox" : "production",
            preferredPaymentMethod: method,
            preferredProvider: provider
          }
        });
        // Bank transfers take days, not minutes.
        const polls = method === "BANK" ? 6 : 120;
        for (let attempt = 0; attempt < polls && balance < needed; attempt += 1) {
          setPhase({ name: "funding", detail: "Waiting for your top-up to arrive. This usually takes a minute or two." });
          await wait(5000);
          balance = await balanceOf(wallet.address);
        }
        if (balance >= needed) return void send();
        if (method === "BANK" || result.status === "submitted") {
          setPhase({ name: "bank-pending" });
          return;
        }
        setPhase({ name: "choose", haveUnits: balance });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        const cancelledByBuyer = isCancel(message);
        report({ stage: "funding", outcome: cancelledByBuyer ? "cancelled" : "failed", provider, paymentMethod: method, reason: message });
        // The next attempt goes to the next provider automatically.
        setProviderIndex((index) => index + 1);
        setPhase({
          name: "recover",
          stage: "funding",
          message: cancelledByBuyer
            ? "The top-up was closed before it finished. Nothing was charged for it."
            : "The top-up did not go through. This is often the bank being careful with a new merchant, and it is easy to fix:"
        });
      }
    },
    [payment, wallet, balanceOf, addFunds, network, provider, report, send]
  );

  // After sign-in the wallet appears a moment later: continue the payment then.
  useEffect(() => {
    if (pendingPay.current && authenticated && wallet && (phase.name === "ready" || phase.name === "recover")) {
      pendingPay.current = false;
      void pay();
    }
  }, [authenticated, wallet, phase.name, pay]);

  function start() {
    if (!authenticated) {
      pendingPay.current = true;
      const prefill = email && /^\S+@\S+\.\S+$/.test(email) ? { prefill: { type: "email" as const, value: email } } : {};
      login(prefill);
      return;
    }
    void pay();
  }

  const amount = payment ? usd(payment.amountUsd) : "";
  const walletFirst = walletPayFirst();
  const busy = phase.name === "funding" || phase.name === "sending" || phase.name === "verifying";

  return (
    <div className="rounded-2xl border border-champagne/25 bg-champagne/[0.04] p-5">
      <p className="flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-champagne">
        <Wallet className="size-3.5" /> Pay now with USDC
        {payment?.test ? <span className="rounded-full bg-sky-400/15 px-2 py-0.5 text-[9.5px] tracking-[0.12em] text-sky-200">Test mode · no real money</span> : null}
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
            <a href={`${network.explorerTx}${phase.txHash}`} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-[12px] text-champagne hover:text-champagne-light">
              View payment receipt <ExternalLink className="size-3" />
            </a>
          ) : null}
        </div>
      ) : (
        <>
          <p className="mt-3 text-[13px] leading-relaxed text-ivory/65">
            {payment ? <>Total: <span className="text-ivory">{amount}</span> in USDC, a digital US dollar (1 USDC = $1). </> : null}
            Sign in with your email or Google, then top up with Apple Pay, Google Pay, a card or your bank, or pay from your own crypto
            wallet.
          </p>

          {phase.name === "choose" && payment ? (
            <TopUpChoices
              needed={BigInt(payment.amountUnits)}
              have={phase.haveUnits}
              walletFirst={walletFirst}
              onChoose={(method) => void topUp(method)}
            />
          ) : null}

          {phase.name === "bank-pending" ? (
            <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.03] p-4 text-[12.5px] leading-relaxed text-ivory/65">
              <p className="flex items-center gap-2 text-ivory">
                <Landmark className="size-4 text-champagne" /> Bank transfer on its way
              </p>
              <p className="mt-2">
                Bank transfers usually take 1 to 3 business days. Your order stays reserved at the same price. When the money arrives,
                open <span className="text-ivory">mahanditech.co.ke/pay/{reference}</span> on this device and press Pay to finish.
              </p>
              <Button type="button" variant="outline" className="mt-3" onClick={() => void pay()}>
                Check again
              </Button>
            </div>
          ) : null}

          {phase.name === "recover" ? (
            <Recovery
              message={phase.message}
              stage={phase.stage}
              nextProvider={PROVIDER_LABEL[provider]}
              lastMethod={lastMethod}
              walletFirst={walletFirst}
              onRetryProvider={() => {
                report({ stage: "recovery", outcome: "started", provider, paymentMethod: lastMethod ?? undefined });
                if (lastMethod) void topUp(lastMethod);
                else void pay();
              }}
              onChooseMethod={(method) => void topUp(method)}
              onRetry={() => void pay()}
              onPayByCard={onPayByCard}
              reference={reference}
              canTopUp={isEmbedded}
            />
          ) : null}

          {phase.name === "error" ? (
            <p className="mt-3 rounded-xl border border-amber-400/25 bg-amber-400/[0.06] px-3.5 py-2.5 text-[12px] leading-relaxed text-amber-100/80">{phase.message}</p>
          ) : null}

          {busy ? (
            <p className="mt-4 flex items-center gap-2 text-[12.5px] text-ivory/70">
              <Loader2 className="size-4 animate-spin text-champagne" />
              {phase.name === "funding" ? phase.detail : phase.name === "sending" ? "Confirm the payment in the window that opened…" : phase.name === "verifying" ? phase.detail : ""}
            </p>
          ) : phase.name === "loading" || phase.name === "ready" || phase.name === "error" ? (
            <Button type="button" variant="gold" className="mt-4 w-full" disabled={!ready || !payment || phase.name === "loading"} onClick={start}>
              {phase.name === "loading" || !ready ? <Loader2 className="size-4 animate-spin" /> : `Pay ${amount}`}
            </Button>
          ) : null}

          {phase.name === "verifying" ? (
            <a href={`${network.explorerTx}${phase.txHash}`} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1.5 text-[11.5px] text-champagne/80 hover:text-champagne">
              View transaction <ExternalLink className="size-3" />
            </a>
          ) : null}

          <PaymentTips amount={amount} />

          <p className="mt-4 flex items-start gap-2 text-[11px] leading-relaxed text-ivory/40">
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-champagne/70" />
            Processed securely as USDC on Base via Privy and its payment partners (Stripe, Coinbase, MoonPay). Your order is marked paid
            only when the payment is confirmed on the blockchain. We never ask you to send crypto to an address by message.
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

const METHOD_LABEL: Record<TopUpMethod, string> = {
  APPLE_PAY: "Apple Pay",
  GOOGLE_PAY: "Google Pay",
  CREDIT_DEBIT_CARD: "Debit or credit card",
  BANK: "Bank transfer"
};

function MethodButton({ method, onChoose, hint, primary }: { method: TopUpMethod; onChoose: (m: TopUpMethod) => void; hint: string; primary?: boolean }) {
  const Icon = method === "BANK" ? Landmark : method === "CREDIT_DEBIT_CARD" ? CreditCard : Smartphone;
  return (
    <button
      type="button"
      onClick={() => onChoose(method)}
      className={`flex w-full items-start gap-3 rounded-xl border px-4 py-3 text-left transition-colors ${primary ? "border-champagne/50 bg-champagne/[0.08] hover:bg-champagne/[0.12]" : "border-white/10 hover:border-white/25"}`}
    >
      <Icon className="mt-0.5 size-4 shrink-0 text-champagne" />
      <span>
        <span className="block text-[13px] text-ivory">{METHOD_LABEL[method]}</span>
        <span className="mt-0.5 block text-[11px] leading-relaxed text-ivory/45">{hint}</span>
      </span>
    </button>
  );
}

/** Top-up choices, wallet pay first (fewest declines), and what is still needed after a partial top-up. */
function TopUpChoices({ needed, have, walletFirst, onChoose }: { needed: bigint; have: bigint; walletFirst: "APPLE_PAY" | "GOOGLE_PAY"; onChoose: (m: TopUpMethod) => void }) {
  const remaining = Number(needed - have) / 1e6;
  return (
    <div className="mt-4 grid gap-2">
      <p className="text-[12.5px] text-ivory/70">
        {have > 0n ? (
          <>
            You already have <span className="text-ivory">{usd(Number(have) / 1e6)}</span> in your wallet. Add the remaining{" "}
            <span className="text-ivory">{usd(remaining)}</span> any way you like:
          </>
        ) : (
          <>Choose how to add <span className="text-ivory">{usd(remaining)}</span>:</>
        )}
      </p>
      <MethodButton method={walletFirst} primary onChoose={onChoose} hint="Fastest and least likely to be declined. Confirms with Face ID or your fingerprint." />
      <MethodButton method="CREDIT_DEBIT_CARD" onChoose={onChoose} hint="A debit card is approved more often than a credit card." />
      <MethodButton method="BANK" onChoose={onChoose} hint="No card needed. Takes 1 to 3 business days; your order stays reserved." />
      <p className="text-[10.5px] leading-relaxed text-ivory/35">
        Large order? You can split it: top up part by one method and the rest by another. Everything collects in your own wallet and is
        sent to us as one payment.
      </p>
    </div>
  );
}

function Recovery(props: {
  message: string;
  stage: "funding" | "send" | "verify" | "login";
  nextProvider: string;
  lastMethod: TopUpMethod | null;
  walletFirst: "APPLE_PAY" | "GOOGLE_PAY";
  onRetryProvider: () => void;
  onChooseMethod: (m: TopUpMethod) => void;
  onRetry: () => void;
  onPayByCard?: () => void;
  reference: string;
  canTopUp: boolean;
}) {
  const help = `${COMPANY.whatsappBase}?text=${encodeURIComponent(`Hello, I am trying to pay order ${props.reference} and need help.`)}`;
  return (
    <div className="mt-4 rounded-xl border border-amber-400/25 bg-amber-400/[0.05] p-4">
      <p className="text-[12.5px] leading-relaxed text-amber-100/85">{props.message}</p>
      <p className="mt-3 text-[11px] uppercase tracking-[0.16em] text-ivory/40">Other ways to finish now</p>
      <div className="mt-2 grid gap-2">
        {props.stage === "funding" && props.canTopUp ? (
          <>
            <Button type="button" variant="gold" onClick={props.onRetryProvider}>
              Try again with {props.nextProvider}
            </Button>
            {(["APPLE_PAY", "GOOGLE_PAY", "CREDIT_DEBIT_CARD", "BANK"] as TopUpMethod[])
              .filter((method) => method !== props.lastMethod && (method === props.walletFirst || (method !== "APPLE_PAY" && method !== "GOOGLE_PAY")))
              .map((method) => (
                <MethodButton
                  key={method}
                  method={method}
                  onChoose={props.onChooseMethod}
                  hint={method === "BANK" ? "No card needed. Takes 1 to 3 business days." : method === "CREDIT_DEBIT_CARD" ? "Try a debit card, or a different card." : "Usually approved first time."}
                />
              ))}
          </>
        ) : (
          <Button type="button" variant="gold" onClick={props.onRetry}>
            Try again
          </Button>
        )}
        {props.onPayByCard ? (
          <Button type="button" variant="outline" onClick={props.onPayByCard}>
            <CreditCard className="size-4" /> Pay by card instead (normal card checkout)
          </Button>
        ) : null}
        <a href={help} target="_blank" rel="noopener noreferrer" className="text-center text-[12px] text-champagne hover:text-champagne-light">
          Message us on WhatsApp ({COMPANY.phoneDisplay}) and we will help you finish
        </a>
      </div>
    </div>
  );
}
