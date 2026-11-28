import { problem } from "./inventory.js";

export function cents(value) {
  const text = String(value ?? "");
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(text)) throw problem(400, "Enter a valid peso amount with up to two decimal places.");
  const [whole, fraction = ""] = text.split(".");
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
}
export function pesos(value) {
  if (value < 0n || value > 999999999999n) throw problem(400, "The bill exceeds the supported amount.");
  return `${value / 100n}.${String(value % 100n).padStart(2, "0")}`;
}
export function paid(ticket) {
  return ticket.payments.filter((payment) => !payment.voidedAt).reduce((sum, p) => sum + cents(p.amount), 0n)
    - (ticket.refunds ?? []).reduce((sum, refund) => sum + cents(refund.amount), 0n);
}
export function billTotal(ticket) {
  return ticket.partSales.filter((sale) => !sale.voidedAt).reduce((sum, sale) => sum + sale.items.reduce((amount, item) => amount + cents(item.price) * BigInt(item.quantity), 0n), cents(ticket.serviceFee));
}
export function requireBuildDeposit(ticket) {
  if (ticket.jobType === "BUILD" && (ticket.quoteTotal == null || paid(ticket) < (cents(ticket.quoteTotal) + 1n) / 2n)) {
    throw problem(409, "The owner must approve a build quotation and record its 50% downpayment before work starts.");
  }
}
export function requirePaidBill(ticket) {
  if (ticket.approvedTotal == null || paid(ticket) !== cents(ticket.approvedTotal)) {
    throw problem(409, "The owner must approve the final bill and full payment must be recorded before release.");
  }
}
