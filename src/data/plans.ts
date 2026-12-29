export type PlanId = "starter" | "growth" | "complete" | "enterprise";
export type BillingCycle = "monthly" | "annual";
export type PaymentProvider = "trial" | "stripe" | "razorpay";

export interface PricingPlan {
  id: PlanId;
  name: string;
  audience: string;
  monthlyUsd: number;
  annualMonthlyUsd: number;
  originalMonthlyUsd: number;
  originalAnnualMonthlyUsd: number;
  monthlyInr: number;
  annualMonthlyInr: number;
  originalMonthlyInr: number;
  originalAnnualMonthlyInr: number;
  trialDays: number;
  highlighted?: boolean;
  asinQuota: string;
  brandQuota: string;
  bulkScanLimit: string;
  seats: string;
  features: string[];
}

export const PRICING_PLANS: PricingPlan[] = [
  {
    id: "starter",
    name: "Starter Sourcing",
    audience: "For solo Amazon FBA & OA sellers",
    monthlyUsd: 97.5,
    annualMonthlyUsd: 78,
    originalMonthlyUsd: 195,
    originalAnnualMonthlyUsd: 156,
    monthlyInr: 8100,
    annualMonthlyInr: 6480,
    originalMonthlyInr: 16200,
    originalAnnualMonthlyInr: 12960,
    trialDays: 30,
    asinQuota: "250 ASIN audits / mo",
    brandQuota: "25 BrandCore audits / mo",
    bulkScanLimit: "1,500 SKUs / CSV batch",
    seats: "1 buyer seat",
    features: [
      "15-criteria Asinator scoring & ROI calculator",
      "90-day Buy Box price & BSR history charts",
      "Up to 50 Supplier CRM distributor records",
      "Standard CSV catalog export",
    ],
  },
  {
    id: "growth",
    name: "Growth Wholesale",
    audience: "For scaling wholesale operators",
    monthlyUsd: 172.5,
    annualMonthlyUsd: 138,
    originalMonthlyUsd: 345,
    originalAnnualMonthlyUsd: 276,
    monthlyInr: 14300,
    annualMonthlyInr: 11440,
    originalMonthlyInr: 28600,
    originalAnnualMonthlyInr: 22880,
    trialDays: 30,
    asinQuota: "1,500 ASIN audits / mo",
    brandQuota: "100 BrandCore audits / mo",
    bulkScanLimit: "10,000 SKUs / CSV batch",
    seats: "2 buyer seats",
    features: [
      "Everything in Starter Sourcing",
      "AI Product Intelligence underwriting",
      "Unlimited Supplier Intelligence CRM pipeline",
      "Performance Matrix shortlist comparison",
    ],
  },
  {
    id: "complete",
    name: "WholesaleOS Complete",
    audience: "For high-volume distribution teams",
    monthlyUsd: 247.5,
    annualMonthlyUsd: 198,
    originalMonthlyUsd: 495,
    originalAnnualMonthlyUsd: 396,
    monthlyInr: 20500,
    annualMonthlyInr: 16400,
    originalMonthlyInr: 41000,
    originalAnnualMonthlyInr: 32800,
    trialDays: 30,
    highlighted: true,
    asinQuota: "Unlimited ASIN audits",
    brandQuota: "Unlimited BrandCore audits",
    bulkScanLimit: "25,000 SKUs / CSV batch",
    seats: "5 buyer seats",
    features: [
      "Unlimited 15-criteria Asinator & 11-point BrandCore",
      "Priority AI Product & Brand risk underwriting",
      "Automated brand-to-supplier outreach bridge",
      "Full PO sizing & breakeven cost modeling",
    ],
  },
  {
    id: "enterprise",
    name: "Enterprise Desk",
    audience: "For aggregators & sourcing agencies",
    monthlyUsd: 447.5,
    annualMonthlyUsd: 358,
    originalMonthlyUsd: 895,
    originalAnnualMonthlyUsd: 716,
    monthlyInr: 37100,
    annualMonthlyInr: 29680,
    originalMonthlyInr: 74200,
    originalAnnualMonthlyInr: 59360,
    trialDays: 30,
    asinQuota: "Unlimited ASIN audits",
    brandQuota: "Unlimited BrandCore audits",
    bulkScanLimit: "100,000 SKUs / CSV batch",
    seats: "Unlimited buyer seats",
    features: [
      "Everything in WholesaleOS Complete",
      "High-volume distributor catalog ingestion",
      "Multi-brand portfolio risk monitoring",
      "Dedicated onboarding & supplier desk SLA",
    ],
  },
];

export function formatUsd(amount: number): string {
  return Number.isInteger(amount) ? `$${amount}` : `$${amount.toFixed(2)}`;
}

export interface UserUsageStats {
  periodKey: string;
  asinAudits: number;
  brandAudits: number;
  bulkRowsScanned: number;
}

export interface PlanEntitlements {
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

export const PLAN_ENTITLEMENTS: Record<PlanId, Omit<PlanEntitlements, "isExpired">> = {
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

export function getRequiredPlanForModule(moduleId: string): PlanId {
  if (moduleId === "matrix" || moduleId === "clients") return "growth";
  return "starter";
}

export function getPlanName(planId: PlanId): string {
  return PRICING_PLANS.find((p) => p.id === planId)?.name || "WholesaleOS Complete";
}

export interface AuthUser {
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

export interface BillingConfigStatus {
  stripeConfigured: boolean;
  razorpayConfigured: boolean;
  razorpayKeyId: string | null;
  upiConfigured: boolean;
  merchantUpiName: string | null;
}

export interface BillingTransaction {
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

export interface UpiIntentResponse {
  transactionId: string;
  referenceId: string;
  merchantUpiId: string;
  merchantUpiName: string;
  amountInr: number;
  currency: "INR";
  planId: PlanId;
  planName: string;
  billingCycle: BillingCycle;
  upiUri: string;
  qrDataUrl: string;
  expiresAt: string;
}
