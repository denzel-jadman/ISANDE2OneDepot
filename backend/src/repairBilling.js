import { db } from "./db.js";
import { cents, pesos, paid, billTotal } from "./repairBillRules.js";
import { integer, optionalText, requiredText, problem } from "./inventory.js";

export const billingInclude = { payments: { orderBy: { id: "asc" } }, refunds: { orderBy: { id: "asc" } } };
export const ticketInclude = {
  ...billingInclude,
  customer: { select: { id: true, name: true, email: true } },
  gunsmith: { select: { id: true, name: true, email: true } },
  partSales: { include: { items: true }, orderBy: { id: "desc" } },
};

export async function lockTicket(tx, id) {
  const result = await tx.repairTicket.updateMany({ where: { id }, data: { billingVersion: { increment: 1 } } });
  if (!result.count) throw problem(404, "Repair ticket not found.");
  return tx.repairTicket.findUniqueOrThrow({ where: { id }, include: ticketInclude });
}
export async function approveRepairBill(req, res) {
  const id = integer(Number(req.params.id), "Repair ticket", 1);
  const version = integer(req.body?.version, "Bill version");
  const ticket = await db.$transaction(async (tx) => {
    const current = await lockTicket(tx, id);
    if (current.billingVersion !== version + 1) throw problem(409, "This ticket changed. Refresh tickets and review the bill again.");
    if (req.body.kind === "REOPEN") {
      if (current.status !== "READY_FOR_PICKUP" || current.approvedTotal != null) throw problem(409, "Only work awaiting final bill approval can be reopened.");
      await tx.repairTicket.update({ where: { id }, data: { status: "IN_REPAIR" } });
    } else if (req.body.kind === "QUOTE") {
      if (current.jobType !== "BUILD" || current.status !== "RECEIVED" || current.payments.filter((payment) => !payment.voidedAt).length) throw problem(409, "Only an unpaid build awaiting work can have its quotation changed.");
      const quote = cents(req.body.amount);
      if (quote < cents(current.serviceFee)) throw problem(400, "The build quotation must include the ₱700 labor charge.");
      await tx.repairTicket.update({ where: { id }, data: { quoteTotal: pesos(quote) } });
    } else if (req.body.kind === "FINAL") {
      if (current.status !== "READY_FOR_PICKUP") throw problem(409, "Finish the work before approving the final bill.");
      const total = billTotal(current);
      if (paid(current) > total) throw problem(409, "Payments exceed the final bill. Resolve the difference before approval.");
      await tx.repairTicket.update({ where: { id }, data: { approvedTotal: pesos(total), billApprovedAt: new Date() } });
    } else throw problem(400, "Choose quotation, final bill approval, or reopen work.");
    return tx.repairTicket.findUniqueOrThrow({ where: { id }, include: ticketInclude });
  });
  res.json(ticket);
}

export async function recordRepairRefund(req, res) {
  const id = integer(Number(req.params.id), "Repair ticket", 1);
  const { requestId, method } = req.body ?? {};
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(requestId ?? "")) throw problem(400, "The refund reference is missing. Refresh tickets and try again.");
  if (!["CASH", "GCASH"].includes(method)) throw problem(400, "Choose Cash or GCash for the refund.");
  if (req.body.confirmedReturned !== true) throw problem(400, "Confirm that the excess payment has actually been returned to the customer.");
  const reference = optionalText(req.body.reference, "GCash refund reference", 120);
  if (method === "GCASH" && !reference) throw problem(400, "Enter the GCash refund transaction reference.");
  const reason = requiredText(req.body.reason, "Refund reason", 1000);
  const amount = cents(req.body.amount);
  const ticket = await db.$transaction(async (tx) => {
    const current = await lockTicket(tx, id);
    const previous = await tx.repairRefund.findUnique({ where: { requestId } });
    if (previous) {
      if (previous.ticketId !== id || previous.method !== method || previous.reference !== reference || previous.reason !== reason || cents(previous.amount) !== amount) throw problem(409, "This refund reference was already used. Check refund history.");
      return current;
    }
    const version = integer(req.body.version, "Bill version");
    if (current.billingVersion !== version + 1) throw problem(409, "The bill or payments changed. Refresh tickets before recording a refund.");
    if (current.status !== "READY_FOR_PICKUP" || current.approvedTotal != null) throw problem(409, "Excess-payment refunds are recorded after work is complete and before final bill approval.");
    const excess = paid(current) - billTotal(current);
    if (excess <= 0n || amount !== excess) throw problem(409, "Refund only the current excess above the calculated bill. Refresh tickets and check the amount.");
    await tx.repairRefund.create({ data: { ticketId: id, requestId, method, reference, reason, amount: pesos(amount), recordedBy: req.inventoryAccount.email ?? process.env.INVENTORY_OWNER_EMAIL } });
    return tx.repairTicket.findUniqueOrThrow({ where: { id }, include: ticketInclude });
  });
  res.json(ticket);
}

export async function recordRepairPayment(req, res) {
  const id = integer(Number(req.params.id), "Repair ticket", 1);
  const { requestId, method } = req.body ?? {};
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(requestId ?? "")) throw problem(400, "The payment reference is missing. Refresh tickets and try again.");
  if (!["CASH", "GCASH"].includes(method)) throw problem(400, "Choose Cash or GCash.");
  const reference = optionalText(req.body.reference, "GCash reference", 120);
  if (method === "GCASH" && !reference) throw problem(400, "Enter the GCash transaction reference after checking the payment.");
  const ticket = await db.$transaction(async (tx) => {
    const current = await lockTicket(tx, id);
    const previous = await tx.repairPayment.findUnique({ where: { requestId } });
    if (previous) {
      if (previous.ticketId !== id || previous.method !== method || previous.reference !== reference) throw problem(409, "This payment reference was already used. Check payment history.");
      return current;
    }
    const version = integer(req.body.version, "Bill version");
    if (current.billingVersion !== version + 1) throw problem(409, "The bill or payments changed. Refresh tickets before recording payment.");
    if (current.status === "PICKED_UP") throw problem(409, "This unit has already been released.");
    let amount;
    if (current.approvedTotal != null) {
      amount = cents(current.approvedTotal) - paid(current);
    } else {
      if (current.jobType !== "BUILD" || current.status !== "RECEIVED" || current.quoteTotal == null || current.payments.filter((payment) => !payment.voidedAt).length) throw problem(409, "The owner must approve the final bill before payment. Builds may pay a 50% deposit against an approved quotation.");
      amount = (cents(current.quoteTotal) + 1n) / 2n;
    }
    if (amount <= 0n) throw problem(409, "This bill is already fully paid. Refresh tickets.");
    await tx.repairPayment.create({ data: { ticketId: id, requestId, method, reference, amount: pesos(amount), recordedBy: req.inventoryAccount.email ?? process.env.INVENTORY_OWNER_EMAIL } });
    return tx.repairTicket.findUniqueOrThrow({ where: { id }, include: ticketInclude });
  });
  res.json(ticket);
}
