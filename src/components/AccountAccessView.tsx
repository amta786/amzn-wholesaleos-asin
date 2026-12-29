import React, { useEffect, useState } from "react";
import {
  User,
  Lock,
  CheckCircle2,
  ShieldCheck,
  CreditCard,
  Loader2,
  Receipt,
  Save,
} from "lucide-react";
import {
  PRICING_PLANS,
  formatUsd,
  type AuthUser,
  type BillingTransaction,
  type PlanId,
} from "../data/plans";
import { parseApiResponse } from "../utils/api";

interface AccountAccessViewProps {
  currentUser: AuthUser;
  authToken: string;
  suppliersCount: number;
  onUserUpdated: (user: AuthUser) => void;
  onOpenBilling: (planId?: PlanId) => void;
}

interface UsageBarProps {
  label: string;
  used: number;
  limit: number | null;
  unit: string;
}

const UsageBar: React.FC<UsageBarProps> = ({ label, used, limit, unit }) => {
  const pct =
    limit === null
      ? 12
      : limit === 0
      ? 100
      : Math.min(100, Math.round((used / limit) * 100));
  const nearLimit = limit !== null && (limit === 0 || pct >= 85);

  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-xs mb-1.5">
        <span className="font-medium text-slate-700">{label}</span>
        <span className="font-mono tabular-nums text-slate-900">
          {used.toLocaleString()}{" "}
          <span className="text-slate-500">
            / {limit === null ? "Unlimited" : `${limit.toLocaleString()} ${unit}`}
          </span>
        </span>
      </div>
      <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${
            nearLimit ? "bg-amber-600" : "bg-blue-700"
          }`}
          style={{ width: `${limit === null ? 10 : Math.max(2, pct)}%` }}
        />
      </div>
    </div>
  );
};

export const AccountAccessView: React.FC<AccountAccessViewProps> = ({
  currentUser,
  authToken,
  suppliersCount,
  onUserUpdated,
  onOpenBilling,
}) => {
  const [name, setName] = useState(currentUser.name);
  const [companyName, setCompanyName] = useState(currentUser.companyName);
  const [roleTitle, setRoleTitle] = useState(currentUser.roleTitle);
  const [phone, setPhone] = useState(currentUser.phone);
  const [country, setCountry] = useState(currentUser.country);
  const [marketplace, setMarketplace] = useState(currentUser.marketplace);

  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [transactions, setTransactions] = useState<BillingTransaction[]>([]);

  useEffect(() => {
    setName(currentUser.name);
    setCompanyName(currentUser.companyName);
    setRoleTitle(currentUser.roleTitle);
    setPhone(currentUser.phone);
    setCountry(currentUser.country);
    setMarketplace(currentUser.marketplace);
  }, [currentUser]);

  useEffect(() => {
    fetch("/api/billing/transactions", {
      headers: { Authorization: `Bearer ${authToken}` },
    })
      .then((r) => (r.ok ? parseApiResponse<{ transactions?: BillingTransaction[] }>(r) : { transactions: [] }))
      .then((data) => {
        setTransactions(Array.isArray(data.transactions) ? data.transactions : []);
      })
      .catch(() => setTransactions([]));
  }, [authToken, currentUser.subscriptionStatus, currentUser.planId]);

  const ent = currentUser.entitlements;
  const activePlan =
    PRICING_PLANS.find((p) => p.id === currentUser.planId) || PRICING_PLANS[0];
  const trialDaysLeft = Math.max(
    0,
    Math.ceil(
      (new Date(currentUser.trialEndsAt).getTime() - Date.now()) /
        (1000 * 60 * 60 * 24)
    )
  );

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSaving(true);
    setProfileMsg(null);
    try {
      const resp = await fetch("/api/auth/profile", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          name,
          companyName,
          roleTitle,
          phone,
          country,
          marketplace,
        }),
      });
      const data = await parseApiResponse(resp);
      if (!resp.ok) {
        throw new Error(data.error || "Unable to save profile.");
      }
      onUserUpdated(data.user);
      setProfileMsg({ type: "ok", text: "Profile details saved to your account." });
    } catch (err) {
      setProfileMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to update profile.",
      });
    } finally {
      setProfileSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordMsg(null);
    if (newPassword !== confirmPassword) {
      setPasswordMsg({ type: "err", text: "New passwords do not match." });
      return;
    }
    setPasswordSaving(true);
    try {
      const resp = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await parseApiResponse(resp);
      if (!resp.ok) {
        throw new Error(data.error || "Unable to update password.");
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordMsg({ type: "ok", text: "Password updated successfully." });
    } catch (err) {
      setPasswordMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Password change failed.",
      });
    } finally {
      setPasswordSaving(false);
    }
  };

  const accessRows: {
    feature: string;
    detail: string;
    enabled: boolean;
    requiredPlan: PlanId;
  }[] = [
    {
      feature: "B2B Orders & Inventory Status",
      detail: "Bulk PO processing, stock tracking & warehouse bins",
      enabled: !ent.isExpired && ent.allowedModules.includes("orders"),
      requiredPlan: "starter",
    },
    {
      feature: "Asinator Calculator & 90-Day Charts",
      detail: "15-criteria FBA fee math & Buy Box price history",
      enabled: !ent.isExpired && ent.allowedModules.includes("asinator"),
      requiredPlan: "starter",
    },
    {
      feature: "Bulk Catalog Scanner & Supplier CRM",
      detail: `Up to ${ent.maxBulkScanRows.toLocaleString()} SKUs/batch · ${
        ent.maxSuppliers === null ? "Unlimited" : ent.maxSuppliers
      } suppliers`,
      enabled: !ent.isExpired && ent.allowedModules.includes("scanner"),
      requiredPlan: "starter",
    },
    {
      feature: "Client Accounts & Credit Tiers",
      detail: "B2B buyer accounts, credit limits & resale certs",
      enabled: ent.b2bClients,
      requiredPlan: "growth",
    },
    {
      feature: "Performance Matrix Comparison",
      detail: "Cross-SKU shortlist filtering & CSV export",
      enabled: ent.performanceMatrix,
      requiredPlan: "growth",
    },
    {
      feature: "AI Product & Brand Intelligence",
      detail: "Automated ASIN underwriting & BrandCore risk audits",
      enabled: ent.aiUnderwriting,
      requiredPlan: "growth",
    },
    {
      feature: "Brand-to-Supplier Outreach Bridge",
      detail: "One-click BrandCore handoff into Supplier CRM",
      enabled: ent.outreachBridge,
      requiredPlan: "complete",
    },
    {
      feature: "Multi-Brand Portfolio Monitoring",
      detail: "Enterprise desk workflows & unlimited seats",
      enabled: ent.multiBrandMonitoring,
      requiredPlan: "enterprise",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header Summary */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-slate-500">
            Account ID {currentUser.id} · Member since{" "}
            {new Date(currentUser.createdAt).toLocaleDateString()}
          </p>
          <h1 className="font-display text-xl font-bold text-slate-900 mt-1">
            {currentUser.name} · {currentUser.companyName}
          </h1>
          <p className="text-xs text-slate-600 mt-0.5 font-mono tabular-nums">
            {activePlan.name} ·{" "}
            {currentUser.subscriptionStatus === "active"
              ? `Active (${currentUser.paymentProvider.toUpperCase()})`
              : currentUser.subscriptionStatus === "trialing"
              ? `30-Day Free Trial (${trialDaysLeft}d remaining)`
              : "Trial Expired — Upgrade to restore access"}
            {" · "}
            {ent.maxSeats === null ? "Unlimited seats" : `${ent.maxSeats} seat${ent.maxSeats > 1 ? "s" : ""}`}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onOpenBilling(currentUser.planId)}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <CreditCard className="w-3.5 h-3.5" />
          Manage Plan &amp; Billing
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: User Profile & Password */}
        <div className="lg:col-span-6 space-y-6">
          <form
            onSubmit={handleSaveProfile}
            className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
          >
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
              <User className="w-4 h-4 text-blue-700" />
              <h2 className="font-display text-sm font-semibold text-slate-900">
                User &amp; Company Information
              </h2>
            </div>

            {profileMsg && (
              <div
                className={`p-3 rounded-md border text-xs ${
                  profileMsg.type === "ok"
                    ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                    : "bg-red-50 border-red-200 text-red-800"
                }`}
              >
                {profileMsg.text}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="block">
                <span className="font-medium text-slate-700">Full Name *</span>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:border-blue-700"
                />
              </label>
              <label className="block">
                <span className="font-medium text-slate-700">Work Email (Read-only)</span>
                <input
                  type="email"
                  value={currentUser.email}
                  disabled
                  className="mt-1 w-full px-3 py-2 border border-slate-200 rounded bg-slate-50 text-slate-500 cursor-not-allowed"
                />
              </label>
              <label className="block">
                <span className="font-medium text-slate-700">Company / Storefront</span>
                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="mt-1 w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:border-blue-700"
                />
              </label>
              <label className="block">
                <span className="font-medium text-slate-700">Role / Title</span>
                <input
                  type="text"
                  value={roleTitle}
                  onChange={(e) => setRoleTitle(e.target.value)}
                  placeholder="Head of Sourcing"
                  className="mt-1 w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:border-blue-700"
                />
              </label>
              <label className="block">
                <span className="font-medium text-slate-700">Phone Number</span>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+1 (555) 234-5678"
                  className="mt-1 w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:border-blue-700"
                />
              </label>
              <label className="block">
                <span className="font-medium text-slate-700">Country</span>
                <input
                  type="text"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  placeholder="United States"
                  className="mt-1 w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:border-blue-700"
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="font-medium text-slate-700">Primary Marketplace</span>
                <select
                  value={marketplace}
                  onChange={(e) => setMarketplace(e.target.value)}
                  className="mt-1 w-full px-3 py-2 border border-slate-300 rounded bg-white focus:outline-none focus:border-blue-700"
                >
                  <option>Amazon US (.com)</option>
                  <option>Amazon India (.in)</option>
                  <option>Amazon UK (.co.uk)</option>
                  <option>Amazon Canada (.ca)</option>
                  <option>Amazon EU (.de / .fr / .it)</option>
                  <option>Direct B2B Wholesale Only</option>
                </select>
              </label>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <span className="text-[11px] font-mono text-slate-400">
                Updated {new Date(currentUser.updatedAt).toLocaleString()}
              </span>
              <button
                type="submit"
                disabled={profileSaving}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {profileSaving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                Save Profile
              </button>
            </div>
          </form>

          {/* Change Password */}
          <form
            onSubmit={handleChangePassword}
            className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
          >
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
              <Lock className="w-4 h-4 text-slate-700" />
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Update Password
              </h2>
            </div>

            {passwordMsg && (
              <div
                className={`p-3 rounded-md border text-xs ${
                  passwordMsg.type === "ok"
                    ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                    : "bg-red-50 border-red-200 text-red-800"
                }`}
              >
                {passwordMsg.text}
              </div>
            )}

            <div className="space-y-3 text-xs">
              <label className="block">
                <span className="font-medium text-slate-700">Current Password *</span>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="mt-1 w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:border-blue-700"
                />
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="font-medium text-slate-700">New Password (min 8) *</span>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="mt-1 w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:border-blue-700"
                  />
                </label>
                <label className="block">
                  <span className="font-medium text-slate-700">Confirm New Password *</span>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="mt-1 w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:border-blue-700"
                  />
                </label>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={passwordSaving}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 disabled:opacity-60 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {passwordSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Change Password
              </button>
            </div>
          </form>
        </div>

        {/* Right Column: Plan Quotas, Access Matrix & Receipts */}
        <div className="lg:col-span-6 space-y-6">
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-blue-700" />
                <h2 className="font-display text-sm font-semibold text-slate-900">
                  Monthly Plan Quotas
                </h2>
              </div>
              <span className="text-[11px] font-mono text-slate-500">
                Period {currentUser.usage.periodKey}
              </span>
            </div>

            <div className="space-y-4">
              <UsageBar
                label="AI ASIN Audits"
                used={currentUser.usage.asinAudits}
                limit={ent.maxAsinAuditsPerMonth}
                unit="audits"
              />
              <UsageBar
                label="BrandCore AI Audits"
                used={currentUser.usage.brandAudits}
                limit={ent.maxBrandAuditsPerMonth}
                unit="audits"
              />
              <UsageBar
                label="Supplier CRM Records"
                used={suppliersCount}
                limit={ent.maxSuppliers}
                unit="records"
              />
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700">Bulk CSV Batch Limit</span>
                <span className="font-mono tabular-nums text-slate-900 font-semibold">
                  {ent.maxBulkScanRows.toLocaleString()} SKUs / upload
                </span>
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Feature Access Matrix ({activePlan.name})
              </h2>
            </div>
            <div className="divide-y divide-slate-100">
              {accessRows.map((row) => (
                <div
                  key={row.feature}
                  className="px-5 py-3 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900">{row.feature}</div>
                    <div className="text-[11px] text-slate-500">{row.detail}</div>
                  </div>
                  {row.enabled ? (
                    <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold whitespace-nowrap shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Included
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onOpenBilling(row.requiredPlan)}
                      className="inline-flex items-center gap-1 text-blue-700 hover:text-blue-800 font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Lock className="w-3 h-3" />
                      Unlock ({row.requiredPlan})
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center gap-2">
              <Receipt className="w-4 h-4 text-slate-500" />
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Billing Transactions
              </h2>
            </div>
            {transactions.length === 0 ? (
              <p className="p-5 text-xs text-slate-500">
                No completed payments yet. Transactions processed through Razorpay or Stripe will appear here.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[11px]">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="py-2 px-4">Date</th>
                      <th className="py-2 px-4">Plan / Method</th>
                      <th className="py-2 px-4">Payment / UTR ID</th>
                      <th className="py-2 px-4">Status</th>
                      <th className="py-2 px-4 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                    {transactions.map((tx) => {
                      const isPaid =
                        tx.status === "captured" || tx.status === "paid";
                      const statusLabel = isPaid
                        ? "Verified"
                        : tx.status === "submitted_pending_review"
                        ? "UTR Pending"
                        : "Awaiting Pay";
                      return (
                        <tr key={tx.id}>
                          <td className="py-2 px-4 text-slate-600">
                            {new Date(tx.createdAt).toLocaleDateString()}
                          </td>
                          <td className="py-2 px-4 font-sans text-slate-900">
                            {tx.planName} · {tx.provider.toUpperCase()}
                          </td>
                          <td className="py-2 px-4 text-slate-600 truncate max-w-[140px]">
                            {tx.utrNumber || tx.paymentId}
                          </td>
                          <td
                            className={`py-2 px-4 font-sans font-semibold whitespace-nowrap ${
                              isPaid ? "text-emerald-700" : "text-amber-700"
                            }`}
                          >
                            {statusLabel}
                          </td>
                          <td className="py-2 px-4 text-right font-semibold text-slate-900">
                            {tx.currency === "INR"
                              ? `₹${tx.amount.toLocaleString()}`
                              : formatUsd(tx.amount)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
