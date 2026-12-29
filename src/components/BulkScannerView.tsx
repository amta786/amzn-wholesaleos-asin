import React, { useMemo, useState } from "react";
import { Upload, Play, BookmarkPlus, Download } from "lucide-react";
import type { AsinRecord, BulkScanRow } from "../types/wholesale";
import type { PlanId } from "../data/plans";
import { computeAsinMetrics } from "../data/seedCatalog";

interface BulkScannerViewProps {
  maxBulkScanRows: number;
  planName: string;
  onSaveScannedAsin: (record: AsinRecord) => void;
  onUpgradeRequired: (planId: PlanId) => void;
}

const DEFAULT_SHEET = `B00004OCNS, 5.15, 11.95, 342, 7, false, OXO, OXO Good Grips Swivel Vegetable Peeler, Home & Kitchen
B01451520G, 7.10, 16.99, 890, 6, false, ThermoPro, ThermoPro TP03 Digital Meat Thermometer, Patio Lawn & Garden
B07Q33W6G2, 23.50, 44.99, 2450, 9, true, Simplehuman, Simplehuman 10L Step Trash Can, Home & Kitchen
B09V3KXJPB, 11.40, 24.98, 1420, 11, false, Bosch, Bosch 21-Piece Black Oxide Drill Bit Set, Tools & Home Improvement
B07ZPKN6YR, 9.80, 15.97, 195, 24, true, CeraVe, CeraVe Foaming Facial Cleanser 16oz, Beauty & Personal Care
B08B7R9X2M, 6.20, 18.49, 1850, 5, false, Gorilla Grip, Gorilla Grip Cutting Board Set, Home & Kitchen
B09L4M2K1P, 14.80, 27.95, 3900, 13, false, Stanley, Stanley 16oz Classic Trigger Mug, Sports & Outdoors`;

function parseCatalogLines(raw: string): BulkScanRow[] {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.toLowerCase().startsWith("asin"));

  return lines.map((line, index) => {
    const parts = line.split(",").map((p) => p.trim());
    const asin = (parts[0] || `SKU${index + 1}`).toUpperCase();
    const wholesaleCost = Number(parts[1]) || 8.0;
    const buyBoxPrice = Number(parts[2]) || 21.99;
    const bsr = Number(parts[3]) || 2500;
    const fbaOffers = Number(parts[4]) || 8;
    const amazonOnListing = (parts[5] || "false").toLowerCase() === "true";
    const brand = parts[6] || "Wholesale Brand";
    const title = parts[7] || `Scanned Product ${asin}`;
    const category = parts[8] || "Home & Kitchen";

    const computed = computeAsinMetrics({
      buyBoxPrice,
      wholesaleCost,
      prepAndInbound: 0.55,
      referralFeePct: 15,
      fbaPickPackFee: buyBoxPrice > 30 ? 5.2 : 3.6,
      bsr,
      bsrTopPct: bsr < 1000 ? 0.2 : bsr < 5000 ? 0.8 : 2.1,
      fbaOffers,
      amazonOnListing,
      amazonBuyBoxShare: amazonOnListing ? 45 : 0,
      monthlyUnits: Math.max(80, Math.round(18000 / Math.max(50, Math.sqrt(bsr)))),
      rating: 4.6,
      ipRisk: "None",
      hazmat: false,
      mapEnforced: true,
    });

    return {
      id: `scan-${index}-${asin}`,
      asin,
      title,
      brand,
      category,
      buyBoxPrice,
      wholesaleCost,
      fbaFees: computed.totalFees,
      netProfit: computed.netProfit,
      roiPct: computed.roiPct,
      marginPct: computed.marginPct,
      bsr,
      fbaOffers,
      amazonOnListing,
      overallScore: computed.overallScore,
      verdict: computed.verdict,
    };
  });
}

export const BulkScannerView: React.FC<BulkScannerViewProps> = ({
  maxBulkScanRows,
  planName,
  onSaveScannedAsin,
  onUpgradeRequired,
}) => {
  const [rawInput, setRawInput] = useState(DEFAULT_SHEET);
  const [rows, setRows] = useState<BulkScanRow[]>(() =>
    parseCatalogLines(DEFAULT_SHEET).slice(0, maxBulkScanRows)
  );
  const [minRoi, setMinRoi] = useState<number>(20);
  const [excludeAmazon, setExcludeAmazon] = useState<boolean>(false);
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});
  const [limitNotice, setLimitNotice] = useState<string | null>(null);

  const filteredRows = useMemo(() => {
    return rows.filter((r) => {
      if (r.roiPct < minRoi) return false;
      if (excludeAmazon && r.amazonOnListing) return false;
      return true;
    });
  }, [rows, minRoi, excludeAmazon]);

  const applyScanWithPlanLimit = (text: string) => {
    const parsed = parseCatalogLines(text);
    if (parsed.length > maxBulkScanRows) {
      setRows(parsed.slice(0, maxBulkScanRows));
      setLimitNotice(
        `Scanned first ${maxBulkScanRows.toLocaleString()} of ${parsed.length.toLocaleString()} SKUs (${planName} batch limit). Upgrade for larger price sheets.`
      );
    } else {
      setRows(parsed);
      setLimitNotice(null);
    }
  };

  const handleRunScan = () => {
    applyScanWithPlanLimit(rawInput);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || "");
      setRawInput(text);
      applyScanWithPlanLimit(text);
    };
    reader.readAsText(file);
  };

  const handleSaveRow = (row: BulkScanRow) => {
    const computed = computeAsinMetrics({
      buyBoxPrice: row.buyBoxPrice,
      wholesaleCost: row.wholesaleCost,
      prepAndInbound: 0.55,
      referralFeePct: 15,
      fbaPickPackFee: row.buyBoxPrice > 30 ? 5.2 : 3.6,
      bsr: row.bsr,
      bsrTopPct: row.bsr < 1000 ? 0.2 : 0.8,
      fbaOffers: row.fbaOffers,
      amazonOnListing: row.amazonOnListing,
      amazonBuyBoxShare: row.amazonOnListing ? 45 : 0,
      monthlyUnits: 450,
      rating: 4.6,
      ipRisk: "None",
      hazmat: false,
      mapEnforced: true,
    });

    const record: AsinRecord = {
      id: `asin-scan-${row.asin}`,
      asin: row.asin,
      title: row.title,
      brand: row.brand,
      category: row.category,
      buyBoxPrice: row.buyBoxPrice,
      wholesaleCost: row.wholesaleCost,
      prepAndInbound: 0.55,
      referralFeePct: 15,
      fbaPickPackFee: row.buyBoxPrice > 30 ? 5.2 : 3.6,
      bsr: row.bsr,
      bsrTopPct: row.bsr < 1000 ? 0.2 : 0.8,
      fbaOffers: row.fbaOffers,
      fbmOffers: 3,
      amazonOnListing: row.amazonOnListing,
      amazonBuyBoxShare: row.amazonOnListing ? 45 : 0,
      monthlyUnits: 450,
      rating: 4.6,
      reviewCount: 4200,
      ipRisk: "None",
      hazmat: false,
      mapEnforced: true,
      overallScore: computed.overallScore,
      verdict: computed.verdict,
      executiveSummary: `Bulk scanned SKU from distributor price sheet (${row.roiPct.toFixed(
        1
      )}% ROI, $${row.netProfit.toFixed(2)} net profit/unit).`,
      recommendedMaxCost: computed.recommendedMaxCost,
      recommendedOrderUnits: computed.recommendedOrderUnits,
      riskFlags: computed.riskFlags,
      strengths: computed.strengths,
      criteria: computed.criteria,
      history90d: Array.from({ length: 12 }, (_, idx) => ({
        day: idx * 7,
        dateLabel: `Day ${idx * 7}`,
        buyBoxPrice: Number((row.buyBoxPrice * (0.98 + (idx % 3) * 0.015)).toFixed(2)),
        avgPrice90d: row.buyBoxPrice,
        bsr: Math.round(row.bsr * (0.92 + (idx % 4) * 0.05)),
      })),
      savedAt: new Date().toISOString().slice(0, 10),
    };

    onSaveScannedAsin(record);
    setSavedIds((prev) => ({ ...prev, [row.id]: true }));
  };

  const handleDownloadFiltered = () => {
    const headers = ["ASIN,Brand,Title,BuyBox,Cost,NetProfit,ROI%,BSR,Score,Verdict"];
    const body = filteredRows.map((r) =>
      [
        r.asin,
        `"${r.brand}"`,
        `"${r.title}"`,
        r.buyBoxPrice.toFixed(2),
        r.wholesaleCost.toFixed(2),
        r.netProfit.toFixed(2),
        r.roiPct.toFixed(1),
        r.bsr,
        r.overallScore,
        r.verdict,
      ].join(",")
    );
    const blob = new Blob([[...headers, ...body].join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "wholesaleos-filtered-winners.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-xl font-bold text-slate-900">
              Bulk Supplier Catalog Scanner
            </h1>
            <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
              Plan limit: {maxBulkScanRows.toLocaleString()} SKUs / CSV batch ({planName})
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              Upload CSV
              <input
                type="file"
                accept=".csv,.txt"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
            <button
              type="button"
              onClick={handleRunScan}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              Scan Price Sheet
            </button>
          </div>
        </div>

        <textarea
          rows={5}
          value={rawInput}
          onChange={(e) => setRawInput(e.target.value)}
          className="mt-4 w-full p-3 font-mono text-xs border border-slate-300 rounded-md bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-700"
        />

        {limitNotice && (
          <div className="mt-3 p-3 rounded-md bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
            <span>{limitNotice}</span>
            <button
              type="button"
              onClick={() =>
                onUpgradeRequired(
                  maxBulkScanRows < 10000
                    ? "growth"
                    : maxBulkScanRows < 25000
                    ? "complete"
                    : "enterprise"
                )
              }
              className="font-semibold text-blue-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Upgrade Plan
            </button>
          </div>
        )}

        <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex flex-wrap items-center gap-5">
            <label className="inline-flex items-center gap-2">
              <span className="font-medium text-slate-700">Min ROI (%):</span>
              <input
                type="number"
                value={minRoi}
                onChange={(e) => setMinRoi(Number(e.target.value) || 0)}
                className="w-20 px-2 py-1 font-mono tabular-nums border border-slate-300 rounded"
              />
            </label>

            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={excludeAmazon}
                onChange={(e) => setExcludeAmazon(e.target.checked)}
                className="rounded border-slate-300 text-blue-700"
              />
              <span className="text-slate-700 font-medium">
                Exclude listings with Amazon Retail
              </span>
            </label>
          </div>

          <div className="flex items-center gap-4">
            <span className="font-mono text-slate-600 tabular-nums">
              {filteredRows.length} of {rows.length} SKUs matched
            </span>
            <button
              type="button"
              onClick={handleDownloadFiltered}
              disabled={filteredRows.length === 0}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-800 disabled:opacity-40 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export Filtered CSV
            </button>
          </div>
        </div>
      </div>

      {/* Results Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                <th className="py-2.5 px-4">ASIN / SKU</th>
                <th className="py-2.5 px-3 text-right">Buy Box</th>
                <th className="py-2.5 px-3 text-right">Cost</th>
                <th className="py-2.5 px-3 text-right">Net Profit</th>
                <th className="py-2.5 px-3 text-right">ROI</th>
                <th className="py-2.5 px-3 text-right">BSR</th>
                <th className="py-2.5 px-3 text-center">Amazon</th>
                <th className="py-2.5 px-3 text-right">Score</th>
                <th className="py-2.5 px-4">Verdict</th>
                <th className="py-2.5 px-4 text-right">Save</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredRows.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 max-w-[240px]">
                    <div className="font-mono font-semibold text-slate-900">
                      {row.asin}{" "}
                      <span className="font-sans font-normal text-slate-500">
                        · {row.brand}
                      </span>
                    </div>
                    <div className="text-slate-600 truncate mt-0.5">{row.title}</div>
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    ${row.buyBoxPrice.toFixed(2)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    ${row.wholesaleCost.toFixed(2)}
                  </td>
                  <td
                    className={`py-3 px-3 text-right font-mono tabular-nums font-semibold ${
                      row.netProfit > 0 ? "text-emerald-700" : "text-red-700"
                    }`}
                  >
                    ${row.netProfit.toFixed(2)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums font-medium">
                    {row.roiPct.toFixed(1)}%
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                    #{row.bsr.toLocaleString()}
                  </td>
                  <td className="py-3 px-3 text-center text-slate-700">
                    {row.amazonOnListing ? "Present" : "Absent"}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums font-bold">
                    {row.overallScore}
                  </td>
                  <td className="py-3 px-4 font-medium text-slate-800 whitespace-nowrap">
                    {row.verdict}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSaveRow(row)}
                      disabled={savedIds[row.id]}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded border border-slate-300 text-slate-800 hover:bg-slate-50 disabled:bg-emerald-50 disabled:text-emerald-800 disabled:border-emerald-200 cursor-pointer"
                    >
                      <BookmarkPlus className="w-3.5 h-3.5" />
                      {savedIds[row.id] ? "Saved" : "Add"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
