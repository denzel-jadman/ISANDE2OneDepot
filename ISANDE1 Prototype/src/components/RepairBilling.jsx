import { useState } from "react";

const money = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" });
const control = "mt-1 min-h-11 w-full rounded-card border border-gray-700 bg-panel px-3";
const button = "min-h-11 rounded-card bg-amber px-4 font-semibold text-gunmetal disabled:opacity-50";
const minor = (value) => Math.round(Number(value ?? 0) * 100);
export function paymentState(ticket) {
  const paid = (ticket.payments ?? []).reduce((sum, p) => sum + minor(p.amount), 0);
  const approved = ticket.approvedTotal == null ? null : minor(ticket.approvedTotal);
  const deposit = ticket.quoteTotal == null ? null : Math.ceil(minor(ticket.quoteTotal) / 2);
  return { paid, approved, deposit, fullyPaid: approved != null && paid === approved };
}
export function CustomerBill({ ticket }) {
  const { paid, approved, deposit } = paymentState(ticket);
  return <div className="space-y-1 rounded-card border border-gray-700 p-3">
    <p className="font-semibold">{ticket.jobType === "BUILD" ? "Build" : ticket.jobType === "UPGRADE" ? "Upgrade" : "Repair"} · labor {money.format(ticket.serviceFee ?? 700)}</p>
    {ticket.quoteTotal != null && <p>Approved build quotation: {money.format(ticket.quoteTotal)} · 50% downpayment: {money.format(deposit / 100)}</p>}
    <p>{approved == null ? "Final bill awaiting owner approval." : `Approved bill: ${money.format(approved / 100)}`}</p>
    <p>Recorded payments: {money.format(paid / 100)}{approved != null && ` · Balance: ${money.format((approved - paid) / 100)}`}</p>
    <p className="text-sm text-gray-300">Full payment is required before pickup. Pay Cash or GCash at the shop.</p>
  </div>;
}

export default function RepairBilling({ ticket, staff, busy, save }) {
  const [quote, setQuote] = useState("");
  const [method, setMethod] = useState("CASH");
  const [reference, setReference] = useState("");
  const storageKey = `onedepot_repair_payment_${ticket.id}`;
  const [pending, setPending] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem(storageKey) || "null"); } catch { return null; }
  });
  const { paid, approved, deposit } = paymentState(ticket);
  const parts = (ticket.partSales ?? []).reduce((sum, sale) => sum + sale.items.reduce((n, item) => n + minor(item.price) * item.quantity, 0), 0);
  const amount = approved != null ? approved - paid : ticket.jobType === "BUILD" && !ticket.payments.length && ticket.status === "RECEIVED" ? deposit : null;

  async function record(event) {
    event.preventDefault();
    const data = pending ?? { requestId: crypto.randomUUID(), method, reference: method === "GCASH" ? reference : "", version: ticket.billingVersion };
    sessionStorage.setItem(storageKey, JSON.stringify(data));
    setPending(data);
    if (await save("post", `/repairs/${ticket.id}/payments`, data, "Payment recorded. Review the balance before release.", (status) => {
      if ([400, 403, 409].includes(status)) { sessionStorage.removeItem(storageKey); setPending(null); }
    })) {
      sessionStorage.removeItem(storageKey);
      setPending(null);
      setReference("");
    }
  }
  return <section className="space-y-3 rounded-card bg-gunmetal p-4">
    <h3 className="font-heading text-xl">Bill and payments</h3>
    <CustomerBill ticket={ticket} />
    <p>Shop parts: {money.format(parts / 100)} · Labor: {money.format(ticket.serviceFee)} · Calculated total: <strong>{money.format(parts / 100 + Number(ticket.serviceFee))}</strong></p>
    <p className="text-sm text-gray-300">Gunsmith compensation: ₱700 per unit. Parts are shop sales already recorded from inventory; recording payment does not sell them again.</p>
    {!staff && ticket.jobType === "BUILD" && ticket.status === "RECEIVED" && !ticket.payments.length && <form className="space-y-2" onSubmit={(e) => {
      e.preventDefault(); save("patch", `/repairs/${ticket.id}/bill`, { kind: "QUOTE", amount: quote, version: ticket.billingVersion }, "Build quotation approved. Record the 50% downpayment before starting work.");
    }}>
      <label className="block font-semibold">Build quotation total including labor and planned parts (₱)
        <input required type="number" min="700" step="0.01" max="9999999999.99" value={quote} disabled={busy} onChange={(e) => setQuote(e.target.value)} className={control} />
      </label>
      <button disabled={busy} className={button}>Approve build quotation</button>
    </form>}
    {!staff && ticket.status === "READY_FOR_PICKUP" && approved == null && <button type="button" className={button} disabled={busy} onClick={() => save("patch", `/repairs/${ticket.id}/bill`, { kind: "FINAL", version: ticket.billingVersion }, "Final bill approved. Record the remaining payment before release.")}>Approve final bill</button>}
    {ticket.status !== "PICKED_UP" && ((amount != null && amount > 0) || pending) && <form className="space-y-2" onSubmit={record}>
      <p className="font-semibold">{approved == null ? "Required build downpayment" : "Remaining payment"}: {money.format((amount ?? 0) / 100)}</p>
      <fieldset disabled={busy || !!pending} className="space-y-2">
        <label className="block font-semibold">Payment method<select className={control} value={method} onChange={(e) => setMethod(e.target.value)}><option value="CASH">Cash</option><option value="GCASH">GCash</option></select></label>
        {method === "GCASH" && <label className="block font-semibold">GCash transaction reference<input required maxLength={120} value={reference} onChange={(e) => setReference(e.target.value)} className={control} /></label>}
      </fieldset>
      <p className="text-sm text-gray-300">Confirm the cash received or check the actual GCash transaction before recording payment.</p>
      {pending && <p className="text-amber">Payment confirmation is pending. Retry to check the same payment without recording it twice.</p>}
      <button disabled={busy} className={button}>{pending ? "Retry payment confirmation" : "Record received payment"}</button>
    </form>}
    {!!ticket.payments.length && <ul className="space-y-2 text-sm">{ticket.payments.map((p) => <li key={p.id}>Payment #{p.id} · {money.format(p.amount)} · {p.method === "GCASH" ? "GCash" : "Cash"} {p.reference && `· ${p.reference}`} · {new Date(p.createdAt).toLocaleString("en-PH", { timeZone: "Asia/Manila" })}</li>)}</ul>}
  </section>;
}
