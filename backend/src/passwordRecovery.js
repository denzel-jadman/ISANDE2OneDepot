import { createHash, randomBytes } from "node:crypto";
import { db } from "./db.js";
import { integer, problem } from "./inventory.js";
import { passwordHashFor } from "./repairAccounts.js";

const fields = { id: true, name: true, email: true, role: true, active: true };
export async function recoveryAccounts(_req, res) {
  res.json(await db.repairAccount.findMany({ select: fields, orderBy: [{ name: "asc" }, { id: "asc" }] }));
}
export async function issuePasswordReset(req, res) {
  const id = integer(req.body?.accountId, "Account", 1);
  if (req.body?.identityChecked !== true) throw problem(400, "Check the account holder’s identity before creating a reset link.");
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
  const account = await db.$transaction(async (tx) => {
    const locked = await tx.repairAccount.updateMany({ where: { id, active: true }, data: { sessionVersion: { increment: 0 } } });
    if (!locked.count) throw problem(409, "Choose an active account. Disabled accounts cannot reset their password.");
    await tx.passwordReset.updateMany({ where: { accountId: id, usedAt: null }, data: { usedAt: new Date() } });
    await tx.passwordReset.create({ data: { accountId: id, tokenHash: createHash("sha256").update(token).digest("hex"), expiresAt, requestedBy: process.env.INVENTORY_OWNER_EMAIL } });
    return tx.repairAccount.findUniqueOrThrow({ where: { id }, select: fields });
  });
  res.set("Cache-Control", "no-store").json({ token, expiresAt, account });
}
export async function resetPassword(req, res) {
  const { token, password, confirmPassword } = req.body ?? {};
  if (typeof token !== "string" || !/^[0-9a-f]{64}$/.test(token)) throw problem(400, "This reset link is invalid. Ask the owner for a new link.");
  if (password !== confirmPassword) throw problem(400, "Enter the same new password in both fields.");
  const reset = await db.passwordReset.findUnique({ where: { tokenHash: createHash("sha256").update(token).digest("hex") } });
  if (!reset || reset.usedAt || reset.expiresAt <= new Date()) throw problem(400, "This reset link has expired or was already used. Ask the owner for a new link.");
  const passwordHash = await passwordHashFor(password);
  await db.$transaction(async (tx) => {
    const locked = await tx.repairAccount.updateMany({ where: { id: reset.accountId, active: true }, data: { sessionVersion: { increment: 0 } } });
    if (!locked.count) throw problem(400, "This account is disabled. Contact the owner.");
    const consumed = await tx.passwordReset.updateMany({ where: { id: reset.id, usedAt: null, expiresAt: { gt: new Date() } }, data: { usedAt: new Date() } });
    if (!consumed.count) throw problem(400, "This reset link has expired or was already used. Ask the owner for a new link.");
    await tx.repairAccount.update({ where: { id: reset.accountId }, data: { passwordHash, sessionVersion: { increment: 1 } } });
    await tx.passwordReset.updateMany({ where: { accountId: reset.accountId, usedAt: null }, data: { usedAt: new Date() } });
  });
  res.clearCookie("onedepot_repair_account", { httpOnly: true, sameSite: "strict", path: "/api/inventory" });
  res.set("Cache-Control", "no-store").sendStatus(204);
}
