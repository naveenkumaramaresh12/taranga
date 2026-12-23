"use client";

import React, { useEffect, useState } from "react";
import {
  Plus,
  ArrowDownToLine,
  AlertTriangle,
  Trash2,
  X,
  CheckCircle2,
  MinusCircle,
} from "lucide-react";
import { formatDateTimeIN, formatINR } from "@/lib/format";

interface StockMovement {
  id: number;
  type: string;
  quantity: number;
  supplierName: string | null;
  invoiceRef: string | null;
  totalCost: number | null;
  notes: string | null;
  createdAt: string;
}

interface InventoryItem {
  id: number;
  name: string;
  unit: string;
  currentStock: number;
  lowStockThreshold: number;
  costPerUnit: number;
  movements: StockMovement[];
}

export default function InventoryPage() {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  // Add Item Modal
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newUnit, setNewUnit] = useState("kg");
  const [newStock, setNewStock] = useState("0");
  const [newThreshold, setNewThreshold] = useState("5");
  const [newCost, setNewCost] = useState("0");

  // Movement Modal (Stock In / Wastage)
  const [moveItem, setMoveItem] = useState<InventoryItem | null>(null);
  const [moveType, setMoveType] = useState<"STOCK_IN" | "WASTAGE">("STOCK_IN");
  const [moveQty, setMoveQty] = useState("");
  const [moveSupplier, setMoveSupplier] = useState("");
  const [moveInvoice, setMoveInvoice] = useState("");
  const [moveCost, setMoveCost] = useState("");
  const [moveNotes, setMoveNotes] = useState("");
  const [autoLogExpense, setAutoLogExpense] = useState(true);
  const [expenseMode, setExpenseMode] = useState("CASH");

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const loadInventory = async () => {
    const res = await fetch("/api/inventory");
    const data = await res.json();
    if (Array.isArray(data)) setItems(data);
  };

  useEffect(() => {
    loadInventory();
  }, []);

  const createInventoryItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/inventory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newName,
        unit: newUnit,
        currentStock: Number(newStock),
        lowStockThreshold: Number(newThreshold),
        costPerUnit: Number(newCost),
      }),
    });
    if (res.ok) {
      setAddOpen(false);
      setNewName("");
      setNewStock("0");
      await loadInventory();
      showToast("Inventory item created");
    } else {
      showToast("Failed to create item");
    }
  };

  const submitMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!moveItem) return;
    const res = await fetch("/api/inventory/movement", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        inventoryItemId: moveItem.id,
        type: moveType,
        quantity: Number(moveQty),
        supplierName: moveSupplier,
        invoiceRef: moveInvoice,
        totalCost: moveCost ? Number(moveCost) : null,
        notes: moveNotes,
        autoLogExpense: moveType === "STOCK_IN" && autoLogExpense,
        expensePaymentMode: expenseMode,
      }),
    });
    if (res.ok) {
      setMoveItem(null);
      setMoveQty("");
      setMoveSupplier("");
      setMoveInvoice("");
      setMoveCost("");
      setMoveNotes("");
      await loadInventory();
      showToast(moveType === "STOCK_IN" ? "Stock In recorded" : "Wastage recorded");
    } else {
      showToast("Failed to record movement");
    }
  };

  const deleteItem = async (id: number) => {
    await fetch(`/api/inventory/${id}`, { method: "DELETE" });
    await loadInventory();
    showToast("Inventory item removed");
  };

  const lowStockItems = items.filter((i) => i.currentStock <= i.lowStockThreshold);

  return (
    <div className="h-full overflow-y-auto p-6 space-y-6">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl bg-[#1E1310] px-4 py-2.5 text-sm font-medium text-white shadow-xl flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          {toast}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Inventory & Stock Management</h1>
          <p className="text-sm text-stone-500">
            Track raw materials, purchase entries, wastage, and automatic recipe deductions
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-[#4A1811] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#3a120d]"
        >
          <Plus className="h-4 w-4" />
          Add Raw Material
        </button>
      </div>

      {/* Low Stock Alert Banner */}
      {lowStockItems.length > 0 && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
          <div>
            <h3 className="text-sm font-bold text-red-900">
              Low Stock Alert ({lowStockItems.length} item{lowStockItems.length > 1 ? "s" : ""})
            </h3>
            <p className="text-xs text-red-700 mt-0.5">
              {lowStockItems
                .map((i) => `${i.name} (${i.currentStock} ${i.unit} left)`)
                .join(" · ")}
            </p>
          </div>
        </div>
      )}

      {/* Inventory Table */}
      <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500">
            <tr>
              <th className="px-4 py-3">Raw Material</th>
              <th className="px-4 py-3 text-right">Current Stock</th>
              <th className="px-4 py-3 text-right">Alert Threshold</th>
              <th className="px-4 py-3 text-right">Cost / Unit</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Stock Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {items.map((item) => {
              const isLow = item.currentStock <= item.lowStockThreshold;
              return (
                <tr key={item.id} className={isLow ? "bg-red-50/60" : "hover:bg-stone-50/70"}>
                  <td className="px-4 py-3 font-semibold text-stone-900">{item.name}</td>
                  <td
                    className={`px-4 py-3 text-right font-bold ${
                      isLow ? "text-red-700" : "text-stone-900"
                    }`}
                  >
                    {item.currentStock} {item.unit}
                  </td>
                  <td className="px-4 py-3 text-right text-stone-500">
                    {item.lowStockThreshold} {item.unit}
                  </td>
                  <td className="px-4 py-3 text-right text-stone-700">
                    {formatINR(item.costPerUnit)}/{item.unit}
                  </td>
                  <td className="px-4 py-3">
                    {isLow ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-bold text-red-800">
                        <AlertTriangle className="h-3 w-3" /> Low Stock
                      </span>
                    ) : (
                      <span className="inline-flex rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                        Healthy
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setMoveItem(item);
                          setMoveType("STOCK_IN");
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                      >
                        <ArrowDownToLine className="h-3.5 w-3.5" />
                        Stock In
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMoveItem(item);
                          setMoveType("WASTAGE");
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                      >
                        <MinusCircle className="h-3.5 w-3.5" />
                        Wastage
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteItem(item.id)}
                        className="rounded-lg p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Recent Stock Movements */}
      <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
        <h3 className="text-base font-bold text-stone-900 mb-3">Recent Stock Movements</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-stone-200 text-stone-500 uppercase">
              <tr>
                <th className="py-2 pr-3">Date & Time</th>
                <th className="py-2 pr-3">Item</th>
                <th className="py-2 pr-3">Type</th>
                <th className="py-2 pr-3 text-right">Qty</th>
                <th className="py-2 pr-3">Details / Supplier</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {items
                .flatMap((it) =>
                  it.movements.map((m) => ({ ...m, itemName: it.name, unit: it.unit }))
                )
                .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
                .slice(0, 15)
                .map((m) => (
                  <tr key={m.id}>
                    <td className="py-2 pr-3 text-stone-500">{formatDateTimeIN(m.createdAt)}</td>
                    <td className="py-2 pr-3 font-semibold text-stone-900">{m.itemName}</td>
                    <td className="py-2 pr-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          m.type === "STOCK_IN"
                            ? "bg-emerald-100 text-emerald-800"
                            : m.type === "ORDER_DEDUCTION"
                            ? "bg-blue-100 text-blue-800"
                            : "bg-red-100 text-red-800"
                        }`}
                      >
                        {m.type}
                      </span>
                    </td>
                    <td
                      className={`py-2 pr-3 text-right font-bold ${
                        m.quantity >= 0 ? "text-emerald-700" : "text-red-700"
                      }`}
                    >
                      {m.quantity > 0 ? `+${m.quantity}` : m.quantity} {m.unit}
                    </td>
                    <td className="py-2 pr-3 text-stone-600">
                      {m.supplierName ? `Supplier: ${m.supplierName}` : m.notes || "—"}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Raw Material Modal */}
      {addOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4">
              <h3 className="text-base font-bold text-stone-900">Add Raw Material</h3>
              <button type="button" onClick={() => setAddOpen(false)}>
                <X className="h-5 w-5 text-stone-500" />
              </button>
            </div>
            <form onSubmit={createInventoryItem} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">
                  Item Name *
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1">Unit</label>
                  <select
                    value={newUnit}
                    onChange={(e) => setNewUnit(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm bg-white"
                  >
                    {["kg", "g", "L", "ml", "pcs"].map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1">
                    Opening Stock
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={newStock}
                    onChange={(e) => setNewStock(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1">
                    Low Stock Threshold
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={newThreshold}
                    onChange={(e) => setNewThreshold(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1">
                    Cost / Unit (₹)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={newCost}
                    onChange={(e) => setNewCost(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAddOpen(false)}
                  className="rounded-xl border border-stone-300 px-4 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#4A1811] px-5 py-2 text-sm font-semibold text-white"
                >
                  Save Item
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Stock In / Wastage Modal */}
      {moveItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4">
              <h3 className="text-base font-bold text-stone-900">
                {moveType === "STOCK_IN" ? "Stock In (Purchase)" : "Wastage / Adjustment"} —{" "}
                {moveItem.name}
              </h3>
              <button type="button" onClick={() => setMoveItem(null)}>
                <X className="h-5 w-5 text-stone-500" />
              </button>
            </div>
            <form onSubmit={submitMovement} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">
                  Quantity ({moveItem.unit}) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={moveQty}
                  onChange={(e) => setMoveQty(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>

              {moveType === "STOCK_IN" && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-stone-600 mb-1">
                        Supplier Name
                      </label>
                      <input
                        type="text"
                        value={moveSupplier}
                        onChange={(e) => setMoveSupplier(e.target.value)}
                        className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-600 mb-1">
                        Invoice Ref
                      </label>
                      <input
                        type="text"
                        value={moveInvoice}
                        onChange={(e) => setMoveInvoice(e.target.value)}
                        className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-stone-600 mb-1">
                        Purchase Cost (₹)
                      </label>
                      <input
                        type="number"
                        step="1"
                        value={moveCost}
                        onChange={(e) => setMoveCost(e.target.value)}
                        className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-600 mb-1">
                        Expense Mode
                      </label>
                      <select
                        value={expenseMode}
                        onChange={(e) => setExpenseMode(e.target.value)}
                        className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm bg-white"
                      >
                        <option value="CASH">Cash</option>
                        <option value="UPI">UPI</option>
                        <option value="BANK">Bank</option>
                      </select>
                    </div>
                  </div>
                  <label className="flex items-center gap-2 text-xs font-semibold text-stone-700">
                    <input
                      type="checkbox"
                      checked={autoLogExpense}
                      onChange={(e) => setAutoLogExpense(e.target.checked)}
                      className="h-4 w-4 accent-[#4A1811]"
                    />
                    Auto-log purchase cost into Daily Expenses
                  </label>
                </>
              )}

              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">Notes</label>
                <input
                  type="text"
                  placeholder={moveType === "WASTAGE" ? "e.g., Expired / Spilled" : "Optional notes"}
                  value={moveNotes}
                  onChange={(e) => setMoveNotes(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setMoveItem(null)}
                  className="rounded-xl border border-stone-300 px-4 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#4A1811] px-5 py-2 text-sm font-semibold text-white"
                >
                  Confirm
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
