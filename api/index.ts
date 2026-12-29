import express from "express";
import type { Request, Response, NextFunction } from "express";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";
import QRCode from "qrcode";

dotenv.config();

const SESSION_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString("hex");

const DATA_DIR = process.env.VERCEL
  ? path.resolve("/tmp", "wholesaleos-data")
  : path.resolve(process.cwd(), ".data");
const USERS_DB_PATH = path.resolve(DATA_DIR, "users.json");
const TRANSACTIONS_DB_PATH = path.resolve(DATA_DIR, "transactions.json");
if (
  !USERS_DB_PATH.startsWith(DATA_DIR + path.sep) ||
  !TRANSACTIONS_DB_PATH.startsWith(DATA_DIR + path.sep)
) {
  throw new Error("Invalid database storage path configuration.");
}

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

type PlanId = "starter" | "growth" | "complete" | "enterprise";
type BillingCycle = "monthly" | "annual";
type PaymentProvider = "trial" | "stripe" | "razorpay";

interface ServerPlanSpec {
  id: PlanId;
  name: string;
  monthlyUsd: number;
  annualMonthlyUsd: number;
  monthlyInr: number;
  annualMonthlyInr: number;
}

const SERVER_PLANS: Record<PlanId, ServerPlanSpec> = {
  starter: {
    id: "starter",
    name: "Starter Sourcing",
    monthlyUsd: 97.5,
    annualMonthlyUsd: 78,
    monthlyInr: 8100,
    annualMonthlyInr: 6480,
  },
  growth: {
    id: "growth",
    name: "Growth Wholesale",
    monthlyUsd: 172.5,
    annualMonthlyUsd: 138,
    monthlyInr: 14300,
    annualMonthlyInr: 11440,
  },
  complete: {
    id: "complete",
    name: "WholesaleOS Complete",
    monthlyUsd: 247.5,
    annualMonthlyUsd: 198,
    monthlyInr: 20500,
    annualMonthlyInr: 16400,
  },
  enterprise: {
    id: "enterprise",
    name: "Enterprise Desk",
    monthlyUsd: 447.5,
    annualMonthlyUsd: 358,
    monthlyInr: 37100,
    annualMonthlyInr: 29680,
  },
};

interface PendingRazorpayOrder {
  orderId: string;
  planId: PlanId;
  billingCycle: BillingCycle;
  amountInr: number;
}

interface StoredTransaction {
  id: string;
  userId: string;
  provider: "razorpay" | "stripe" | "upi";
  orderId: string;
  paymentId: string;
  planId: PlanId;
  planName: string;
  billingCycle: BillingCycle;
  amount: number;
  currency: "INR" | "USD";
  status: "captured" | "paid" | "pending_verification" | "submitted_pending_review";
  utrNumber?: string;
  payerVpa?: string;
  createdAt: string;
}

interface UserUsageStats {
  periodKey: string;
  asinAudits: number;
  brandAudits: number;
  bulkRowsScanned: number;
}

interface PlanEntitlements {
  planId: PlanId;
  planName: string;
  isExpired: boolean;
  maxAsinAuditsPerMonth: number | null;
  maxBrandAuditsPerMonth: number | null;
  maxBulkScanRows: number;
  maxSuppliers: number | null;
  maxSeats: number | null;
  aiUnderwriting: boolean;
  performanceMatrix: boolean;
  b2bClients: boolean;
  outreachBridge: boolean;
  multiBrandMonitoring: boolean;
  allowedModules: string[];
}

const SERVER_ENTITLEMENTS: Record<PlanId, Omit<PlanEntitlements, "isExpired">> = {
  starter: {
    planId: "starter",
    planName: "Starter Sourcing",
    maxAsinAuditsPerMonth: 250,
    maxBrandAuditsPerMonth: 25,
    maxBulkScanRows: 1500,
    maxSuppliers: 50,
    maxSeats: 1,
    aiUnderwriting: false,
    performanceMatrix: false,
    b2bClients: false,
    outreachBridge: false,
    multiBrandMonitoring: false,
    allowedModules: ["orders", "inventory", "asinator", "brandcore", "scanner", "suppliers", "account"],
  },
  growth: {
    planId: "growth",
    planName: "Growth Wholesale",
    maxAsinAuditsPerMonth: 1500,
    maxBrandAuditsPerMonth: 100,
    maxBulkScanRows: 10000,
    maxSuppliers: null,
    maxSeats: 2,
    aiUnderwriting: true,
    performanceMatrix: true,
    b2bClients: true,
    outreachBridge: false,
    multiBrandMonitoring: false,
    allowedModules: [
      "orders",
      "inventory",
      "clients",
      "asinator",
      "brandcore",
      "matrix",
      "scanner",
      "suppliers",
      "account",
    ],
  },
  complete: {
    planId: "complete",
    planName: "WholesaleOS Complete",
    maxAsinAuditsPerMonth: null,
    maxBrandAuditsPerMonth: null,
    maxBulkScanRows: 25000,
    maxSuppliers: null,
    maxSeats: 5,
    aiUnderwriting: true,
    performanceMatrix: true,
    b2bClients: true,
    outreachBridge: true,
    multiBrandMonitoring: false,
    allowedModules: [
      "orders",
      "inventory",
      "clients",
      "asinator",
      "brandcore",
      "matrix",
      "scanner",
      "suppliers",
      "account",
    ],
  },
  enterprise: {
    planId: "enterprise",
    planName: "Enterprise Desk",
    maxAsinAuditsPerMonth: null,
    maxBrandAuditsPerMonth: null,
    maxBulkScanRows: 100000,
    maxSuppliers: null,
    maxSeats: null,
    aiUnderwriting: true,
    performanceMatrix: true,
    b2bClients: true,
    outreachBridge: true,
    multiBrandMonitoring: true,
    allowedModules: [
      "orders",
      "inventory",
      "clients",
      "asinator",
      "brandcore",
      "matrix",
      "scanner",
      "suppliers",
      "account",
    ],
  },
};

interface StoredUser {
  id: string;
  name: string;
  email: string;
  companyName: string;
  phone?: string;
  roleTitle?: string;
  country?: string;
  marketplace?: string;
  passwordHash: string;
  planId: PlanId;
  billingCycle: BillingCycle;
  subscriptionStatus: "trialing" | "active" | "expired";
  paymentProvider: PaymentProvider;
  trialEndsAt: string;
  createdAt: string;
  updatedAt?: string;
  usage?: UserUsageStats;
  pendingRazorpayOrderId?: string;
  pendingRazorpayOrder?: PendingRazorpayOrder;
}

interface PublicUser {
  id: string;
  name: string;
  email: string;
  companyName: string;
  phone: string;
  roleTitle: string;
  country: string;
  marketplace: string;
  planId: PlanId;
  billingCycle: BillingCycle;
  subscriptionStatus: "trialing" | "active" | "expired";
  paymentProvider: PaymentProvider;
  trialEndsAt: string;
  createdAt: string;
  updatedAt: string;
  usage: UserUsageStats;
  entitlements: PlanEntitlements;
}

interface AuthenticatedRequest extends Request {
  authUser?: StoredUser;
}

function loadUsers(): StoredUser[] {
  try {
    if (!fs.existsSync(USERS_DB_PATH)) return [];
    const raw = fs.readFileSync(USERS_DB_PATH, "utf-8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveUsers(users: StoredUser[]): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(USERS_DB_PATH, JSON.stringify(users, null, 2), "utf-8");
}

function loadTransactions(): StoredTransaction[] {
  try {
    if (!fs.existsSync(TRANSACTIONS_DB_PATH)) return [];
    const raw = fs.readFileSync(TRANSACTIONS_DB_PATH, "utf-8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveTransactions(list: StoredTransaction[]): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(TRANSACTIONS_DB_PATH, JSON.stringify(list, null, 2), "utf-8");
}

function appendTransaction(tx: StoredTransaction): void {
  const existing = loadTransactions();
  if (existing.some((item) => item.paymentId === tx.paymentId && item.provider === tx.provider)) {
    return;
  }
  existing.unshift(tx);
  saveTransactions(existing);
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuf = Buffer.from(keyHex, "hex");
  const derived = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derived.length) return false;
  return crypto.timingSafeEqual(keyBuf, derived);
}

function signSessionToken(user: StoredUser): string {
  const payload = {
    sub: user.id,
    email: user.email,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf-8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(payloadB64)
    .digest("base64url");
  return `${payloadB64}.${sig}`;
}

function verifySessionToken(token: string): { sub: string; email: string } | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  const expectedSig = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(payloadB64)
    .digest("base64url");

  const sigBuf = Buffer.from(sigB64);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const decoded = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf-8")
    );
    if (!decoded.sub || typeof decoded.exp !== "number" || decoded.exp < Date.now()) {
      return null;
    }
    return { sub: String(decoded.sub), email: String(decoded.email || "") };
  } catch {
    return null;
  }
}

function currentPeriodKey(): string {
  return new Date().toISOString().slice(0, 7);
}

function normalizeUsage(u: StoredUser): UserUsageStats {
  const periodKey = currentPeriodKey();
  if (!u.usage || u.usage.periodKey !== periodKey) {
    return { periodKey, asinAudits: 0, brandAudits: 0, bulkRowsScanned: 0 };
  }
  return {
    periodKey,
    asinAudits: Math.max(0, Number(u.usage.asinAudits) || 0),
    brandAudits: Math.max(0, Number(u.usage.brandAudits) || 0),
    bulkRowsScanned: Math.max(0, Number(u.usage.bulkRowsScanned) || 0),
  };
}

function computeEntitlements(
  planId: PlanId,
  effectiveStatus: "trialing" | "active" | "expired"
): PlanEntitlements {
  const base = SERVER_ENTITLEMENTS[planId] || SERVER_ENTITLEMENTS.starter;
  if (effectiveStatus === "expired") {
    return {
      ...base,
      isExpired: true,
      maxAsinAuditsPerMonth: 0,
      maxBrandAuditsPerMonth: 0,
      maxBulkScanRows: 0,
      maxSuppliers: 0,
      aiUnderwriting: false,
      performanceMatrix: false,
      b2bClients: false,
      outreachBridge: false,
      multiBrandMonitoring: false,
      allowedModules: ["account"],
    };
  }
  return { ...base, isExpired: false };
}

function toPublicUser(u: StoredUser): PublicUser {
  const effectiveStatus =
    u.subscriptionStatus === "trialing" &&
    new Date(u.trialEndsAt).getTime() < Date.now()
      ? "expired"
      : u.subscriptionStatus;

  return {
    id: u.id,
    name: u.name,
    email: u.email,
    companyName: u.companyName,
    phone: u.phone || "",
    roleTitle: u.roleTitle || "Wholesale Buyer",
    country: u.country || "United States",
    marketplace: u.marketplace || "Amazon US (.com)",
    planId: u.planId,
    billingCycle: u.billingCycle,
    subscriptionStatus: effectiveStatus,
    paymentProvider: u.paymentProvider,
    trialEndsAt: u.trialEndsAt,
    createdAt: u.createdAt,
    updatedAt: u.updatedAt || u.createdAt,
    usage: normalizeUsage(u),
    entitlements: computeEntitlements(u.planId, effectiveStatus),
  };
}

function incrementUserUsage(
  userId: string,
  field: "asinAudits" | "brandAudits" | "bulkRowsScanned",
  delta: number
): StoredUser | null {
  const users = loadUsers();
  const idx = users.findIndex((u) => u.id === userId);
  if (idx < 0) return null;
  const usage = normalizeUsage(users[idx]);
  usage[field] = Math.max(0, usage[field] + delta);
  users[idx] = { ...users[idx], usage, updatedAt: new Date().toISOString() };
  saveUsers(users);
  return users[idx];
}

function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization || "";
  if (!authHeader.startsWith("Bearer ")) {
    res.status(401).json({ error: "Authentication required. Please sign in." });
    return;
  }
  const token = authHeader.slice(7).trim();
  const verified = verifySessionToken(token);
  if (!verified) {
    res.status(401).json({ error: "Session expired or invalid. Please sign in again." });
    return;
  }
  const users = loadUsers();
  const user = users.find((u) => u.id === verified.sub);
  if (!user) {
    res.status(401).json({ error: "Account not found. Please sign in again." });
    return;
  }
  req.authUser = user;
  next();
}

function requireActiveEntitlement(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const user = req.authUser;
  if (!user) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }
  const pub = toPublicUser(user);
  if (pub.subscriptionStatus === "expired") {
    res.status(402).json({
      error:
        "Your 1-month free trial has ended. Upgrade via Stripe or Razorpay to continue AI underwriting.",
    });
    return;
  }
  next();
}

function resolvePlanId(raw: unknown): PlanId {
  if (
    raw === "starter" ||
    raw === "growth" ||
    raw === "complete" ||
    raw === "enterprise"
  ) {
    return raw;
  }
  return "complete";
}

function resolveBillingCycle(raw: unknown): BillingCycle {
  return raw === "annual" ? "annual" : "monthly";
}

function getAppOrigin(req: Request): string {
  if (process.env.APP_URL && /^https?:\/\//i.test(process.env.APP_URL)) {
    return process.env.APP_URL.replace(/\/+$/, "");
  }
  const proto =
    (req.headers["x-forwarded-proto"] as string) || req.protocol || "http";
  const host = (req.headers["x-forwarded-host"] as string) || req.get("host");
  return `${proto}://${host}`;
}

const app = express();
app.set("trust proxy", true);
app.use(express.json({ limit: "1mb" }));

// Normalize Vercel rewrite paths (/api/index?__path=auth/register -> /api/auth/register)
app.use((req, _res, next) => {
  const pathPart = req.url.split("?")[0];
  if (pathPart === "/api/index" || pathPart === "/index" || pathPart === "/") {
    const rawPath = req.query?.__path;
    if (typeof rawPath === "string" && rawPath.trim()) {
      const cleaned = rawPath.replace(/^\/+/, "").replace(/\.\./g, "");
      if (/^[a-zA-Z0-9/_-]+$/.test(cleaned)) {
        const params = new URLSearchParams(req.url.split("?")[1] || "");
        params.delete("__path");
        const qs = params.toString();
        req.url = `/api/${cleaned}${qs ? `?${qs}` : ""}`;
      }
    }
  }
  next();
});

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

/* ---------------- Authentication Routes ---------------- */

app.post("/api/auth/register", (req, res) => {
  const { name, email, password, companyName, planId, billingCycle } =
    req.body as Record<string, unknown>;

  const cleanName = typeof name === "string" ? name.trim() : "";
  const cleanEmail =
    typeof email === "string" ? email.trim().toLowerCase() : "";
  const cleanPassword = typeof password === "string" ? password : "";
  const cleanCompany =
    typeof companyName === "string" ? companyName.trim() : "";

  if (!cleanName || cleanName.length < 2) {
    res.status(400).json({ error: "Please enter your full name." });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    res.status(400).json({ error: "Please enter a valid work email address." });
    return;
  }
  if (cleanPassword.length < 8) {
    res
      .status(400)
      .json({ error: "Password must be at least 8 characters long." });
    return;
  }

  const users = loadUsers();
  if (users.some((u) => u.email === cleanEmail)) {
    res
      .status(409)
      .json({ error: "An account with this email already exists. Please sign in." });
    return;
  }

  const now = new Date();
  const trialEnd = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  const newUser: StoredUser = {
    id: `usr_${crypto.randomUUID()}`,
    name: cleanName,
    email: cleanEmail,
    companyName: cleanCompany || "Wholesale Buyer",
    passwordHash: hashPassword(cleanPassword),
    planId: resolvePlanId(planId),
    billingCycle: resolveBillingCycle(billingCycle),
    subscriptionStatus: "trialing",
    paymentProvider: "trial",
    trialEndsAt: trialEnd.toISOString(),
    createdAt: now.toISOString(),
  };

  users.push(newUser);
  saveUsers(users);

  const token = signSessionToken(newUser);
  res.status(201).json({ token, user: toPublicUser(newUser) });
});

app.post("/api/auth/login", (req, res) => {
  const { email, password } = req.body as Record<string, unknown>;
  const cleanEmail =
    typeof email === "string" ? email.trim().toLowerCase() : "";
  const cleanPassword = typeof password === "string" ? password : "";

  if (!cleanEmail || !cleanPassword) {
    res.status(400).json({ error: "Email and password are required." });
    return;
  }

  const users = loadUsers();
  const user = users.find((u) => u.email === cleanEmail);
  if (!user || !verifyPassword(cleanPassword, user.passwordHash)) {
    res.status(401).json({ error: "Invalid email or password." });
    return;
  }

  const token = signSessionToken(user);
  res.json({ token, user: toPublicUser(user) });
});

app.get("/api/auth/me", requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: toPublicUser(req.authUser!) });
});

app.patch("/api/auth/profile", requireAuth, (req: AuthenticatedRequest, res) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const cleanName = typeof body.name === "string" ? body.name.trim() : "";
  const cleanCompany =
    typeof body.companyName === "string" ? body.companyName.trim() : "";
  const cleanPhone = typeof body.phone === "string" ? body.phone.trim() : "";
  const cleanRole =
    typeof body.roleTitle === "string" ? body.roleTitle.trim() : "";
  const cleanCountry =
    typeof body.country === "string" ? body.country.trim() : "";
  const cleanMarketplace =
    typeof body.marketplace === "string" ? body.marketplace.trim() : "";

  if (cleanName.length < 2 || cleanName.length > 100) {
    res.status(400).json({ error: "Full name must be between 2 and 100 characters." });
    return;
  }
  if (cleanCompany.length > 120 || cleanPhone.length > 40 || cleanRole.length > 80 || cleanCountry.length > 80 || cleanMarketplace.length > 80) {
    res.status(400).json({ error: "One or more profile fields exceed allowed length." });
    return;
  }

  const users = loadUsers();
  const idx = users.findIndex((u) => u.id === req.authUser!.id);
  if (idx < 0) {
    res.status(404).json({ error: "Account not found." });
    return;
  }

  users[idx] = {
    ...users[idx],
    name: cleanName,
    companyName: cleanCompany || "Wholesale Buyer",
    phone: cleanPhone,
    roleTitle: cleanRole || "Wholesale Buyer",
    country: cleanCountry || "United States",
    marketplace: cleanMarketplace || "Amazon US (.com)",
    updatedAt: new Date().toISOString(),
  };
  saveUsers(users);
  res.json({ user: toPublicUser(users[idx]) });
});

app.post(
  "/api/auth/change-password",
  requireAuth,
  (req: AuthenticatedRequest, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const currentPassword =
      typeof body.currentPassword === "string" ? body.currentPassword : "";
    const newPassword =
      typeof body.newPassword === "string" ? body.newPassword : "";

    if (!currentPassword || !newPassword) {
      res.status(400).json({ error: "Current and new passwords are required." });
      return;
    }
    if (newPassword.length < 8 || newPassword.length > 128) {
      res
        .status(400)
        .json({ error: "New password must be between 8 and 128 characters." });
      return;
    }

    const users = loadUsers();
    const idx = users.findIndex((u) => u.id === req.authUser!.id);
    if (idx < 0) {
      res.status(404).json({ error: "Account not found." });
      return;
    }
    if (!verifyPassword(currentPassword, users[idx].passwordHash)) {
      res.status(401).json({ error: "Current password is incorrect." });
      return;
    }

    users[idx] = {
      ...users[idx],
      passwordHash: hashPassword(newPassword),
      updatedAt: new Date().toISOString(),
    };
    saveUsers(users);
    res.json({ ok: true });
  }
);

app.post(
  "/api/usage/record",
  requireAuth,
  requireActiveEntitlement,
  (req: AuthenticatedRequest, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const action = body.action;
    const rawCount = Number(body.count ?? 1);
    const count = Number.isFinite(rawCount) ? Math.max(1, Math.min(100000, Math.floor(rawCount))) : 1;

    const user = req.authUser!;
    const pub = toPublicUser(user);
    const ent = pub.entitlements;

    if (action === "bulk_scan") {
      if (count > ent.maxBulkScanRows) {
        res.status(403).json({
          error: `Your ${ent.planName} plan supports up to ${ent.maxBulkScanRows.toLocaleString()} SKUs per CSV batch.`,
          requiredPlan: count <= 10000 ? "growth" : count <= 25000 ? "complete" : "enterprise",
        });
        return;
      }
      const updated = incrementUserUsage(user.id, "bulkRowsScanned", count);
      res.json({ user: updated ? toPublicUser(updated) : pub });
      return;
    }

    if (action === "asin_audit") {
      if (ent.maxAsinAuditsPerMonth !== null && pub.usage.asinAudits + count > ent.maxAsinAuditsPerMonth) {
        res.status(403).json({
          error: `Monthly ASIN audit limit (${ent.maxAsinAuditsPerMonth}) reached on ${ent.planName}.`,
          requiredPlan: ent.planId === "starter" ? "growth" : "complete",
        });
        return;
      }
      const updated = incrementUserUsage(user.id, "asinAudits", count);
      res.json({ user: updated ? toPublicUser(updated) : pub });
      return;
    }

    res.status(400).json({ error: "Unsupported usage action." });
  }
);

/* ---------------- Billing & Payment Routes (Stripe + Razorpay) ---------------- */

app.get("/api/billing/config", (_req, res) => {
  const razorpayKeyId = process.env.RAZORPAY_KEY_ID?.trim() || null;
  const razorpaySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || null;
  const stripeSecret = process.env.STRIPE_SECRET_KEY?.trim() || null;
  const merchantUpiId = process.env.MERCHANT_UPI_ID?.trim() || null;
  const merchantUpiName = process.env.MERCHANT_UPI_NAME?.trim() || "WholesaleOS";

  res.json({
    stripeConfigured: Boolean(stripeSecret),
    razorpayConfigured: Boolean(razorpayKeyId && razorpaySecret),
    razorpayKeyId: razorpayKeyId && razorpaySecret ? razorpayKeyId : null,
    upiConfigured: Boolean(merchantUpiId),
    merchantUpiName: merchantUpiId ? merchantUpiName : null,
  });
});

app.post(
  "/api/billing/switch-trial-plan",
  requireAuth,
  (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const planId = resolvePlanId(req.body?.planId);
    const billingCycle = resolveBillingCycle(req.body?.billingCycle);

    const users = loadUsers();
    const idx = users.findIndex((u) => u.id === user.id);
    if (idx < 0) {
      res.status(404).json({ error: "User record not found." });
      return;
    }

    users[idx] = {
      ...users[idx],
      planId,
      billingCycle,
    };
    saveUsers(users);
    res.json({ user: toPublicUser(users[idx]) });
  }
);

app.post(
  "/api/billing/stripe/create-checkout",
  requireAuth,
  async (req: AuthenticatedRequest, res) => {
    const stripeKey = process.env.STRIPE_SECRET_KEY?.trim();
    if (!stripeKey) {
      res.status(503).json({
        error:
          "Stripe is not configured yet. Add STRIPE_SECRET_KEY in Settings > Secrets, or continue using your 1-month free trial.",
        missingSecret: "STRIPE_SECRET_KEY",
      });
      return;
    }

    const user = req.authUser!;
    const planId = resolvePlanId(req.body?.planId ?? user.planId);
    const billingCycle = resolveBillingCycle(
      req.body?.billingCycle ?? user.billingCycle
    );
    const plan = SERVER_PLANS[planId];

    const unitAmountCents = Math.round(
      billingCycle === "annual"
        ? plan.annualMonthlyUsd * 12 * 100
        : plan.monthlyUsd * 100
    );
    const interval = billingCycle === "annual" ? "year" : "month";
    const origin = getAppOrigin(req);

    const params = new URLSearchParams();
    params.append("mode", "subscription");
    params.append("customer_email", user.email);
    params.append(
      "success_url",
      `${origin}/?billing=stripe_success&session_id={CHECKOUT_SESSION_ID}`
    );
    params.append("cancel_url", `${origin}/?billing=cancelled`);
    params.append("line_items[0][quantity]", "1");
    params.append("line_items[0][price_data][currency]", "usd");
    params.append(
      "line_items[0][price_data][unit_amount]",
      String(unitAmountCents)
    );
    params.append(
      "line_items[0][price_data][recurring][interval]",
      interval
    );
    params.append(
      "line_items[0][price_data][product_data][name]",
      `WholesaleOS ${plan.name} (${billingCycle === "annual" ? "Annual" : "Monthly"})`
    );
    params.append("subscription_data[trial_period_days]", "30");
    params.append("metadata[userId]", user.id);
    params.append("metadata[planId]", planId);
    params.append("metadata[billingCycle]", billingCycle);

    try {
      const stripeResp = await fetch(
        "https://api.stripe.com/v1/checkout/sessions",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${stripeKey}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: params.toString(),
        }
      );
      const stripeData = (await stripeResp.json()) as {
        id?: string;
        url?: string;
        error?: { message?: string };
      };

      if (!stripeResp.ok || !stripeData.url) {
        res.status(502).json({
          error:
            stripeData.error?.message ||
            "Stripe rejected the checkout session request.",
        });
        return;
      }

      res.json({ checkoutUrl: stripeData.url, sessionId: stripeData.id });
    } catch (err) {
      res.status(500).json({
        error:
          err instanceof Error
            ? err.message
            : "Unable to connect to Stripe API.",
      });
    }
  }
);

app.post(
  "/api/billing/stripe/verify-session",
  requireAuth,
  async (req: AuthenticatedRequest, res) => {
    const stripeKey = process.env.STRIPE_SECRET_KEY?.trim();
    if (!stripeKey) {
      res.status(503).json({ error: "STRIPE_SECRET_KEY is not configured." });
      return;
    }

    const sessionId =
      typeof req.body?.sessionId === "string" ? req.body.sessionId.trim() : "";
    if (!sessionId || !sessionId.startsWith("cs_")) {
      res.status(400).json({ error: "Valid Stripe session ID is required." });
      return;
    }

    try {
      const resp = await fetch(
        `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(
          sessionId
        )}`,
        {
          headers: { Authorization: `Bearer ${stripeKey}` },
        }
      );
      const session = (await resp.json()) as {
        status?: string;
        payment_status?: string;
        metadata?: {
          userId?: string;
          planId?: string;
          billingCycle?: string;
        };
        error?: { message?: string };
      };

      if (!resp.ok) {
        res.status(400).json({
          error: session.error?.message || "Unable to verify Stripe session.",
        });
        return;
      }

      const user = req.authUser!;
      if (session.metadata?.userId !== user.id) {
        res.status(403).json({ error: "Session does not belong to this user." });
        return;
      }

      if (session.status !== "complete") {
        res.status(400).json({ error: "Stripe checkout is not completed yet." });
        return;
      }

      const users = loadUsers();
      const idx = users.findIndex((u) => u.id === user.id);
      if (idx < 0) {
        res.status(404).json({ error: "User record not found." });
        return;
      }

      const verifiedPlanId = resolvePlanId(session.metadata?.planId);
      const verifiedCycle = resolveBillingCycle(session.metadata?.billingCycle);
      const verifiedPlan = SERVER_PLANS[verifiedPlanId];
      const verifiedAmountUsd =
        verifiedCycle === "annual"
          ? verifiedPlan.annualMonthlyUsd * 12
          : verifiedPlan.monthlyUsd;

      users[idx] = {
        ...users[idx],
        planId: verifiedPlanId,
        billingCycle: verifiedCycle,
        subscriptionStatus:
          session.payment_status === "paid" ? "active" : "trialing",
        paymentProvider: "stripe",
      };
      saveUsers(users);
      if (session.payment_status === "paid") {
        appendTransaction({
          id: `tx_${crypto.randomUUID()}`,
          userId: user.id,
          provider: "stripe",
          orderId: sessionId,
          paymentId: sessionId,
          planId: verifiedPlanId,
          planName: verifiedPlan.name,
          billingCycle: verifiedCycle,
          amount: verifiedAmountUsd,
          currency: "USD",
          status: "paid",
          createdAt: new Date().toISOString(),
        });
      }
      res.json({ user: toPublicUser(users[idx]) });
    } catch (err) {
      res.status(500).json({
        error:
          err instanceof Error
            ? err.message
            : "Failed to verify Stripe checkout.",
      });
    }
  }
);

app.post(
  "/api/billing/razorpay/create-order",
  requireAuth,
  async (req: AuthenticatedRequest, res) => {
    const keyId = process.env.RAZORPAY_KEY_ID?.trim();
    const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
    if (!keyId || !keySecret) {
      res.status(503).json({
        error:
          "Razorpay is not configured yet. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Settings > Secrets, or continue with your 1-month free trial.",
        missingSecret: "RAZORPAY_KEY_ID",
      });
      return;
    }

    const user = req.authUser!;
    const planId = resolvePlanId(req.body?.planId ?? user.planId);
    const billingCycle = resolveBillingCycle(
      req.body?.billingCycle ?? user.billingCycle
    );
    const plan = SERVER_PLANS[planId];

    const amountInr =
      billingCycle === "annual" ? plan.annualMonthlyInr * 12 : plan.monthlyInr;
    const amountPaise = amountInr * 100;

    try {
      const authBasic = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
      const rzpResp = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: {
          Authorization: `Basic ${authBasic}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: amountPaise,
          currency: "INR",
          receipt: `wos_${user.id.slice(0, 10)}_${Date.now()}`,
          notes: {
            userId: user.id,
            planId,
            billingCycle,
          },
        }),
      });

      const orderData = (await rzpResp.json()) as {
        id?: string;
        amount?: number;
        currency?: string;
        error?: { description?: string };
      };

      if (!rzpResp.ok || !orderData.id) {
        res.status(502).json({
          error:
            orderData.error?.description ||
            "Razorpay rejected the order creation request.",
        });
        return;
      }

      const users = loadUsers();
      const idx = users.findIndex((u) => u.id === user.id);
      if (idx >= 0) {
        users[idx].pendingRazorpayOrderId = orderData.id;
        users[idx].pendingRazorpayOrder = {
          orderId: orderData.id,
          planId,
          billingCycle,
          amountInr,
        };
        saveUsers(users);
      }

      res.json({
        orderId: orderData.id,
        amount: orderData.amount,
        amountInr,
        currency: orderData.currency || "INR",
        keyId,
        planId,
        billingCycle,
        planName: `WholesaleOS ${plan.name}`,
        userEmail: user.email,
        userName: user.name,
      });
    } catch (err) {
      res.status(500).json({
        error:
          err instanceof Error
            ? err.message
            : "Unable to connect to Razorpay API.",
      });
    }
  }
);

app.post(
  "/api/billing/razorpay/verify",
  requireAuth,
  (req: AuthenticatedRequest, res) => {
    const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
    if (!keySecret) {
      res.status(503).json({ error: "RAZORPAY_KEY_SECRET is not configured." });
      return;
    }

    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    } = req.body as Record<string, unknown>;

    const orderId =
      typeof razorpay_order_id === "string" ? razorpay_order_id.trim() : "";
    const paymentId =
      typeof razorpay_payment_id === "string" ? razorpay_payment_id.trim() : "";
    const signature =
      typeof razorpay_signature === "string" ? razorpay_signature.trim() : "";

    if (!orderId || !paymentId || !signature) {
      res.status(400).json({ error: "Missing Razorpay payment signature fields." });
      return;
    }

    const user = req.authUser!;
    const pendingOrder = user.pendingRazorpayOrder;
    const expectedOrderId = pendingOrder?.orderId || user.pendingRazorpayOrderId;
    if (!expectedOrderId || expectedOrderId !== orderId) {
      res.status(403).json({ error: "Razorpay order mismatch for this account." });
      return;
    }

    const expectedSig = crypto
      .createHmac("sha256", keySecret)
      .update(`${orderId}|${paymentId}`)
      .digest("hex");

    const sigBuf = Buffer.from(signature, "utf-8");
    const expectedBuf = Buffer.from(expectedSig, "utf-8");
    if (
      sigBuf.length !== expectedBuf.length ||
      !crypto.timingSafeEqual(sigBuf, expectedBuf)
    ) {
      res.status(400).json({ error: "Razorpay payment signature verification failed." });
      return;
    }

    const users = loadUsers();
    const idx = users.findIndex((u) => u.id === user.id);
    if (idx < 0) {
      res.status(404).json({ error: "User record not found." });
      return;
    }

    const verifiedPlanId = pendingOrder?.planId ?? users[idx].planId;
    const verifiedCycle = pendingOrder?.billingCycle ?? users[idx].billingCycle;
    const verifiedPlan = SERVER_PLANS[verifiedPlanId];
    const verifiedAmountInr =
      pendingOrder?.amountInr ??
      (verifiedCycle === "annual"
        ? verifiedPlan.annualMonthlyInr * 12
        : verifiedPlan.monthlyInr);

    users[idx] = {
      ...users[idx],
      planId: verifiedPlanId,
      billingCycle: verifiedCycle,
      subscriptionStatus: "active",
      paymentProvider: "razorpay",
      pendingRazorpayOrderId: undefined,
      pendingRazorpayOrder: undefined,
    };
    saveUsers(users);

    const transaction: StoredTransaction = {
      id: `tx_${crypto.randomUUID()}`,
      userId: user.id,
      provider: "razorpay",
      orderId,
      paymentId,
      planId: verifiedPlanId,
      planName: verifiedPlan.name,
      billingCycle: verifiedCycle,
      amount: verifiedAmountInr,
      currency: "INR",
      status: "captured",
      createdAt: new Date().toISOString(),
    };
    appendTransaction(transaction);

    res.json({ user: toPublicUser(users[idx]), transaction });
  }
);

const VPA_REGEX = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/;

app.post(
  "/api/billing/upi/create-intent",
  requireAuth,
  async (req: AuthenticatedRequest, res) => {
    const merchantUpiId = process.env.MERCHANT_UPI_ID?.trim() || "";
    const merchantUpiName =
      process.env.MERCHANT_UPI_NAME?.trim() || "WholesaleOS";

    if (!merchantUpiId || !VPA_REGEX.test(merchantUpiId)) {
      res.status(503).json({
        error:
          "Direct UPI QR is not configured yet. Add MERCHANT_UPI_ID (and optional MERCHANT_UPI_NAME) in Settings > Secrets, or pay via Razorpay UPI once Razorpay keys are added.",
        missingSecret: "MERCHANT_UPI_ID",
      });
      return;
    }

    const user = req.authUser!;
    const planId = resolvePlanId(req.body?.planId ?? user.planId);
    const billingCycle = resolveBillingCycle(
      req.body?.billingCycle ?? user.billingCycle
    );
    const plan = SERVER_PLANS[planId];
    const amountInr =
      billingCycle === "annual" ? plan.annualMonthlyInr * 12 : plan.monthlyInr;

    const referenceId = `WOSUPI${crypto.randomBytes(5).toString("hex").toUpperCase()}`;
    const note = `WholesaleOS ${plan.name} ${billingCycle}`;
    const upiParams = new URLSearchParams({
      pa: merchantUpiId,
      pn: merchantUpiName,
      am: amountInr.toFixed(2),
      cu: "INR",
      tn: note,
      tr: referenceId,
    });
    const upiUri = `upi://pay?${upiParams.toString()}`;

    try {
      const qrDataUrl = await QRCode.toDataURL(upiUri, {
        width: 240,
        margin: 2,
        errorCorrectionLevel: "M",
        color: { dark: "#0F172A", light: "#FFFFFF" },
      });

      const tx: StoredTransaction = {
        id: `tx_${crypto.randomUUID()}`,
        userId: user.id,
        provider: "upi",
        orderId: referenceId,
        paymentId: referenceId,
        planId,
        planName: plan.name,
        billingCycle,
        amount: amountInr,
        currency: "INR",
        status: "pending_verification",
        createdAt: new Date().toISOString(),
      };
      appendTransaction(tx);

      res.json({
        transactionId: tx.id,
        referenceId,
        merchantUpiId,
        merchantUpiName,
        amountInr,
        currency: "INR",
        planId,
        planName: plan.name,
        billingCycle,
        upiUri,
        qrDataUrl,
        expiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
      });
    } catch (err) {
      res.status(500).json({
        error:
          err instanceof Error
            ? err.message
            : "Unable to generate UPI QR code.",
      });
    }
  }
);

app.post(
  "/api/billing/upi/submit-utr",
  requireAuth,
  (req: AuthenticatedRequest, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const transactionId =
      typeof body.transactionId === "string" ? body.transactionId.trim() : "";
    const utrNumber =
      typeof body.utrNumber === "string" ? body.utrNumber.trim() : "";
    const payerVpa =
      typeof body.payerVpa === "string" ? body.payerVpa.trim().toLowerCase() : "";

    if (!transactionId) {
      res.status(400).json({ error: "UPI transaction reference is required." });
      return;
    }
    if (!/^\d{12}$/.test(utrNumber)) {
      res.status(400).json({
        error: "Please enter a valid 12-digit UPI UTR / Reference Number.",
      });
      return;
    }
    if (payerVpa && !VPA_REGEX.test(payerVpa)) {
      res.status(400).json({
        error: "Please enter a valid UPI ID (for example, name@okhdfcbank).",
      });
      return;
    }

    const userId = req.authUser!.id;
    const list = loadTransactions();
    const idx = list.findIndex(
      (tx) => tx.id === transactionId && tx.userId === userId && tx.provider === "upi"
    );
    if (idx < 0) {
      res.status(404).json({ error: "UPI transaction not found for this account." });
      return;
    }
    if (list[idx].status === "captured" || list[idx].status === "paid") {
      res.status(409).json({ error: "This UPI transaction is already verified." });
      return;
    }
    if (list.some((tx, i) => i !== idx && tx.utrNumber === utrNumber)) {
      res.status(409).json({
        error: "This 12-digit UTR number has already been submitted on another transaction.",
      });
      return;
    }

    list[idx] = {
      ...list[idx],
      paymentId: utrNumber,
      utrNumber,
      payerVpa: payerVpa || undefined,
      status: "submitted_pending_review",
    };
    saveTransactions(list);

    res.json({
      transaction: list[idx],
      message:
        "UTR recorded and queued for merchant verification. Your plan will activate once the bank transfer is confirmed.",
    });
  }
);

app.get(
  "/api/billing/transactions",
  requireAuth,
  (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const transactions = loadTransactions().filter((tx) => tx.userId === userId);
    res.json({ transactions });
  }
);

/* ---------------- Protected AI Underwriting Routes ---------------- */

interface AsinAnalyzeBody {
  asin: string;
  title?: string;
  brand?: string;
  category?: string;
  buyBoxPrice: number;
  wholesaleCost: number;
  fbaFees: number;
  bsr: number;
  fbaOffers: number;
  amazonOnListing: boolean;
  monthlyUnits: number;
  notes?: string;
}

interface BrandVetBody {
  brandName: string;
  website?: string;
  category: string;
  estimatedCatalogSize?: number;
  amazonRetailPresence?: string;
  avgFbaSellers?: number;
  mapPolicyKnown?: string;
  notes?: string;
}

app.post(
  "/api/analyze-asin",
  requireAuth,
  requireActiveEntitlement,
  async (req: AuthenticatedRequest, res) => {
    const pubUser = toPublicUser(req.authUser!);
    if (!pubUser.entitlements.aiUnderwriting) {
      res.status(403).json({
        error:
          "AI Product Intelligence underwriting requires the Growth Wholesale plan or higher. Upgrade to unlock AI underwriting.",
        requiredPlan: "growth",
      });
      return;
    }
    if (
      pubUser.entitlements.maxAsinAuditsPerMonth !== null &&
      pubUser.usage.asinAudits >= pubUser.entitlements.maxAsinAuditsPerMonth
    ) {
      res.status(403).json({
        error: `Monthly ASIN audit limit (${pubUser.entitlements.maxAsinAuditsPerMonth}) reached on ${pubUser.entitlements.planName}. Upgrade for more monthly audits.`,
        requiredPlan: pubUser.planId === "starter" ? "growth" : "complete",
      });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: "GEMINI_API_KEY is not configured in environment secrets.",
      });
      return;
    }

    const body = req.body as Partial<AsinAnalyzeBody>;
    const asin = (body.asin || "").trim().toUpperCase();
    if (!asin) {
      res.status(400).json({ error: "ASIN or SKU identifier is required." });
      return;
    }

    const buyBoxPrice = Number(body.buyBoxPrice ?? 0);
    const wholesaleCost = Number(body.wholesaleCost ?? 0);
    const fbaFees = Number(body.fbaFees ?? 0);
    const bsr = Number(body.bsr ?? 0);
    const fbaOffers = Number(body.fbaOffers ?? 0);
    const monthlyUnits = Number(body.monthlyUnits ?? 0);
    const amazonOnListing = Boolean(body.amazonOnListing);

    const netProfit = buyBoxPrice - wholesaleCost - fbaFees;
    const roiPct = wholesaleCost > 0 ? (netProfit / wholesaleCost) * 100 : 0;
    const marginPct = buyBoxPrice > 0 ? (netProfit / buyBoxPrice) * 100 : 0;

    try {
      const prompt = `Evaluate this Amazon FBA wholesale product candidate and produce a 15-criteria WholesaleOS viability assessment.

Product Input:
- ASIN: ${asin}
- Title: ${body.title || "Wholesale Product SKU"}
- Brand: ${body.brand || "Unknown Brand"}
- Category: ${body.category || "Home & Kitchen"}
- Buy Box Price: $${buyBoxPrice.toFixed(2)}
- Wholesale Unit Cost: $${wholesaleCost.toFixed(2)}
- Total Amazon Referral + FBA Fees: $${fbaFees.toFixed(2)}
- Calculated Net Profit / Unit: $${netProfit.toFixed(2)}
- Calculated ROI: ${roiPct.toFixed(1)}%
- Calculated Margin: ${marginPct.toFixed(1)}%
- Current / 90d Avg BSR: #${bsr}
- Active FBA Offers: ${fbaOffers}
- Amazon Retail on Listing: ${amazonOnListing ? "Yes" : "No"}
- Est. Monthly Unit Velocity: ${monthlyUnits}
- Additional Context: ${body.notes || "Standard wholesale evaluation"}

Score all 15 criteria accurately against real Amazon FBA wholesale standards (target ROI >= 25%, Margin >= 15%, 3-15 FBA sellers, Amazon absent or <= 15% buy box share, stable BSR, no IP/hazmat blockers).`;

      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        input: prompt,
        system_instruction:
          "You are WholesaleOS Product Intelligence, a senior Amazon FBA wholesale underwriting engine. Be quantitative, objective, conservative on IP/Amazon retail risks, and concise.",
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              overallScore: { type: "number" },
              verdict: {
                type: "string",
                description:
                  "One of: Highly Viable, Viable, Marginal, Not Viable",
              },
              executiveSummary: { type: "string" },
              recommendedMaxCost: { type: "number" },
              recommendedOrderUnits: { type: "number" },
              riskFlags: {
                type: "array",
                items: { type: "string" },
              },
              strengths: {
                type: "array",
                items: { type: "string" },
              },
              criteria: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    name: { type: "string" },
                    status: {
                      type: "string",
                      description: "One of: Pass, Caution, Fail",
                    },
                    score: { type: "number" },
                    detail: { type: "string" },
                  },
                  required: ["name", "status", "score", "detail"],
                },
              },
            },
            required: [
              "overallScore",
              "verdict",
              "executiveSummary",
              "recommendedMaxCost",
              "recommendedOrderUnits",
              "riskFlags",
              "strengths",
              "criteria",
            ],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res
          .status(502)
          .json({ error: "Empty response from Product Intelligence model." });
        return;
      }

      const parsed = JSON.parse(rawText);
      const updatedUser = incrementUserUsage(req.authUser!.id, "asinAudits", 1);
      res.json({
        ...parsed,
        user: updatedUser ? toPublicUser(updatedUser) : pubUser,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to analyze ASIN";
      res.status(500).json({ error: message });
    }
  }
);

app.post(
  "/api/vet-brand",
  requireAuth,
  requireActiveEntitlement,
  async (req: AuthenticatedRequest, res) => {
    const pubUser = toPublicUser(req.authUser!);
    if (!pubUser.entitlements.aiUnderwriting) {
      res.status(403).json({
        error:
          "AI BrandCore risk vetting requires the Growth Wholesale plan or higher. Upgrade to unlock automated brand audits.",
        requiredPlan: "growth",
      });
      return;
    }
    if (
      pubUser.entitlements.maxBrandAuditsPerMonth !== null &&
      pubUser.usage.brandAudits >= pubUser.entitlements.maxBrandAuditsPerMonth
    ) {
      res.status(403).json({
        error: `Monthly BrandCore audit limit (${pubUser.entitlements.maxBrandAuditsPerMonth}) reached on ${pubUser.entitlements.planName}. Upgrade for higher quotas.`,
        requiredPlan: pubUser.planId === "starter" ? "growth" : "complete",
      });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: "GEMINI_API_KEY is not configured in environment secrets.",
      });
      return;
    }

    const body = req.body as Partial<BrandVetBody>;
    const brandName = (body.brandName || "").trim();
    if (!brandName) {
      res.status(400).json({ error: "Brand name is required." });
      return;
    }

    try {
      const prompt = `Conduct a BrandCore 11-parameter wholesale vetting assessment before supplier outreach.

Brand Candidate:
- Brand Name: ${brandName}
- Website / Domain: ${body.website || "Not specified"}
- Primary Category: ${body.category || "Consumer Goods"}
- Estimated Active Amazon SKUs: ${body.estimatedCatalogSize ?? "Unknown"}
- Amazon Retail Presence: ${body.amazonRetailPresence || "Unknown"}
- Typical FBA Seller Count per ASIN: ${body.avgFbaSellers ?? "Unknown"}
- MAP Policy / Enforcement Known: ${body.mapPolicyKnown || "Unknown"}
- Sourcing Notes: ${body.notes || "Evaluate direct wholesale account viability"}

Evaluate these 11 BrandCore parameters:
1. IP Complaint Risk
2. Hazmat Catalog Exposure
3. MAP Enforcement & Price Stability
4. Amazon Retail Buy Box Dominance
5. FBA Seller Density
6. Brand Registry & Gating Friction
7. Catalog Depth & SKU Breadth
8. Sales Velocity Consistency
9. Channel Exclusivity Risk
10. Margin Headroom Potential
11. Direct Account Opening Feasibility`;

      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        input: prompt,
        system_instruction:
          "You are WholesaleOS BrandCore, an Amazon FBA wholesale brand underwriting engine. Deliver realistic, rigorous, plain-language brand risk vetting for wholesale buyers.",
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              brandScore: { type: "number" },
              verdict: {
                type: "string",
                description:
                  "One of: Viable for Outreach, Proceed with Caution, Not Viable",
              },
              summary: { type: "string" },
              outreachAngle: { type: "string" },
              parameters: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    parameter: { type: "string" },
                    rating: {
                      type: "string",
                      description: "One of: Low Risk, Moderate Risk, High Risk",
                    },
                    score: { type: "number" },
                    finding: { type: "string" },
                  },
                  required: ["parameter", "rating", "score", "finding"],
                },
              },
            },
            required: [
              "brandScore",
              "verdict",
              "summary",
              "outreachAngle",
              "parameters",
            ],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: "Empty response from BrandCore model." });
        return;
      }

      const parsed = JSON.parse(rawText);
      const updatedUser = incrementUserUsage(req.authUser!.id, "brandAudits", 1);
      res.json({
        ...parsed,
        user: updatedUser ? toPublicUser(updatedUser) : pubUser,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to vet brand";
      res.status(500).json({ error: message });
    }
  }
);

app.use("/api", (_req, res) => {
  res.status(404).json({ error: "API route not found." });
});


export default app;
