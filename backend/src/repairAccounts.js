import { createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { db } from "./db.js";
import { problem, requiredText } from "./inventory.js";

const derive = promisify(scrypt);
const cookie = "onedepot_repair_account";
const options = { httpOnly: true, sameSite: "strict", path: "/api/inventory" };
const lifetime = 8 * 60 * 60 * 1000;
const fields = { id: true, name: true, email: true, role: true };

function signature(value) {
  return createHmac("sha256", process.env.INVENTORY_SESSION_SECRET).update("repair:" + value).digest();
}

async function accountFrom(req) {
  const entry = req.headers.cookie?.split(";").map((value) => value.trim()).find((value) => value.startsWith(cookie + "="));
  const [id, expires, digest, extra] = entry?.slice(cookie.length + 1).split(".") ?? [];
  if (extra !== undefined || !/^\d{1,10}$/.test(id ?? "") || Number(id) > 2147483647
    || !/^\d{13}$/.test(expires ?? "") || Number(expires) <= Date.now()
    || !/^[0-9a-f]{64}$/.test(digest ?? "")
    || !timingSafeEqual(Buffer.from(digest, "hex"), signature(`${id}.${expires}`))) return null;
  return db.repairAccount.findUnique({ where: { id: Number(id) }, select: fields });
}

export function requireRepairRole(role) {
  return async (req, _res, next) => {
    const account = await accountFrom(req);
    if (!account) throw problem(401, "Sign in to view your repairs.");
    if (account.role !== role) throw problem(403, "This page is for a different account type.");
    req.repairAccount = account;
    next();
  };
}

export async function getRepairSession(req, res) {
  res.json({ account: await accountFrom(req) });
}

export async function startRepairSession(req, res) {
  const { email, password } = req.body ?? {};
  const valid = typeof email === "string" && email.length <= 254 && typeof password === "string" && password.length <= 128;
  const account = valid ? await db.repairAccount.findUnique({ where: { email: email.trim().toLowerCase() } }) : null;
  if (valid) {
    const [salt, stored] = account?.passwordHash.split(":") ?? ["0".repeat(32), "0".repeat(64)];
    const calculated = await derive(password, salt, 32);
    if (account && timingSafeEqual(Buffer.from(stored, "hex"), calculated)) {
      const value = `${account.id}.${Date.now() + lifetime}`;
      res.cookie(cookie, `${value}.${signature(value).toString("hex")}`, { ...options, maxAge: lifetime });
      const { id, name, role } = account;
      return res.json({ account: { id, name, email: account.email, role } });
    }
  }
  throw problem(401, "Check your email and password and try again.");
}

export function endRepairSession(_req, res) {
  res.clearCookie(cookie, options).sendStatus(204);
}

export async function listRepairAccounts(_req, res) {
  res.json(await db.repairAccount.findMany({ select: fields, orderBy: [{ name: "asc" }, { id: "asc" }] }));
}

export async function createRepairAccount(req, res) {
  const { name, email, password, role } = req.body ?? {};
  const normalizedEmail = requiredText(email, "Email address", 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
    || normalizedEmail === process.env.INVENTORY_OWNER_EMAIL.toLowerCase()) {
    throw problem(400, "Enter a valid email address different from the owner’s email.");
  }
  if (role !== "CUSTOMER" && role !== "GUNSMITH") throw problem(400, "Choose Customer or Gunsmith.");
  if (typeof password !== "string" || password.length < 12 || password.length > 128) {
    throw problem(400, "Enter a password of 12 to 128 characters.");
  }
  const salt = randomBytes(16).toString("hex");
  const passwordHash = salt + ":" + (await derive(password, salt, 32)).toString("hex");
  try {
    const account = await db.repairAccount.create({
      data: { name: requiredText(name, "Name", 160), email: normalizedEmail, role, passwordHash },
      select: fields,
    });
    res.status(201).json(account);
  } catch (error) {
    if (error.code === "P2002") throw problem(409, "This email already has a repair account.");
    throw error;
  }
}
