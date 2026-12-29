import { useEffect, useState } from "react";
import { LandingPage } from "./components/LandingPage";
import { WorkspaceLayout } from "./components/WorkspaceLayout";
import { OrdersDashboardView } from "./components/OrdersDashboardView";
import { InventoryTrackingView } from "./components/InventoryTrackingView";
import { ClientAccountsView } from "./components/ClientAccountsView";
import { AsinatorView } from "./components/AsinatorView";
import { BrandCoreView } from "./components/BrandCoreView";
import { PerformanceMatrixView } from "./components/PerformanceMatrixView";
import { BulkScannerView } from "./components/BulkScannerView";
import { SupplierCrmView } from "./components/SupplierCrmView";
import { AccountAccessView } from "./components/AccountAccessView";
import { PlanUpgradeGate } from "./components/PlanUpgradeGate";
import { AuthBillingModal } from "./components/AuthBillingModal";
import { SEED_ASINS, SEED_BRANDS, SEED_SUPPLIERS } from "./data/seedCatalog";
import {
  SEED_B2B_ORDERS,
  SEED_CLIENTS,
  SEED_INVENTORY,
} from "./data/b2bSeed";
import {
  getRequiredPlanForModule,
  type AuthUser,
  type BillingCycle,
  type PlanId,
} from "./data/plans";
import { parseApiResponse } from "./utils/api";
import type {
  AsinRecord,
  B2BOrder,
  BrandVetReport,
  ClientAccount,
  InventoryItem,
  OrderStatus,
  SupplierRecord,
  SupplierStage,
  WorkspaceModule,
} from "./types/wholesale";

const STORAGE_KEYS = {
  watchlist: "wholesaleos_watchlist_v1",
  brands: "wholesaleos_brands_v1",
  suppliers: "wholesaleos_suppliers_v1",
  orders: "wholesaleos_orders_v1",
  inventory: "wholesaleos_inventory_v1",
  clients: "wholesaleos_clients_v1",
};

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as T;
    if (Array.isArray(parsed) && parsed.length === 0) return fallback;
    return parsed;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [viewMode, setViewMode] = useState<"landing" | "workspace">("landing");
  const [activeModule, setActiveModule] = useState<WorkspaceModule>("orders");

  // Session auth token held strictly in React memory (never persisted in localStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<
    "register" | "login" | "billing"
  >("register");
  const [modalPlanId, setModalPlanId] = useState<PlanId>("complete");
  const [modalCycle, setModalCycle] = useState<BillingCycle>("monthly");
  const [pendingModule, setPendingModule] = useState<WorkspaceModule>("orders");

  // B2B Operations State
  const [orders, setOrders] = useState<B2BOrder[]>(() =>
    loadFromStorage(STORAGE_KEYS.orders, SEED_B2B_ORDERS)
  );
  const [inventory, setInventory] = useState<InventoryItem[]>(() =>
    loadFromStorage(STORAGE_KEYS.inventory, SEED_INVENTORY)
  );
  const [clients, setClients] = useState<ClientAccount[]>(() =>
    loadFromStorage(STORAGE_KEYS.clients, SEED_CLIENTS)
  );
  const [prefilledClientId, setPrefilledClientId] = useState<string | undefined>(
    undefined
  );

  // Sourcing Intelligence State
  const [watchlist, setWatchlist] = useState<AsinRecord[]>(() =>
    loadFromStorage(STORAGE_KEYS.watchlist, SEED_ASINS)
  );
  const [selectedAsinId, setSelectedAsinId] = useState<string>(
    () => watchlist[0]?.id || SEED_ASINS[0].id
  );
  const [brands, setBrands] = useState<BrandVetReport[]>(() =>
    loadFromStorage(STORAGE_KEYS.brands, SEED_BRANDS)
  );
  const [suppliers, setSuppliers] = useState<SupplierRecord[]>(() =>
    loadFromStorage(STORAGE_KEYS.suppliers, SEED_SUPPLIERS)
  );
  const [prefilledSupplierBrand, setPrefilledSupplierBrand] = useState<
    string | undefined
  >(undefined);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.watchlist, JSON.stringify(watchlist));
      localStorage.setItem(STORAGE_KEYS.brands, JSON.stringify(brands));
      localStorage.setItem(STORAGE_KEYS.suppliers, JSON.stringify(suppliers));
      localStorage.setItem(STORAGE_KEYS.orders, JSON.stringify(orders));
      localStorage.setItem(STORAGE_KEYS.inventory, JSON.stringify(inventory));
      localStorage.setItem(STORAGE_KEYS.clients, JSON.stringify(clients));
    } catch {
      // Ignore storage quota errors
    }
  }, [watchlist, brands, suppliers, orders, inventory, clients]);

  // Verify Stripe Checkout return session when authenticated
  useEffect(() => {
    if (!authToken) return;
    const params = new URLSearchParams(window.location.search);
    const billing = params.get("billing");
    const sessionId = params.get("session_id");
    if (billing === "stripe_success" && sessionId) {
      fetch("/api/billing/stripe/verify-session", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ sessionId }),
      })
        .then((r) => parseApiResponse(r))
        .then((data) => {
          if (data.user) {
            setCurrentUser(data.user);
            window.history.replaceState({}, "", window.location.pathname);
          }
        })
        .catch(() => {
          // Ignore transient verification errors
        });
    }
  }, [authToken]);

  const handleOpenAuth = (
    mode: "register" | "login" | "billing",
    planId: PlanId = "complete",
    cycle: BillingCycle = "monthly"
  ) => {
    setAuthModalTab(mode);
    setModalPlanId(planId);
    setModalCycle(cycle);
    setAuthModalOpen(true);
  };

  const handleOpenWorkspace = (mod: WorkspaceModule = "orders") => {
    if (!currentUser || !authToken) {
      setPendingModule(mod);
      handleOpenAuth("register", "complete", "monthly");
      return;
    }
    setActiveModule(mod);
    setViewMode("workspace");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleAuthSuccess = (
    token: string,
    user: AuthUser,
    goToWorkspace: boolean
  ) => {
    setAuthToken(token);
    setCurrentUser(user);
    setAuthModalOpen(false);
    if (goToWorkspace) {
      setActiveModule(pendingModule);
      setViewMode("workspace");
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleSignOut = () => {
    setAuthToken(null);
    setCurrentUser(null);
    setViewMode("landing");
  };

  // B2B Order Handlers (syncing Inventory reservations & Client credit)
  const applyOrdersToInventoryAndClients = (newOrders: B2BOrder[]) => {
    setInventory((prevInv) =>
      prevInv.map((item) => {
        const reservedDelta = newOrders.reduce((sum, ord) => {
          const line = ord.items.find((i) => i.sku === item.sku);
          return sum + (line ? line.quantity : 0);
        }, 0);
        if (reservedDelta === 0) return item;
        return {
          ...item,
          reservedQty: Math.min(item.onHandQty, item.reservedQty + reservedDelta),
          lastUpdated: new Date().toISOString().slice(0, 10),
        };
      })
    );

    setClients((prevClients) =>
      prevClients.map((client) => {
        const clientOrders = newOrders.filter((o) => o.clientId === client.id);
        if (clientOrders.length === 0) return client;
        const addedAmount = clientOrders.reduce(
          (sum, o) => sum + o.totalAmount,
          0
        );
        return {
          ...client,
          creditUsed: Number((client.creditUsed + addedAmount).toFixed(2)),
          lifetimeSpend: Number((client.lifetimeSpend + addedAmount).toFixed(2)),
          orderCount: client.orderCount + clientOrders.length,
          lastOrderDate: new Date().toISOString().slice(0, 10),
        };
      })
    );
  };

  const handleCreateOrder = (order: B2BOrder) => {
    setOrders((prev) => [order, ...prev]);
    applyOrdersToInventoryAndClients([order]);
    setPrefilledClientId(undefined);
  };

  const handleCreateBulkOrders = (newOrders: B2BOrder[]) => {
    setOrders((prev) => [...newOrders, ...prev]);
    applyOrdersToInventoryAndClients(newOrders);
  };

  const handleBulkUpdateOrderStatus = (
    orderIds: string[],
    status: OrderStatus
  ) => {
    setOrders((prev) =>
      prev.map((o) => (orderIds.includes(o.id) ? { ...o, status } : o))
    );
  };

  const handleUpdateOrder = (updated: B2BOrder) => {
    setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
  };

  // Inventory Handlers
  const handleAdjustStock = (id: string, delta: number) => {
    setInventory((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              onHandQty: Math.max(item.reservedQty, item.onHandQty + delta),
              lastUpdated: new Date().toISOString().slice(0, 10),
            }
          : item
      )
    );
  };

  const handleAddInboundPo = (id: string, qty: number) => {
    setInventory((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              inboundQty: item.inboundQty + qty,
              lastUpdated: new Date().toISOString().slice(0, 10),
            }
          : item
      )
    );
  };

  const handleReceiveInbound = (id: string) => {
    setInventory((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              onHandQty: item.onHandQty + item.inboundQty,
              inboundQty: 0,
              lastUpdated: new Date().toISOString().slice(0, 10),
            }
          : item
      )
    );
  };

  const handleAddInventoryItem = (item: InventoryItem) => {
    setInventory((prev) => [item, ...prev]);
  };

  // Client Account Handlers
  const handleAddClient = (client: ClientAccount) => {
    setClients((prev) => [client, ...prev]);
  };

  const handleUpdateClient = (updated: ClientAccount) => {
    setClients((prev) =>
      prev.map((c) => (c.id === updated.id ? updated : c))
    );
  };

  const handleCreateOrderForClient = (clientId: string) => {
    setPrefilledClientId(clientId);
    setActiveModule("orders");
  };

  // Sourcing Handlers
  const handleSaveAsin = (record: AsinRecord) => {
    setWatchlist((prev) => {
      const idx = prev.findIndex((a) => a.asin === record.asin);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = record;
        return next;
      }
      return [record, ...prev];
    });
  };

  const handleRemoveAsin = (id: string) => {
    setWatchlist((prev) => {
      const next = prev.filter((a) => a.id !== id);
      if (selectedAsinId === id && next[0]) {
        setSelectedAsinId(next[0].id);
      }
      return next;
    });
  };

  const handleSaveBrand = (report: BrandVetReport) => {
    setBrands((prev) => [report, ...prev]);
  };

  const handleCreateSupplierFromBrand = (brand: BrandVetReport) => {
    setPrefilledSupplierBrand(brand.brandName);
    setActiveModule("suppliers");
  };

  const handleAddSupplier = (supplier: SupplierRecord) => {
    setSuppliers((prev) => [supplier, ...prev]);
    setPrefilledSupplierBrand(undefined);
  };

  const handleUpdateSupplierStage = (id: string, stage: SupplierStage) => {
    setSuppliers((prev) =>
      prev.map((s) => (s.id === id ? { ...s, stage } : s))
    );
  };

  const handleDeleteSupplier = (id: string) => {
    setSuppliers((prev) => prev.filter((s) => s.id !== id));
  };

  return (
    <>
      {viewMode === "landing" || !currentUser || !authToken ? (
        <LandingPage
          currentUser={currentUser}
          onOpenWorkspace={handleOpenWorkspace}
          onOpenAuth={handleOpenAuth}
        />
      ) : (
        <WorkspaceLayout
          activeModule={activeModule}
          onSelectModule={(mod) => {
            if (mod !== "suppliers") setPrefilledSupplierBrand(undefined);
            if (mod !== "orders") setPrefilledClientId(undefined);
            setActiveModule(mod);
          }}
          onExitToLanding={() => setViewMode("landing")}
          onOpenBilling={() =>
            handleOpenAuth("billing", currentUser.planId, currentUser.billingCycle)
          }
          onSignOut={handleSignOut}
          currentUser={currentUser}
          ordersCount={orders.length}
          inventoryCount={inventory.length}
          clientsCount={clients.length}
          watchlistCount={watchlist.length}
          brandsCount={brands.length}
          suppliersCount={suppliers.length}
        >
          {activeModule === "account" ? (
            <AccountAccessView
              currentUser={currentUser}
              authToken={authToken}
              suppliersCount={suppliers.length}
              onUserUpdated={(updated) => setCurrentUser(updated)}
              onOpenBilling={(planId) =>
                handleOpenAuth(
                  "billing",
                  planId || currentUser.planId,
                  currentUser.billingCycle
                )
              }
            />
          ) : !currentUser.entitlements.allowedModules.includes(activeModule) ? (
            <PlanUpgradeGate
              featureName={
                activeModule === "matrix"
                  ? "Performance Matrix Comparison"
                  : activeModule === "clients"
                  ? "Client Accounts & Credit Tiers"
                  : activeModule === "orders"
                  ? "B2B Order Management"
                  : activeModule === "inventory"
                  ? "Inventory Status Tracking"
                  : activeModule === "asinator"
                  ? "Asinator Viability Engine"
                  : activeModule === "brandcore"
                  ? "BrandCore Risk Vetting"
                  : activeModule === "scanner"
                  ? "Bulk Catalog Scanner"
                  : "Supplier Intelligence CRM"
              }
              description={
                currentUser.entitlements.isExpired
                  ? "Your 30-day free trial has ended. Activate your subscription via Razorpay or Stripe to immediately restore full access to your wholesale workspace."
                  : `Your current ${currentUser.entitlements.planName} plan does not include access to this module. Upgrade to unlock it immediately with 50% off standard pricing.`
              }
              requiredPlanId={
                currentUser.entitlements.isExpired
                  ? currentUser.planId
                  : getRequiredPlanForModule(activeModule)
              }
              currentPlanName={currentUser.entitlements.planName}
              isExpired={currentUser.entitlements.isExpired}
              onUpgrade={(planId) =>
                handleOpenAuth("billing", planId, currentUser.billingCycle)
              }
              onOpenAccount={() => setActiveModule("account")}
            />
          ) : (
            <>
              {activeModule === "orders" && (
                <OrdersDashboardView
                  orders={orders}
                  clients={clients}
                  inventory={inventory}
                  prefilledClientId={prefilledClientId}
                  onCreateOrder={handleCreateOrder}
                  onCreateBulkOrders={handleCreateBulkOrders}
                  onBulkUpdateStatus={handleBulkUpdateOrderStatus}
                  onUpdateOrder={handleUpdateOrder}
                />
              )}

              {activeModule === "inventory" && (
                <InventoryTrackingView
                  inventory={inventory}
                  onAdjustStock={handleAdjustStock}
                  onAddInboundPo={handleAddInboundPo}
                  onReceiveInbound={handleReceiveInbound}
                  onAddInventoryItem={handleAddInventoryItem}
                />
              )}

              {activeModule === "clients" && (
                <ClientAccountsView
                  clients={clients}
                  onAddClient={handleAddClient}
                  onUpdateClient={handleUpdateClient}
                  onCreateOrderForClient={handleCreateOrderForClient}
                />
              )}

              {activeModule === "asinator" && (
                <AsinatorView
                  watchlist={watchlist}
                  selectedAsinId={selectedAsinId}
                  authToken={authToken}
                  currentUser={currentUser}
                  onSelectAsin={setSelectedAsinId}
                  onSaveAsin={handleSaveAsin}
                  onUserUpdated={(updated) => setCurrentUser(updated)}
                  onUpgradeRequired={(planId) =>
                    handleOpenAuth("billing", planId, currentUser.billingCycle)
                  }
                />
              )}

              {activeModule === "brandcore" && (
                <BrandCoreView
                  brands={brands}
                  authToken={authToken}
                  currentUser={currentUser}
                  onSaveBrand={handleSaveBrand}
                  onCreateSupplierFromBrand={handleCreateSupplierFromBrand}
                  onUserUpdated={(updated) => setCurrentUser(updated)}
                  onUpgradeRequired={(planId) =>
                    handleOpenAuth("billing", planId, currentUser.billingCycle)
                  }
                />
              )}

              {activeModule === "matrix" && (
                <PerformanceMatrixView
                  watchlist={watchlist}
                  onInspectAsin={(id) => {
                    setSelectedAsinId(id);
                    setActiveModule("asinator");
                  }}
                  onRemoveAsin={handleRemoveAsin}
                />
              )}

              {activeModule === "scanner" && (
                <BulkScannerView
                  maxBulkScanRows={currentUser.entitlements.maxBulkScanRows}
                  planName={currentUser.entitlements.planName}
                  onSaveScannedAsin={handleSaveAsin}
                  onUpgradeRequired={(planId) =>
                    handleOpenAuth("billing", planId, currentUser.billingCycle)
                  }
                />
              )}

              {activeModule === "suppliers" && (
                <SupplierCrmView
                  suppliers={suppliers}
                  maxSuppliers={currentUser.entitlements.maxSuppliers}
                  planName={currentUser.entitlements.planName}
                  onAddSupplier={handleAddSupplier}
                  onUpdateStage={handleUpdateSupplierStage}
                  onDeleteSupplier={handleDeleteSupplier}
                  onUpgradeRequired={(planId) =>
                    handleOpenAuth("billing", planId, currentUser.billingCycle)
                  }
                  prefilledBrand={prefilledSupplierBrand}
                />
              )}
            </>
          )}
        </WorkspaceLayout>
      )}

      <AuthBillingModal
        open={authModalOpen}
        initialTab={authModalTab}
        initialPlanId={modalPlanId}
        initialCycle={modalCycle}
        currentUser={currentUser}
        authToken={authToken}
        onClose={() => setAuthModalOpen(false)}
        onAuthSuccess={handleAuthSuccess}
        onUserUpdated={(updated) => setCurrentUser(updated)}
      />
    </>
  );
}
