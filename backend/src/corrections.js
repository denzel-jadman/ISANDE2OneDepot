import { db } from "./db.js";
import { integer, problem, requiredText } from "./inventory.js";
import { lockTicket, ticketInclude } from "./repairBilling.js";
import { cents, paid } from "./repairBillRules.js";

function correction(req) {
  if (req.body?.confirmed !== true) throw problem(400, "Confirm the correction conditions before voiding this entry.");
  return { reason: requiredText(req.body.reason, "Correction reason", 900), by: process.env.INVENTORY_OWNER_EMAIL };
}
export async function voidSale(req, res) {
  const id = integer(Number(req.params.id), "Sale", 1);
  const ticketId = req.params.ticketId === undefined ? null : integer(Number(req.params.ticketId), "Repair ticket", 1);
  const { reason, by } = correction(req);
  const result = await db.$transaction(async (tx) => {
    const sale = await tx.walkInSale.findUnique({ where: { id }, include: { items: { orderBy: { productId: "asc" } } } });
    if (!sale) throw problem(404, "Sale not found.");
    if (ticketId && sale.repairTicketId !== ticketId) throw problem(404, "Parts entry not found on this ticket.");
    if (sale.voidedAt) {
      if (sale.voidReason !== reason) throw problem(409, "This entry was already voided. Check its correction history.");
      return sale;
    }
    if (sale.repairTicketId) {
      const ticket = await lockTicket(tx, sale.repairTicketId);
      if (!["IN_REPAIR", "READY_FOR_PICKUP"].includes(ticket.status) || ticket.approvedTotal != null) throw problem(409, "Repair parts can be corrected only before final bill approval and release.");
    }
    const claimed = await tx.walkInSale.updateMany({ where: { id, voidedAt: null }, data: { voidedAt: new Date(), voidReason: reason, voidedBy: by } });
    if (!claimed.count) {
      const previous = await tx.walkInSale.findUniqueOrThrow({ where: { id }, include: { items: true } });
      if (previous.voidReason !== reason) throw problem(409, "This entry was already voided. Refresh its history.");
      return previous;
    }
    for (const item of sale.items) {
      const restored = await tx.product.updateMany({ where: { id: item.productId, quantity: { lte: 2147483647 - item.quantity } }, data: { quantity: { increment: item.quantity }, version: { increment: 1 } } });
      if (!restored.count) throw problem(409, "The returned units exceed the supported stock count. Contact the owner.");
      const product = await tx.product.findUniqueOrThrow({ where: { id: item.productId }, select: { quantity: true } });
      await tx.stockMovement.create({ data: { productId: item.productId, kind: "SALE_VOID", delta: item.quantity, quantityAfter: product.quantity, note: `Void SALE-${id}: ${reason}` } });
    }
    return tx.walkInSale.findUniqueOrThrow({ where: { id }, include: { items: true } });
  }, { timeout: 15000 });
  res.json(ticketId ? await db.repairTicket.findUniqueOrThrow({ where: { id: ticketId }, include: ticketInclude }) : { ...result, reference: `SALE-${String(id).padStart(4, "0")}` });
}

export async function voidRepairPayment(req, res) {
  const id = integer(Number(req.params.id), "Repair ticket", 1);
  const paymentId = integer(Number(req.params.paymentId), "Payment", 1);
  const { reason, by } = correction(req);
  const ticket = await db.$transaction(async (tx) => {
    const current = await lockTicket(tx, id);
    const payment = current.payments.find((entry) => entry.id === paymentId);
    if (!payment) throw problem(404, "Payment not found on this ticket.");
    if (payment.voidedAt) {
      if (payment.voidReason !== reason) throw problem(409, "This payment was already voided. Check its history.");
      return current;
    }
    const version = integer(req.body.version, "Bill version");
    if (current.billingVersion !== version + 1) throw problem(409, "The bill or payments changed. Refresh tickets and review the correction.");
    if (await tx.gunsmithPayoutItem.findUnique({ where: { ticketId: id } })) throw problem(409, "The gunsmith payout is already recorded. This payment cannot be voided through the correction form.");
    if (current.status === "PICKED_UP") throw problem(409, "Payments on released units cannot be voided through this correction form.");
    if (paid(current) - cents(payment.amount) < 0n) throw problem(409, "This payment has money refunded against it. Resolve the refund record before correcting the payment.");
    await tx.repairPayment.update({ where: { id: paymentId }, data: { voidedAt: new Date(), voidReason: reason, voidedBy: by } });
    return tx.repairTicket.findUniqueOrThrow({ where: { id }, include: ticketInclude });
  });
  res.json(ticket);
}
