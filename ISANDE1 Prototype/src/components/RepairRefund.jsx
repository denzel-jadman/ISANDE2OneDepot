import { useState } from "react";

const money = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" });
const control = "mt-1 min-h-11 w-full rounded-card border border-gray-700 bg-panel px-3";

export default function RepairRefund({ ticket, excess, busy, save }) {
  const storageKey = `onedepot_repair_refund_${ticket.id}`;
  const [pending, setPending] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem(storageKey) || "null"); } catch { return null; }
  });
  const [method, setMethod] = useState("CASH");
  const [reference, setReference] = useState("");
  const [reason, setReason] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState("");

  async function record(event) {
    event.preventDefault();
    if (busy || (!pending && (!confirmed || !reason.trim() || (method === "GCASH" && !reference.trim())))) return;
    const data = pending ?? {
      requestId: crypto.randomUUID(), amount: (excess / 100).toFixed(2), method,
      reference: method === "GCASH" ? reference : "", reason, confirmedReturned: true, version: ticket.billingVersion,
    };
    sessionStorage.setItem(storageKey, JSON.stringify(data));
    setPending(data);
    setError("");
    if (await save("post", `/repairs/${ticket.id}/refunds`, data, "Refund recorded. Approve the final bill, then mark the unit picked up.", (status, message) => {
      setError(message || "Could not confirm the refund. Retry to check the same record.");
      if ([400, 403, 409].includes(status)) { sessionStorage.removeItem(storageKey); setPending(null); }
    })) {
      sessionStorage.removeItem(storageKey);
      setPending(null);
    }
  }

  if (excess <= 0 && !pending) return null;
  return <form onSubmit={record} className="space-y-3 rounded-card border border-gray-600 p-4">
    <h4 className="font-semibold">If the bill is correct: return the excess payment</h4>
    <p>Amount to return: <strong>{money.format(Number(pending?.amount ?? excess / 100))}</strong></p>
    <p className="text-sm text-gray-300">Return the money to the customer first. This button records the refund; it does not send money through GCash.</p>
    <fieldset disabled={busy || !!pending} className="space-y-3">
      <label className="block font-semibold">Refund method
        <select className={control} value={method} onChange={(event) => setMethod(event.target.value)}><option value="CASH">Cash</option><option value="GCASH">GCash</option></select>
      </label>
      {method === "GCASH" && <label className="block font-semibold">GCash refund transaction reference
        <input required maxLength={120} className={control} value={reference} onChange={(event) => setReference(event.target.value)} />
      </label>}
      <label className="block font-semibold">Refund reason
        <input required maxLength={1000} className={control} value={reason} placeholder="For example: final parts cost was lower than quoted" onChange={(event) => setReason(event.target.value)} />
      </label>
      <label className="flex items-start gap-3"><input required type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} className="mt-1 h-5 w-5" />
        <span>I have returned this amount to the customer.</span>
      </label>
    </fieldset>
    {pending && <p className="text-amber">Refund confirmation is pending. Retry to check the same record without recording it twice.</p>}
    {error && <p role="alert" className="text-[#F6A59F]">{error}</p>}
    <button disabled={busy || (!pending && (!confirmed || !reason.trim() || (method === "GCASH" && !reference.trim())))} className="min-h-11 rounded-card bg-amber px-4 font-semibold text-gunmetal disabled:opacity-50">
      {pending ? "Retry refund confirmation" : "Record returned excess payment"}
    </button>
  </form>;
}
