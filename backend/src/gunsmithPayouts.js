import { createHash } from "node:crypto";
import { db } from "./db.js";
import { integer, optionalText, problem } from "./inventory.js";
import { cents, paid } from "./repairBillRules.js";
import { lockTicket } from "./repairBilling.js";

const include = { gunsmith: { select: { id: true, name: true, email: true } }, items: { orderBy: { ticketId: "asc" } } };
export function payoutEligible(ticket) {
  return ["READY_FOR_PICKUP", "PICKED_UP"].includes(ticket.status) && ticket.gunsmithId != null
    && ticket.approvedTotal != null && paid(ticket) === cents(ticket.approvedTotal);
}
export async function listGunsmithPayouts(req, res) {
  const before = req.query.before == null ? undefined : integer(Number(req.query.before), "Payout", 1);
  const [jobs, history] = await db.$transaction([
    db.repairTicket.findMany({ where: { payoutItem: null, gunsmithId: { not: null }, approvedTotal: { not: null }, status: { in: ["READY_FOR_PICKUP", "PICKED_UP"] } },
      include: { payments: true, refunds: true, gunsmith: { select: { id: true, name: true, email: true } } }, orderBy: { id: "asc" } }),
    db.gunsmithPayout.findMany({ where: before ? { id: { lt: before } } : {}, include, orderBy: { id: "desc" }, take: 21 }),
  ]);
  res.json({ jobs: jobs.filter(payoutEligible).map((job) => ({ id: job.id, item: job.item, customerName: job.customerName, jobType: job.jobType, gunsmith: job.gunsmith, amount: "700.00" })),
    history: history.slice(0, 20), next: history.length > 20 ? history[19].id : null });
}
export async function recordGunsmithPayout(req, res) {
  const { requestId, method } = req.body ?? {};
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(requestId ?? "")) throw problem(400, "The payout reference is missing. Refresh and try again.");
  const gunsmithId = integer(req.body.gunsmithId, "Gunsmith", 1);
  if (!["CASH", "GCASH"].includes(method)) throw problem(400, "Choose Cash or GCash.");
  if (req.body.confirmedPaid !== true) throw problem(400, "Confirm that the gunsmith has actually received this payment.");
  const reference = optionalText(req.body.reference, "GCash payout reference", 120);
  if (method === "GCASH" && !reference) throw problem(400, "Enter the GCash payout transaction reference.");
  if (!Array.isArray(req.body.ticketIds) || !req.body.ticketIds.length || req.body.ticketIds.length > 100) throw problem(400, "Choose between 1 and 100 jobs for this payout.");
  const ticketIds = req.body.ticketIds.map((id) => integer(id, "Repair ticket", 1)).sort((a, b) => a - b);
  if (new Set(ticketIds).size !== ticketIds.length) throw problem(400, "Choose each job only once.");
  const requestHash = createHash("sha256").update(JSON.stringify({ gunsmithId, ticketIds, method, reference })).digest("hex");
  try {
    const result = await db.$transaction(async (tx) => {
      const existing = await tx.gunsmithPayout.findUnique({ where: { requestId }, include });
      if (existing) {
        if (existing.requestHash !== requestHash) throw problem(409, "This payout reference was used for different details. Check history.");
        return existing;
      }
      const account = await tx.repairAccount.findUnique({ where: { id: gunsmithId, role: "GUNSMITH" } });
      if (!account) throw problem(400, "Choose an existing gunsmith.");
      const payout = await tx.gunsmithPayout.create({ data: { requestId, requestHash, gunsmithId, method, reference, recordedBy: process.env.INVENTORY_OWNER_EMAIL } });
      for (const ticketId of ticketIds) {
        const ticket = await lockTicket(tx, ticketId);
        const previous = await tx.gunsmithPayoutItem.findUnique({ where: { ticketId } });
        if (previous || ticket.gunsmithId !== gunsmithId || !payoutEligible(ticket)) throw problem(409, "A selected job changed or was already paid to the gunsmith. Refresh the list and check payout history.");
        await tx.gunsmithPayoutItem.create({ data: { payoutId: payout.id, ticketId, item: ticket.item, amount: "700.00" } });
      }
      return tx.gunsmithPayout.findUniqueOrThrow({ where: { id: payout.id }, include });
    }, { timeout: 15000 });
    res.json(result);
  } catch (err) {
    if (err.code === "P2002") {
      const saved = await db.gunsmithPayout.findUnique({ where: { requestId }, include });
      if (saved?.requestHash === requestHash) return res.json(saved);
      throw problem(409, "A payout was already recorded. Refresh and check payout history.");
    }
    if (err.code === "P2034") throw problem(409, "A selected job is changing. Refresh and check payout history before trying again.");
    throw err;
  }
}
