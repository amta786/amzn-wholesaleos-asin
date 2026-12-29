import React, { useMemo, useState } from "react";
import { Download, Trash2, ArrowUpDown, ExternalLink } from "lucide-react";
import type { AsinRecord, ViabilityVerdict } from "../types/wholesale";
import { computeAsinMetrics } from "../data/seedCatalog";

interface PerformanceMatrixViewProps {
  watchlist: AsinRecord[];
  onInspectAsin: (id: string) => void;
  onRemoveAsin: (id: string) => void;
}

type SortKey = "score" | "roi" | "netProfit" | "bsr" | "monthlyUnits";

function verdictTextClass(verdict: ViabilityVerdict): string {
  switch (verdict) {
    case "Highly Viable":
      return "text-emerald-700 font-semibold";
    case "Viable":
      return "text-blue-700 font-semibold";
    case "Marginal":
      return "text-amber-700 font-semibold";
    case "Not Viable":
      return "text-red-700 font-semibold";
  }
}

export const PerformanceMatrixView: React.FC<PerformanceMatrixViewProps> = ({
  watchlist,
  onInspectAsin,
  onRemoveAsin,
}) => {
  const [search, setSearch] = useState("");
  const [verdictFilter, setVerdictFilter] = useState<string>("All");
  const [sortBy, setSortBy] = useState<SortKey>("score");

  const enrichedRows = useMemo(() => {
    return watchlist
      .map((item) => {
        const metrics = computeAsinMetrics({
          buyBoxPrice: item.buyBoxPrice,
          wholesaleCost: item.wholesaleCost,
          prepAndInbound: item.prepAndInbound,
          referralFeePct: item.referralFeePct,
          fbaPickPackFee: item.fbaPickPackFee,
          bsr: item.bsr,
          bsrTopPct: item.bsrTopPct,
          fbaOffers: item.fbaOffers,
          amazonOnListing: item.amazonOnListing,
          amazonBuyBoxShare: item.amazonBuyBoxShare,
          monthlyUnits: item.monthlyUnits,
          rating: item.rating,
          ipRisk: item.ipRisk,
          hazmat: item.hazmat,
          mapEnforced: item.mapEnforced,
        });
        return { item, metrics };
      })
      .filter(({ item }) => {
        const q = search.trim().toLowerCase();
        const matchesQuery =
          !q ||
          item.asin.toLowerCase().includes(q) ||
          item.title.toLowerCase().includes(q) ||
          item.brand.toLowerCase().includes(q);
        const matchesVerdict =
          verdictFilter === "All" || item.verdict === verdictFilter;
        return matchesQuery && matchesVerdict;
      })
      .sort((a, b) => {
        if (sortBy === "score") return b.item.overallScore - a.item.overallScore;
        if (sortBy === "roi") return b.metrics.roiPct - a.metrics.roiPct;
        if (sortBy === "netProfit") return b.metrics.netProfit - a.metrics.netProfit;
        if (sortBy === "bsr") return a.item.bsr - b.item.bsr;
        return b.item.monthlyUnits - a.item.monthlyUnits;
      });
  }, [watchlist, search, verdictFilter, sortBy]);

  const handleExportCsv = () => {
    const headers = [
      "ASIN",
      "Brand",
      "Title",
      "Category",
      "BuyBox",
      "WholesaleCost",
      "TotalFees",
      "NetProfit",
      "ROI%",
      "Margin%",
      "BSR",
      "FBAOffers",
      "Score",
      "Verdict",
    ];
    const lines = enrichedRows.map(({ item, metrics }) =>
      [
        item.asin,
        `"${item.brand.replace(/"/g, '""')}"`,
        `"${item.title.replace(/"/g, '""')}"`,
        `"${item.category.replace(/"/g, '""')}"`,
        item.buyBoxPrice.toFixed(2),
        item.wholesaleCost.toFixed(2),
        metrics.totalFees.toFixed(2),
        metrics.netProfit.toFixed(2),
        metrics.roiPct.toFixed(1),
        metrics.marginPct.toFixed(1),
        item.bsr,
        item.fbaOffers,
        item.overallScore,
        item.verdict,
      ].join(",")
    );
    const csv = [headers.join(","), ...lines].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "wholesaleos-performance-matrix.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const viableCount = watchlist.filter(
    (w) => w.verdict === "Highly Viable" || w.verdict === "Viable"
  ).length;

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-xl font-bold text-slate-900">
              Performance Matrix &amp; Shortlist
            </h1>
            <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
              {watchlist.length} Saved ASINs · {viableCount} Viable / Highly Viable
            </p>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={enrichedRows.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export Matrix CSV
          </button>
        </div>

        {/* Filter & Sort Controls */}
        <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              placeholder="Search ASIN, brand, or title..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-64 px-3 py-1.5 text-xs border border-slate-300 rounded focus:outline-none focus:border-blue-700"
            />
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
              {["All", "Highly Viable", "Viable", "Marginal", "Not Viable"].map(
                (tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setVerdictFilter(tab)}
                    className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      verdictFilter === tab
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {tab}
                  </button>
                )
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-500" />
            <span className="text-slate-500">Sort:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="px-2.5 py-1.5 border border-slate-300 rounded bg-white text-slate-800 focus:outline-none focus:border-blue-700"
            >
              <option value="score">Viability Score</option>
              <option value="roi">Highest ROI %</option>
              <option value="netProfit">Net Profit / Unit</option>
              <option value="bsr">Lowest BSR</option>
              <option value="monthlyUnits">Monthly Units</option>
            </select>
          </div>
        </div>
      </div>

      {/* Data Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {enrichedRows.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-slate-900">
              No matching ASINs in your Performance Matrix
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Clear your filters or analyze and save a new product in Asinator.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                  <th className="py-2.5 px-4">ASIN / Product</th>
                  <th className="py-2.5 px-3 text-right">Buy Box</th>
                  <th className="py-2.5 px-3 text-right">COGS</th>
                  <th className="py-2.5 px-3 text-right">Net Profit</th>
                  <th className="py-2.5 px-3 text-right">ROI</th>
                  <th className="py-2.5 px-3 text-right">BSR</th>
                  <th className="py-2.5 px-3 text-right">Units/Mo</th>
                  <th className="py-2.5 px-3 text-right">FBA</th>
                  <th className="py-2.5 px-3 text-right">Score</th>
                  <th className="py-2.5 px-4">Verdict</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {enrichedRows.map(({ item, metrics }) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 max-w-[260px]">
                      <div className="font-mono text-slate-900 font-semibold">
                        {item.asin}{" "}
                        <span className="font-sans font-normal text-slate-500">
                          · {item.brand}
                        </span>
                      </div>
                      <div className="text-slate-600 truncate mt-0.5">
                        {item.title}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-800">
                      ${item.buyBoxPrice.toFixed(2)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-800">
                      ${item.wholesaleCost.toFixed(2)}
                    </td>
                    <td
                      className={`py-3 px-3 text-right font-mono tabular-nums font-semibold ${
                        metrics.netProfit > 0 ? "text-emerald-700" : "text-red-700"
                      }`}
                    >
                      ${metrics.netProfit.toFixed(2)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900">
                      {metrics.roiPct.toFixed(1)}%
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                      #{item.bsr.toLocaleString()}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                      {item.monthlyUnits.toLocaleString()}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                      {item.fbaOffers}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-slate-900">
                      {item.overallScore}
                    </td>
                    <td className={`py-3 px-4 whitespace-nowrap ${verdictTextClass(item.verdict)}`}>
                      {item.verdict}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onInspectAsin(item.id)}
                          title="Open in Asinator"
                          className="p-1 text-blue-700 hover:text-blue-900 cursor-pointer"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveAsin(item.id)}
                          title="Remove from Matrix"
                          className="p-1 text-slate-400 hover:text-red-700 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
