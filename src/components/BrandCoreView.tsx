import React, { useState } from "react";
import { ShieldCheck, Sparkles, Loader2, ArrowUpRight, AlertTriangle, CheckCircle2, XCircle, Lock } from "lucide-react";
import type { BrandRiskRating, BrandVetReport, BrandVerdict } from "../types/wholesale";
import type { AuthUser, PlanId } from "../data/plans";
import { parseApiResponse } from "../utils/api";

interface BrandCoreViewProps {
  brands: BrandVetReport[];
  authToken: string;
  currentUser: AuthUser;
  onSaveBrand: (report: BrandVetReport) => void;
  onCreateSupplierFromBrand: (brand: BrandVetReport) => void;
  onUserUpdated: (user: AuthUser) => void;
  onUpgradeRequired: (planId: PlanId) => void;
}

function brandVerdictClass(verdict: BrandVerdict): string {
  switch (verdict) {
    case "Viable for Outreach":
      return "bg-emerald-50 text-emerald-800 border-emerald-200";
    case "Proceed with Caution":
      return "bg-amber-50 text-amber-800 border-amber-200";
    case "Not Viable":
      return "bg-red-50 text-red-800 border-red-200";
  }
}

function riskIcon(rating: BrandRiskRating) {
  if (rating === "Low Risk") {
    return <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />;
  }
  if (rating === "Moderate Risk") {
    return <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />;
  }
  return <XCircle className="w-4 h-4 text-red-700 shrink-0" />;
}

export const BrandCoreView: React.FC<BrandCoreViewProps> = ({
  brands,
  authToken,
  currentUser,
  onSaveBrand,
  onCreateSupplierFromBrand,
  onUserUpdated,
  onUpgradeRequired,
}) => {
  const ent = currentUser.entitlements;
  const brandAuditsUsed = currentUser.usage.brandAudits;
  const brandAuditsLimit = ent.maxBrandAuditsPerMonth;
  const atBrandLimit = brandAuditsLimit !== null && brandAuditsUsed >= brandAuditsLimit;
  const [selectedId, setSelectedId] = useState(brands[0]?.id || "");
  const activeBrand = brands.find((b) => b.id === selectedId) || brands[0];

  const [brandName, setBrandName] = useState("");
  const [website, setWebsite] = useState("");
  const [category, setCategory] = useState("Home & Kitchen");
  const [estimatedCatalogSize, setEstimatedCatalogSize] = useState(120);
  const [amazonRetailPresence, setAmazonRetailPresence] = useState("Low (<15% of ASINs)");
  const [avgFbaSellers, setAvgFbaSellers] = useState(8);
  const [mapPolicyKnown, setMapPolicyKnown] = useState("Yes — Enforced");
  const [notes, setNotes] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleVetNewBrand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!brandName.trim()) return;
    if (!ent.aiUnderwriting) {
      setError("AI BrandCore risk vetting requires the Growth Wholesale plan or higher.");
      onUpgradeRequired("growth");
      return;
    }
    if (atBrandLimit) {
      setError(`Monthly BrandCore audit limit (${brandAuditsLimit}) reached on ${ent.planName}.`);
      onUpgradeRequired(ent.planId === "starter" ? "growth" : "complete");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/vet-brand", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          brandName: brandName.trim(),
          website: website.trim(),
          category,
          estimatedCatalogSize,
          amazonRetailPresence,
          avgFbaSellers,
          mapPolicyKnown,
          notes: notes.trim(),
        }),
      });
      const data = await parseApiResponse<any>(response);
      if (!response.ok) {
        if (response.status === 403 && data.requiredPlan) {
          onUpgradeRequired(data.requiredPlan as PlanId);
        }
        throw new Error(data.error || "Failed to vet brand.");
      }
      if (data.user) {
        onUserUpdated(data.user);
      }

      const newReport: BrandVetReport = {
        id: `brand-${Date.now()}`,
        brandName: brandName.trim(),
        website: website.trim() || "—",
        category,
        estimatedCatalogSize,
        amazonRetailPresence,
        avgFbaSellers,
        mapPolicyKnown,
        brandScore: Number(data.brandScore ?? 70),
        verdict: data.verdict as BrandVerdict,
        summary: data.summary,
        outreachAngle: data.outreachAngle,
        parameters: data.parameters || [],
        aiAnalyzed: true,
        vettedAt: new Date().toISOString().slice(0, 10),
      };

      onSaveBrand(newReport);
      setSelectedId(newReport.id);
      setBrandName("");
      setWebsite("");
      setNotes("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to run BrandCore audit.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & New Brand Audit Form */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h1 className="font-display text-xl font-bold text-slate-900">
              BrandCore 11-Parameter Risk Vetting
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Screen wholesale brands for IP complaints, hazmat catalog exposure, and Amazon dominance before outreach
            </p>
          </div>
        </div>

        <form onSubmit={handleVetNewBrand} className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <label className="block">
            <span className="font-medium text-slate-700">Brand Name *</span>
            <input
              type="text"
              required
              placeholder="e.g. KitchenAid, Rubbermaid"
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              className="mt-1 w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:border-blue-700"
            />
          </label>
          <label className="block">
            <span className="font-medium text-slate-700">Brand Website</span>
            <input
              type="text"
              placeholder="e.g. kitchenaid.com"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              className="mt-1 w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:border-blue-700"
            />
          </label>
          <label className="block">
            <span className="font-medium text-slate-700">Primary Category</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="mt-1 w-full px-3 py-2 border border-slate-300 rounded bg-white focus:outline-none focus:border-blue-700"
            >
              <option>Home &amp; Kitchen</option>
              <option>Tools &amp; Home Improvement</option>
              <option>Beauty &amp; Personal Care</option>
              <option>Patio, Lawn &amp; Garden</option>
              <option>Office Products</option>
              <option>Health &amp; Household</option>
              <option>Electronics</option>
            </select>
          </label>
          <label className="block">
            <span className="font-medium text-slate-700">Amazon Retail Presence</span>
            <select
              value={amazonRetailPresence}
              onChange={(e) => setAmazonRetailPresence(e.target.value)}
              className="mt-1 w-full px-3 py-2 border border-slate-300 rounded bg-white focus:outline-none focus:border-blue-700"
            >
              <option>Minimal (&lt;5%)</option>
              <option>Low (&lt;15% of ASINs)</option>
              <option>Moderate (20%–45%)</option>
              <option>High (&gt;50% Buy Box)</option>
            </select>
          </label>

          <label className="block">
            <span className="font-medium text-slate-700">Est. Catalog SKUs</span>
            <input
              type="number"
              value={estimatedCatalogSize}
              onChange={(e) => setEstimatedCatalogSize(Number(e.target.value) || 10)}
              className="mt-1 w-full px-3 py-2 font-mono tabular-nums border border-slate-300 rounded focus:outline-none focus:border-blue-700"
            />
          </label>
          <label className="block">
            <span className="font-medium text-slate-700">Avg FBA Sellers / ASIN</span>
            <input
              type="number"
              value={avgFbaSellers}
              onChange={(e) => setAvgFbaSellers(Number(e.target.value) || 1)}
              className="mt-1 w-full px-3 py-2 font-mono tabular-nums border border-slate-300 rounded focus:outline-none focus:border-blue-700"
            />
          </label>
          <label className="block">
            <span className="font-medium text-slate-700">MAP Policy Status</span>
            <select
              value={mapPolicyKnown}
              onChange={(e) => setMapPolicyKnown(e.target.value)}
              className="mt-1 w-full px-3 py-2 border border-slate-300 rounded bg-white focus:outline-none focus:border-blue-700"
            >
              <option>Yes — Enforced</option>
              <option>No Known MAP</option>
              <option>Brand Direct Exclusive</option>
            </select>
          </label>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={loading || !brandName.trim()}
              className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white disabled:opacity-60 rounded-md transition-colors cursor-pointer ${
                !ent.aiUnderwriting || atBrandLimit
                  ? "bg-slate-800 hover:bg-slate-900"
                  : "bg-blue-700 hover:bg-blue-800"
              }`}
            >
              {loading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : !ent.aiUnderwriting || atBrandLimit ? (
                <Lock className="w-3.5 h-3.5" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              {loading
                ? "Vetting Brand..."
                : !ent.aiUnderwriting
                ? "AI Audit (Growth+)"
                : atBrandLimit
                ? "Limit Reached · Upgrade"
                : "Run BrandCore Audit"}
            </button>
          </div>
        </form>

        {error && (
          <div className="mt-4 p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-800">
            {error}
          </div>
        )}
      </div>

      {/* Saved Brands Tabs + Active Report */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 space-y-2">
          <p className="text-xs font-semibold text-slate-600 px-1">
            Vetted Brand Directory ({brands.length})
          </p>
          {brands.map((brand) => {
            const active = brand.id === activeBrand?.id;
            return (
              <button
                key={brand.id}
                type="button"
                onClick={() => setSelectedId(brand.id)}
                className={`w-full text-left p-4 rounded-lg border transition-colors cursor-pointer ${
                  active
                    ? "bg-white border-blue-700 ring-1 ring-blue-700"
                    : "bg-white border-slate-200 hover:border-slate-300"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-semibold text-slate-900">
                    {brand.brandName}
                  </span>
                  <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                    {brand.brandScore}/100
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
                  <span>{brand.category}</span>
                  <span className="font-medium text-slate-700">{brand.verdict}</span>
                </div>
              </button>
            );
          })}
        </div>

        {activeBrand && (
          <div className="lg:col-span-8 space-y-5">
            <div className="bg-white border border-slate-200 rounded-lg p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <ShieldCheck className="w-4 h-4 text-blue-700" />
                    <span>{activeBrand.website}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeBrand.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      ~{activeBrand.estimatedCatalogSize} SKUs
                    </span>
                  </div>
                  <h2 className="font-display text-xl font-bold text-slate-900 mt-1.5">
                    {activeBrand.brandName}
                  </h2>
                </div>

                <div className="flex items-center gap-3">
                  <span
                    className={`px-3 py-1 text-xs font-semibold rounded border ${brandVerdictClass(
                      activeBrand.verdict
                    )}`}
                  >
                    {activeBrand.verdict} ({activeBrand.brandScore}/100)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (!ent.outreachBridge) {
                        onUpgradeRequired("complete");
                        return;
                      }
                      onCreateSupplierFromBrand(activeBrand);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      ent.outreachBridge
                        ? "bg-slate-900 hover:bg-slate-800"
                        : "bg-slate-600 hover:bg-slate-700"
                    }`}
                  >
                    {!ent.outreachBridge && <Lock className="w-3.5 h-3.5" />}
                    {ent.outreachBridge
                      ? "Send to Supplier CRM"
                      : "Supplier Bridge (Complete+)"}
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <p className="mt-4 text-sm text-slate-700 leading-relaxed">
                {activeBrand.summary}
              </p>

              <div className="mt-4 p-4 rounded-md bg-slate-50 border border-slate-200/80 text-xs text-slate-700">
                <strong className="font-semibold text-slate-900">
                  Recommended Outreach Strategy:
                </strong>{" "}
                {activeBrand.outreachAngle}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">
                  11-Parameter BrandCore Evaluation
                </h3>
                <span className="text-xs font-mono text-slate-500">
                  Audited {activeBrand.vettedAt}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                      <th className="py-2.5 px-5">Parameter</th>
                      <th className="py-2.5 px-4">Risk Level</th>
                      <th className="py-2.5 px-4 text-right">Score</th>
                      <th className="py-2.5 px-5">Finding</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {activeBrand.parameters.map((param) => (
                      <tr key={param.parameter} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-5 font-medium text-slate-900">
                          {param.parameter}
                        </td>
                        <td className="py-2.5 px-4">
                          <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
                            {riskIcon(param.rating)}
                            {param.rating}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-800">
                          {param.score}/10
                        </td>
                        <td className="py-2.5 px-5 text-slate-600">
                          {param.finding}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
