import React, { useState } from "react";
import {
  ArrowRight,
  Check,
  BarChart3,
  ShieldCheck,
  Layers,
  Users,
} from "lucide-react";
import {
  PRICING_PLANS,
  formatUsd,
  type AuthUser,
  type BillingCycle,
  type PlanId,
} from "../data/plans";
import type { WorkspaceModule } from "../types/wholesale";

interface LandingPageProps {
  currentUser: AuthUser | null;
  onOpenWorkspace: (module?: WorkspaceModule) => void;
  onOpenAuth: (
    mode: "register" | "login" | "billing",
    planId?: PlanId,
    cycle?: BillingCycle
  ) => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  currentUser,
  onOpenWorkspace,
  onOpenAuth,
}) => {
  const [heroImgError, setHeroImgError] = useState(false);
  const [warehouseImgError, setWarehouseImgError] = useState(false);
  const [avatarImgError, setAvatarImgError] = useState(false);
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("monthly");

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            WholesaleOS
          </a>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-600">
            <a
              href="#orders"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              B2B Orders
            </a>
            <a
              href="#asinator"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Asinator
            </a>
            <a
              href="#brandcore"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              BrandCore
            </a>
            <a
              href="#pricing"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Pricing
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() =>
                currentUser
                  ? onOpenWorkspace("orders")
                  : onOpenAuth("register", "complete", billingCycle)
              }
              className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            >
              {currentUser ? "Open Workspace" : "Start 1-Month Trial"}
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main id="top">
        <section className="max-w-7xl mx-auto px-6 pt-14 pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-between py-2">
              <div>
                <p className="text-xs font-medium text-slate-500 mb-4">
                  Amazon FBA Wholesale Operating System · 1-Month Free Trial Included
                </p>
                <h1 className="font-display text-[clamp(2.25rem,3.8vw,3.4rem)] leading-[1.08] font-bold tracking-tight text-slate-900 text-balance max-w-xl">
                  Score Amazon ASINs and vet wholesale brands in seconds.
                </h1>
                <p className="mt-5 text-base leading-relaxed text-slate-600 max-w-lg">
                  Stop cross-referencing ten browser tabs, Keepa charts, and fragile
                  spreadsheets. WholesaleOS consolidates 15-criteria ASIN scoring,
                  11-point brand risk vetting, exact FBA fee math, and supplier
                  outreach—starting with a full 30-day free trial.
                </p>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-5">
                <button
                  type="button"
                  onClick={() =>
                    currentUser
                      ? onOpenWorkspace("orders")
                      : onOpenAuth("register", "complete", billingCycle)
                  }
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                >
                  {currentUser
                    ? "Launch B2B Order Workspace"
                    : "Start 1-Month Free Trial"}
                  <ArrowRight className="w-4 h-4" />
                </button>
                {!currentUser ? (
                  <button
                    type="button"
                    onClick={() => onOpenAuth("login", "complete", billingCycle)}
                    className="text-sm font-medium text-slate-700 hover:text-slate-900 underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Sign in to existing account
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpenWorkspace("inventory")}
                    className="text-sm font-medium text-slate-700 hover:text-slate-900 underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Check Warehouse Inventory
                  </button>
                )}
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[320px] rounded-lg border border-slate-200 bg-slate-900 overflow-hidden">
                {!heroImgError ? (
                  <img
                    src="/src/assets/images/hero_wholesale_analytics_1797825345972.jpg"
                    alt="WholesaleOS product research and inventory operations console"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgError(true)}
                    className="w-full h-full lg:h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full min-h-[320px] flex flex-col justify-center items-center p-8 bg-slate-900 text-slate-200">
                    <BarChart3 className="w-10 h-10 text-blue-400 mb-3" />
                    <p className="text-sm font-medium">
                      WholesaleOS Product Operations Console
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Full-width 4-column metric/mechanism strip */}
          <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-slate-200 bg-white rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
            <div className="p-5">
              <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                15 Criteria
              </p>
              <p className="text-sm font-medium text-slate-800 mt-1">
                Asinator Viability Engine
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Automated buy or no-buy verdict in under 3 seconds
              </p>
            </div>
            <div className="p-5">
              <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                11 Checks
              </p>
              <p className="text-sm font-medium text-slate-800 mt-1">
                BrandCore Risk Screening
              </p>
              <p className="text-xs text-slate-500 mt-1">
                IP complaints, hazmat ratio, MAP &amp; Amazon dominance
              </p>
            </div>
            <div className="p-5">
              <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                30-Day Trial
              </p>
              <p className="text-sm font-medium text-slate-800 mt-1">
                Immediate Workspace Access
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Test all modules for 1 month before paid billing starts
              </p>
            </div>
            <div className="p-5">
              <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                Stripe &amp; RZP
              </p>
              <p className="text-sm font-medium text-slate-800 mt-1">
                Global USD &amp; INR Checkout
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Verified Stripe subscriptions and Razorpay UPI/cards
              </p>
            </div>
          </div>
        </section>

        {/* Core Capabilities Bento Grid */}
        <section
          id="asinator"
          className="max-w-7xl mx-auto px-6 py-16 border-t border-slate-200"
        >
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-medium text-slate-500 mb-2">
              Core Sourcing Architecture
            </p>
            <h2 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-slate-900 text-balance">
              Built to replace fragmented research tabs with clear underwriting verdicts.
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* 01. Asinator (col-span-2) */}
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-lg p-7 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-4 mb-3">
                  <h3 className="font-display text-lg font-semibold text-slate-900">
                    01. Asinator Viability &amp; Profit Engine
                  </h3>
                  <span className="text-xs font-mono text-slate-500 tabular-nums">
                    15-Criteria Matrix
                  </span>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
                  Enter any ASIN or supplier SKU cost to evaluate Buy Box stability,
                  90-day BSR velocity, active FBA offer count, referral fees, and
                  landed ROI. Receive an unambiguous verdict—Highly Viable, Viable,
                  Marginal, or Not Viable—alongside recommended max unit cost and
                  initial purchase order sizing.
                </p>

                <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-4 pt-5 border-t border-slate-100 font-mono tabular-nums">
                  <div>
                    <p className="text-xs font-sans text-slate-500">Sample ASIN</p>
                    <p className="text-sm font-semibold text-slate-900 mt-0.5">
                      B00004OCNS
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-sans text-slate-500">Net Profit</p>
                    <p className="text-sm font-semibold text-emerald-700 mt-0.5">
                      +$3.17 / unit
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-sans text-slate-500">ROI / Margin</p>
                    <p className="text-sm font-semibold text-slate-900 mt-0.5">
                      61.6% · 26.5%
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-sans text-slate-500">Verdict</p>
                    <p className="text-sm font-semibold text-emerald-700 mt-0.5">
                      Highly Viable
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-6">
                <button
                  type="button"
                  onClick={() =>
                    currentUser
                      ? onOpenWorkspace("asinator")
                      : onOpenAuth("register", "complete", billingCycle)
                  }
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 hover:text-blue-800 cursor-pointer"
                >
                  Analyze an ASIN now
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* 02. BrandCore (col-span-1) */}
            <div
              id="brandcore"
              className="bg-white border border-slate-200 rounded-lg p-7 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-3 mb-3">
                  <h3 className="font-display text-lg font-semibold text-slate-900">
                    02. BrandCore Vetting
                  </h3>
                  <ShieldCheck className="w-4 h-4 text-blue-700 shrink-0" />
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Screen whole brands across 11 parameters before emailing a single
                  distributor: IP complaint clusters, hazmat percentage, MAP
                  enforcement, and Amazon Retail Buy Box share.
                </p>
                <ul className="mt-5 space-y-2 text-xs text-slate-700">
                  <li className="flex items-center justify-between py-1.5 border-b border-slate-100">
                    <span>IP Complaint Screening</span>
                    <span className="font-mono text-emerald-700">Verified</span>
                  </li>
                  <li className="flex items-center justify-between py-1.5 border-b border-slate-100">
                    <span>Hazmat Catalog Share</span>
                    <span className="font-mono text-slate-900 tabular-nums">&lt; 5%</span>
                  </li>
                  <li className="flex items-center justify-between py-1.5">
                    <span>Amazon Buy Box Dominance</span>
                    <span className="font-mono text-slate-900 tabular-nums">Tracked</span>
                  </li>
                </ul>
              </div>

              <div className="mt-6">
                <button
                  type="button"
                  onClick={() =>
                    currentUser
                      ? onOpenWorkspace("brandcore")
                      : onOpenAuth("register", "complete", billingCycle)
                  }
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 hover:text-blue-800 cursor-pointer"
                >
                  Open BrandCore
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* 03. B2B Order Management & Inventory Tracking */}
            <div id="orders" className="bg-white border border-slate-200 rounded-lg p-7 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-3 mb-3">
                  <h3 className="font-display text-lg font-semibold text-slate-900">
                    03. B2B Orders &amp; Inventory
                  </h3>
                  <Layers className="w-4 h-4 text-blue-700 shrink-0" />
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Batch-approve wholesale POs, import CSV order sheets, reserve
                  multi-warehouse stock in real time, and manage client credit limits
                  and resale certificates from one operational ledger.
                </p>
              </div>
              <div className="mt-6 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() =>
                    currentUser
                      ? onOpenWorkspace("orders")
                      : onOpenAuth("register", "complete", billingCycle)
                  }
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 hover:text-blue-800 cursor-pointer"
                >
                  Bulk Order Dashboard
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    currentUser
                      ? onOpenWorkspace("clients")
                      : onOpenAuth("register", "complete", billingCycle)
                  }
                  className="text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  Client Accounts
                </button>
              </div>
            </div>

            {/* 04. Supplier Intelligence CRM */}
            <div
              id="suppliers"
              className="lg:col-span-2 bg-white border border-slate-200 rounded-lg overflow-hidden grid grid-cols-1 md:grid-cols-12 items-stretch"
            >
              <div className="md:col-span-7 p-7 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-3 mb-3">
                    <h3 className="font-display text-lg font-semibold text-slate-900">
                      04. Supplier Intelligence CRM
                    </h3>
                    <Users className="w-4 h-4 text-blue-700 shrink-0" />
                  </div>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Convert vetted brands directly into tracked distributor
                    accounts. Log outreach dates, MOQ requirements, net payment
                    terms, lead times, and catalog CSV requests without leaving
                    your sourcing workflow.
                  </p>
                </div>
                <div className="mt-6">
                  <button
                    type="button"
                    onClick={() =>
                      currentUser
                        ? onOpenWorkspace("suppliers")
                        : onOpenAuth("register", "complete", billingCycle)
                    }
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 hover:text-blue-800 cursor-pointer"
                  >
                    Manage Supplier Pipeline
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="md:col-span-5 min-h-[210px] bg-slate-100">
                {!warehouseImgError ? (
                  <img
                    src="/src/assets/images/module_warehouse_sourcing_1797825346363.jpg"
                    alt="Wholesale distributor fulfillment center cartons"
                    referrerPolicy="no-referrer"
                    onError={() => setWarehouseImgError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center p-6 text-xs text-slate-500">
                    Wholesale Fulfillment Operations
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Proof & Customer Outcome */}
        <section className="max-w-7xl mx-auto px-6 py-12">
          <div className="bg-white border border-slate-200 rounded-lg p-8 grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
            <div className="md:col-span-8">
              <p className="text-xs font-medium text-slate-500 mb-3">
                Verified Procurement Outcome · Q3–Q4 2026
              </p>
              <blockquote className="font-display text-xl font-semibold text-slate-900 leading-snug">
                “Before WholesaleOS, our buyers spent 14 hours a week manually
                checking Keepa graphs and brand IP risk across spreadsheets. Moving
                to BrandCore and Asinator cut catalog vetting time by 68% and
                eliminated three costly restricted-brand POs in our first month.”
              </blockquote>
              <p className="mt-4 text-sm text-slate-600">
                <strong className="text-slate-900">Marcus Vance</strong> · Director
                of Procurement, Meridian Wholesale Group
              </p>
            </div>

            <div className="md:col-span-4 flex md:justify-end">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-lg overflow-hidden border border-slate-200 shrink-0 bg-slate-100">
                  {!avatarImgError ? (
                    <img
                      src="/src/assets/images/avatar_analyst_1797825346412.jpg"
                      alt="Marcus Vance, Director of Procurement"
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarImgError(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs font-semibold text-slate-600">
                      MV
                    </div>
                  )}
                </div>
                <div className="font-mono tabular-nums">
                  <p className="text-lg font-semibold text-slate-900">-68%</p>
                  <p className="text-xs font-sans text-slate-500">
                    Vetting cycle time
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4-Tier Pricing Architecture with 1-Month Free Trial + Stripe & Razorpay */}
        <section
          id="pricing"
          className="max-w-7xl mx-auto px-6 py-16 border-t border-slate-200"
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div className="max-w-2xl">
              <p className="text-xs font-medium text-slate-500 mb-2">
                50% Off All Packages · 1-Month Free Trial · Razorpay (INR) &amp; Stripe (USD)
              </p>
              <h2 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-slate-900 text-balance">
                Half-price wholesale plans. Start free for 30 days, pay securely with Razorpay.
              </h2>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg shrink-0 self-start">
              <button
                type="button"
                onClick={() => setBillingCycle("monthly")}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  billingCycle === "monthly"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Monthly Billing
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle("annual")}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  billingCycle === "annual"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Annual (Save 20%)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5 items-stretch">
            {PRICING_PLANS.map((plan) => {
              const usdPrice =
                billingCycle === "annual"
                  ? plan.annualMonthlyUsd
                  : plan.monthlyUsd;
              const origUsdPrice =
                billingCycle === "annual"
                  ? plan.originalAnnualMonthlyUsd
                  : plan.originalMonthlyUsd;
              const inrPrice =
                billingCycle === "annual"
                  ? plan.annualMonthlyInr
                  : plan.monthlyInr;
              const origInrPrice =
                billingCycle === "annual"
                  ? plan.originalAnnualMonthlyInr
                  : plan.originalMonthlyInr;
              const isHighlighted = Boolean(plan.highlighted);

              return (
                <div
                  key={plan.id}
                  className={`rounded-lg p-6 flex flex-col justify-between border ${
                    isHighlighted
                      ? "bg-slate-900 text-white border-slate-800"
                      : "bg-white text-slate-900 border-slate-200"
                  }`}
                >
                  <div>
                    <p
                      className={`text-xs font-medium ${
                        isHighlighted ? "text-blue-300" : "text-slate-500"
                      }`}
                    >
                      {plan.audience} · 50% off
                    </p>
                    <h3 className="font-display text-lg font-bold mt-1">
                      {plan.name}
                    </h3>

                    <div className="mt-4 pb-4 border-b border-current/10">
                      <div
                        className={`font-mono text-xs line-through tabular-nums ${
                          isHighlighted ? "text-slate-400" : "text-slate-400"
                        }`}
                      >
                        {formatUsd(origUsdPrice)} / mo · ₹{origInrPrice.toLocaleString()} / mo
                      </div>
                      <div className="font-mono text-3xl font-bold tabular-nums mt-0.5">
                        {formatUsd(usdPrice)}
                        <span
                          className={`text-xs font-sans font-normal ml-1 ${
                            isHighlighted ? "text-slate-300" : "text-slate-500"
                          }`}
                        >
                          / mo USD
                        </span>
                      </div>
                      <div
                        className={`font-mono text-xs mt-1 tabular-nums ${
                          isHighlighted ? "text-slate-300" : "text-slate-500"
                        }`}
                      >
                        ₹{inrPrice.toLocaleString()} / mo via Razorpay · 30-day free trial
                      </div>
                    </div>

                    <div
                      className={`mt-4 space-y-1.5 text-xs font-mono tabular-nums ${
                        isHighlighted ? "text-slate-200" : "text-slate-700"
                      }`}
                    >
                      <div>{plan.asinQuota}</div>
                      <div>{plan.brandQuota}</div>
                      <div>{plan.bulkScanLimit}</div>
                      <div>{plan.seats}</div>
                    </div>

                    <ul
                      className={`mt-5 space-y-2.5 text-xs border-t border-current/10 pt-4 ${
                        isHighlighted ? "text-slate-200" : "text-slate-600"
                      }`}
                    >
                      {plan.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2">
                          <Check
                            className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                              isHighlighted ? "text-emerald-400" : "text-emerald-700"
                            }`}
                          />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-6">
                    <button
                      type="button"
                      onClick={() =>
                        currentUser
                          ? onOpenAuth("billing", plan.id, billingCycle)
                          : onOpenAuth("register", plan.id, billingCycle)
                      }
                      className={`w-full py-2.5 px-4 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isHighlighted
                          ? "bg-blue-700 hover:bg-blue-600 text-white"
                          : "bg-slate-900 hover:bg-slate-800 text-white"
                      }`}
                    >
                      {currentUser
                        ? "Select or Pay with Stripe / Razorpay"
                        : "Start 1-Month Free Trial"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-3">
            <span className="font-display font-bold text-slate-900 text-sm">
              WholesaleOS
            </span>
            <span aria-hidden="true">·</span>
            <span>Amazon FBA Wholesale Product Research &amp; Brand Vetting</span>
          </div>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() =>
                currentUser
                  ? onOpenWorkspace("asinator")
                  : onOpenAuth("register", "complete", billingCycle)
              }
              className="hover:text-slate-900 cursor-pointer"
            >
              Asinator
            </button>
            <button
              type="button"
              onClick={() =>
                currentUser
                  ? onOpenWorkspace("brandcore")
                  : onOpenAuth("register", "complete", billingCycle)
              }
              className="hover:text-slate-900 cursor-pointer"
            >
              BrandCore
            </button>
            <button
              type="button"
              onClick={() =>
                currentUser
                  ? onOpenWorkspace("suppliers")
                  : onOpenAuth("register", "complete", billingCycle)
              }
              className="hover:text-slate-900 cursor-pointer"
            >
              Suppliers
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
