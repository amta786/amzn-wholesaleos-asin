import React, { useMemo, useState } from "react";
import {
  Plus,
  Building2,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ArrowUpRight,
} from "lucide-react";
import type {
  CertStatus,
  ClientAccount,
  ClientTier,
} from "../types/wholesale";

interface ClientAccountsViewProps {
  clients: ClientAccount[];
  onAddClient: (client: ClientAccount) => void;
  onUpdateClient: (client: ClientAccount) => void;
  onCreateOrderForClient: (clientId: string) => void;
}

function certBadgeClass(status: CertStatus): string {
  switch (status) {
    case "Verified":
      return "bg-emerald-50 text-emerald-800 border-emerald-200";
    case "Pending Review":
      return "bg-amber-50 text-amber-800 border-amber-200";
    case "Expired":
      return "bg-red-50 text-red-800 border-red-200";
  }
}

export const ClientAccountsView: React.FC<ClientAccountsViewProps> = ({
  clients,
  onAddClient,
  onUpdateClient,
  onCreateOrderForClient,
}) => {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [showAddForm, setShowAddForm] = useState(false);

  const [companyName, setCompanyName] = useState("");
  const [buyerName, setBuyerName] = useState("");
  const [buyerEmail, setBuyerEmail] = useState("");
  const [region, setRegion] = useState("Austin, TX");
  const [tier, setTier] = useState<ClientTier>("Tier 2 (24%)");
  const [paymentTerms, setPaymentTerms] = useState<"Net 30" | "Net 60" | "Prepay ACH">("Net 30");
  const [creditLimit, setCreditLimit] = useState(50000);
  const [resaleCertId, setResaleCertId] = useState("");

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clients.filter((c) => {
      const matchesStatus = statusFilter === "All" || c.status === statusFilter;
      const matchesQuery =
        !q ||
        c.companyName.toLowerCase().includes(q) ||
        c.accountCode.toLowerCase().includes(q) ||
        c.buyerName.toLowerCase().includes(q) ||
        c.region.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [clients, search, statusFilter]);

  const metrics = useMemo(() => {
    const activeCount = clients.filter((c) => c.status === "Active").length;
    const totalCreditLimit = clients.reduce((s, c) => s + c.creditLimit, 0);
    const totalCreditUsed = clients.reduce((s, c) => s + c.creditUsed, 0);
    const verifiedCerts = clients.filter(
      (c) => c.resaleCertStatus === "Verified"
    ).length;
    return { activeCount, totalCreditLimit, totalCreditUsed, verifiedCerts };
  }, [clients]);

  const handleCreateClient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim() || !buyerEmail.trim()) return;

    const newClient: ClientAccount = {
      id: `cli-${Date.now()}`,
      accountCode: `ACCT-${Math.floor(1200 + Math.random() * 800)}`,
      companyName: companyName.trim(),
      buyerName: buyerName.trim() || "Wholesale Buyer",
      buyerEmail: buyerEmail.trim(),
      phone: "+1 (555) 019-2800",
      region: region.trim() || "United States",
      tier,
      paymentTerms,
      creditLimit,
      creditUsed: 0,
      resaleCertStatus: resaleCertId.trim() ? "Verified" : "Pending Review",
      resaleCertId: resaleCertId.trim() || "PENDING",
      lifetimeSpend: 0,
      orderCount: 0,
      lastOrderDate: new Date().toISOString().slice(0, 10),
      status: "Active",
    };

    onAddClient(newClient);
    setCompanyName("");
    setBuyerName("");
    setBuyerEmail("");
    setResaleCertId("");
    setShowAddForm(false);
  };

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-slate-200 font-mono tabular-nums">
        <div className="p-5">
          <p className="text-xs font-sans text-slate-500">Active B2B Accounts</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            {metrics.activeCount}{" "}
            <span className="text-xs font-normal text-slate-400">
              / {clients.length}
            </span>
          </p>
          <p className="text-[11px] font-sans text-slate-500 mt-1">
            Wholesale &amp; retail buyers
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-sans text-slate-500">Total Credit Extended</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            ${metrics.totalCreditLimit.toLocaleString()}
          </p>
          <p className="text-[11px] font-sans text-slate-500 mt-1">
            Across Net 30 / Net 60 lines
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-sans text-slate-500">Credit Line Utilized</p>
          <p className="text-2xl font-bold text-blue-700 mt-1">
            ${metrics.totalCreditUsed.toLocaleString()}
          </p>
          <p className="text-[11px] font-sans text-slate-500 mt-1">
            {(
              (metrics.totalCreditUsed / Math.max(1, metrics.totalCreditLimit)) *
              100
            ).toFixed(1)}
            % aggregate utilization
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-sans text-slate-500">Verified Resale Certs</p>
          <p className="text-2xl font-bold text-emerald-700 mt-1">
            {metrics.verifiedCerts} / {clients.length}
          </p>
          <p className="text-[11px] font-sans text-slate-500 mt-1">
            Tax-exempt wholesale compliance
          </p>
        </div>
      </div>

      {/* Controls & Add Client Form */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-xl font-bold text-slate-900">
              Client Account &amp; Credit Management
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Manage buyer pricing tiers, Net credit limits, resale certificates, and account holds
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {showAddForm ? "Close Form" : "New Client Account"}
          </button>
        </div>

        {showAddForm && (
          <form
            onSubmit={handleCreateClient}
            className="mt-5 pt-5 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs"
          >
            <label className="block">
              <span className="font-medium text-slate-700">Company Name *</span>
              <input
                type="text"
                required
                placeholder="Summit Retail Partners"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="mt-1 w-full px-3 py-2 border border-slate-300 rounded"
              />
            </label>
            <label className="block">
              <span className="font-medium text-slate-700">Primary Buyer</span>
              <input
                type="text"
                placeholder="Jordan Ellis"
                value={buyerName}
                onChange={(e) => setBuyerName(e.target.value)}
                className="mt-1 w-full px-3 py-2 border border-slate-300 rounded"
              />
            </label>
            <label className="block">
              <span className="font-medium text-slate-700">Buyer Email *</span>
              <input
                type="email"
                required
                placeholder="buying@summitretail.com"
                value={buyerEmail}
                onChange={(e) => setBuyerEmail(e.target.value)}
                className="mt-1 w-full px-3 py-2 border border-slate-300 rounded"
              />
            </label>
            <label className="block">
              <span className="font-medium text-slate-700">Region</span>
              <input
                type="text"
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                className="mt-1 w-full px-3 py-2 border border-slate-300 rounded"
              />
            </label>
            <label className="block">
              <span className="font-medium text-slate-700">Pricing Tier</span>
              <select
                value={tier}
                onChange={(e) => setTier(e.target.value as ClientTier)}
                className="mt-1 w-full px-3 py-2 border border-slate-300 rounded bg-white"
              >
                <option value="Tier 1 (18%)">Tier 1 (18%)</option>
                <option value="Tier 2 (24%)">Tier 2 (24%)</option>
                <option value="Distributor (32%)">Distributor (32%)</option>
              </select>
            </label>
            <label className="block">
              <span className="font-medium text-slate-700">Payment Terms</span>
              <select
                value={paymentTerms}
                onChange={(e) =>
                  setPaymentTerms(e.target.value as "Net 30" | "Net 60" | "Prepay ACH")
                }
                className="mt-1 w-full px-3 py-2 border border-slate-300 rounded bg-white"
              >
                <option value="Net 30">Net 30</option>
                <option value="Net 60">Net 60</option>
                <option value="Prepay ACH">Prepay ACH</option>
              </select>
            </label>
            <label className="block">
              <span className="font-medium text-slate-700">Credit Limit ($)</span>
              <input
                type="number"
                value={creditLimit}
                onChange={(e) => setCreditLimit(Math.max(0, Number(e.target.value) || 0))}
                className="mt-1 w-full px-3 py-2 font-mono tabular-nums border border-slate-300 rounded"
              />
            </label>
            <label className="block">
              <span className="font-medium text-slate-700">Resale Cert ID</span>
              <input
                type="text"
                placeholder="TX-RC-102938"
                value={resaleCertId}
                onChange={(e) => setResaleCertId(e.target.value)}
                className="mt-1 w-full px-3 py-2 font-mono border border-slate-300 rounded"
              />
            </label>
            <div className="sm:col-span-2 lg:col-span-4 flex justify-end">
              <button
                type="submit"
                className="px-5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded cursor-pointer"
              >
                Save Client Account
              </button>
            </div>
          </form>
        )}

        <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <input
            type="text"
            placeholder="Search company, account code, buyer, or region..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-72 px-3 py-1.5 text-xs border border-slate-300 rounded focus:outline-none focus:border-blue-700"
          />

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
            {["All", "Active", "Credit Hold"].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                  statusFilter === st
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Client Account Cards / Directory */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {filteredClients.length === 0 ? (
          <div className="p-12 text-center">
            <Building2 className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-900">
              No matching client accounts
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                  <th className="py-2.5 px-4">Account / Buyer</th>
                  <th className="py-2.5 px-3">Tier &amp; Terms</th>
                  <th className="py-2.5 px-4">Credit Utilization</th>
                  <th className="py-2.5 px-3">Resale Certificate</th>
                  <th className="py-2.5 px-3 text-right">Lifetime Spend</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredClients.map((client) => {
                  const utilPct = Math.min(
                    100,
                    Math.round(
                      (client.creditUsed / Math.max(1, client.creditLimit)) * 100
                    )
                  );
                  return (
                    <tr key={client.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">
                          {client.companyName}{" "}
                          <span className="font-mono text-[11px] font-normal text-slate-500">
                            · {client.accountCode}
                          </span>
                        </div>
                        <div className="text-slate-500 mt-0.5">
                          {client.buyerName} · {client.buyerEmail} · {client.region}
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="font-medium text-slate-900">
                          {client.tier}
                        </div>
                        <div className="text-slate-500">{client.paymentTerms}</div>
                      </td>
                      <td className="py-3 px-4 min-w-[190px]">
                        <div className="flex justify-between font-mono tabular-nums text-[11px] text-slate-700 mb-1">
                          <span>${client.creditUsed.toLocaleString()}</span>
                          <span>${client.creditLimit.toLocaleString()}</span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full ${
                              utilPct >= 90
                                ? "bg-red-600"
                                : utilPct >= 70
                                ? "bg-amber-500"
                                : "bg-blue-700"
                            }`}
                            style={{ width: `${utilPct}%` }}
                          />
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateClient({
                              ...client,
                              resaleCertStatus:
                                client.resaleCertStatus === "Verified"
                                  ? "Pending Review"
                                  : "Verified",
                            })
                          }
                          title="Click to toggle verification status"
                          className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded border cursor-pointer ${certBadgeClass(
                            client.resaleCertStatus
                          )}`}
                        >
                          {client.resaleCertStatus === "Verified" ? (
                            <CheckCircle2 className="w-3 h-3" />
                          ) : (
                            <Clock className="w-3 h-3" />
                          )}
                          {client.resaleCertStatus}
                        </button>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                        ${client.lifetimeSpend.toLocaleString()}
                        <div className="text-[11px] font-normal text-slate-500">
                          {client.orderCount} orders
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateClient({
                              ...client,
                              status:
                                client.status === "Active"
                                  ? "Credit Hold"
                                  : "Active",
                            })
                          }
                          className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded border cursor-pointer ${
                            client.status === "Active"
                              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                              : "bg-red-50 text-red-800 border-red-200"
                          }`}
                        >
                          {client.status === "Credit Hold" && (
                            <AlertTriangle className="w-3 h-3" />
                          )}
                          {client.status}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onCreateOrderForClient(client.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-blue-700 border border-blue-200 hover:bg-blue-50 rounded cursor-pointer"
                        >
                          New PO
                          <ArrowUpRight className="w-3 h-3" />
                        </button>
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
  );
};
