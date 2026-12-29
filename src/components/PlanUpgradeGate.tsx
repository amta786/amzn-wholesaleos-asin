import React from "react";
import { Lock, ArrowUpRight, CheckCircle2 } from "lucide-react";
import {
  PRICING_PLANS,
  formatUsd,
  type PlanId,
} from "../data/plans";

interface PlanUpgradeGateProps {
  featureName: string;
  description: string;
  requiredPlanId: PlanId;
  currentPlanName: string;
  isExpired: boolean;
  onUpgrade: (planId: PlanId) => void;
  onOpenAccount: () => void;
}

export const PlanUpgradeGate: React.FC<PlanUpgradeGateProps> = ({
  featureName,
  description,
  requiredPlanId,
  currentPlanName,
  isExpired,
  onUpgrade,
  onOpenAccount,
}) => {
  const requiredPlan =
    PRICING_PLANS.find((p) => p.id === requiredPlanId) || PRICING_PLANS[1];

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-8 max-w-2xl mx-auto mt-6">
      <div className="flex items-start gap-4">
        <div className="w-10 h-10 rounded-md bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
          <Lock className="w-5 h-5 text-slate-700" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-mono text-slate-500">
            {isExpired
              ? "Subscription Required · Free Trial Ended"
              : `Plan Access Gate · Current Plan: ${currentPlanName}`}
          </p>
          <h1 className="font-display text-xl font-bold text-slate-900 mt-1">
            {isExpired
              ? `Reactivate your plan to access ${featureName}`
              : `${featureName} requires ${requiredPlan.name}`}
          </h1>
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
            {description}
          </p>

          <div className="mt-5 p-4 rounded-md bg-slate-50 border border-slate-200">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="font-display text-sm font-semibold text-slate-900">
                {requiredPlan.name} · 50% off
              </span>
              <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                <span className="text-xs font-normal text-slate-400 line-through mr-1.5">
                  {formatUsd(requiredPlan.originalMonthlyUsd)}
                </span>
                {formatUsd(requiredPlan.monthlyUsd)}/mo{" "}
                <span className="text-xs font-normal text-slate-500">
                  · ₹{requiredPlan.monthlyInr.toLocaleString()}/mo
                </span>
              </span>
            </div>
            <ul className="mt-3 space-y-1.5 text-xs text-slate-700">
              {requiredPlan.features.map((feat) => (
                <li key={feat} className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onUpgrade(requiredPlanId)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isExpired
                ? "Activate Plan via Razorpay"
                : `Upgrade to ${requiredPlan.name}`}
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onOpenAccount}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              View Account &amp; Entitlements
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
