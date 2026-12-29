import React, { useEffect, useState } from "react";
import { X, CreditCard, ShieldCheck, Check, Loader2, Receipt, QrCode, Copy, Smartphone } from "lucide-react";
import {
  PRICING_PLANS,
  formatUsd,
  type AuthUser,
  type BillingConfigStatus,
  type BillingCycle,
  type BillingTransaction,
  type PlanId,
  type UpiIntentResponse,
} from "../data/plans";
import { parseApiResponse } from "../utils/api";

interface AuthBillingModalProps {
  open: boolean;
  initialTab: "register" | "login" | "billing";
  initialPlanId: PlanId;
  initialCycle: BillingCycle;
  currentUser: AuthUser | null;
  authToken: string | null;
  onClose: () => void;
  onAuthSuccess: (token: string, user: AuthUser, goToWorkspace: boolean) => void;
  onUserUpdated: (user: AuthUser) => void;
}

interface RazorpaySuccessPayload {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayFailurePayload {
  error?: {
    description?: string;
    reason?: string;
  };
}

interface RazorpayCheckoutOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill: { name: string; email: string; vpa?: string };
  method?: {
    upi?: boolean;
    card?: boolean;
    netbanking?: boolean;
    wallet?: boolean;
  };
  notes?: Record<string, string>;
  theme: { color: string };
  modal?: {
    ondismiss?: () => void;
  };
  handler: (response: RazorpaySuccessPayload) => void;
}

interface RazorpayInstance {
  open: () => void;
  on: (event: string, callback: (resp: RazorpayFailurePayload) => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayCheckoutOptions) => RazorpayInstance;
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(Boolean(window.Razorpay)), {
        once: true,
      });
      existing.addEventListener("error", () => resolve(false), { once: true });
      setTimeout(() => resolve(Boolean(window.Razorpay)), 2500);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export const AuthBillingModal: React.FC<AuthBillingModalProps> = ({
  open,
  initialTab,
  initialPlanId,
  initialCycle,
  currentUser,
  authToken,
  onClose,
  onAuthSuccess,
  onUserUpdated,
}) => {
  const [tab, setTab] = useState<"register" | "login" | "billing">(initialTab);
  const [selectedPlanId, setSelectedPlanId] = useState<PlanId>(initialPlanId);
  const [billingCycle, setBillingCycle] = useState<BillingCycle>(initialCycle);

  const [name, setName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [gatewayLoading, setGatewayLoading] = useState<
    "stripe" | "razorpay" | "razorpay_upi" | "upi_qr" | "upi_utr" | "trial" | null
  >(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [billingConfig, setBillingConfig] = useState<BillingConfigStatus | null>(null);
  const [transactions, setTransactions] = useState<BillingTransaction[]>([]);
  const [upiIntent, setUpiIntent] = useState<UpiIntentResponse | null>(null);
  const [payerVpa, setPayerVpa] = useState("");
  const [utrNumber, setUtrNumber] = useState("");
  const [copiedUpi, setCopiedUpi] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTab(currentUser ? "billing" : initialTab);
    setSelectedPlanId(currentUser ? currentUser.planId : initialPlanId);
    setBillingCycle(currentUser ? currentUser.billingCycle : initialCycle);
    setError(null);
    setNotice(null);
    setUpiIntent(null);
    setUtrNumber("");

    fetch("/api/billing/config")
      .then((r) => parseApiResponse<BillingConfigStatus>(r))
      .then((cfg) => setBillingConfig(cfg))
      .catch(() => setBillingConfig(null));

    if (currentUser && authToken) {
      fetch("/api/billing/transactions", {
        headers: { Authorization: `Bearer ${authToken}` },
      })
        .then((r) => (r.ok ? parseApiResponse<{ transactions?: BillingTransaction[] }>(r) : { transactions: [] }))
        .then((data) => {
          setTransactions(Array.isArray(data.transactions) ? data.transactions : []);
        })
        .catch(() => setTransactions([]));
    } else {
      setTransactions([]);
    }
  }, [open, initialTab, initialPlanId, initialCycle, currentUser, authToken]);

  if (!open) return null;

  const selectedPlan =
    PRICING_PLANS.find((p) => p.id === selectedPlanId) || PRICING_PLANS[2];

  const activeUsd =
    billingCycle === "annual"
      ? selectedPlan.annualMonthlyUsd
      : selectedPlan.monthlyUsd;
  const activeOrigUsd =
    billingCycle === "annual"
      ? selectedPlan.originalAnnualMonthlyUsd
      : selectedPlan.originalMonthlyUsd;
  const activeInr =
    billingCycle === "annual"
      ? selectedPlan.annualMonthlyInr
      : selectedPlan.monthlyInr;
  const activeOrigInr =
    billingCycle === "annual"
      ? selectedPlan.originalAnnualMonthlyInr
      : selectedPlan.originalMonthlyInr;
  const payableInrNow =
    billingCycle === "annual" ? activeInr * 12 : activeInr;

  const trialDaysLeft = currentUser
    ? Math.max(
        0,
        Math.ceil(
          (new Date(currentUser.trialEndsAt).getTime() - Date.now()) /
            (1000 * 60 * 60 * 24)
        )
      )
    : 30;

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          companyName,
          email,
          password,
          planId: selectedPlanId,
          billingCycle,
        }),
      });
      const data = await parseApiResponse(resp);
      if (!resp.ok) {
        throw new Error(data.error || "Registration failed.");
      }
      onAuthSuccess(data.token, data.user, true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to create account.");
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await parseApiResponse(resp);
      if (!resp.ok) {
        throw new Error(data.error || "Invalid credentials.");
      }
      onAuthSuccess(data.token, data.user, true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in.");
    } finally {
      setLoading(false);
    }
  };

  const handleSwitchTrialPlan = async () => {
    if (!authToken) return;
    setGatewayLoading("trial");
    setError(null);
    setNotice(null);
    try {
      const resp = await fetch("/api/billing/switch-trial-plan", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ planId: selectedPlanId, billingCycle }),
      });
      const data = await parseApiResponse(resp);
      if (!resp.ok) {
        throw new Error(data.error || "Failed to update trial plan.");
      }
      onUserUpdated(data.user);
      setNotice(
        `Your 1-month free trial is now active on ${selectedPlan.name} (${billingCycle}).`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to switch plan.");
    } finally {
      setGatewayLoading(null);
    }
  };

  const handleRazorpayCheckout = async (upiOnly = false) => {
    if (!authToken) return;
    setGatewayLoading(upiOnly ? "razorpay_upi" : "razorpay");
    setError(null);
    setNotice(null);
    try {
      const resp = await fetch("/api/billing/razorpay/create-order", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ planId: selectedPlanId, billingCycle }),
      });
      const data = await parseApiResponse(resp);
      if (!resp.ok) {
        throw new Error(data.error || "Razorpay order creation failed.");
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        throw new Error("Unable to load Razorpay Checkout SDK.");
      }

      const rzp = new window.Razorpay({
        key: data.keyId,
        amount: data.amount,
        currency: data.currency,
        name: "WholesaleOS",
        description: `${data.planName} (${billingCycle === "annual" ? "Annual · 50% Off" : "Monthly · 50% Off"})`,
        order_id: data.orderId,
        prefill: {
          name: data.userName,
          email: data.userEmail,
          ...(payerVpa.trim() ? { vpa: payerVpa.trim() } : {}),
        },
        ...(upiOnly
          ? { method: { upi: true, card: false, netbanking: false, wallet: false } }
          : {}),
        notes: {
          planId: data.planId,
          billingCycle: data.billingCycle,
        },
        theme: { color: "#1D4ED8" },
        modal: {
          ondismiss: () => {
            setNotice("Razorpay checkout closed before payment was completed.");
          },
        },
        handler: async (paymentResponse: RazorpaySuccessPayload) => {
          try {
            const verifyResp = await fetch("/api/billing/razorpay/verify", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${authToken}`,
              },
              body: JSON.stringify({
                razorpay_order_id: paymentResponse.razorpay_order_id,
                razorpay_payment_id: paymentResponse.razorpay_payment_id,
                razorpay_signature: paymentResponse.razorpay_signature,
              }),
            });
            const verifyData = await parseApiResponse(verifyResp);
            if (!verifyResp.ok) {
              throw new Error(verifyData.error || "Payment verification failed.");
            }
            onUserUpdated(verifyData.user);
            if (verifyData.transaction) {
              setTransactions((prev) => [verifyData.transaction, ...prev]);
            }
            setNotice(
              `Razorpay payment verified (${paymentResponse.razorpay_payment_id}) for ${selectedPlan.name}.`
            );
          } catch (verifyErr) {
            setError(
              verifyErr instanceof Error
                ? verifyErr.message
                : "Payment verification failed."
            );
          }
        },
      });

      rzp.on("payment.failed", (failure: RazorpayFailurePayload) => {
        setError(
          failure.error?.description ||
            failure.error?.reason ||
            "Razorpay transaction failed. Please try again."
        );
      });

      rzp.open();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to start Razorpay checkout."
      );
    } finally {
      setGatewayLoading(null);
    }
  };

  const handleCreateUpiIntent = async () => {
    if (!authToken) return;
    setGatewayLoading("upi_qr");
    setError(null);
    setNotice(null);
    try {
      const resp = await fetch("/api/billing/upi/create-intent", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ planId: selectedPlanId, billingCycle }),
      });
      const data = await parseApiResponse(resp);
      if (!resp.ok) {
        throw new Error(data.error || "Unable to create UPI payment QR.");
      }
      setUpiIntent(data as UpiIntentResponse);
      setUtrNumber("");
      setNotice(
        `Scan the UPI QR or open your UPI app to pay ₹${Number(data.amountInr).toLocaleString()}, then enter the 12-digit UTR below.`
      );
      const txResp = await fetch("/api/billing/transactions", {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (txResp.ok) {
        const txData = await parseApiResponse(txResp);
        if (Array.isArray(txData.transactions)) {
          setTransactions(txData.transactions);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to start UPI payment.");
    } finally {
      setGatewayLoading(null);
    }
  };

  const handleSubmitUpiUtr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken || !upiIntent) return;
    setGatewayLoading("upi_utr");
    setError(null);
    setNotice(null);
    try {
      const resp = await fetch("/api/billing/upi/submit-utr", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          transactionId: upiIntent.transactionId,
          utrNumber: utrNumber.trim(),
          payerVpa: payerVpa.trim(),
        }),
      });
      const data = await parseApiResponse(resp);
      if (!resp.ok) {
        throw new Error(data.error || "Unable to submit UTR number.");
      }
      if (data.transaction) {
        setTransactions((prev) => {
          const exists = prev.some((t) => t.id === data.transaction.id);
          return exists
            ? prev.map((t) => (t.id === data.transaction.id ? data.transaction : t))
            : [data.transaction, ...prev];
        });
      }
      setNotice(
        data.message ||
          "UTR submitted and queued for verification. Plan activates once confirmed."
      );
      setUpiIntent(null);
      setUtrNumber("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit UTR.");
    } finally {
      setGatewayLoading(null);
    }
  };

  const handleCopyUpiId = async (vpa: string) => {
    try {
      await navigator.clipboard.writeText(vpa);
      setCopiedUpi(true);
      setTimeout(() => setCopiedUpi(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleStripeCheckout = async () => {
    if (!authToken) return;
    setGatewayLoading("stripe");
    setError(null);
    setNotice(null);
    try {
      const resp = await fetch("/api/billing/stripe/create-checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ planId: selectedPlanId, billingCycle }),
      });
      const data = await parseApiResponse(resp);
      if (!resp.ok) {
        throw new Error(data.error || "Stripe checkout failed.");
      }
      if (data.checkoutUrl) {
        window.location.assign(data.checkoutUrl);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Stripe checkout failed.");
    } finally {
      setGatewayLoading(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="WholesaleOS Account and Razorpay Billing"
    >
      <div className="bg-white border border-slate-200 rounded-lg max-w-2xl w-full p-6 my-8 shadow-lg">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              {tab === "billing"
                ? "Plan, 50% Off Pricing & Razorpay Billing"
                : tab === "register"
                ? "Start Your 1-Month Free Trial"
                : "Sign In to WholesaleOS"}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {tab === "billing"
                ? "All packages are 50% off. Complete INR transactions directly via Razorpay (UPI, Card, NetBanking) or USD via Stripe."
                : "Full access to Asinator, BrandCore, B2B Orders, and Inventory for 30 days at 50% off standard pricing after trial."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-900 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!currentUser && (
          <div className="mt-4 flex items-center gap-1 p-1 bg-slate-100 rounded-md w-fit">
            <button
              type="button"
              onClick={() => {
                setTab("register");
                setError(null);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                tab === "register"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Create Account (30-Day Trial)
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("login");
                setError(null);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                tab === "login"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Sign In
            </button>
          </div>
        )}

        {error && (
          <div className="mt-4 p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-800">
            {error}
          </div>
        )}

        {notice && (
          <div className="mt-4 p-3 rounded-md bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
            {notice}
          </div>
        )}

        {/* Register Form */}
        {tab === "register" && !currentUser && (
          <form onSubmit={handleRegister} className="mt-5 space-y-4">
            <div className="p-3.5 rounded-md bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-900">
                  Selected Plan: {selectedPlan.name} ({billingCycle}) · 50% off
                </p>
                <p className="text-xs text-slate-600 font-mono tabular-nums mt-0.5">
                  $0 due today · 30-day free trial · Then{" "}
                  <span className="line-through text-slate-400 mr-1">
                    {formatUsd(activeOrigUsd)}
                  </span>
                  <strong className="text-slate-900">
                    {formatUsd(activeUsd)}/mo
                  </strong>{" "}
                  (
                  <span className="line-through text-slate-400 mr-1">
                    ₹{activeOrigInr.toLocaleString()}
                  </span>
                  ₹{activeInr.toLocaleString()}/mo via Razorpay)
                </p>
              </div>
              <select
                value={selectedPlanId}
                onChange={(e) => setSelectedPlanId(e.target.value as PlanId)}
                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white text-slate-800"
              >
                {PRICING_PLANS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({formatUsd(p.monthlyUsd)}/mo)
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="block">
                <span className="font-medium text-slate-700">Full Name *</span>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Mercer"
                  className="mt-1 w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:border-blue-700"
                />
              </label>
              <label className="block">
                <span className="font-medium text-slate-700">Company / Storefront</span>
                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Meridian Wholesale LLC"
                  className="mt-1 w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:border-blue-700"
                />
              </label>
              <label className="block">
                <span className="font-medium text-slate-700">Work Email *</span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alex@company.com"
                  className="mt-1 w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:border-blue-700"
                />
              </label>
              <label className="block">
                <span className="font-medium text-slate-700">Password (min 8 chars) *</span>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="mt-1 w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:border-blue-700"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-md transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              Create Account &amp; Start 1-Month Free Trial
            </button>
          </form>
        )}

        {/* Login Form */}
        {tab === "login" && !currentUser && (
          <form onSubmit={handleLogin} className="mt-5 space-y-4 text-xs">
            <label className="block">
              <span className="font-medium text-slate-700">Work Email *</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="alex@company.com"
                className="mt-1 w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:border-blue-700"
              />
            </label>
            <label className="block">
              <span className="font-medium text-slate-700">Password *</span>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1 w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:border-blue-700"
              />
            </label>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-md transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              Sign In to Workspace
            </button>
          </form>
        )}

        {/* Billing & Razorpay Transaction Checkout (Authenticated) */}
        {tab === "billing" && currentUser && (
          <div className="mt-5 space-y-5">
            <div className="p-4 rounded-md bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs text-slate-500">
                  Signed in as <strong className="text-slate-900">{currentUser.email}</strong>
                </p>
                <p className="text-sm font-semibold text-slate-900 mt-1">
                  {PRICING_PLANS.find((p) => p.id === currentUser.planId)?.name} ·{" "}
                  <span className="font-mono text-xs text-blue-700">
                    {currentUser.subscriptionStatus === "active"
                      ? `Active (${currentUser.paymentProvider.toUpperCase()})`
                      : currentUser.subscriptionStatus === "trialing"
                      ? `1-Month Free Trial (${trialDaysLeft}d remaining)`
                      : "Trial Expired"}
                  </span>
                </p>
              </div>

              <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-md">
                <button
                  type="button"
                  onClick={() => setBillingCycle("monthly")}
                  className={`px-2.5 py-1 text-xs font-medium rounded cursor-pointer ${
                    billingCycle === "monthly"
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  onClick={() => setBillingCycle("annual")}
                  className={`px-2.5 py-1 text-xs font-medium rounded cursor-pointer ${
                    billingCycle === "annual"
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Annual (Save Extra 20%)
                </button>
              </div>
            </div>

            {/* 4-Plan Selector Grid (50% Reduced Pricing) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {PRICING_PLANS.map((plan) => {
                const selected = plan.id === selectedPlanId;
                const usd =
                  billingCycle === "annual"
                    ? plan.annualMonthlyUsd
                    : plan.monthlyUsd;
                const origUsd =
                  billingCycle === "annual"
                    ? plan.originalAnnualMonthlyUsd
                    : plan.originalMonthlyUsd;
                const inr =
                  billingCycle === "annual"
                    ? plan.annualMonthlyInr
                    : plan.monthlyInr;
                return (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => setSelectedPlanId(plan.id)}
                    className={`text-left p-3.5 rounded-lg border transition-colors cursor-pointer ${
                      selected
                        ? "border-blue-700 bg-blue-50/40 ring-1 ring-blue-700"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-semibold text-slate-900">
                        {plan.name}
                      </span>
                      {selected && <Check className="w-4 h-4 text-blue-700 shrink-0" />}
                    </div>
                    <p className="font-mono text-sm font-bold text-slate-900 mt-1 tabular-nums">
                      <span className="text-xs font-normal text-slate-400 line-through mr-1.5">
                        {formatUsd(origUsd)}
                      </span>
                      {formatUsd(usd)}/mo{" "}
                      <span className="text-xs font-normal text-slate-500">
                        · ₹{inr.toLocaleString()}/mo
                      </span>
                    </p>
                    <p className="text-[11px] text-slate-600 mt-1">
                      {plan.asinQuota} · {plan.seats} · 50% off
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Action Buttons: UPI Direct / Razorpay / Stripe */}
            <div className="space-y-3 pt-2 border-t border-slate-200">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => handleRazorpayCheckout(true)}
                  disabled={gatewayLoading !== null}
                  className="inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-md transition-colors cursor-pointer"
                >
                  {gatewayLoading === "razorpay_upi" ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Smartphone className="w-4 h-4" />
                  )}
                  Pay ₹{payableInrNow.toLocaleString()} via UPI (Razorpay)
                </button>

                <button
                  type="button"
                  onClick={handleCreateUpiIntent}
                  disabled={gatewayLoading !== null}
                  className="inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-slate-900 bg-white hover:bg-slate-50 border border-slate-300 disabled:opacity-60 rounded-md transition-colors cursor-pointer"
                >
                  {gatewayLoading === "upi_qr" ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <QrCode className="w-4 h-4 text-blue-700" />
                  )}
                  Direct UPI QR &amp; UTR
                </button>
              </div>

              <button
                type="button"
                onClick={() => handleRazorpayCheckout(false)}
                disabled={gatewayLoading !== null}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-md transition-colors cursor-pointer"
              >
                {gatewayLoading === "razorpay" ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ShieldCheck className="w-4 h-4" />
                )}
                Pay ₹{payableInrNow.toLocaleString()} with Razorpay (UPI · Cards · NetBanking)
              </button>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={handleStripeCheckout}
                  disabled={gatewayLoading !== null}
                  className="inline-flex items-center justify-center gap-2 py-2 px-4 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-md transition-colors cursor-pointer"
                >
                  {gatewayLoading === "stripe" ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <CreditCard className="w-3.5 h-3.5" />
                  )}
                  Checkout with Stripe (USD)
                </button>

                {currentUser.subscriptionStatus === "trialing" && (
                  <button
                    type="button"
                    onClick={handleSwitchTrialPlan}
                    disabled={gatewayLoading !== null}
                    className="py-2 px-4 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors cursor-pointer"
                  >
                    {gatewayLoading === "trial"
                      ? "Updating trial plan..."
                      : `Keep Free Trial on ${selectedPlan.name}`}
                  </button>
                )}
              </div>

              {/* Direct UPI QR & UTR Submission Panel */}
              {upiIntent && (
                <div className="mt-3 p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-4">
                  <div className="flex flex-col sm:flex-row gap-4 items-center sm:items-start">
                    <div className="p-2 bg-white border border-slate-200 rounded-md shrink-0">
                      <img
                        src={upiIntent.qrDataUrl}
                        alt={`UPI QR Code for ${upiIntent.merchantUpiName}`}
                        className="w-36 h-36 block"
                      />
                    </div>
                    <div className="flex-1 min-w-0 space-y-2 text-xs">
                      <p className="font-display text-sm font-bold text-slate-900">
                        Scan with GPay, PhonePe, Paytm, or BHIM
                      </p>
                      <p className="font-mono tabular-nums text-slate-700">
                        Amount: <strong className="text-slate-900">₹{upiIntent.amountInr.toLocaleString()}</strong>{" "}
                        · Ref: <strong>{upiIntent.referenceId}</strong>
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono px-2.5 py-1 bg-white border border-slate-200 rounded text-slate-800">
                          {upiIntent.merchantUpiId}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyUpiId(upiIntent.merchantUpiId)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-300 rounded font-medium text-slate-700 cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                          {copiedUpi ? "Copied" : "Copy UPI ID"}
                        </button>
                        <a
                          href={upiIntent.upiUri}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-700 hover:bg-emerald-800 text-white rounded font-semibold whitespace-nowrap"
                        >
                          <Smartphone className="w-3 h-3" />
                          Open UPI App
                        </a>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        After completing the transfer, submit your 12-digit UTR number below for verification.
                      </p>
                    </div>
                  </div>

                  <form
                    onSubmit={handleSubmitUpiUtr}
                    className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-3 border-t border-slate-200 text-xs"
                  >
                    <input
                      type="text"
                      required
                      pattern="\d{12}"
                      maxLength={12}
                      value={utrNumber}
                      onChange={(e) => setUtrNumber(e.target.value.replace(/\D/g, "").slice(0, 12))}
                      placeholder="12-digit UTR number *"
                      className="px-3 py-2 font-mono tabular-nums bg-white border border-slate-300 rounded focus:outline-none focus:border-blue-700"
                    />
                    <input
                      type="text"
                      value={payerVpa}
                      onChange={(e) => setPayerVpa(e.target.value)}
                      placeholder="Your UPI ID (optional)"
                      className="px-3 py-2 font-mono bg-white border border-slate-300 rounded focus:outline-none focus:border-blue-700"
                    />
                    <button
                      type="submit"
                      disabled={gatewayLoading !== null || utrNumber.length !== 12}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded cursor-pointer"
                    >
                      {gatewayLoading === "upi_utr" && (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      )}
                      Submit UTR
                    </button>
                  </form>
                </div>
              )}

              {billingConfig &&
                (!billingConfig.razorpayConfigured ||
                  !billingConfig.upiConfigured ||
                  !billingConfig.stripeConfigured) && (
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Gateway configuration:{" "}
                    {billingConfig.razorpayConfigured
                      ? "Razorpay UPI ready"
                      : "Set RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET"}
                    {" · "}
                    {billingConfig.upiConfigured
                      ? "Direct UPI QR ready"
                      : "Set MERCHANT_UPI_ID (for Direct UPI QR)"}
                    {" · "}
                    {billingConfig.stripeConfigured
                      ? "Stripe ready"
                      : "Set STRIPE_SECRET_KEY"}{" "}
                    in Settings &gt; Secrets.
                  </p>
                )}
            </div>

            {/* Transaction Ledger */}
            {transactions.length > 0 && (
              <div className="pt-4 border-t border-slate-200">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 mb-2">
                  <Receipt className="w-3.5 h-3.5 text-slate-500" />
                  Recent Transactions
                </div>
                <div className="border border-slate-200 rounded-md overflow-hidden overflow-x-auto">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <tr>
                        <th className="py-2 px-3">Date</th>
                        <th className="py-2 px-3">Plan / Method</th>
                        <th className="py-2 px-3">Payment / UTR ID</th>
                        <th className="py-2 px-3">Status</th>
                        <th className="py-2 px-3 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                      {transactions.map((tx) => {
                        const isPaid =
                          tx.status === "captured" || tx.status === "paid";
                        const statusLabel =
                          tx.status === "captured" || tx.status === "paid"
                            ? "Verified"
                            : tx.status === "submitted_pending_review"
                            ? "UTR Pending"
                            : "Awaiting Pay";
                        return (
                          <tr key={tx.id}>
                            <td className="py-2 px-3 text-slate-600">
                              {new Date(tx.createdAt).toLocaleDateString()}
                            </td>
                            <td className="py-2 px-3 font-sans text-slate-900">
                              {tx.planName} · {tx.provider.toUpperCase()}
                            </td>
                            <td className="py-2 px-3 text-slate-600 truncate max-w-[140px]">
                              {tx.utrNumber || tx.paymentId}
                            </td>
                            <td
                              className={`py-2 px-3 font-sans font-semibold whitespace-nowrap ${
                                isPaid ? "text-emerald-700" : "text-amber-700"
                              }`}
                            >
                              {statusLabel}
                            </td>
                            <td className="py-2 px-3 text-right font-semibold text-slate-900">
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
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
