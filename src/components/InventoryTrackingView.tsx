import React, { useMemo, useState } from "react";
import {
  Plus,
  Package,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Truck,
} from "lucide-react";
import type { InventoryItem, InventoryStatus } from "../types/wholesale";
import { deriveInventoryStatus } from "../data/b2bSeed";

interface InventoryTrackingViewProps {
  inventory: InventoryItem[];
  onAdjustStock: (id: string, delta: number) => void;
  onAddInboundPo: (id: string, qty: number) => void;
  onReceiveInbound: (id: string) => void;
  onAddInventoryItem: (item: InventoryItem) => void;
}

function statusClass(status: InventoryStatus): string {
  switch (status) {
    case "In Stock":
      return "bg-emerald-50 text-emerald-800 border-emerald-200";
    case "Low Stock":
      return "bg-amber-50 text-amber-800 border-amber-200";
    case "Inbound PO":
      return "bg-blue-50 text-blue-800 border-blue-200";
    case "Out of Stock":
      return "bg-red-50 text-red-800 border-red-200";
  }
}

function statusIcon(status: InventoryStatus) {
  switch (status) {
    case "In Stock":
      return <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />;
    case "Low Stock":
      return <AlertTriangle className="w-3.5 h-3.5 shrink-0" />;
    case "Inbound PO":
      return <Truck className="w-3.5 h-3.5 shrink-0" />;
    case "Out of Stock":
      return <XCircle className="w-3.5 h-3.5 shrink-0" />;
  }
}

export const InventoryTrackingView: React.FC<InventoryTrackingViewProps> = ({
  inventory,
  onAdjustStock,
  onAddInboundPo,
  onReceiveInbound,
  onAddInventoryItem,
}) => {
  const [search, setSearch] = useState("");
  const [warehouseFilter, setWarehouseFilter] = useState<string>("All");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [showAddForm, setShowAddForm] = useState(false);

  const [sku, setSku] = useState("");
  const [asin, setAsin] = useState("");
  const [name, setName] = useState("");
  const [brand, setBrand] = useState("");
  const [warehouse, setWarehouse] = useState<"DAL-01" | "EWR-02" | "LAX-03">("DAL-01");
  const [binLocation, setBinLocation] = useState("A-12-01");
  const [onHandQty, setOnHandQty] = useState(240);
  const [reorderPoint, setReorderPoint] = useState(100);
  const [unitCost, setUnitCost] = useState(8.5);
  const [wholesalePrice, setWholesalePrice] = useState(12.75);

  const enriched = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inventory
      .map((item) => ({
        item,
        available: Math.max(0, item.onHandQty - item.reservedQty),
        status: deriveInventoryStatus(item),
      }))
      .filter(({ item, status }) => {
        const matchesWh =
          warehouseFilter === "All" || item.warehouse === warehouseFilter;
        const matchesStatus = statusFilter === "All" || status === statusFilter;
        const matchesQ =
          !q ||
          item.sku.toLowerCase().includes(q) ||
          item.asin.toLowerCase().includes(q) ||
          item.name.toLowerCase().includes(q) ||
          item.brand.toLowerCase().includes(q);
        return matchesWh && matchesStatus && matchesQ;
      });
  }, [inventory, search, warehouseFilter, statusFilter]);

  const metrics = useMemo(() => {
    const totalOnHand = inventory.reduce((s, i) => s + i.onHandQty, 0);
    const totalReserved = inventory.reduce((s, i) => s + i.reservedQty, 0);
    const alerts = inventory.filter((i) => {
      const st = deriveInventoryStatus(i);
      return st === "Low Stock" || st === "Out of Stock";
    }).length;
    const totalCostVal = inventory.reduce(
      (s, i) => s + i.onHandQty * i.unitCost,
      0
    );
    return { totalOnHand, totalReserved, alerts, totalCostVal };
  }, [inventory]);

  const handleAddSku = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sku.trim() || !name.trim()) return;
    onAddInventoryItem({
      id: `inv-${Date.now()}`,
      sku: sku.trim().toUpperCase(),
      asin: asin.trim().toUpperCase() || "B000NEW001",
      name: name.trim(),
      brand: brand.trim() || "Wholesale Brand",
      category: "Home & Kitchen",
      warehouse,
      binLocation: binLocation.trim() || "A-01-01",
      onHandQty,
      reservedQty: 0,
      inboundQty: 0,
      reorderPoint,
      casePackSize: 12,
      unitCost,
      wholesalePrice,
      lastUpdated: new Date().toISOString().slice(0, 10),
    });
    setSku("");
    setAsin("");
    setName("");
    setBrand("");
    setShowAddForm(false);
  };

  return (
    <div className="space-y-6">
      {/* Telemetry Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-slate-200 font-mono tabular-nums">
        <div className="p-5">
          <p className="text-xs font-sans text-slate-500">On-Hand Stock</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            {metrics.totalOnHand.toLocaleString()}
          </p>
          <p className="text-[11px] font-sans text-slate-500 mt-1">
            {inventory.length} active warehouse SKUs
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-sans text-slate-500">Reserved for Orders</p>
          <p className="text-2xl font-bold text-blue-700 mt-1">
            {metrics.totalReserved.toLocaleString()}
          </p>
          <p className="text-[11px] font-sans text-slate-500 mt-1">
            {(metrics.totalOnHand - metrics.totalReserved).toLocaleString()} available to promise
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-sans text-slate-500">Low / Out-of-Stock Alerts</p>
          <p
            className={`text-2xl font-bold mt-1 ${
              metrics.alerts > 0 ? "text-amber-700" : "text-emerald-700"
            }`}
          >
            {metrics.alerts}
          </p>
          <p className="text-[11px] font-sans text-slate-500 mt-1">
            SKUs at or below reorder point
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-sans text-slate-500">Inventory Cost Value</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            ${metrics.totalCostVal.toLocaleString(undefined, { maximumFractionDigits: 0 })}
          </p>
          <p className="text-[11px] font-sans text-slate-500 mt-1">
            Landed COGS valuation
          </p>
        </div>
      </div>

      {/* Controls & Add SKU Form */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-xl font-bold text-slate-900">
              Inventory Status &amp; Warehouse Tracking
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Monitor available-to-promise units, reserved PO allocations, and inbound replenishment
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {showAddForm ? "Close Form" : "Add Warehouse SKU"}
          </button>
        </div>

        {showAddForm && (
          <form
            onSubmit={handleAddSku}
            className="mt-5 pt-5 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs"
          >
            <label className="block">
              <span className="font-medium text-slate-700">SKU Code *</span>
              <input
                type="text"
                required
                placeholder="WOS-OXO-220"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                className="mt-1 w-full px-2.5 py-2 font-mono border border-slate-300 rounded"
              />
            </label>
            <label className="block">
              <span className="font-medium text-slate-700">ASIN</span>
              <input
                type="text"
                placeholder="B08XYZ1234"
                value={asin}
                onChange={(e) => setAsin(e.target.value)}
                className="mt-1 w-full px-2.5 py-2 font-mono border border-slate-300 rounded"
              />
            </label>
            <label className="block lg:col-span-2">
              <span className="font-medium text-slate-700">Product Name *</span>
              <input
                type="text"
                required
                placeholder="OXO Good Grips Salad Spinner"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full px-2.5 py-2 border border-slate-300 rounded"
              />
            </label>
            <label className="block">
              <span className="font-medium text-slate-700">Brand</span>
              <input
                type="text"
                placeholder="OXO"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                className="mt-1 w-full px-2.5 py-2 border border-slate-300 rounded"
              />
            </label>
            <label className="block">
              <span className="font-medium text-slate-700">Warehouse</span>
              <select
                value={warehouse}
                onChange={(e) =>
                  setWarehouse(e.target.value as "DAL-01" | "EWR-02" | "LAX-03")
                }
                className="mt-1 w-full px-2.5 py-2 border border-slate-300 rounded bg-white"
              >
                <option value="DAL-01">DAL-01</option>
                <option value="EWR-02">EWR-02</option>
                <option value="LAX-03">LAX-03</option>
              </select>
            </label>
            <label className="block">
              <span className="font-medium text-slate-700">Bin Location</span>
              <input
                type="text"
                value={binLocation}
                onChange={(e) => setBinLocation(e.target.value)}
                className="mt-1 w-full px-2.5 py-2 font-mono border border-slate-300 rounded"
              />
            </label>
            <label className="block">
              <span className="font-medium text-slate-700">On-Hand Qty</span>
              <input
                type="number"
                value={onHandQty}
                onChange={(e) => setOnHandQty(Math.max(0, Number(e.target.value) || 0))}
                className="mt-1 w-full px-2.5 py-2 font-mono tabular-nums border border-slate-300 rounded"
              />
            </label>
            <label className="block">
              <span className="font-medium text-slate-700">Wholesale Price ($)</span>
              <input
                type="number"
                step="0.01"
                value={wholesalePrice}
                onChange={(e) => setWholesalePrice(Number(e.target.value) || 0)}
                className="mt-1 w-full px-2.5 py-2 font-mono tabular-nums border border-slate-300 rounded"
              />
            </label>
            <div className="flex items-end">
              <button
                type="submit"
                className="w-full py-2 px-4 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded cursor-pointer"
              >
                Save SKU
              </button>
            </div>
          </form>
        )}

        <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              placeholder="Search SKU, ASIN, brand, or name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-64 px-3 py-1.5 text-xs border border-slate-300 rounded focus:outline-none focus:border-blue-700"
            />
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-md">
              {["All", "In Stock", "Low Stock", "Inbound PO", "Out of Stock"].map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      statusFilter === st
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {st}
                  </button>
                )
              )}
            </div>
          </div>

          <select
            value={warehouseFilter}
            onChange={(e) => setWarehouseFilter(e.target.value)}
            className="px-3 py-1.5 text-xs border border-slate-300 rounded bg-white"
          >
            <option value="All">All Warehouses</option>
            <option value="DAL-01">DAL-01 (Dallas)</option>
            <option value="EWR-02">EWR-02 (Newark)</option>
            <option value="LAX-03">LAX-03 (Los Angeles)</option>
          </select>
        </div>
      </div>

      {/* Inventory Ledger Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {enriched.length === 0 ? (
          <div className="p-12 text-center">
            <Package className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-900">
              No matching inventory SKUs
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                  <th className="py-2.5 px-4">SKU / Product</th>
                  <th className="py-2.5 px-3">Warehouse / Bin</th>
                  <th className="py-2.5 px-3 text-right">On Hand</th>
                  <th className="py-2.5 px-3 text-right">Reserved</th>
                  <th className="py-2.5 px-3 text-right">Available</th>
                  <th className="py-2.5 px-3 text-right">Inbound PO</th>
                  <th className="py-2.5 px-3 text-right">Wholesale</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Stock Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {enriched.map(({ item, available, status }) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 max-w-[260px]">
                      <div className="font-mono font-semibold text-slate-900">
                        {item.sku}{" "}
                        <span className="font-normal text-slate-500">
                          · {item.asin}
                        </span>
                      </div>
                      <div className="text-slate-600 truncate mt-0.5">
                        {item.name}
                      </div>
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-700 whitespace-nowrap">
                      {item.warehouse} · {item.binLocation}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900">
                      {item.onHandQty.toLocaleString()}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600">
                      {item.reservedQty.toLocaleString()}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-slate-900">
                      {available.toLocaleString()}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-blue-700">
                      {item.inboundQty > 0 ? `+${item.inboundQty}` : "—"}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900">
                      ${item.wholesalePrice.toFixed(2)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded border ${statusClass(
                          status
                        )}`}
                      >
                        {statusIcon(status)}
                        {status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onAdjustStock(item.id, 24)}
                          className="px-2 py-1 text-[11px] font-mono font-semibold border border-slate-300 rounded hover:bg-slate-50 cursor-pointer"
                        >
                          +24
                        </button>
                        <button
                          type="button"
                          onClick={() => onAdjustStock(item.id, -12)}
                          className="px-2 py-1 text-[11px] font-mono font-semibold border border-slate-300 rounded hover:bg-slate-50 cursor-pointer"
                        >
                          -12
                        </button>
                        {item.inboundQty > 0 ? (
                          <button
                            type="button"
                            onClick={() => onReceiveInbound(item.id)}
                            className="px-2.5 py-1 text-[11px] font-semibold text-white bg-emerald-700 hover:bg-emerald-600 rounded cursor-pointer"
                          >
                            Receive PO
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onAddInboundPo(item.id, 200)}
                            className="px-2.5 py-1 text-[11px] font-semibold text-blue-700 border border-blue-200 hover:bg-blue-50 rounded cursor-pointer"
                          >
                            Restock +200
                          </button>
                        )}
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
