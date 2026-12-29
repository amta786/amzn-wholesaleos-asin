import React, { useMemo, useState } from "react";
import type { PriceBsrPoint } from "../types/wholesale";

interface PriceBsrChartProps {
  data: PriceBsrPoint[];
  asin: string;
}

export const PriceBsrChart: React.FC<PriceBsrChartProps> = ({ data, asin }) => {
  const [showBuyBox, setShowBuyBox] = useState(true);
  const [showAvg, setShowAvg] = useState(true);
  const [showBsr, setShowBsr] = useState(true);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const chart = useMemo(() => {
    const width = 760;
    const height = 250;
    const padLeft = 52;
    const padRight = 58;
    const padTop = 18;
    const padBottom = 30;
    const innerW = width - padLeft - padRight;
    const innerH = height - padTop - padBottom;

    const prices = data.flatMap((d) => [d.buyBoxPrice, d.avgPrice90d]);
    const minPrice = Math.max(0, Math.floor((Math.min(...prices) * 0.9) * 10) / 10);
    const maxPrice = Math.ceil((Math.max(...prices) * 1.1) * 10) / 10 || 10;

    const bsrs = data.map((d) => d.bsr);
    const minBsr = Math.max(1, Math.floor(Math.min(...bsrs) * 0.8));
    const maxBsr = Math.ceil(Math.max(...bsrs) * 1.2) || 1000;

    const xAt = (idx: number) =>
      padLeft + (data.length > 1 ? (idx / (data.length - 1)) * innerW : innerW / 2);

    const yPriceAt = (val: number) => {
      const ratio = (val - minPrice) / Math.max(0.01, maxPrice - minPrice);
      return padTop + innerH - ratio * innerH;
    };

    const yBsrAt = (val: number) => {
      const ratio = (val - minBsr) / Math.max(1, maxBsr - minBsr);
      return padTop + ratio * innerH;
    };

    const buyBoxPath = data
      .map((d, i) => `${i === 0 ? "M" : "L"} ${xAt(i).toFixed(1)} ${yPriceAt(d.buyBoxPrice).toFixed(1)}`)
      .join(" ");

    const avgPath = data
      .map((d, i) => `${i === 0 ? "M" : "L"} ${xAt(i).toFixed(1)} ${yPriceAt(d.avgPrice90d).toFixed(1)}`)
      .join(" ");

    const bsrPath = data
      .map((d, i) => `${i === 0 ? "M" : "L"} ${xAt(i).toFixed(1)} ${yBsrAt(d.bsr).toFixed(1)}`)
      .join(" ");

    const priceTicks = [0, 0.33, 0.66, 1].map((t) => ({
      y: padTop + innerH - t * innerH,
      value: minPrice + t * (maxPrice - minPrice),
    }));

    const bsrTicks = [0, 0.5, 1].map((t) => ({
      y: padTop + t * innerH,
      value: Math.round(minBsr + t * (maxBsr - minBsr)),
    }));

    return {
      width,
      height,
      padLeft,
      padRight,
      padTop,
      padBottom,
      innerW,
      innerH,
      xAt,
      yPriceAt,
      yBsrAt,
      buyBoxPath,
      avgPath,
      bsrPath,
      priceTicks,
      bsrTicks,
    };
  }, [data]);

  const activePoint = hoverIdx !== null ? data[hoverIdx] : data[data.length - 1];
  const activeIdx = hoverIdx !== null ? hoverIdx : data.length - 1;

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-5">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            90-Day Price &amp; BSR History
          </h3>
          <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
            {asin} · 30-point Keepa-grade cadence
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowBuyBox((v) => !v)}
            className={`px-2.5 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showBuyBox
                ? "bg-blue-50 border-blue-200 text-blue-800"
                : "bg-white border-slate-200 text-slate-500 hover:text-slate-900"
            }`}
          >
            Buy Box Price
          </button>
          <button
            type="button"
            onClick={() => setShowAvg((v) => !v)}
            className={`px-2.5 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showAvg
                ? "bg-slate-100 border-slate-300 text-slate-900"
                : "bg-white border-slate-200 text-slate-500 hover:text-slate-900"
            }`}
          >
            90d Avg
          </button>
          <button
            type="button"
            onClick={() => setShowBsr((v) => !v)}
            className={`px-2.5 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showBsr
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : "bg-white border-slate-200 text-slate-500 hover:text-slate-900"
            }`}
          >
            Sales Rank (BSR)
          </button>
        </div>
      </div>

      {activePoint && (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-xs text-slate-600 pb-3 mb-2 border-b border-slate-100 font-mono tabular-nums">
          <span className="font-sans font-medium text-slate-800">
            {activePoint.dateLabel}
          </span>
          <span>
            Buy Box:{" "}
            <strong className="text-blue-700">
              ${activePoint.buyBoxPrice.toFixed(2)}
            </strong>
          </span>
          <span>
            90d Avg:{" "}
            <strong className="text-slate-900">
              ${activePoint.avgPrice90d.toFixed(2)}
            </strong>
          </span>
          <span>
            BSR:{" "}
            <strong className="text-emerald-700">
              #{activePoint.bsr.toLocaleString()}
            </strong>
          </span>
        </div>
      )}

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${chart.width} ${chart.height}`}
          className="w-full h-auto min-w-[540px] select-none"
          role="img"
          aria-label={`90 day price and BSR history chart for ${asin}`}
        >
          {chart.priceTicks.map((tick, idx) => (
            <g key={idx}>
              <line
                x1={chart.padLeft}
                y1={tick.y}
                x2={chart.width - chart.padRight}
                y2={tick.y}
                stroke="#E2E8F0"
                strokeWidth="1"
              />
              <text
                x={chart.padLeft - 8}
                y={tick.y + 4}
                textAnchor="end"
                className="fill-slate-500 text-[10px] font-mono tabular-nums"
              >
                ${tick.value.toFixed(2)}
              </text>
            </g>
          ))}

          {showBsr &&
            chart.bsrTicks.map((tick, idx) => (
              <text
                key={idx}
                x={chart.width - chart.padRight + 8}
                y={tick.y + 4}
                textAnchor="start"
                className="fill-emerald-700 text-[10px] font-mono tabular-nums"
              >
                #{tick.value.toLocaleString()}
              </text>
            ))}

          {data.map((d, i) => {
            if (i % 6 !== 0 && i !== data.length - 1) return null;
            return (
              <text
                key={d.day}
                x={chart.xAt(i)}
                y={chart.height - 8}
                textAnchor="middle"
                className="fill-slate-500 text-[10px] font-mono"
              >
                {d.dateLabel}
              </text>
            );
          })}

          {showAvg && (
            <path
              d={chart.avgPath}
              fill="none"
              stroke="#64748B"
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />
          )}

          {showBsr && (
            <path
              d={chart.bsrPath}
              fill="none"
              stroke="#15803D"
              strokeWidth="1.75"
              strokeOpacity="0.85"
            />
          )}

          {showBuyBox && (
            <path
              d={chart.buyBoxPath}
              fill="none"
              stroke="#1D4ED8"
              strokeWidth="2.25"
            />
          )}

          {activePoint && (
            <g>
              <line
                x1={chart.xAt(activeIdx)}
                y1={chart.padTop}
                x2={chart.xAt(activeIdx)}
                y2={chart.height - chart.padBottom}
                stroke="#94A3B8"
                strokeWidth="1"
                strokeDasharray="2 2"
              />
              {showBuyBox && (
                <circle
                  cx={chart.xAt(activeIdx)}
                  cy={chart.yPriceAt(activePoint.buyBoxPrice)}
                  r="4"
                  fill="#1D4ED8"
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                />
              )}
              {showBsr && (
                <circle
                  cx={chart.xAt(activeIdx)}
                  cy={chart.yBsrAt(activePoint.bsr)}
                  r="4"
                  fill="#15803D"
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                />
              )}
            </g>
          )}

          {data.map((d, i) => {
            const sliceW = chart.innerW / Math.max(1, data.length);
            return (
              <rect
                key={d.day}
                x={chart.xAt(i) - sliceW / 2}
                y={chart.padTop}
                width={sliceW}
                height={chart.innerH}
                fill="transparent"
                className="cursor-crosshair"
                onMouseEnter={() => setHoverIdx(i)}
                onMouseLeave={() => setHoverIdx(null)}
              />
            );
          })}
        </svg>
      </div>
    </div>
  );
};
