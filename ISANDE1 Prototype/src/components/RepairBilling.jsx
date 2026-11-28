import { useState } from "react";
import RepairRefund from "./RepairRefund.jsx";
import CorrectionForm from "./CorrectionForm.jsx";

const money = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" });
const control = "mt-1 min-h-11 w-full rounded-card border border-gray-700 bg-panel px-3";
const button = "min-h-11 rounded-card bg-amber px-4 font-semibold text-gunmetal disabled:opacity-50";
const minor = (value) => Math.round(Number(value ?? 0) * 100);
export function paymentState(ticket) {
  const received = (ticket.payments ?? []).filter((payment) => !payment.voidedAt).reduce((sum, p) => sum + minor(p.amount), 0);
  const refunded = (ticket.refunds ?? []).reduce((sum, refund) => sum + minor(refund.amount), 0);
  const paid = received - refunded;
  const approved = ticket.approvedTotal == null ? null : minor(ticket.approvedTotal);
  const deposit = ticket.quoteTotal == null ? null : Math.ceil(minor(ticket.quoteTotal) / 2);
  return { paid, received, refunded, approved, deposit, fullyPaid: approved != null && paid === approved };
}
export function CustomerBill({ ticket }) {
  const { paid, received, refunded, approved, deposit } = paymentState(ticket);
  return <div className="space-y-1 rounded-card border border-gray-700 p-3">
    <p className="font-semibold">{ticket.jobType === "BUILD" ? "Build" : ticket.jobType === "UPGRADE" ? "Upgrade" : "Repair"} · labor {money.format(ticket.serviceFee ?? 700)}</p>
    {ticket.quoteTotal != null && <p>Approved build quotation: {money.format(ticket.quoteTotal)} · 50% downpayment: {money.format(deposit / 100)}</p>}
    <p>{approved == null ? "Final bill awaiting owner approval." : `Approved bill: ${money.format(approved / 100)}`}</p>
    <p>Recorded payments: {money.format(received / 100)}</p>
    {refunded > 0 && <p>Refunds returned: {money.format(refunded / 100)} · Net paid: {money.format(paid / 100)}</p>}
    {approved != null && <p>Balance: {money.format((approved - paid) / 100)}</p>}
    <p className="text-sm text-gray-300">Full payment is required before pickup. Pay Cash or GCash at the shop.</p>
  </div>;
}

export default function RepairBilling({ ticket, staff, busy, save }) {
  const [approvalError, setApprovalError] = useState("");
  const [quote, setQuote] = useState("");
  const [method, setMethod] = useState("CASH");
  const [reference, setReference] = useState("");
  const storageKey = `onedepot_repair_payment_${ticket.id}`;
  const [pending, setPending] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem(storageKey) || "null"); } catch { return null; }
  });
  const { paid, approved, deposit } = paymentState(ticket);
  const parts = (ticket.partSales ?? []).filter((sale) => !sale.voidedAt).reduce((sum, sale) => sum + sale.items.reduce((n, item) => n + minor(item.price) * item.quantity, 0), 0);
  const calculated = parts + minor(ticket.serviceFee);
  const excess = paid - calculated;
  const amount = approved != null ? approved - paid : ticket.jobType === "BUILD" && !ticket.payments.filter((payment) => !payment.voidedAt).length && ticket.status === "RECEIVED" ? deposit : null;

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
    {ticket.status === "READY_FOR_PICKUP" && approved == null && excess > 0 && <p role="alert" className="rounded-card border border-warning/60 p-3 text-[#F6A59F]">
      Cannot approve this bill yet: net payments of {money.format(paid / 100)} exceed the calculated bill of {money.format(calculated / 100)} by {money.format(excess / 100)}. If parts are missing, reopen the job below. If the bill is correct, return the excess and record it below.
    </p>}
    {!staff && ticket.status === "READY_FOR_PICKUP" && approved == null && <div className="space-y-3">
      <p className="text-sm text-gray-300">Parts missing from the bill? Reopen the job so the assigned gunsmith can record the parts actually used, then mark the work complete again. Existing parts and payments are kept.</p>
      <button type="button" className="min-h-11 rounded-card border border-gray-600 px-4 text-amber disabled:opacity-50" disabled={busy} onClick={() => {
        setApprovalError("");
        save("patch", `/repairs/${ticket.id}/bill`, { kind: "REOPEN", version: ticket.billingVersion }, "Job reopened. The assigned gunsmith can record missing parts, then mark the work complete again.", (status, message) => setApprovalError(message || "Could not reopen the job. Refresh tickets and try again."));
      }}>Reopen job to record missing parts</button>
      <RepairRefund ticket={ticket} excess={excess} busy={busy} save={save} />
    </div>}
    {!staff && ticket.jobType === "BUILD" && ticket.status === "RECEIVED" && !ticket.payments.filter((payment) => !payment.voidedAt).length && <form className="space-y-2" onSubmit={(e) => {
      e.preventDefault(); save("patch", `/repairs/${ticket.id}/bill`, { kind: "QUOTE", amount: quote, version: ticket.billingVersion }, "Build quotation approved. Record the 50% downpayment before starting work.");
    }}>
      <label className="block font-semibold">Build quotation total including labor and planned parts (₱)
        <input required type="number" min="700" step="0.01" max="9999999999.99" value={quote} disabled={busy} onChange={(e) => setQuote(e.target.value)} className={control} />
      </label>
      <button disabled={busy} className={button}>Approve build quotation</button>
    </form>}
    {!staff && ticket.status === "READY_FOR_PICKUP" && approved == null && <button type="button" className={button} disabled={busy || excess > 0} onClick={() => {
      setApprovalError("");
      save("patch", `/repairs/${ticket.id}/bill`, { kind: "FINAL", version: ticket.billingVersion }, "Final bill approved. Review the balance before release.", (status, message) => setApprovalError(message || "Could not approve the bill. Refresh tickets and try again."));
    }}>Approve final bill</button>}
    {approvalError && <p role="alert" className="text-[#F6A59F]">{approvalError}</p>}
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
    {!!ticket.payments.length && <ul className="space-y-3 text-sm">{ticket.payments.map((p) => <li key={p.id} className="rounded-card border border-gray-700 p-3">
      <p>Payment #{p.id} · {money.format(p.amount)} · {p.method === "GCASH" ? "GCash" : "Cash"} {p.reference && `· ${p.reference}`} · {new Date(p.createdAt).toLocaleString("en-PH", { timeZone: "Asia/Manila" })}</p>
      {p.voidedAt && <p className="mt-2 text-[#F6A59F]">Voided · {p.voidReason} · {p.voidedBy} · {new Date(p.voidedAt).toLocaleString("en-PH")}</p>}
      {!staff && !p.voidedAt && ticket.status !== "PICKED_UP" && <CorrectionForm label={`Correct payment #${p.id}`} disabled={busy}
        conditions="This is an incorrect payment entry, not money being refunded. Any actual customer money received remains recorded separately."
        onConfirm={async (body) => {
          let error;
          if (!await save("patch", `/repairs/${ticket.id}/payments/${p.id}/void`, { ...body, version: ticket.billingVersion }, "Incorrect payment voided. Record the correct payment before release.", (status, message) => { error = message; })) throw new Error(error || "Could not confirm the correction.");
        }} />}
    </li>)}</ul>}
    {!staff && !!ticket.partSales?.length && <details className="rounded-card border border-gray-700 p-3">
      <summary className="cursor-pointer py-1 font-semibold text-amber">Repair parts entry history and corrections</summary>
      {ticket.partSales.map((sale) => <div key={sale.id} className="mt-3 space-y-2 border-t border-gray-700 pt-3 text-sm">
        <p className="font-semibold">SALE-{String(sale.id).padStart(4, "0")}</p>
        {sale.items.map((item) => <p key={item.id}>{item.quantity} × {item.name} · {money.format(Number(item.price) * item.quantity)}</p>)}
        {sale.voidedAt ? <p className="text-[#F6A59F]">Voided · {sale.voidReason} · {sale.voidedBy}</p>
          : ticket.approvedTotal == null && ["IN_REPAIR", "READY_FOR_PICKUP"].includes(ticket.status) && <CorrectionForm label="Correct this parts entry" disabled={busy}
            conditions="These parts were not used, or have been removed and returned in sellable condition. All units on this entry will go back into shop stock."
            onConfirm={async (body) => {
              let error;
              if (!await save("patch", `/repairs/${ticket.id}/parts/${sale.id}/void`, body, "Parts entry corrected. Review the bill again.", (status, message) => { error = message; })) throw new Error(error || "Could not confirm the parts correction.");
            }} />}
      </div>)}
    </details>}
    {!!ticket.refunds?.length && <ul className="space-y-2 text-sm">{ticket.refunds.map((refund) => <li key={refund.id}>Refund #{refund.id} · {money.format(refund.amount)} · {refund.method === "GCASH" ? "GCash" : "Cash"} {refund.reference && `· ${refund.reference}`} · {refund.reason} · {new Date(refund.createdAt).toLocaleString("en-PH", { timeZone: "Asia/Manila" })}</li>)}</ul>}
  </section>;
}
