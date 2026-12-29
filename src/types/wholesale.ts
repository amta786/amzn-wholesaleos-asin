export type ViabilityVerdict =
  | "Highly Viable"
  | "Viable"
  | "Marginal"
  | "Not Viable";

export type CriterionStatus = "Pass" | "Caution" | "Fail";

export interface CriterionScore {
  name: string;
  status: CriterionStatus;
  score: number;
  detail: string;
}

export interface PriceBsrPoint {
  day: number;
  dateLabel: string;
  buyBoxPrice: number;
  avgPrice90d: number;
  bsr: number;
}

export interface AsinRecord {
  id: string;
  asin: string;
  title: string;
  brand: string;
  category: string;
  buyBoxPrice: number;
  wholesaleCost: number;
  prepAndInbound: number;
  referralFeePct: number;
  fbaPickPackFee: number;
  bsr: number;
  bsrTopPct: number;
  fbaOffers: number;
  fbmOffers: number;
  amazonOnListing: boolean;
  amazonBuyBoxShare: number;
  monthlyUnits: number;
  rating: number;
  reviewCount: number;
  ipRisk: "None" | "Moderate" | "High";
  hazmat: boolean;
  mapEnforced: boolean;
  overallScore: number;
  verdict: ViabilityVerdict;
  executiveSummary: string;
  recommendedMaxCost: number;
  recommendedOrderUnits: number;
  riskFlags: string[];
  strengths: string[];
  criteria: CriterionScore[];
  history90d: PriceBsrPoint[];
  aiAnalyzed?: boolean;
  savedAt: string;
}

export type BrandRiskRating = "Low Risk" | "Moderate Risk" | "High Risk";
export type BrandVerdict =
  | "Viable for Outreach"
  | "Proceed with Caution"
  | "Not Viable";

export interface BrandParameter {
  parameter: string;
  rating: BrandRiskRating;
  score: number;
  finding: string;
}

export interface BrandVetReport {
  id: string;
  brandName: string;
  website: string;
  category: string;
  estimatedCatalogSize: number;
  amazonRetailPresence: string;
  avgFbaSellers: number;
  mapPolicyKnown: string;
  brandScore: number;
  verdict: BrandVerdict;
  summary: string;
  outreachAngle: string;
  parameters: BrandParameter[];
  aiAnalyzed?: boolean;
  vettedAt: string;
}

export type SupplierStage =
  | "Researching"
  | "Outreach Sent"
  | "Catalog Requested"
  | "Account Approved"
  | "Active Ordering";

export interface SupplierRecord {
  id: string;
  companyName: string;
  brandFocus: string;
  contactName: string;
  contactEmail: string;
  portalUrl: string;
  stage: SupplierStage;
  moqUsd: number;
  leadTimeDays: number;
  paymentTerms: string;
  lastContactDate: string;
  notes: string;
}

export interface BulkScanRow {
  id: string;
  asin: string;
  title: string;
  brand: string;
  category: string;
  buyBoxPrice: number;
  wholesaleCost: number;
  fbaFees: number;
  netProfit: number;
  roiPct: number;
  marginPct: number;
  bsr: number;
  fbaOffers: number;
  amazonOnListing: boolean;
  overallScore: number;
  verdict: ViabilityVerdict;
}

export type WorkspaceModule =
  | "orders"
  | "inventory"
  | "clients"
  | "asinator"
  | "brandcore"
  | "matrix"
  | "scanner"
  | "suppliers"
  | "account";

export type OrderStatus =
  | "Pending Approval"
  | "Approved"
  | "Picking & Packing"
  | "Shipped"
  | "Invoiced"
  | "On Hold";

export interface OrderLineItem {
  sku: string;
  productName: string;
  quantity: number;
  unitPrice: number;
}

export interface B2BOrder {
  id: string;
  poNumber: string;
  clientId: string;
  clientName: string;
  warehouse: string;
  createdAt: string;
  requestedShipDate: string;
  paymentTerms: string;
  status: OrderStatus;
  items: OrderLineItem[];
  discountPct: number;
  shippingFee: number;
  totalAmount: number;
  trackingNumber?: string;
  notes?: string;
}

export type InventoryStatus =
  | "In Stock"
  | "Low Stock"
  | "Out of Stock"
  | "Inbound PO";

export interface InventoryItem {
  id: string;
  sku: string;
  asin: string;
  name: string;
  brand: string;
  category: string;
  warehouse: "DAL-01" | "EWR-02" | "LAX-03";
  binLocation: string;
  onHandQty: number;
  reservedQty: number;
  inboundQty: number;
  reorderPoint: number;
  casePackSize: number;
  unitCost: number;
  wholesalePrice: number;
  lastUpdated: string;
}

export type ClientTier = "Tier 1 (18%)" | "Tier 2 (24%)" | "Distributor (32%)";
export type CertStatus = "Verified" | "Pending Review" | "Expired";

export interface ClientAccount {
  id: string;
  accountCode: string;
  companyName: string;
  buyerName: string;
  buyerEmail: string;
  phone: string;
  region: string;
  tier: ClientTier;
  paymentTerms: "Net 30" | "Net 60" | "Prepay ACH";
  creditLimit: number;
  creditUsed: number;
  resaleCertStatus: CertStatus;
  resaleCertId: string;
  lifetimeSpend: number;
  orderCount: number;
  lastOrderDate: string;
  status: "Active" | "Credit Hold";
}

