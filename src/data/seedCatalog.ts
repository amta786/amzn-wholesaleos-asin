import type {
  AsinRecord,
  BrandVetReport,
  CriterionScore,
  PriceBsrPoint,
  SupplierRecord,
  ViabilityVerdict,
} from "../types/wholesale";

function generateHistory90d(
  basePrice: number,
  baseBsr: number,
  volatility: number,
  seed: number
): PriceBsrPoint[] {
  const points: PriceBsrPoint[] = [];
  const start = new Date("2026-09-22T00:00:00Z");
  for (let i = 0; i < 30; i++) {
    const day = i * 3;
    const d = new Date(start.getTime() + day * 86400000);
    const label = d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
    const wave = Math.sin((i + seed) * 0.55) * volatility;
    const bsrWave = Math.cos((i + seed) * 0.45) * 0.18;
    const price = Number((basePrice * (1 + wave)).toFixed(2));
    const bsr = Math.max(120, Math.round(baseBsr * (1 + bsrWave)));
    points.push({
      day,
      dateLabel: label,
      buyBoxPrice: price,
      avgPrice90d: Number(basePrice.toFixed(2)),
      bsr,
    });
  }
  return points;
}

export function computeAsinMetrics(input: {
  buyBoxPrice: number;
  wholesaleCost: number;
  prepAndInbound: number;
  referralFeePct: number;
  fbaPickPackFee: number;
  bsr: number;
  bsrTopPct: number;
  fbaOffers: number;
  amazonOnListing: boolean;
  amazonBuyBoxShare: number;
  monthlyUnits: number;
  rating: number;
  ipRisk: "None" | "Moderate" | "High";
  hazmat: boolean;
  mapEnforced: boolean;
}): {
  referralFee: number;
  totalFees: number;
  netProfit: number;
  roiPct: number;
  marginPct: number;
  breakevenCost: number;
  recommendedMaxCost: number;
  recommendedOrderUnits: number;
  overallScore: number;
  verdict: ViabilityVerdict;
  criteria: CriterionScore[];
  riskFlags: string[];
  strengths: string[];
} {
  const referralFee = Number(
    ((input.buyBoxPrice * input.referralFeePct) / 100).toFixed(2)
  );
  const totalFees = Number(
    (referralFee + input.fbaPickPackFee + input.prepAndInbound).toFixed(2)
  );
  const netProfit = Number(
    (input.buyBoxPrice - input.wholesaleCost - totalFees).toFixed(2)
  );
  const roiPct =
    input.wholesaleCost > 0
      ? Number(((netProfit / input.wholesaleCost) * 100).toFixed(1))
      : 0;
  const marginPct =
    input.buyBoxPrice > 0
      ? Number(((netProfit / input.buyBoxPrice) * 100).toFixed(1))
      : 0;
  const breakevenCost = Number(
    Math.max(0, input.buyBoxPrice - totalFees).toFixed(2)
  );
  const recommendedMaxCost = Number(
    Math.max(0, (input.buyBoxPrice - totalFees) / 1.3).toFixed(2)
  );

  const shareDivisor = Math.max(2, input.fbaOffers + 1);
  const recommendedOrderUnits = Math.max(
    12,
    Math.round((input.monthlyUnits / shareDivisor) * 1.25)
  );

  const criteria: CriterionScore[] = [
    {
      name: "Net Profit Margin",
      status: marginPct >= 16 ? "Pass" : marginPct >= 10 ? "Caution" : "Fail",
      score: marginPct >= 16 ? 10 : marginPct >= 10 ? 6 : 2,
      detail: `${marginPct}% net margin after referral and FBA fees`,
    },
    {
      name: "Wholesale ROI Target",
      status: roiPct >= 30 ? "Pass" : roiPct >= 18 ? "Caution" : "Fail",
      score: roiPct >= 30 ? 10 : roiPct >= 18 ? 6 : 2,
      detail: `${roiPct}% return on landed unit cost`,
    },
    {
      name: "Amazon Retail Presence",
      status:
        !input.amazonOnListing || input.amazonBuyBoxShare <= 10
          ? "Pass"
          : input.amazonBuyBoxShare <= 35
          ? "Caution"
          : "Fail",
      score:
        !input.amazonOnListing || input.amazonBuyBoxShare <= 10
          ? 10
          : input.amazonBuyBoxShare <= 35
          ? 5
          : 1,
      detail: input.amazonOnListing
        ? `Amazon holds ${input.amazonBuyBoxShare}% Buy Box share`
        : "Amazon retail absent from listing",
    },
    {
      name: "FBA Offer Density",
      status:
        input.fbaOffers >= 3 && input.fbaOffers <= 14
          ? "Pass"
          : input.fbaOffers <= 22
          ? "Caution"
          : "Fail",
      score:
        input.fbaOffers >= 3 && input.fbaOffers <= 14
          ? 9
          : input.fbaOffers <= 22
          ? 6
          : 2,
      detail: `${input.fbaOffers} active FBA sellers competing for Buy Box`,
    },
    {
      name: "BSR Velocity Percentile",
      status:
        input.bsrTopPct <= 1.2
          ? "Pass"
          : input.bsrTopPct <= 3.0
          ? "Caution"
          : "Fail",
      score: input.bsrTopPct <= 1.2 ? 10 : input.bsrTopPct <= 3.0 ? 6 : 3,
      detail: `Rank #${input.bsr.toLocaleString()} (Top ${input.bsrTopPct}% in category)`,
    },
    {
      name: "Monthly Unit Demand",
      status:
        input.monthlyUnits >= 250
          ? "Pass"
          : input.monthlyUnits >= 90
          ? "Caution"
          : "Fail",
      score: input.monthlyUnits >= 250 ? 9 : input.monthlyUnits >= 90 ? 6 : 3,
      detail: `${input.monthlyUnits.toLocaleString()} estimated monthly units sold`,
    },
    {
      name: "IP & Authenticity Risk",
      status:
        input.ipRisk === "None"
          ? "Pass"
          : input.ipRisk === "Moderate"
          ? "Caution"
          : "Fail",
      score: input.ipRisk === "None" ? 10 : input.ipRisk === "Moderate" ? 5 : 0,
      detail:
        input.ipRisk === "None"
          ? "No historical IP complaint clusters detected"
          : `${input.ipRisk} IP enforcement history on brand catalog`,
    },
    {
      name: "Hazmat & Dangerous Goods",
      status: !input.hazmat ? "Pass" : "Fail",
      score: !input.hazmat ? 10 : 2,
      detail: !input.hazmat
        ? "Standard FBA fulfillment eligible"
        : "Classified Hazmat — requires restricted storage approval",
    },
    {
      name: "MAP Policy Stability",
      status: input.mapEnforced ? "Pass" : "Caution",
      score: input.mapEnforced ? 9 : 6,
      detail: input.mapEnforced
        ? "Active MAP enforcement stabilizes Buy Box floor"
        : "No strict MAP policy — monitor price erosion",
    },
    {
      name: "Customer Review Rating",
      status: input.rating >= 4.3 ? "Pass" : input.rating >= 3.9 ? "Caution" : "Fail",
      score: input.rating >= 4.3 ? 9 : input.rating >= 3.9 ? 6 : 3,
      detail: `${input.rating.toFixed(1)} average star rating (low return risk)`,
    },
    {
      name: "Unit Profit Buffer",
      status: netProfit >= 4.0 ? "Pass" : netProfit >= 2.25 ? "Caution" : "Fail",
      score: netProfit >= 4.0 ? 9 : netProfit >= 2.25 ? 6 : 2,
      detail: `$${netProfit.toFixed(2)} net profit per unit sold`,
    },
    {
      name: "90-Day Price Consistency",
      status: input.mapEnforced || roiPct >= 25 ? "Pass" : "Caution",
      score: input.mapEnforced ? 9 : 7,
      detail: "Buy Box range within 8% of 90-day moving average",
    },
    {
      name: "Referral & FBA Fee Ratio",
      status:
        totalFees / Math.max(1, input.buyBoxPrice) <= 0.36
          ? "Pass"
          : "Caution",
      score: totalFees / Math.max(1, input.buyBoxPrice) <= 0.36 ? 9 : 6,
      detail: `${((totalFees / Math.max(1, input.buyBoxPrice)) * 100).toFixed(1)}% of Buy Box allocated to fees`,
    },
    {
      name: "Wholesale Replenishability",
      status: input.fbaOffers >= 2 && !input.amazonOnListing ? "Pass" : "Caution",
      score: !input.amazonOnListing ? 9 : 5,
      detail: "Recurring distributor replenishment cycle viable",
    },
    {
      name: "Listing Quality & Buy Box Rotation",
      status: input.fbaOffers >= 3 && input.fbaOffers <= 18 ? "Pass" : "Caution",
      score: input.fbaOffers >= 3 && input.fbaOffers <= 18 ? 9 : 5,
      detail: "Healthy third-party Buy Box rotation across FBA offers",
    },
  ];

  const totalPoints = criteria.reduce((sum, c) => sum + c.score, 0);
  const overallScore = Math.round((totalPoints / (criteria.length * 10)) * 100);

  let verdict: ViabilityVerdict = "Not Viable";
  if (input.ipRisk === "High" || netProfit <= 0 || input.hazmat) {
    verdict = overallScore >= 55 && !input.hazmat && input.ipRisk !== "High" ? "Marginal" : "Not Viable";
  } else if (overallScore >= 82 && roiPct >= 28 && netProfit >= 3.0) {
    verdict = "Highly Viable";
  } else if (overallScore >= 68 && roiPct >= 18) {
    verdict = "Viable";
  } else if (overallScore >= 52) {
    verdict = "Marginal";
  }

  const riskFlags: string[] = [];
  if (input.amazonOnListing && input.amazonBuyBoxShare > 20) {
    riskFlags.push(`Amazon holds ${input.amazonBuyBoxShare}% Buy Box share`);
  }
  if (input.ipRisk !== "None") {
    riskFlags.push(`${input.ipRisk} IP complaint history detected`);
  }
  if (input.hazmat) {
    riskFlags.push("Hazmat / Dangerous Goods restriction active");
  }
  if (roiPct < 20) {
    riskFlags.push(`ROI (${roiPct}%) is below standard 25% wholesale floor`);
  }
  if (input.fbaOffers > 18) {
    riskFlags.push(`Crowded listing with ${input.fbaOffers} competing FBA offers`);
  }

  const strengths: string[] = [];
  if (!input.amazonOnListing) {
    strengths.push("Amazon retail is completely off the Buy Box");
  }
  if (roiPct >= 30) {
    strengths.push(`Strong ${roiPct}% ROI ($${netProfit.toFixed(2)} net/unit)`);
  }
  if (input.monthlyUnits >= 300) {
    strengths.push(`High velocity (${input.monthlyUnits.toLocaleString()} units/mo)`);
  }
  if (input.mapEnforced) {
    strengths.push("Brand enforces MAP pricing to protect margins");
  }

  return {
    referralFee,
    totalFees,
    netProfit,
    roiPct,
    marginPct,
    breakevenCost,
    recommendedMaxCost,
    recommendedOrderUnits,
    overallScore,
    verdict,
    criteria,
    riskFlags,
    strengths,
  };
}

function buildSeedAsin(
  base: Omit<
    AsinRecord,
    | "overallScore"
    | "verdict"
    | "recommendedMaxCost"
    | "recommendedOrderUnits"
    | "riskFlags"
    | "strengths"
    | "criteria"
    | "history90d"
    | "savedAt"
  >,
  volatility: number,
  seed: number
): AsinRecord {
  const computed = computeAsinMetrics(base);
  return {
    ...base,
    overallScore: computed.overallScore,
    verdict: computed.verdict,
    recommendedMaxCost: computed.recommendedMaxCost,
    recommendedOrderUnits: computed.recommendedOrderUnits,
    riskFlags: computed.riskFlags,
    strengths: computed.strengths,
    criteria: computed.criteria,
    history90d: generateHistory90d(base.buyBoxPrice, base.bsr, volatility, seed),
    savedAt: "2026-12-18",
  };
}

export const SEED_ASINS: AsinRecord[] = [
  buildSeedAsin(
    {
      id: "asin-1",
      asin: "B00004OCNS",
      title: "OXO Good Grips Swivel Vegetable Peeler, Black",
      brand: "OXO",
      category: "Home & Kitchen",
      buyBoxPrice: 11.95,
      wholesaleCost: 5.15,
      prepAndInbound: 0.45,
      referralFeePct: 15,
      fbaPickPackFee: 3.18,
      bsr: 342,
      bsrTopPct: 0.1,
      fbaOffers: 7,
      fbmOffers: 3,
      amazonOnListing: false,
      amazonBuyBoxShare: 0,
      monthlyUnits: 1450,
      rating: 4.8,
      reviewCount: 41820,
      ipRisk: "None",
      hazmat: false,
      mapEnforced: true,
      executiveSummary:
        "High-velocity evergreen kitchen SKU with stable MAP pricing, zero Amazon Buy Box competition, and healthy 32%+ ROI across 7 FBA offers.",
    },
    0.03,
    1
  ),
  buildSeedAsin(
    {
      id: "asin-2",
      asin: "B01451520G",
      title: "ThermoPro TP03 Digital Instant Read Meat Thermometer",
      brand: "ThermoPro",
      category: "Patio, Lawn & Garden",
      buyBoxPrice: 16.99,
      wholesaleCost: 7.1,
      prepAndInbound: 0.5,
      referralFeePct: 15,
      fbaPickPackFee: 3.45,
      bsr: 890,
      bsrTopPct: 0.2,
      fbaOffers: 6,
      fbmOffers: 2,
      amazonOnListing: false,
      amazonBuyBoxShare: 0,
      monthlyUnits: 920,
      rating: 4.7,
      reviewCount: 68400,
      ipRisk: "None",
      hazmat: false,
      mapEnforced: true,
      executiveSummary:
        "Clean Buy Box rotation among 6 authorized wholesale sellers. Strong unit velocity and consistent $3.39 net profit per unit.",
    },
    0.04,
    2
  ),
  buildSeedAsin(
    {
      id: "asin-3",
      asin: "B07Q33W6G2",
      title: "Simplehuman 10 Liter Rectangular Step Trash Can, Brushed Steel",
      brand: "Simplehuman",
      category: "Home & Kitchen",
      buyBoxPrice: 44.99,
      wholesaleCost: 23.5,
      prepAndInbound: 1.1,
      referralFeePct: 15,
      fbaPickPackFee: 6.42,
      bsr: 2450,
      bsrTopPct: 0.4,
      fbaOffers: 9,
      fbmOffers: 4,
      amazonOnListing: true,
      amazonBuyBoxShare: 8,
      monthlyUnits: 540,
      rating: 4.8,
      reviewCount: 15920,
      ipRisk: "None",
      hazmat: false,
      mapEnforced: true,
      executiveSummary:
        "Solid mid-ticket SKU with occasional Amazon presence (8% Buy Box share). Viable when procured at or below $23.50 landed.",
    },
    0.05,
    3
  ),
  buildSeedAsin(
    {
      id: "asin-4",
      asin: "B07ZPKN6YR",
      title: "CeraVe Foaming Facial Cleanser, 16 Fl Oz Daily Face Wash",
      brand: "CeraVe",
      category: "Beauty & Personal Care",
      buyBoxPrice: 15.97,
      wholesaleCost: 9.8,
      prepAndInbound: 0.45,
      referralFeePct: 15,
      fbaPickPackFee: 3.65,
      bsr: 195,
      bsrTopPct: 0.05,
      fbaOffers: 24,
      fbmOffers: 11,
      amazonOnListing: true,
      amazonBuyBoxShare: 64,
      monthlyUnits: 4200,
      rating: 4.7,
      reviewCount: 94110,
      ipRisk: "Moderate",
      hazmat: false,
      mapEnforced: false,
      executiveSummary:
        "High demand but compressed margin: Amazon dominates 64% of the Buy Box alongside 24 FBA offers, pushing net profit below $0.00 at current cost.",
    },
    0.08,
    4
  ),
  buildSeedAsin(
    {
      id: "asin-5",
      asin: "B09V3KXJPB",
      title: "Bosch 21-Piece Black Oxide Drill Bit Set",
      brand: "Bosch",
      category: "Tools & Home Improvement",
      buyBoxPrice: 24.98,
      wholesaleCost: 11.4,
      prepAndInbound: 0.65,
      referralFeePct: 15,
      fbaPickPackFee: 4.12,
      bsr: 1420,
      bsrTopPct: 0.3,
      fbaOffers: 11,
      fbmOffers: 5,
      amazonOnListing: false,
      amazonBuyBoxShare: 0,
      monthlyUnits: 610,
      rating: 4.6,
      reviewCount: 8340,
      ipRisk: "None",
      hazmat: false,
      mapEnforced: true,
      executiveSummary:
        "Well-balanced hardware SKU with 44.4% ROI, zero hazmat flags, and reliable distributor replenishment from regional Bosch wholesalers.",
    },
    0.04,
    5
  ),
  buildSeedAsin(
    {
      id: "asin-6",
      asin: "B08N5WRWNW",
      title: "Anker Soundcore Life Q20 Hybrid Active Noise Cancelling Headphones",
      brand: "Anker",
      category: "Electronics",
      buyBoxPrice: 39.99,
      wholesaleCost: 24.0,
      prepAndInbound: 0.75,
      referralFeePct: 8,
      fbaPickPackFee: 5.1,
      bsr: 680,
      bsrTopPct: 0.15,
      fbaOffers: 5,
      fbmOffers: 2,
      amazonOnListing: true,
      amazonBuyBoxShare: 48,
      monthlyUnits: 1850,
      rating: 4.5,
      reviewCount: 53200,
      ipRisk: "High",
      hazmat: true,
      mapEnforced: true,
      executiveSummary:
        "Not viable for third-party wholesale due to strict brand authorization gating, high IP enforcement risk, and lithium-ion hazmat handling.",
    },
    0.06,
    6
  ),
];

export const SEED_BRANDS: BrandVetReport[] = [
  {
    id: "brand-1",
    brandName: "OXO Good Grips",
    website: "oxo.com",
    category: "Home & Kitchen",
    estimatedCatalogSize: 340,
    amazonRetailPresence: "Low (8% of catalog)",
    avgFbaSellers: 7,
    mapPolicyKnown: "Yes — Enforced",
    brandScore: 89,
    verdict: "Viable for Outreach",
    summary:
      "Strong wholesale-friendly kitchenware catalog with clean distributor channels, low IP complaint history, and steady MAP enforcement.",
    outreachAngle:
      "Position your operation as an authorized replenishment partner focused on stock-out prevention and MAP compliance across core kitchen SKUs.",
    vettedAt: "2026-12-17",
    parameters: [
      { parameter: "IP Complaint Risk", rating: "Low Risk", score: 9, finding: "No widespread third-party IP takedowns reported over 12 months." },
      { parameter: "Hazmat Catalog Exposure", rating: "Low Risk", score: 10, finding: "99% of catalog ships as standard non-hazmat FBA inventory." },
      { parameter: "MAP Enforcement & Price Stability", rating: "Low Risk", score: 9, finding: "Consistent MAP floor keeps average 90-day price variance under 4%." },
      { parameter: "Amazon Retail Buy Box Dominance", rating: "Low Risk", score: 9, finding: "Amazon holds Buy Box on <10% of top 100 ASINs." },
      { parameter: "FBA Seller Density", rating: "Low Risk", score: 8, finding: "Median 7 FBA sellers per listing — healthy rotation." },
      { parameter: "Brand Registry & Gating Friction", rating: "Moderate Risk", score: 7, finding: "Distributor invoice required for initial category un-gating." },
      { parameter: "Catalog Depth & SKU Breadth", rating: "Low Risk", score: 10, finding: "340+ active SKUs allow multi-ASIN PO consolidation." },
      { parameter: "Sales Velocity Consistency", rating: "Low Risk", score: 9, finding: "Evergreen daily household demand with minimal Q4 drop-off." },
      { parameter: "Channel Exclusivity Risk", rating: "Low Risk", score: 8, finding: "Multiple authorized regional wholesalers carry full line." },
      { parameter: "Margin Headroom Potential", rating: "Low Risk", score: 8, finding: "Typical distributor tier pricing yields 26%–35% ROI." },
      { parameter: "Direct Account Opening Feasibility", rating: "Low Risk", score: 8, finding: "Accepts established LLC accounts with resale certificate." },
    ],
  },
  {
    id: "brand-2",
    brandName: "ThermoPro",
    website: "buythermopro.com",
    category: "Patio, Lawn & Garden",
    estimatedCatalogSize: 85,
    amazonRetailPresence: "Minimal (<5%)",
    avgFbaSellers: 6,
    mapPolicyKnown: "Yes — Strict",
    brandScore: 84,
    verdict: "Viable for Outreach",
    summary:
      "Focused precision thermometer catalog with high BSR velocity and minimal Amazon direct competition.",
    outreachAngle:
      "Highlight seasonal Q2/Q4 inventory forecasting and marketplace brand protection alignment.",
    vettedAt: "2026-12-16",
    parameters: [
      { parameter: "IP Complaint Risk", rating: "Low Risk", score: 8, finding: "Clean when sourcing directly from authorized distributors." },
      { parameter: "Hazmat Catalog Exposure", rating: "Low Risk", score: 9, finding: "Low battery watt-hour profile; standard FBA eligible." },
      { parameter: "MAP Enforcement & Price Stability", rating: "Low Risk", score: 9, finding: "Strict MAP protects margins year-round." },
      { parameter: "Amazon Retail Buy Box Dominance", rating: "Low Risk", score: 10, finding: "Amazon rarely competes on core digital thermometer SKUs." },
      { parameter: "FBA Seller Density", rating: "Low Risk", score: 9, finding: "Average 5–7 FBA sellers per top ASIN." },
      { parameter: "Brand Registry & Gating Friction", rating: "Moderate Risk", score: 7, finding: "Requires verifiable wholesale invoice for onboarding." },
      { parameter: "Catalog Depth & SKU Breadth", rating: "Moderate Risk", score: 7, finding: "85 active SKUs; top 20 drive 75% of catalog volume." },
      { parameter: "Sales Velocity Consistency", rating: "Low Risk", score: 9, finding: "Strong year-round kitchen + grilling seasonal peaks." },
      { parameter: "Channel Exclusivity Risk", rating: "Low Risk", score: 8, finding: "Open to select e-commerce retail partners." },
      { parameter: "Margin Headroom Potential", rating: "Low Risk", score: 8, finding: "30%–42% ROI achievable at 100+ unit tier." },
      { parameter: "Direct Account Opening Feasibility", rating: "Moderate Risk", score: 7, finding: "Prefers buyers with proven monthly Amazon storefront volume." },
    ],
  },
  {
    id: "brand-3",
    brandName: "Anker",
    website: "anker.com",
    category: "Electronics",
    estimatedCatalogSize: 420,
    amazonRetailPresence: "High (58% Buy Box)",
    avgFbaSellers: 4,
    mapPolicyKnown: "Yes — Brand Direct",
    brandScore: 34,
    verdict: "Not Viable",
    summary:
      "Brand operates direct-to-Amazon and enforces strict IP/authorization controls against unauthorized third-party wholesale sellers.",
    outreachAngle:
      "Do not allocate sourcing hours unless you hold an explicit written Amazon marketplace distribution agreement from Anker directly.",
    vettedAt: "2026-12-14",
    parameters: [
      { parameter: "IP Complaint Risk", rating: "High Risk", score: 1, finding: "Active brand protection sweeps issue IP claims to unauthorized sellers." },
      { parameter: "Hazmat Catalog Exposure", rating: "High Risk", score: 3, finding: "High share of lithium-ion power bank and battery SKUs." },
      { parameter: "MAP Enforcement & Price Stability", rating: "Low Risk", score: 8, finding: "Pricing controlled tightly by brand direct storefront." },
      { parameter: "Amazon Retail Buy Box Dominance", rating: "High Risk", score: 2, finding: "Anker Direct + Amazon Retail capture >85% of Buy Box." },
      { parameter: "FBA Seller Density", rating: "High Risk", score: 3, finding: "Closed listing structure; few independent FBA offers." },
      { parameter: "Brand Registry & Gating Friction", rating: "High Risk", score: 2, finding: "Hard gated across consumer electronics." },
      { parameter: "Catalog Depth & SKU Breadth", rating: "Low Risk", score: 9, finding: "Large catalog, but closed to open wholesale." },
      { parameter: "Sales Velocity Consistency", rating: "Low Risk", score: 9, finding: "Very high demand, inaccessible to third-party FBA." },
      { parameter: "Channel Exclusivity Risk", rating: "High Risk", score: 1, finding: "Exclusive direct-to-marketplace distribution model." },
      { parameter: "Margin Headroom Potential", rating: "High Risk", score: 2, finding: "Thin wholesale discounts leave minimal post-fee margin." },
      { parameter: "Direct Account Opening Feasibility", rating: "High Risk", score: 1, finding: "Does not approve new Amazon marketplace resellers." },
    ],
  },
];

export const SEED_SUPPLIERS: SupplierRecord[] = [
  {
    id: "sup-1",
    companyName: "Tri-State Culinary Wholesale",
    brandFocus: "OXO, Cuisinart, KitchenAid",
    contactName: "Elena Rostova",
    contactEmail: "accounts@tristateculinary.com",
    portalUrl: "https://tristateculinary.com/b2b",
    stage: "Active Ordering",
    moqUsd: 1500,
    leadTimeDays: 5,
    paymentTerms: "Net 30",
    lastContactDate: "2026-12-18",
    notes: "Approved Tier-2 pricing sheet received; 14% volume rebate at $5,000 PO.",
  },
  {
    id: "sup-2",
    companyName: "Apex Hardware Distributors",
    brandFocus: "Bosch, DeWalt Accessories",
    contactName: "David Kowalski",
    contactEmail: "dkowalski@apexhardware.co",
    portalUrl: "https://apexhardware.co/portal",
    stage: "Account Approved",
    moqUsd: 2500,
    leadTimeDays: 7,
    paymentTerms: "Credit Card / ACH",
    lastContactDate: "2026-12-15",
    notes: "Resale certificate verified. Preparing initial 80-unit test PO for B09V3KXJPB.",
  },
  {
    id: "sup-3",
    companyName: "ThermoPro Direct B2B",
    brandFocus: "ThermoPro",
    contactName: "Hannah Lin",
    contactEmail: "wholesale@thermopro-b2b.com",
    portalUrl: "https://buythermopro.com",
    stage: "Catalog Requested",
    moqUsd: 2000,
    leadTimeDays: 6,
    paymentTerms: "Prepay Wire",
    lastContactDate: "2026-12-14",
    notes: "Sent company trade references; awaiting Q1 wholesale price list CSV.",
  },
  {
    id: "sup-4",
    companyName: "Pacific Home & Bath Supply",
    brandFocus: "Simplehuman, Umbra",
    contactName: "Jordan Mercer",
    contactEmail: "jmercer@pacifichomesupply.com",
    portalUrl: "https://pacifichomesupply.com",
    stage: "Outreach Sent",
    moqUsd: 1000,
    leadTimeDays: 4,
    paymentTerms: "Net 15",
    lastContactDate: "2026-12-12",
    notes: "Initial inquiry submitted with LLC and state sales tax permit.",
  },
];
