import React, { useMemo, useState } from "react";
import {
  Search,
  Sparkles,
  BookmarkPlus,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Loader2,
  Lock,
} from "lucide-react";
import type { AsinRecord, CriterionStatus, ViabilityVerdict } from "../types/wholesale";
import type { AuthUser, PlanId } from "../data/plans";
import { computeAsinMetrics } from "../data/seedCatalog";
import { PriceBsrChart } from "./PriceBsrChart";
import { parseApiResponse } from "../utils/api";

interface AsinatorViewProps {
  watchlist: AsinRecord[];
  selectedAsinId: string;
  authToken: string;
  currentUser: AuthUser;
  onSelectAsin: (id: string) => void;
  onSaveAsin: (record: AsinRecord) => void;
  onUserUpdated: (user: AuthUser) => void;
  onUpgradeRequired: (planId: PlanId) => void;
}

function verdictStyle(verdict: ViabilityVerdict): string {
  switch (verdict) {
    case "Highly Viable":
      return "bg-emerald-50 text-emerald-800 border-emerald-200";
    case "Viable":
      return "bg-blue-50 text-blue-800 border-blue-200";
    case "Marginal":
      return "bg-amber-50 text-amber-800 border-amber-200";
    case "Not Viable":
      return "bg-red-50 text-red-800 border-red-200";
  }
}

function statusIcon(status: CriterionStatus) {
  if (status === "Pass") {
    return <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />;
  }
  if (status === "Caution") {
    return <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />;
  }
  return <XCircle className="w-4 h-4 text-red-700 shrink-0" />;
}

export const AsinatorView: React.FC<AsinatorViewProps> = ({
  watchlist,
  selectedAsinId,
  authToken,
  currentUser,
  onSelectAsin,
  onSaveAsin,
  onUserUpdated,
  onUpgradeRequired,
}) => {
  const ent = currentUser.entitlements;
  const auditsUsed = currentUser.usage.asinAudits;
  const auditsLimit = ent.maxAsinAuditsPerMonth;
  const atAuditLimit = auditsLimit !== null && auditsUsed >= auditsLimit;
  const activeBase = useMemo(
    () => watchlist.find((a) => a.id === selectedAsinId) || watchlist[0],
    [watchlist, selectedAsinId]
  );

  const [asinInput, setAsinInput] = useState(activeBase.asin);
  const [titleInput, setTitleInput] = useState(activeBase.title);
  const [brandInput, setBrandInput] = useState(activeBase.brand);
  const [categoryInput, setCategoryInput] = useState(activeBase.category);
  const [buyBoxPrice, setBuyBoxPrice] = useState(activeBase.buyBoxPrice);
  const [wholesaleCost, setWholesaleCost] = useState(activeBase.wholesaleCost);
  const [prepAndInbound, setPrepAndInbound] = useState(activeBase.prepAndInbound);
  const [referralFeePct, setReferralFeePct] = useState(activeBase.referralFeePct);
  const [fbaPickPackFee, setFbaPickPackFee] = useState(activeBase.fbaPickPackFee);
  const [bsr, setBsr] = useState(activeBase.bsr);
  const [fbaOffers, setFbaOffers] = useState(activeBase.fbaOffers);
  const [monthlyUnits, setMonthlyUnits] = useState(activeBase.monthlyUnits);
  const [amazonOnListing, setAmazonOnListing] = useState(activeBase.amazonOnListing);
  const [amazonBuyBoxShare, setAmazonBuyBoxShare] = useState(activeBase.amazonBuyBoxShare);
  const [ipRisk, setIpRisk] = useState<"None" | "Moderate" | "High">(activeBase.ipRisk);
  const [hazmat, setHazmat] = useState(activeBase.hazmat);
  const [mapEnforced, setMapEnforced] = useState(activeBase.mapEnforced);
  const [poUnits, setPoUnits] = useState(activeBase.recommendedOrderUnits);

  const [aiResult, setAiResult] = useState<{
    overallScore: number;
    verdict: ViabilityVerdict;
    executiveSummary: string;
    recommendedMaxCost: number;
    recommendedOrderUnits: number;
    riskFlags: string[];
    strengths: string[];
    criteria: AsinRecord["criteria"];
  } | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  const loadRecordIntoEditor = (item: AsinRecord) => {
    onSelectAsin(item.id);
    setAsinInput(item.asin);
    setTitleInput(item.title);
    setBrandInput(item.brand);
    setCategoryInput(item.category);
    setBuyBoxPrice(item.buyBoxPrice);
    setWholesaleCost(item.wholesaleCost);
    setPrepAndInbound(item.prepAndInbound);
    setReferralFeePct(item.referralFeePct);
    setFbaPickPackFee(item.fbaPickPackFee);
    setBsr(item.bsr);
    setFbaOffers(item.fbaOffers);
    setMonthlyUnits(item.monthlyUnits);
    setAmazonOnListing(item.amazonOnListing);
    setAmazonBuyBoxShare(item.amazonBuyBoxShare);
    setIpRisk(item.ipRisk);
    setHazmat(item.hazmat);
    setMapEnforced(item.mapEnforced);
    setPoUnits(item.recommendedOrderUnits);
    setAiResult(null);
    setAiError(null);
    setSaveFeedback(null);
  };

  const liveMetrics = useMemo(
    () =>
      computeAsinMetrics({
        buyBoxPrice,
        wholesaleCost,
        prepAndInbound,
        referralFeePct,
        fbaPickPackFee,
        bsr,
        bsrTopPct: bsr < 500 ? 0.1 : bsr < 2000 ? 0.3 : bsr < 10000 ? 1.1 : 3.2,
        fbaOffers,
        amazonOnListing,
        amazonBuyBoxShare: amazonOnListing ? amazonBuyBoxShare : 0,
        monthlyUnits,
        rating: activeBase.rating,
        ipRisk,
        hazmat,
        mapEnforced,
      }),
    [
      buyBoxPrice,
      wholesaleCost,
      prepAndInbound,
      referralFeePct,
      fbaPickPackFee,
      bsr,
      fbaOffers,
      amazonOnListing,
      amazonBuyBoxShare,
      monthlyUnits,
      activeBase.rating,
      ipRisk,
      hazmat,
      mapEnforced,
    ]
  );

  const displayedScore = aiResult ? aiResult.overallScore : liveMetrics.overallScore;
  const displayedVerdict = aiResult ? aiResult.verdict : liveMetrics.verdict;
  const displayedSummary = aiResult
    ? aiResult.executiveSummary
    : activeBase.asin === asinInput
    ? activeBase.executiveSummary
    : `Deterministic 15-criteria underwriting complete for ${asinInput}.`;
  const displayedCriteria = aiResult ? aiResult.criteria : liveMetrics.criteria;
  const displayedRisks = aiResult ? aiResult.riskFlags : liveMetrics.riskFlags;
  const displayedStrengths = aiResult ? aiResult.strengths : liveMetrics.strengths;

  const totalPoSpend = Number((poUnits * wholesaleCost).toFixed(2));
  const totalPoNetProfit = Number((poUnits * liveMetrics.netProfit).toFixed(2));

  const handleRunAiAnalysis = async () => {
    if (!ent.aiUnderwriting) {
      setAiError("AI Product Intelligence requires the Growth Wholesale plan or higher.");
      onUpgradeRequired("growth");
      return;
    }
    if (atAuditLimit) {
      setAiError(`Monthly ASIN audit limit (${auditsLimit}) reached on ${ent.planName}.`);
      onUpgradeRequired(ent.planId === "starter" ? "growth" : "complete");
      return;
    }
    setAiLoading(true);
    setAiError(null);
    try {
      const response = await fetch("/api/analyze-asin", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          asin: asinInput,
          title: titleInput,
          brand: brandInput,
          category: categoryInput,
          buyBoxPrice,
          wholesaleCost,
          fbaFees: liveMetrics.totalFees,
          bsr,
          fbaOffers,
          amazonOnListing,
          monthlyUnits,
        }),
      });
      const data = await parseApiResponse<any>(response);
      if (!response.ok) {
        if (response.status === 403 && data.requiredPlan) {
          onUpgradeRequired(data.requiredPlan as PlanId);
        }
        throw new Error(data.error || "Failed to run AI Product Intelligence.");
      }
      if (data.user) {
        onUserUpdated(data.user);
      }
      setAiResult(data);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "Failed to analyze ASIN.");
    } finally {
      setAiLoading(false);
    }
  };

  const handleSaveCurrentAsin = () => {
    const cleanAsin = asinInput.trim().toUpperCase() || "B000CUSTOM";
    const existing = watchlist.find((a) => a.asin === cleanAsin);
    const id = existing ? existing.id : `asin-${Date.now()}`;

    const newRecord: AsinRecord = {
      id,
      asin: cleanAsin,
      title: titleInput.trim() || `Wholesale SKU ${cleanAsin}`,
      brand: brandInput.trim() || "Independent Brand",
      category: categoryInput,
      buyBoxPrice,
      wholesaleCost,
      prepAndInbound,
      referralFeePct,
      fbaPickPackFee,
      bsr,
      bsrTopPct: bsr < 500 ? 0.1 : bsr < 2500 ? 0.4 : 1.5,
      fbaOffers,
      fbmOffers: activeBase.fbmOffers,
      amazonOnListing,
      amazonBuyBoxShare: amazonOnListing ? amazonBuyBoxShare : 0,
      monthlyUnits,
      rating: activeBase.rating,
      reviewCount: activeBase.reviewCount,
      ipRisk,
      hazmat,
      mapEnforced,
      overallScore: displayedScore,
      verdict: displayedVerdict,
      executiveSummary: displayedSummary,
      recommendedMaxCost: aiResult?.recommendedMaxCost ?? liveMetrics.recommendedMaxCost,
      recommendedOrderUnits: poUnits,
      riskFlags: displayedRisks,
      strengths: displayedStrengths,
      criteria: displayedCriteria,
      history90d: activeBase.history90d,
      aiAnalyzed: Boolean(aiResult),
      savedAt: new Date().toISOString().slice(0, 10),
    };

    onSaveAsin(newRecord);
    onSelectAsin(id);
    setSaveFeedback(`Saved ${cleanAsin} to Watchlist & Performance Matrix.`);
  };

  return (
    <div className="space-y-6">
      {/* Quick Catalog Switcher & ASIN Search Bar */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-xl font-bold text-slate-900">
              Asinator Viability &amp; Profit Engine
            </h1>
            <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
              15-criteria FBA underwriting ·{" "}
              {auditsLimit === null
                ? `${auditsUsed} AI audits used (Unlimited)`
                : `${auditsUsed} / ${auditsLimit} AI audits used this month`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRunAiAnalysis}
              disabled={aiLoading}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white disabled:opacity-60 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                !ent.aiUnderwriting || atAuditLimit
                  ? "bg-slate-800 hover:bg-slate-900"
                  : "bg-blue-700 hover:bg-blue-800"
              }`}
            >
              {aiLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : !ent.aiUnderwriting || atAuditLimit ? (
                <Lock className="w-3.5 h-3.5" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              {aiLoading
                ? "Underwriting ASIN..."
                : !ent.aiUnderwriting
                ? "AI Underwriting (Growth+)"
                : atAuditLimit
                ? "Audit Limit Reached · Upgrade"
                : "Run AI Product Intelligence"}
            </button>

            <button
              type="button"
              onClick={handleSaveCurrentAsin}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BookmarkPlus className="w-3.5 h-3.5" />
              Save to Watchlist
            </button>
          </div>
        </div>

        {/* Benchmark ASIN Selector */}
        <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-500 mr-1 flex items-center gap-1">
            <Search className="w-3.5 h-3.5" />
            Catalog Presets:
          </span>
          {watchlist.map((item) => {
            const isSelected = item.id === activeBase.id && asinInput === item.asin;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => loadRecordIntoEditor(item)}
                className={`px-3 py-1.5 text-xs font-mono rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isSelected
                    ? "bg-slate-900 text-white border-slate-900"
                    : "bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-300"
                }`}
              >
                {item.asin} · {item.brand}
              </button>
            );
          })}
        </div>

        {aiError && (
          <div className="mt-4 p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-800">
            {aiError}
          </div>
        )}
        {saveFeedback && (
          <div className="mt-4 p-3 rounded-md bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
            {saveFeedback}
          </div>
        )}
      </div>

      {/* Verdict & Key Financial Metrics Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Verdict Summary */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-mono text-slate-500">
                  {asinInput} · {brandInput} · {categoryInput}
                </p>
                <h2 className="font-display text-base font-semibold text-slate-900 mt-1">
                  {titleInput}
                </h2>
              </div>
              <div className="text-right shrink-0">
                <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                  {displayedScore}
                  <span className="text-xs font-normal text-slate-400">/100</span>
                </div>
                <span
                  className={`inline-block mt-1 px-2.5 py-0.5 text-xs font-semibold rounded border ${verdictStyle(
                    displayedVerdict
                  )}`}
                >
                  {displayedVerdict}
                </span>
              </div>
            </div>

            <p className="mt-4 text-sm text-slate-600 leading-relaxed">
              {displayedSummary}
            </p>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100 space-y-2 text-xs">
            {displayedStrengths.length > 0 && (
              <div className="text-emerald-800">
                <strong className="font-semibold">Strengths:</strong>{" "}
                {displayedStrengths.join(" · ")}
              </div>
            )}
            {displayedRisks.length > 0 && (
              <div className="text-red-800">
                <strong className="font-semibold">Risk Flags:</strong>{" "}
                {displayedRisks.join(" · ")}
              </div>
            )}
          </div>
        </div>

        {/* Profit & PO Calculator */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between gap-4 mb-4">
            <h3 className="text-sm font-semibold text-slate-900">
              Live Profit, ROI &amp; PO Sizing Calculator
            </h3>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              Max Cost (30% ROI): ${liveMetrics.recommendedMaxCost.toFixed(2)}
            </span>
          </div>

          {/* 4-cell financial output strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pb-4 mb-4 border-b border-slate-100 font-mono tabular-nums">
            <div className="p-3 rounded bg-slate-50 border border-slate-200/80">
              <p className="text-[11px] font-sans text-slate-500">Net Profit / Unit</p>
              <p
                className={`text-lg font-bold mt-0.5 ${
                  liveMetrics.netProfit > 0 ? "text-emerald-700" : "text-red-700"
                }`}
              >
                ${liveMetrics.netProfit.toFixed(2)}
              </p>
            </div>
            <div className="p-3 rounded bg-slate-50 border border-slate-200/80">
              <p className="text-[11px] font-sans text-slate-500">Return on Investment</p>
              <p
                className={`text-lg font-bold mt-0.5 ${
                  liveMetrics.roiPct >= 25
                    ? "text-emerald-700"
                    : liveMetrics.roiPct >= 12
                    ? "text-amber-700"
                    : "text-red-700"
                }`}
              >
                {liveMetrics.roiPct.toFixed(1)}%
              </p>
            </div>
            <div className="p-3 rounded bg-slate-50 border border-slate-200/80">
              <p className="text-[11px] font-sans text-slate-500">Net Margin</p>
              <p className="text-lg font-bold text-slate-900 mt-0.5">
                {liveMetrics.marginPct.toFixed(1)}%
              </p>
            </div>
            <div className="p-3 rounded bg-slate-50 border border-slate-200/80">
              <p className="text-[11px] font-sans text-slate-500">Total Amazon Fees</p>
              <p className="text-lg font-bold text-slate-900 mt-0.5">
                ${liveMetrics.totalFees.toFixed(2)}
              </p>
            </div>
          </div>

          {/* Interactive Inputs */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
            <label className="block">
              <span className="text-slate-600 font-medium">ASIN</span>
              <input
                type="text"
                value={asinInput}
                onChange={(e) => setAsinInput(e.target.value.toUpperCase())}
                className="mt-1 w-full px-2.5 py-1.5 font-mono border border-slate-300 rounded focus:outline-none focus:border-blue-700"
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="text-slate-600 font-medium">Product Title</span>
              <input
                type="text"
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
                className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded focus:outline-none focus:border-blue-700"
              />
            </label>

            <label className="block">
              <span className="text-slate-600 font-medium">Buy Box Price ($)</span>
              <input
                type="number"
                step="0.01"
                value={buyBoxPrice}
                onChange={(e) => setBuyBoxPrice(Number(e.target.value) || 0)}
                className="mt-1 w-full px-2.5 py-1.5 font-mono tabular-nums border border-slate-300 rounded focus:outline-none focus:border-blue-700"
              />
            </label>
            <label className="block">
              <span className="text-slate-600 font-medium">Wholesale Cost ($)</span>
              <input
                type="number"
                step="0.01"
                value={wholesaleCost}
                onChange={(e) => setWholesaleCost(Number(e.target.value) || 0)}
                className="mt-1 w-full px-2.5 py-1.5 font-mono tabular-nums border border-slate-300 rounded focus:outline-none focus:border-blue-700"
              />
            </label>
            <label className="block">
              <span className="text-slate-600 font-medium">FBA Pick &amp; Pack ($)</span>
              <input
                type="number"
                step="0.01"
                value={fbaPickPackFee}
                onChange={(e) => setFbaPickPackFee(Number(e.target.value) || 0)}
                className="mt-1 w-full px-2.5 py-1.5 font-mono tabular-nums border border-slate-300 rounded focus:outline-none focus:border-blue-700"
              />
            </label>

            <label className="block">
              <span className="text-slate-600 font-medium">BSR Rank</span>
              <input
                type="number"
                value={bsr}
                onChange={(e) => setBsr(Number(e.target.value) || 1)}
                className="mt-1 w-full px-2.5 py-1.5 font-mono tabular-nums border border-slate-300 rounded focus:outline-none focus:border-blue-700"
              />
            </label>
            <label className="block">
              <span className="text-slate-600 font-medium">Active FBA Offers</span>
              <input
                type="number"
                value={fbaOffers}
                onChange={(e) => setFbaOffers(Number(e.target.value) || 1)}
                className="mt-1 w-full px-2.5 py-1.5 font-mono tabular-nums border border-slate-300 rounded focus:outline-none focus:border-blue-700"
              />
            </label>
            <label className="block">
              <span className="text-slate-600 font-medium">Est. Monthly Units</span>
              <input
                type="number"
                value={monthlyUnits}
                onChange={(e) => setMonthlyUnits(Number(e.target.value) || 0)}
                className="mt-1 w-full px-2.5 py-1.5 font-mono tabular-nums border border-slate-300 rounded focus:outline-none focus:border-blue-700"
              />
            </label>

            <label className="block">
              <span className="text-slate-600 font-medium">Test PO Qty (Units)</span>
              <input
                type="number"
                value={poUnits}
                onChange={(e) => setPoUnits(Math.max(1, Number(e.target.value) || 1))}
                className="mt-1 w-full px-2.5 py-1.5 font-mono tabular-nums border border-slate-300 rounded focus:outline-none focus:border-blue-700"
              />
            </label>
            <label className="block">
              <span className="text-slate-600 font-medium">IP Risk Level</span>
              <select
                value={ipRisk}
                onChange={(e) => setIpRisk(e.target.value as "None" | "Moderate" | "High")}
                className="mt-1 w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white focus:outline-none focus:border-blue-700"
              >
                <option value="None">None</option>
                <option value="Moderate">Moderate</option>
                <option value="High">High</option>
              </select>
            </label>
            <div className="flex items-end gap-4 pb-1">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={amazonOnListing}
                  onChange={(e) => setAmazonOnListing(e.target.checked)}
                  className="rounded border-slate-300 text-blue-700"
                />
                <span className="text-slate-700">Amazon Retail</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={mapEnforced}
                  onChange={(e) => setMapEnforced(e.target.checked)}
                  className="rounded border-slate-300 text-blue-700"
                />
                <span className="text-slate-700">MAP</span>
              </label>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4 text-xs font-mono tabular-nums text-slate-600">
            <span>
              Breakeven Cost: <strong className="text-slate-900">${liveMetrics.breakevenCost.toFixed(2)}</strong>
            </span>
            <span>
              PO Capital Required: <strong className="text-slate-900">${totalPoSpend.toLocaleString()}</strong>
            </span>
            <span>
              Est. PO Net Profit:{" "}
              <strong className={totalPoNetProfit >= 0 ? "text-emerald-700" : "text-red-700"}>
                ${totalPoNetProfit.toLocaleString()}
              </strong>
            </span>
          </div>
        </div>
      </div>

      {/* 90-Day Price & BSR Chart */}
      <PriceBsrChart data={activeBase.history90d} asin={asinInput} />

      {/* 15-Criteria Scorecard */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              15-Criteria WholesaleOS Viability Breakdown
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {aiResult ? "AI Product Intelligence Underwriting" : "Live Algorithmic Scoring"}
            </p>
          </div>
          <span className="text-xs font-mono text-slate-600 tabular-nums">
            {displayedCriteria.filter((c) => c.status === "Pass").length} Pass ·{" "}
            {displayedCriteria.filter((c) => c.status === "Caution").length} Caution ·{" "}
            {displayedCriteria.filter((c) => c.status === "Fail").length} Fail
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                <th className="py-2.5 px-5">Criterion</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4 text-right">Score</th>
                <th className="py-2.5 px-5">Underwriting Finding</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {displayedCriteria.map((criterion) => (
                <tr key={criterion.name} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-5 font-medium text-slate-900">
                    {criterion.name}
                  </td>
                  <td className="py-2.5 px-4">
                    <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
                      {statusIcon(criterion.status)}
                      {criterion.status}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-800">
                    {criterion.score}/10
                  </td>
                  <td className="py-2.5 px-5 text-slate-600">{criterion.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
