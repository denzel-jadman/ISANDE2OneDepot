import { db } from "./db.js";
import { integer, optionalText, problem, requiredText } from "./inventory.js";

import { lockTicket, ticketInclude } from "./repairBilling.js";
import { requireBuildDeposit, requirePaidBill } from "./repairBillRules.js";

const keyPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const nextStatus = new Map([
  ["RECEIVED", "IN_REPAIR"],
  ["IN_REPAIR", "READY_FOR_PICKUP"],
  ["READY_FOR_PICKUP", "PICKED_UP"],
]);
const publicFields = { id: true, item: true, status: true, updatedAt: true, jobType: true, serviceFee: true, quoteTotal: true, approvedTotal: true, payments: { select: { id: true, amount: true, method: true, createdAt: true, voidedAt: true } }, refunds: { select: { id: true, amount: true, method: true, createdAt: true } } };
const partSales = { select: { id: true, voidedAt: true, voidReason: true, items: { select: { id: true, name: true, quantity: true, price: true } } }, orderBy: { id: "desc" } };
const technicianFields = { ...publicFields, issue: true, diagnosis: true, workDone: true, partSales };
const accountSummary = { id: true, name: true, email: true };
const accountDetails = ticketInclude;

export async function repairStatus(req, res) {
  const trackingKey = req.get("X-Repair-Key");
  if (!keyPattern.test(trackingKey ?? "")) throw problem(404, "Repair link is invalid.");
  const ticket = await db.repairTicket.findUnique({ where: { trackingKey, customerId: null }, select: publicFields });
  if (!ticket) throw problem(404, "Repair ticket not found. Ask the shop for your private link.");
  res.json(ticket);
}

export async function listRepairTickets(_req, res) {
  res.json(await db.repairTicket.findMany({ orderBy: { id: "desc" }, include: accountDetails }));
}

export async function createRepairTicket(req, res) {
  const { trackingKey, customerName, item, issue } = req.body ?? {};
  if (typeof trackingKey !== "string" || !keyPattern.test(trackingKey)) {
    throw problem(400, "Could not generate a repair link. Reload the page and try again.");
  }
  const customerId = req.body.customerId == null ? null : integer(req.body.customerId, "Customer account", 1);
  const gunsmithId = req.body.gunsmithId == null ? null : integer(req.body.gunsmithId, "Gunsmith account", 1);
  if (req.inventoryAccount?.role === "STAFF" && gunsmithId) throw problem(403, "The owner assigns a gunsmith after intake.");
  const [customer, gunsmith] = await Promise.all([
    customerId && db.repairAccount.findUnique({ where: { id: customerId, role: "CUSTOMER" }, select: accountSummary }),
    gunsmithId && db.repairAccount.findUnique({ where: { id: gunsmithId, role: "GUNSMITH" }, select: accountSummary }),
  ]);
  if (customerId && !customer) throw problem(400, "Choose an existing customer account.");
  if (gunsmithId && !gunsmith) throw problem(400, "Choose an existing gunsmith account.");
  const jobType = req.body.jobType ?? "REPAIR";
  if (!["REPAIR", "UPGRADE", "BUILD"].includes(jobType)) throw problem(400, "Choose Repair, Upgrade, or Build.");
  const data = {
    jobType,
    trackingKey,
    customerName: customer?.name ?? requiredText(customerName, "Customer name", 160),
    item: requiredText(item, "Item", 160),
    issue: requiredText(issue, "Reported issue", 1000),
    customerId,
    gunsmithId,
  };
  try {
    const ticket = await db.repairTicket.create({ data, include: accountDetails });
    res.status(201).json(ticket);
  } catch (error) {
    if (error.code !== "P2002") throw error;
    const previous = await db.repairTicket.findUnique({ where: { trackingKey }, include: accountDetails });
    if (!previous || Object.entries(data).some(([key, value]) => previous[key] !== value)) {
      throw problem(409, "This link is already used. Refresh the list to check the original repair ticket.");
    }
    res.json(previous);
  }
}

export async function advanceRepairTicket(req, res) {
  const id = integer(Number(req.params.id), "Repair ticket", 1);
  const status = req.body?.status;
  const next = nextStatus.get(status);
  if (!next) throw problem(400, "Select a repair that is still open.");
  if (req.inventoryAccount?.role === "STAFF" && status !== "READY_FOR_PICKUP") throw problem(403, "Sales staff may release fully paid units; the owner or assigned gunsmith updates work progress.");
  const ticket = await db.$transaction(async (tx) => {
    const current = await lockTicket(tx, id);
    if (current.status === next) return current;
    if (current.status !== status) throw problem(409, "The repair status changed. Refresh tickets.");
    if (status === "RECEIVED") requireBuildDeposit(current);
    if (next === "PICKED_UP") requirePaidBill(current);
    return tx.repairTicket.update({ where: { id }, data: { status: next }, include: accountDetails });
  });
  res.json(ticket);
}

export async function myRepairTickets(req, res) {
  res.json(await db.repairTicket.findMany({
    where: { customerId: req.repairAccount.id }, select: publicFields, orderBy: { id: "desc" },
  }));
}

export async function assignedRepairTickets(req, res) {
  res.json(await db.repairTicket.findMany({
    where: { gunsmithId: req.repairAccount.id }, select: technicianFields, orderBy: { id: "desc" },
  }));
}

export async function updateAssignedRepair(req, res) {
  const id = integer(Number(req.params.id), "Repair ticket", 1);
  const { status, diagnosis, workDone } = req.body ?? {};
  const next = nextStatus.get(status);
  if (status !== "RECEIVED" && status !== "IN_REPAIR") throw problem(400, "The owner records pickup.");
  const where = { id, gunsmithId: req.repairAccount.id };
  const notes = {
    diagnosis: optionalText(diagnosis, "Diagnosis", 1000),
    workDone: optionalText(workDone, "Work performed", 1000),
  };
  const ticket = await db.$transaction(async (tx) => {
    const current = await lockTicket(tx, id);
    if (current.gunsmithId !== req.repairAccount.id) throw problem(404, "Assigned repair ticket not found.");
    if (current.status === next && current.diagnosis === notes.diagnosis && current.workDone === notes.workDone) {
      return tx.repairTicket.findUniqueOrThrow({ where, select: technicianFields });
    }
    if (current.status !== status) throw problem(409, "The repair status changed. Refresh repairs.");
    if (status === "RECEIVED") requireBuildDeposit(current);
    return tx.repairTicket.update({ where: { id }, data: { ...notes, status: next }, select: technicianFields });
  });
  res.json(ticket);
}

export async function assignGunsmith(req, res) {
  const id = integer(Number(req.params.id), "Repair ticket", 1);
  const gunsmithId = integer(req.body?.gunsmithId, "Gunsmith", 1);
  const account = await db.repairAccount.findUnique({ where: { id: gunsmithId, role: "GUNSMITH" }, select: { id: true } });
  if (!account) throw problem(400, "Choose an existing gunsmith account.");
  const ticket = await db.repairTicket.updateMany({
    where: { id, status: { in: ["RECEIVED", "IN_REPAIR"] } }, data: { gunsmithId },
  });
  if (!ticket.count) throw problem(409, "Only repairs still in progress can be assigned.");
  res.json(await db.repairTicket.findUniqueOrThrow({ where: { id }, include: accountDetails }));
}
