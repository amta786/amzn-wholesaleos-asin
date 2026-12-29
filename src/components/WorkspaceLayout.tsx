import React, { useState } from "react";
import {
  ClipboardList,
  Boxes,
  Building2,
  BarChart3,
  ShieldCheck,
  Table2,
  FileSpreadsheet,
  Users,
  ArrowLeft,
  Menu,
  X,
  CreditCard,
  LogOut,
  UserCog,
  Lock,
} from "lucide-react";
import { PRICING_PLANS, type AuthUser } from "../data/plans";
import type { WorkspaceModule } from "../types/wholesale";

interface WorkspaceLayoutProps {
  activeModule: WorkspaceModule;
  onSelectModule: (mod: WorkspaceModule) => void;
  onExitToLanding: () => void;
  onOpenBilling: () => void;
  onSignOut: () => void;
  currentUser: AuthUser;
  ordersCount: number;
  inventoryCount: number;
  clientsCount: number;
  watchlistCount: number;
  brandsCount: number;
  suppliersCount: number;
  children: React.ReactNode;
}

const NAV_SECTIONS: {
  group: string;
  items: {
    id: WorkspaceModule;
    label: string;
    subtitle: string;
    icon: React.ComponentType<{ className?: string }>;
  }[];
}[] = [
  {
    group: "B2B Operations",
    items: [
      {
        id: "orders",
        label: "B2B Orders",
        subtitle: "Bulk PO Processing",
        icon: ClipboardList,
      },
      {
        id: "inventory",
        label: "Inventory Status",
        subtitle: "Stock & Warehouses",
        icon: Boxes,
      },
      {
        id: "clients",
        label: "Client Accounts",
        subtitle: "Credit & Pricing Tiers",
        icon: Building2,
      },
    ],
  },
  {
    group: "Sourcing Intelligence",
    items: [
      {
        id: "asinator",
        label: "Asinator",
        subtitle: "15-Criteria ASIN Scoring",
        icon: BarChart3,
      },
      {
        id: "brandcore",
        label: "BrandCore",
        subtitle: "11-Point Brand Vetting",
        icon: ShieldCheck,
      },
      {
        id: "matrix",
        label: "Performance Matrix",
        subtitle: "Saved SKU Comparison",
        icon: Table2,
      },
      {
        id: "scanner",
        label: "Bulk Catalog Scanner",
        subtitle: "CSV Price Sheet Filter",
        icon: FileSpreadsheet,
      },
      {
        id: "suppliers",
        label: "Supplier CRM",
        subtitle: "Distributor Outreach",
        icon: Users,
      },
    ],
  },
  {
    group: "Account & Plan",
    items: [
      {
        id: "account",
        label: "Account & Access",
        subtitle: "Profile, Quotas & Billing",
        icon: UserCog,
      },
    ],
  },
];

export const WorkspaceLayout: React.FC<WorkspaceLayoutProps> = ({
  activeModule,
  onSelectModule,
  onExitToLanding,
  onOpenBilling,
  onSignOut,
  currentUser,
  ordersCount,
  inventoryCount,
  clientsCount,
  watchlistCount,
  brandsCount,
  suppliersCount,
  children,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const allItems = NAV_SECTIONS.flatMap((s) => s.items);
  const activeItem =
    allItems.find((item) => item.id === activeModule) || allItems[0];

  const activePlan =
    PRICING_PLANS.find((p) => p.id === currentUser.planId) || PRICING_PLANS[2];

  const trialDaysLeft = Math.max(
    0,
    Math.ceil(
      (new Date(currentUser.trialEndsAt).getTime() - Date.now()) /
        (1000 * 60 * 60 * 24)
    )
  );

  const getCountForModule = (id: WorkspaceModule): number | null => {
    if (id === "orders") return ordersCount;
    if (id === "inventory") return inventoryCount;
    if (id === "clients") return clientsCount;
    if (id === "matrix") return watchlistCount;
    if (id === "brandcore") return brandsCount;
    if (id === "suppliers") return suppliersCount;
    return null;
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex">
      {/* Desktop Sidebar (256px) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[256px] bg-white border-r border-slate-200 shrink-0">
        <div className="h-16 px-5 border-b border-slate-200 flex items-center justify-between">
          <button
            type="button"
            onClick={onExitToLanding}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            WholesaleOS
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-5 overflow-y-auto">
          {NAV_SECTIONS.map((section) => (
            <div key={section.group}>
              <p className="px-3 mb-1.5 text-[11px] font-semibold text-slate-400 tracking-wide">
                {section.group}
              </p>
              <div className="space-y-1">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const active = item.id === activeModule;
                  const count = getCountForModule(item.id);
                  const isLocked =
                    item.id !== "account" &&
                    !currentUser.entitlements.allowedModules.includes(item.id);

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectModule(item.id)}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-left transition-colors cursor-pointer ${
                        active
                          ? "bg-slate-900 text-white"
                          : isLocked
                          ? "text-slate-400 hover:bg-slate-50 hover:text-slate-700"
                          : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            active
                              ? "text-blue-400"
                              : isLocked
                              ? "text-slate-400"
                              : "text-slate-500"
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">
                            {item.label}
                          </div>
                          <div
                            className={`text-[11px] truncate ${
                              active ? "text-slate-300" : "text-slate-500"
                            }`}
                          >
                            {isLocked ? "Upgrade required" : item.subtitle}
                          </div>
                        </div>
                      </div>
                      {isLocked ? (
                        <Lock
                          className={`w-3.5 h-3.5 shrink-0 ml-2 ${
                            active ? "text-slate-300" : "text-slate-400"
                          }`}
                        />
                      ) : count !== null ? (
                        <span
                          className={`font-mono text-[11px] tabular-nums ml-2 ${
                            active ? "text-slate-300" : "text-slate-500"
                          }`}
                        >
                          {count}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Account & Trial Status Footer */}
        <div className="p-4 border-t border-slate-200 space-y-2.5">
          <button
            type="button"
            onClick={() => onSelectModule("account")}
            className="w-full text-left p-3 rounded-md bg-slate-50 hover:bg-slate-100 border border-slate-200 transition-colors cursor-pointer"
          >
            <div className="text-xs font-semibold text-slate-900 truncate">
              {currentUser.name}
            </div>
            <div className="text-[11px] text-slate-500 truncate">
              {currentUser.companyName}
            </div>
            <div className="mt-2 pt-2 border-t border-slate-200 text-[11px] font-mono text-slate-700 tabular-nums">
              {activePlan.name} ·{" "}
              {currentUser.subscriptionStatus === "active"
                ? `Active (${currentUser.paymentProvider})`
                : currentUser.subscriptionStatus === "expired"
                ? "Trial Expired"
                : `${trialDaysLeft}d trial left`}
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenBilling}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors cursor-pointer"
          >
            <CreditCard className="w-3.5 h-3.5" />
            Plan &amp; Billing (Razorpay)
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onExitToLanding}
              className="inline-flex items-center justify-center gap-1 px-2 py-1.5 text-[11px] font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-md transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3 h-3" />
              Overview
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center justify-center gap-1 px-2 py-1.5 text-[11px] font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-md transition-colors cursor-pointer"
            >
              <LogOut className="w-3 h-3" />
              Sign Out
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-white h-full border-r border-slate-200 flex flex-col z-10">
            <div className="h-14 px-4 border-b border-slate-200 flex items-center justify-between">
              <span className="font-display text-base font-bold text-slate-900">
                WholesaleOS
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 cursor-pointer"
                aria-label="Close navigation"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-4 overflow-y-auto">
              {NAV_SECTIONS.map((section) => (
                <div key={section.group}>
                  <p className="px-3 mb-1 text-[11px] font-semibold text-slate-400">
                    {section.group}
                  </p>
                  <div className="space-y-1">
                    {section.items.map((item) => {
                      const Icon = item.icon;
                      const active = item.id === activeModule;
                      const isLocked =
                        item.id !== "account" &&
                        !currentUser.entitlements.allowedModules.includes(item.id);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            onSelectModule(item.id);
                            setMobileMenuOpen(false);
                          }}
                          className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-md text-left text-xs font-semibold cursor-pointer ${
                            active
                              ? "bg-slate-900 text-white"
                              : isLocked
                              ? "text-slate-400 hover:bg-slate-50"
                              : "text-slate-700 hover:bg-slate-100"
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <Icon className="w-4 h-4 shrink-0" />
                            <span className="truncate">{item.label}</span>
                          </span>
                          {isLocked && <Lock className="w-3.5 h-3.5 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </nav>
            <div className="p-4 border-t border-slate-200 space-y-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenBilling();
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-white bg-blue-700 rounded-md cursor-pointer"
              >
                <CreditCard className="w-3.5 h-3.5" />
                Billing &amp; Plan
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-md cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 -ml-1.5 text-slate-600 hover:text-slate-900 cursor-pointer"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-xs text-slate-500 truncate">
              <span className="font-medium text-slate-900">Workspace</span>
              <span aria-hidden="true">/</span>
              <span className="text-slate-700 font-medium truncate">
                {activeItem.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenBilling}
              className="px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {currentUser.subscriptionStatus === "active"
                ? `${activePlan.name} Active`
                : currentUser.subscriptionStatus === "expired"
                ? "Trial Expired · Upgrade"
                : `${trialDaysLeft}d Trial · Upgrade`}
            </button>
          </div>
        </header>

        <main className="flex-1 p-6 max-w-[1360px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
};
