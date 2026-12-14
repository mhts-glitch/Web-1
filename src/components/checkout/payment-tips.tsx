/** Short, practical advice that prevents most bank declines. */
export function PaymentTips({ amount, card = false }: { amount?: string; card?: boolean }) {
  return (
    <details className="mt-4 rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3 text-[11.5px] leading-relaxed text-ivory/50">
      <summary className="cursor-pointer text-[12px] text-ivory/70">Tips so your bank approves the payment</summary>
      <ul className="mt-2 list-disc space-y-1 pl-4">
        <li>Apple Pay, Google Pay or a debit card are approved most often.</li>
        <li>Your bank may ask you to approve the payment in its app or by a code. Keep your phone nearby and approve it.</li>
        <li>Use your own card, in your own name, issued in the country you are paying from.</li>
        {card ? (
          <li>
            {amount ? <>You pay exactly {amount}. </> : null}There is no extra fee from us. The charge shows as MAHANDI TECH SUPPLIERS
            (via Paystack). A bank outside Kenya may add its own small foreign-transaction fee.
          </li>
        ) : (
          <li>
            {amount ? <>Your total is {amount}. </> : null}The top-up provider may add a small fee, shown before you confirm. Anything
            left over stays in your own wallet.
          </li>
        )}
        <li>If your bank declines, try another way below or message us. Your order stays reserved.</li>
      </ul>
    </details>
  );
}
