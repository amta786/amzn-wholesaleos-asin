import React, { useMemo, useState } from "react";
import { Plus, Trash2, Building2, Lock } from "lucide-react";
import type { SupplierRecord, SupplierStage } from "../types/wholesale";
import type { PlanId } from "../data/plans";

interface SupplierCrmViewProps {
  suppliers: SupplierRecord[];
  maxSuppliers: number | null;
  planName: string;
  onAddSupplier: (supplier: SupplierRecord) => void;
  onUpdateStage: (id: string, stage: SupplierStage) => void;
  onDeleteSupplier: (id: string) => void;
  onUpgradeRequired: (planId: PlanId) => void;
  prefilledBrand?: string;
}

const STAGES: SupplierStage[] = [
  "Researching",
  "Outreach Sent",
  "Catalog Requested",
  "Account Approved",
  "Active Ordering",
];

function stageStyle(stage: SupplierStage): string {
  switch (stage) {
    case "Active Ordering":
      return "bg-emerald-50 text-emerald-800 border-emerald-200";
    case "Account Approved":
      return "bg-blue-50 text-blue-800 border-blue-200";
    case "Catalog Requested":
      return "bg-amber-50 text-amber-800 border-amber-200";
    default:
      return "bg-slate-100 text-slate-800 border-slate-200";
  }
}

export const SupplierCrmView: React.FC<SupplierCrmViewProps> = ({
  suppliers,
  maxSuppliers,
  planName,
  onAddSupplier,
  onUpdateStage,
  onDeleteSupplier,
  onUpgradeRequired,
  prefilledBrand,
}) => {
  const atSupplierLimit = maxSuppliers !== null && suppliers.length >= maxSuppliers;
  const [stageFilter, setStageFilter] = useState<string>("All");
  const [showAddForm, setShowAddForm] = useState<boolean>(Boolean(prefilledBrand));

  const [companyName, setCompanyName] = useState(
    prefilledBrand ? `${prefilledBrand} Authorized Distribution` : ""
  );
  const [brandFocus, setBrandFocus] = useState(prefilledBrand || "");
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [portalUrl, setPortalUrl] = useState("");
  const [stage, setStage] = useState<SupplierStage>("Outreach Sent");
  const [moqUsd, setMoqUsd] = useState(1500);
  const [leadTimeDays, setLeadTimeDays] = useState(5);
  const [paymentTerms, setPaymentTerms] = useState("Net 30");
  const [notes, setNotes] = useState("");

  const filteredSuppliers = useMemo(() => {
    if (stageFilter === "All") return suppliers;
    return suppliers.filter((s) => s.stage === stageFilter);
  }, [suppliers, stageFilter]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim()) return;
    if (atSupplierLimit) {
      onUpgradeRequired("growth");
      return;
    }

    const record: SupplierRecord = {
      id: `sup-${Date.now()}`,
      companyName: companyName.trim(),
      brandFocus: brandFocus.trim() || "General Wholesale",
      contactName: contactName.trim() || "Wholesale Desk",
      contactEmail: contactEmail.trim() || "accounts@supplier.com",
      portalUrl: portalUrl.trim() || "https://",
      stage,
      moqUsd,
      leadTimeDays,
      paymentTerms,
      lastContactDate: new Date().toISOString().slice(0, 10),
      notes: notes.trim() || "Added to wholesale outreach pipeline.",
    };

    onAddSupplier(record);
    setCompanyName("");
    setBrandFocus("");
    setContactName("");
    setContactEmail("");
    setPortalUrl("");
    setNotes("");
    setShowAddForm(false);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-xl font-bold text-slate-900">
              Supplier Intelligence CRM
            </h1>
            <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
              {suppliers.length} / {maxSuppliers === null ? "Unlimited" : maxSuppliers} Distributor Accounts ({planName}) ·{" "}
              {
                suppliers.filter(
                  (s) => s.stage === "Account Approved" || s.stage === "Active Ordering"
                ).length
              }{" "}
              Approved / Active
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              if (atSupplierLimit && !showAddForm) {
                onUpgradeRequired("growth");
                return;
              }
              setShowAddForm((v) => !v);
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              atSupplierLimit && !showAddForm
                ? "bg-slate-800 hover:bg-slate-900"
                : "bg-blue-700 hover:bg-blue-800"
            }`}
          >
            {atSupplierLimit && !showAddForm ? (
              <Lock className="w-3.5 h-3.5" />
            ) : (
              <Plus className="w-3.5 h-3.5" />
            )}
            {showAddForm
              ? "Close Form"
              : atSupplierLimit
              ? "Limit Reached · Upgrade"
              : "Add Supplier Account"}
          </button>
        </div>

        {/* Stage Filter Tabs */}
        <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-1.5">
          {["All", ...STAGES].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStageFilter(st)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                stageFilter === st
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-300"
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        {showAddForm && (
          <form
            onSubmit={handleSubmit}
            className="mt-5 pt-5 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs"
          >
            <label className="block">
              <span className="font-medium text-slate-700">Company Name *</span>
              <input
                type="text"
                required
                placeholder="e.g. Heartland Wholesale Supply"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="mt-1 w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:border-blue-700"
              />
            </label>
            <label className="block">
              <span className="font-medium text-slate-700">Brand Focus</span>
              <input
                type="text"
                placeholder="e.g. OXO, Rubbermaid"
                value={brandFocus}
                onChange={(e) => setBrandFocus(e.target.value)}
                className="mt-1 w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:border-blue-700"
              />
            </label>
            <label className="block">
              <span className="font-medium text-slate-700">Contact Name</span>
              <input
                type="text"
                placeholder="Account Rep"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                className="mt-1 w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:border-blue-700"
              />
            </label>
            <label className="block">
              <span className="font-medium text-slate-700">Contact Email</span>
              <input
                type="email"
                placeholder="rep@distributor.com"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                className="mt-1 w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:border-blue-700"
              />
            </label>
            <label className="block">
              <span className="font-medium text-slate-700">Pipeline Stage</span>
              <select
                value={stage}
                onChange={(e) => setStage(e.target.value as SupplierStage)}
                className="mt-1 w-full px-3 py-2 border border-slate-300 rounded bg-white focus:outline-none focus:border-blue-700"
              >
                {STAGES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="font-medium text-slate-700">MOQ ($)</span>
              <input
                type="number"
                value={moqUsd}
                onChange={(e) => setMoqUsd(Number(e.target.value) || 0)}
                className="mt-1 w-full px-3 py-2 font-mono tabular-nums border border-slate-300 rounded focus:outline-none focus:border-blue-700"
              />
            </label>
            <label className="block">
              <span className="font-medium text-slate-700">Lead Time (Days)</span>
              <input
                type="number"
                value={leadTimeDays}
                onChange={(e) => setLeadTimeDays(Number(e.target.value) || 1)}
                className="mt-1 w-full px-3 py-2 font-mono tabular-nums border border-slate-300 rounded focus:outline-none focus:border-blue-700"
              />
            </label>
            <label className="block">
              <span className="font-medium text-slate-700">Payment Terms</span>
              <input
                type="text"
                value={paymentTerms}
                onChange={(e) => setPaymentTerms(e.target.value)}
                className="mt-1 w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:border-blue-700"
              />
            </label>
            <label className="block sm:col-span-2 lg:col-span-3">
              <span className="font-medium text-slate-700">Outreach Notes</span>
              <input
                type="text"
                placeholder="Resale certificate status, catalog rebate tiers, SKU notes..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="mt-1 w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:border-blue-700"
              />
            </label>
            <div className="flex items-end">
              <button
                type="submit"
                className="w-full py-2 px-4 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded cursor-pointer"
              >
                Save Supplier
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Supplier Pipeline Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {filteredSuppliers.length === 0 ? (
          <div className="p-12 text-center">
            <Building2 className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-900">
              No suppliers in this pipeline stage
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Add a distributor account or switch stage filters above.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                  <th className="py-2.5 px-5">Distributor / Brands</th>
                  <th className="py-2.5 px-4">Contact</th>
                  <th className="py-2.5 px-4">Stage</th>
                  <th className="py-2.5 px-4 text-right">MOQ</th>
                  <th className="py-2.5 px-4 text-right">Lead Time</th>
                  <th className="py-2.5 px-4">Terms</th>
                  <th className="py-2.5 px-4">Notes</th>
                  <th className="py-2.5 px-4 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredSuppliers.map((sup) => (
                  <tr key={sup.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-5">
                      <div className="font-semibold text-slate-900">
                        {sup.companyName}
                      </div>
                      <div className="text-slate-500 mt-0.5">{sup.brandFocus}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-slate-900 font-medium">
                        {sup.contactName}
                      </div>
                      <div className="text-slate-500 font-mono text-[11px]">
                        {sup.contactEmail}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={sup.stage}
                        onChange={(e) =>
                          onUpdateStage(sup.id, e.target.value as SupplierStage)
                        }
                        className={`px-2.5 py-1 text-xs font-medium rounded border cursor-pointer focus:outline-none ${stageStyle(
                          sup.stage
                        )}`}
                      >
                        {STAGES.map((st) => (
                          <option key={st} value={st} className="bg-white text-slate-900">
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                      ${sup.moqUsd.toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {sup.leadTimeDays}d
                    </td>
                    <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                      {sup.paymentTerms}
                    </td>
                    <td className="py-3 px-4 text-slate-600 max-w-[260px] truncate">
                      {sup.notes}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onDeleteSupplier(sup.id)}
                        title="Delete supplier"
                        className="p-1 text-slate-400 hover:text-red-700 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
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
