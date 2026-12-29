import React, { useMemo, useState } from "react";
import {
  Plus,
  Upload,
  CheckCircle2,
  Clock,
  Truck,
  PauseCircle,
  PackageCheck,
  Download,
  X,
  FileSpreadsheet,
} from "lucide-react";
import type {
  B2BOrder,
  ClientAccount,
  InventoryItem,
  OrderStatus,
} from "../types/wholesale";

interface OrdersDashboardViewProps {
  orders: B2BOrder[];
  clients: ClientAccount[];
  inventory: InventoryItem[];
  prefilledClientId?: string;
  onCreateOrder: (order: B2BOrder) => void;
  onCreateBulkOrders: (orders: B2BOrder[]) => void;
  onBulkUpdateStatus: (orderIds: string[], status: OrderStatus) => void;
  onUpdateOrder: (order: B2BOrder) => void;
}

const ORDER_STATUSES: OrderStatus[] = [
  "Pending Approval",
  "Approved",
  "Picking & Packing",
  "Shipped",
  "Invoiced",
  "On Hold",
];

function orderStatusBadge(status: OrderStatus): string {
  switch (status) {
    case "Approved":
    case "Invoiced":
      return "bg-emerald-50 text-emerald-800 border-emerald-200";
    case "Picking & Packing":
    case "Shipped":
      return "bg-blue-50 text-blue-800 border-blue-200";
    case "Pending Approval":
      return "bg-amber-50 text-amber-800 border-amber-200";
    case "On Hold":
      return "bg-red-50 text-red-800 border-red-200";
  }
}

function orderStatusIcon(status: OrderStatus) {
  switch (status) {
    case "Approved":
    case "Invoiced":
      return <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />;
    case "Picking & Packing":
      return <PackageCheck className="w-3.5 h-3.5 shrink-0" />;
    case "Shipped":
      return <Truck className="w-3.5 h-3.5 shrink-0" />;
    case "Pending Approval":
      return <Clock className="w-3.5 h-3.5 shrink-0" />;
    case "On Hold":
      return <PauseCircle className="w-3.5 h-3.5 shrink-0" />;
  }
}

const SAMPLE_BULK_CSV = `PO-2026-4820, ACCT-1042, WOS-OXO-104, 120, DAL-01
PO-2026-4821, ACCT-1089, WOS-BSH-418, 48, LAX-03
PO-2026-4822, ACCT-1124, WOS-THP-209, 60, DAL-01`;

export const OrdersDashboardView: React.FC<OrdersDashboardViewProps> = ({
  orders,
  clients,
  inventory,
  prefilledClientId,
  onCreateOrder,
  onCreateBulkOrders,
  onBulkUpdateStatus,
  onUpdateOrder,
}) => {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [inspectedOrderId, setInspectedOrderId] = useState<string | null>(null);

  const [entryMode, setEntryMode] = useState<"none" | "single" | "bulk">(
    prefilledClientId ? "single" : "none"
  );

  // Single PO Builder State
  const [clientId, setClientId] = useState(
    prefilledClientId || clients[0]?.id || ""
  );
  const [warehouse, setWarehouse] = useState<"DAL-01" | "EWR-02" | "LAX-03">("DAL-01");
  const [selectedSku, setSelectedSku] = useState(inventory[0]?.sku || "");
  const [lineQty, setLineQty] = useState(48);
  const [shippingFee, setShippingFee] = useState(95);
  const [poNotes, setPoNotes] = useState("");

  // Bulk CSV Importer State
  const [bulkCsvText, setBulkCsvText] = useState(SAMPLE_BULK_CSV);
  const [bulkMessage, setBulkMessage] = useState<string | null>(null);
  const [trackingDraft, setTrackingDraft] = useState("");

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((ord) => {
      const matchesStatus =
        statusFilter === "All" || ord.status === statusFilter;
      const matchesQuery =
        !q ||
        ord.poNumber.toLowerCase().includes(q) ||
        ord.clientName.toLowerCase().includes(q) ||
        ord.items.some((i) => i.sku.toLowerCase().includes(q));
      return matchesStatus && matchesQuery;
    });
  }, [orders, search, statusFilter]);

  const selectedList = useMemo(
    () => filteredOrders.filter((o) => selectedIds[o.id]),
    [filteredOrders, selectedIds]
  );

  const allFilteredSelected =
    filteredOrders.length > 0 &&
    filteredOrders.every((o) => selectedIds[o.id]);

  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      setSelectedIds({});
    } else {
      const next: Record<string, boolean> = {};
      filteredOrders.forEach((o) => {
        next[o.id] = true;
      });
      setSelectedIds(next);
    }
  };

  const toggleRow = (id: string) => {
    setSelectedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const kpis = useMemo(() => {
    const activeOrders = orders.filter(
      (o) => o.status !== "Shipped" && o.status !== "Invoiced"
    ).length;
    const totalGmv = orders.reduce((sum, o) => sum + o.totalAmount, 0);
    const pendingCount = orders.filter(
      (o) => o.status === "Pending Approval"
    ).length;
    const totalUnits = orders.reduce(
      (sum, o) => sum + o.items.reduce((acc, it) => acc + it.quantity, 0),
      0
    );
    return { activeOrders, totalGmv, pendingCount, totalUnits };
  }, [orders]);

  const inspectedOrder = useMemo(
    () => orders.find((o) => o.id === inspectedOrderId) || null,
    [orders, inspectedOrderId]
  );

  const handleCreateSingleOrder = (e: React.FormEvent) => {
    e.preventDefault();
    const client = clients.find((c) => c.id === clientId);
    const skuItem = inventory.find((i) => i.sku === selectedSku);
    if (!client || !skuItem) return;

    const discountPct = client.tier.includes("32%")
      ? 8
      : client.tier.includes("24%")
      ? 5
      : 0;
    const subtotal = lineQty * skuItem.wholesalePrice;
    const totalAmount = Number(
      (subtotal * (1 - discountPct / 100) + shippingFee).toFixed(2)
    );

    const newOrder: B2BOrder = {
      id: `ord-${Date.now()}`,
      poNumber: `PO-2026-${Math.floor(4830 + Math.random() * 900)}`,
      clientId: client.id,
      clientName: client.companyName,
      warehouse,
      createdAt: new Date().toISOString().slice(0, 10),
      requestedShipDate: new Date(Date.now() + 2 * 86400000)
        .toISOString()
        .slice(0, 10),
      paymentTerms: client.paymentTerms,
      status: client.status === "Credit Hold" ? "On Hold" : "Pending Approval",
      discountPct,
      shippingFee,
      items: [
        {
          sku: skuItem.sku,
          productName: skuItem.name,
          quantity: lineQty,
          unitPrice: skuItem.wholesalePrice,
        },
      ],
      totalAmount,
      notes: poNotes.trim() || "Created via B2B Order Desk.",
    };

    onCreateOrder(newOrder);
    setEntryMode("none");
    setPoNotes("");
    setBulkMessage(`Created ${newOrder.poNumber} for ${client.companyName}.`);
  };

  const handleRunBulkImport = () => {
    const lines = bulkCsvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    const created: B2BOrder[] = [];
    lines.forEach((line, idx) => {
      const parts = line.split(",").map((p) => p.trim());
      const poNumber = parts[0] || `PO-2026-${4900 + idx}`;
      const accountCode = (parts[1] || "").toUpperCase();
      const skuCode = (parts[2] || "").toUpperCase();
      const qty = Math.max(1, Number(parts[3]) || 24);
      const wh = parts[4] || "DAL-01";

      const client =
        clients.find((c) => c.accountCode.toUpperCase() === accountCode) ||
        clients[0];
      const inv =
        inventory.find((i) => i.sku.toUpperCase() === skuCode) || inventory[0];

      if (!client || !inv) return;

      const discountPct = client.tier.includes("32%") ? 8 : 5;
      const totalAmount = Number(
        (qty * inv.wholesalePrice * (1 - discountPct / 100) + 95).toFixed(2)
      );

      created.push({
        id: `ord-bulk-${Date.now()}-${idx}`,
        poNumber,
        clientId: client.id,
        clientName: client.companyName,
        warehouse: wh,
        createdAt: new Date().toISOString().slice(0, 10),
        requestedShipDate: new Date(Date.now() + 2 * 86400000)
          .toISOString()
          .slice(0, 10),
        paymentTerms: client.paymentTerms,
        status: client.status === "Credit Hold" ? "On Hold" : "Approved",
        discountPct,
        shippingFee: 95,
        items: [
          {
            sku: inv.sku,
            productName: inv.name,
            quantity: qty,
            unitPrice: inv.wholesalePrice,
          },
        ],
        totalAmount,
        notes: "Batch imported via Bulk Order Processing.",
      });
    });

    if (created.length > 0) {
      onCreateBulkOrders(created);
      setEntryMode("none");
      setBulkMessage(
        `Processed and created ${created.length} wholesale purchase orders.`
      );
    }
  };

  const handleExportSelectedCsv = () => {
    const target = selectedList.length > 0 ? selectedList : filteredOrders;
    const header =
      "PO Number,Client,Warehouse,Status,Payment Terms,Units,Total USD,Requested Ship Date";
    const rows = target.map((o) => {
      const units = o.items.reduce((acc, it) => acc + it.quantity, 0);
      return [
        o.poNumber,
        `"${o.clientName.replace(/"/g, '""')}"`,
        o.warehouse,
        o.status,
        o.paymentTerms,
        units,
        o.totalAmount.toFixed(2),
        o.requestedShipDate,
      ].join(",");
    });
    const blob = new Blob([[header, ...rows].join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "wholesaleos-b2b-orders.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* KPI Telemetry Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-slate-200 font-mono tabular-nums">
        <div className="p-5">
          <p className="text-xs font-sans text-slate-500">Active Open Orders</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            {kpis.activeOrders}
          </p>
          <p className="text-[11px] font-sans text-slate-500 mt-1">
            {orders.length} total POs in queue
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-sans text-slate-500">B2B Order Volume</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            ${kpis.totalGmv.toLocaleString(undefined, { maximumFractionDigits: 0 })}
          </p>
          <p className="text-[11px] font-sans text-slate-500 mt-1">
            Across active wholesale accounts
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-sans text-slate-500">Pending Approval</p>
          <p className="text-2xl font-bold text-amber-700 mt-1">
            {kpis.pendingCount}
          </p>
          <p className="text-[11px] font-sans text-slate-500 mt-1">
            Ready for bulk verification
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-sans text-slate-500">Total Units Ordered</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            {kpis.totalUnits.toLocaleString()}
          </p>
          <p className="text-[11px] font-sans text-slate-500 mt-1">
            Allocated across 3 warehouses
          </p>
        </div>
      </div>

      {/* Controls & Entry Toolbar */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-xl font-bold text-slate-900">
              B2B Order Management &amp; Bulk Processing
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Batch approve purchase orders, import CSV PO sheets, and advance fulfillment status
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setEntryMode((m) => (m === "bulk" ? "none" : "bulk"))
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Bulk CSV Order Import
            </button>
            <button
              type="button"
              onClick={() =>
                setEntryMode((m) => (m === "single" ? "none" : "single"))
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              New Wholesale Order
            </button>
          </div>
        </div>

        {bulkMessage && (
          <div className="mt-4 p-3 rounded-md bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center justify-between">
            <span>{bulkMessage}</span>
            <button
              type="button"
              onClick={() => setBulkMessage(null)}
              className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Single PO Creator */}
        {entryMode === "single" && (
          <form
            onSubmit={handleCreateSingleOrder}
            className="mt-5 pt-5 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs"
          >
            <label className="block">
              <span className="font-medium text-slate-700">Client Account</span>
              <select
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                className="mt-1 w-full px-2.5 py-2 border border-slate-300 rounded bg-white"
              >
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.companyName} ({c.tier})
                  </option>
                ))}
              </select>
            </label>
            <label className="block lg:col-span-2">
              <span className="font-medium text-slate-700">SKU / Product</span>
              <select
                value={selectedSku}
                onChange={(e) => setSelectedSku(e.target.value)}
                className="mt-1 w-full px-2.5 py-2 border border-slate-300 rounded bg-white"
              >
                {inventory.map((inv) => (
                  <option key={inv.id} value={inv.sku}>
                    {inv.sku} — {inv.name} (${inv.wholesalePrice.toFixed(2)})
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="font-medium text-slate-700">Order Qty (Units)</span>
              <input
                type="number"
                min={1}
                value={lineQty}
                onChange={(e) => setLineQty(Math.max(1, Number(e.target.value) || 1))}
                className="mt-1 w-full px-2.5 py-2 font-mono tabular-nums border border-slate-300 rounded"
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
                <option value="DAL-01">DAL-01 (Dallas)</option>
                <option value="EWR-02">EWR-02 (Newark)</option>
                <option value="LAX-03">LAX-03 (Los Angeles)</option>
              </select>
            </label>
            <label className="block">
              <span className="font-medium text-slate-700">Freight ($)</span>
              <input
                type="number"
                min={0}
                value={shippingFee}
                onChange={(e) => setShippingFee(Math.max(0, Number(e.target.value) || 0))}
                className="mt-1 w-full px-2.5 py-2 font-mono tabular-nums border border-slate-300 rounded"
              />
            </label>
            <label className="block sm:col-span-2 lg:col-span-3">
              <span className="font-medium text-slate-700">Fulfillment Instructions</span>
              <input
                type="text"
                placeholder="Pallet specs, dock hours, or FNSKU prep notes..."
                value={poNotes}
                onChange={(e) => setPoNotes(e.target.value)}
                className="mt-1 w-full px-2.5 py-2 border border-slate-300 rounded"
              />
            </label>
            <div className="flex items-end">
              <button
                type="submit"
                className="w-full py-2 px-4 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded cursor-pointer"
              >
                Submit Purchase Order
              </button>
            </div>
          </form>
        )}

        {/* Bulk CSV Order Import */}
        {entryMode === "bulk" && (
          <div className="mt-5 pt-5 border-t border-slate-200 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700">
                Paste Bulk PO Rows (PO Number, Account Code, SKU, Qty, Warehouse)
              </span>
              <label className="inline-flex items-center gap-1.5 text-blue-700 font-medium cursor-pointer hover:underline">
                <Upload className="w-3.5 h-3.5" />
                Load CSV File
                <input
                  type="file"
                  accept=".csv,.txt"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => setBulkCsvText(String(reader.result || ""));
                    reader.readAsText(file);
                  }}
                />
              </label>
            </div>
            <textarea
              rows={4}
              value={bulkCsvText}
              onChange={(e) => setBulkCsvText(e.target.value)}
              className="w-full p-3 font-mono text-xs border border-slate-300 rounded bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-700"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEntryMode("none")}
                className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleRunBulkImport}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded cursor-pointer"
              >
                Process Batch POs
              </button>
            </div>
          </div>
        )}

        {/* Filters & Bulk Action Bar */}
        <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              placeholder="Search PO#, client, or SKU..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-56 px-3 py-1.5 text-xs border border-slate-300 rounded focus:outline-none focus:border-blue-700"
            />
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-md">
              {["All", ...ORDER_STATUSES].map((st) => (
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
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={handleExportSelectedCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export {selectedList.length > 0 ? `Selected (${selectedList.length})` : "CSV"}
          </button>
        </div>

        {/* Active Multi-Row Bulk Processing Toolbar */}
        {selectedList.length > 0 && (
          <div className="mt-4 p-3 rounded-md bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="font-mono tabular-nums font-medium">
              {selectedList.length} orders selected · $
              {selectedList
                .reduce((s, o) => s + o.totalAmount, 0)
                .toLocaleString(undefined, { maximumFractionDigits: 2 })}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onBulkUpdateStatus(
                    selectedList.map((o) => o.id),
                    "Approved"
                  );
                  setSelectedIds({});
                }}
                className="px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 font-semibold cursor-pointer whitespace-nowrap"
              >
                Bulk Approve
              </button>
              <button
                type="button"
                onClick={() => {
                  onBulkUpdateStatus(
                    selectedList.map((o) => o.id),
                    "Picking & Packing"
                  );
                  setSelectedIds({});
                }}
                className="px-3 py-1.5 rounded bg-blue-700 hover:bg-blue-600 font-semibold cursor-pointer whitespace-nowrap"
              >
                Move to Picking
              </button>
              <button
                type="button"
                onClick={() => {
                  onBulkUpdateStatus(
                    selectedList.map((o) => o.id),
                    "Shipped"
                  );
                  setSelectedIds({});
                }}
                className="px-3 py-1.5 rounded bg-slate-700 hover:bg-slate-600 font-semibold cursor-pointer whitespace-nowrap"
              >
                Mark Shipped
              </button>
              <button
                type="button"
                onClick={() => {
                  onBulkUpdateStatus(
                    selectedList.map((o) => o.id),
                    "On Hold"
                  );
                  setSelectedIds({});
                }}
                className="px-3 py-1.5 rounded bg-red-700 hover:bg-red-600 font-semibold cursor-pointer whitespace-nowrap"
              >
                Hold Selected
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Orders Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                <th className="py-2.5 px-4 w-10">
                  <input
                    type="checkbox"
                    checked={allFilteredSelected}
                    onChange={toggleSelectAll}
                    aria-label="Select all orders"
                    className="rounded border-slate-300 text-blue-700 cursor-pointer"
                  />
                </th>
                <th className="py-2.5 px-3">PO Number</th>
                <th className="py-2.5 px-4">Client Account</th>
                <th className="py-2.5 px-3">Warehouse</th>
                <th className="py-2.5 px-3 text-right">SKUs / Units</th>
                <th className="py-2.5 px-3 text-right">Order Total</th>
                <th className="py-2.5 px-4">Terms / Ship Date</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4 text-right">Manage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredOrders.map((ord) => {
                const totalUnits = ord.items.reduce(
                  (sum, it) => sum + it.quantity,
                  0
                );
                return (
                  <tr key={ord.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <input
                        type="checkbox"
                        checked={Boolean(selectedIds[ord.id])}
                        onChange={() => toggleRow(ord.id)}
                        aria-label={`Select ${ord.poNumber}`}
                        className="rounded border-slate-300 text-blue-700 cursor-pointer"
                      />
                    </td>
                    <td className="py-3 px-3 font-mono font-semibold text-slate-900 whitespace-nowrap">
                      {ord.poNumber}
                      <div className="text-[11px] font-sans font-normal text-slate-500">
                        {ord.createdAt}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900">
                      {ord.clientName}
                      <div className="text-[11px] text-slate-500 truncate max-w-[220px]">
                        {ord.items.map((i) => i.sku).join(", ")}
                      </div>
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-700">
                      {ord.warehouse}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-800">
                      {ord.items.length} · {totalUnits.toLocaleString()}u
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                      ${ord.totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                      <div>{ord.paymentTerms}</div>
                      <div className="font-mono text-[11px] text-slate-500">
                        Ship {ord.requestedShipDate}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded border ${orderStatusBadge(
                          ord.status
                        )}`}
                      >
                        {orderStatusIcon(ord.status)}
                        {ord.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          setInspectedOrderId(ord.id);
                          setTrackingDraft(ord.trackingNumber || "");
                        }}
                        className="px-2.5 py-1 text-xs font-medium text-blue-700 hover:text-blue-900 border border-blue-200 rounded hover:bg-blue-50 cursor-pointer"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Order Detail Modal */}
      {inspectedOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-lg max-w-xl w-full p-6 shadow-lg space-y-4">
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-200">
              <div>
                <p className="font-mono text-xs text-slate-500">
                  {inspectedOrder.poNumber} · {inspectedOrder.warehouse}
                </p>
                <h2 className="font-display text-lg font-bold text-slate-900 mt-0.5">
                  {inspectedOrder.clientName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setInspectedOrderId(null)}
                className="p-1 text-slate-400 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="border border-slate-200 rounded overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-2 px-3">SKU / Item</th>
                    <th className="py-2 px-3 text-right">Qty</th>
                    <th className="py-2 px-3 text-right">Unit Price</th>
                    <th className="py-2 px-3 text-right">Line Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {inspectedOrder.items.map((item) => (
                    <tr key={item.sku}>
                      <td className="py-2 px-3">
                        <div className="font-mono font-semibold text-slate-900">
                          {item.sku}
                        </div>
                        <div className="text-slate-600">{item.productName}</div>
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">
                        {item.quantity}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums">
                        ${item.unitPrice.toFixed(2)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold">
                        ${(item.quantity * item.unitPrice).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="block">
                <span className="font-medium text-slate-700">Order Status</span>
                <select
                  value={inspectedOrder.status}
                  onChange={(e) =>
                    onUpdateOrder({
                      ...inspectedOrder,
                      status: e.target.value as OrderStatus,
                    })
                  }
                  className="mt-1 w-full px-3 py-2 border border-slate-300 rounded bg-white"
                >
                  {ORDER_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="font-medium text-slate-700">
                  Carrier Tracking Number
                </span>
                <div className="mt-1 flex gap-2">
                  <input
                    type="text"
                    value={trackingDraft}
                    onChange={(e) => setTrackingDraft(e.target.value)}
                    placeholder="e.g. 1Z999AA10..."
                    className="flex-1 px-3 py-2 font-mono border border-slate-300 rounded"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateOrder({
                        ...inspectedOrder,
                        trackingNumber: trackingDraft.trim(),
                      })
                    }
                    className="px-3 py-2 bg-slate-900 text-white font-semibold rounded cursor-pointer"
                  >
                    Save
                  </button>
                </div>
              </label>
            </div>

            <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-xs">
              <span className="text-slate-500">
                Terms: {inspectedOrder.paymentTerms} · Discount:{" "}
                {inspectedOrder.discountPct}%
              </span>
              <span className="font-mono text-base font-bold text-slate-900 tabular-nums">
                Total: ${inspectedOrder.totalAmount.toFixed(2)}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
