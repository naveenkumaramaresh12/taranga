"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { FileText, Search, Printer, Download, XCircle, CheckCircle2 } from "lucide-react";
import { formatDateTimeIN, formatINR } from "@/lib/format";
import {
  BillPrintModal,
  CafeProfile,
  KotPrintModal,
  ReceiptOrderData,
} from "@/components/ThermalModals";

interface InvoiceOrder extends ReceiptOrderData {
  id: number;
  status: string;
}

export default function InvoicesPage() {
  const [orders, setOrders] = useState<InvoiceOrder[]>([]);
  const [profile, setProfile] = useState<CafeProfile>({
    cafeName: "Taranga Cafe",
    tagline: "Kaapi | Haadu | Harate",
    address: "",
    phone: "",
    gstin: "",
    fssai: "",
    upiId: "tarangacafe@okaxis",
    receiptFooter: "Thank you for visiting Taranga Cafe!",
    receiptWidth: "80mm",
  });

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "COMPLETED" | "PARKED" | "CANCELLED">("ALL");
  const [paymentFilter, setPaymentFilter] = useState("ALL");
  const [billModalOrder, setBillModalOrder] = useState<ReceiptOrderData | null>(null);
  const [kotModalOrder, setKotModalOrder] = useState<ReceiptOrderData | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const loadInvoices = useCallback(async () => {
    const [ordRes, setRes] = await Promise.all([
      fetch("/api/orders?limit=200", { cache: "no-store" }),
      fetch("/api/settings", { cache: "no-store" }),
    ]);
    const [ords, settings] = await Promise.all([ordRes.json(), setRes.json()]);
    if (Array.isArray(ords)) setOrders(ords);
    if (settings?.cafeName) setProfile(settings);
  }, []);

  useEffect(() => {
    loadInvoices();
  }, [loadInvoices]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== "ALL" && o.status !== statusFilter) return false;
      if (paymentFilter !== "ALL" && o.paymentMode !== paymentFilter) return false;
      if (!q) return true;
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        (o.customerName || "").toLowerCase().includes(q) ||
        (o.customerPhone || "").toLowerCase().includes(q) ||
        `table ${o.tableNumber ?? ""}`.includes(q)
      );
    });
  }, [orders, search, statusFilter, paymentFilter]);

  const cancelOrder = async (order: InvoiceOrder) => {
    if (!confirm(`Cancel bill ${order.orderNumber}?`)) return;
    const res = await fetch(`/api/orders/${order.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "CANCELLED" }),
    });
    if (res.ok) {
      await loadInvoices();
      showToast(`Bill ${order.orderNumber} cancelled`);
    }
  };

  const exportCsv = () => {
    const rows = [
      ["Bill No", "Date & Time", "Order Mode", "Customer", "Phone", "Payment", "Status", "Total (INR)"],
      ...filteredOrders.map((o) => [
        o.orderNumber,
        formatDateTimeIN(o.createdAt),
        o.orderType === "DINE_IN" ? `Table ${o.tableNumber ?? "-"}` : o.orderType,
        o.customerName || "",
        o.customerPhone || "",
        o.paymentMode || "-",
        o.status,
        String(o.grandTotal),
      ]),
    ];
    const csv = rows
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "taranga_invoices.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const totalAmount = filteredOrders
    .filter((o) => o.status === "COMPLETED")
    .reduce((sum, o) => sum + o.grandTotal, 0);

  return (
    <div className="h-full overflow-y-auto p-6 space-y-6">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl bg-[#1E1310] px-4 py-2.5 text-sm font-medium text-white shadow-xl flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          {toast}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900 flex items-center gap-2">
            <FileText className="h-6 w-6 text-[#4A1811]" />
            Bills & Invoices
          </h1>
          <p className="text-sm text-stone-500">
            View, search, reprint thermal receipts & KOTs, or export invoice history
          </p>
        </div>

        <button
          type="button"
          onClick={exportCsv}
          className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-stone-700 hover:bg-stone-50"
        >
          <Download className="h-4 w-4" /> Export CSV
        </button>
      </div>

      {/* Filters Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Bill #, Table #, Customer Name, or Phone..."
            className="w-full rounded-xl border border-stone-200 bg-stone-50 py-2 pl-10 pr-4 text-sm focus:border-[#4A1811] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(["ALL", "COMPLETED", "PARKED", "CANCELLED"] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                statusFilter === st
                  ? "bg-[#4A1811] text-white"
                  : "bg-stone-100 text-stone-700 hover:bg-stone-200"
              }`}
            >
              {st === "ALL" ? "All" : st.charAt(0) + st.slice(1).toLowerCase()}
            </button>
          ))}

          <select
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-semibold text-stone-700"
          >
            <option value="ALL">All Payments</option>
            <option value="UPI">UPI</option>
            <option value="CASH">Cash</option>
            <option value="CARD">Card</option>
            <option value="SPLIT">Split</option>
          </select>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white px-5 py-3 text-sm shadow-sm">
        <span className="text-stone-600">
          Showing <strong className="text-stone-900">{filteredOrders.length}</strong> invoice(s)
        </span>
        <span className="text-stone-600">
          Completed Value:{" "}
          <strong className="text-base text-[#4A1811]">{formatINR(totalAmount)}</strong>
        </span>
      </div>

      {/* Invoices Table */}
      <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500">
            <tr>
              <th className="px-4 py-3">Bill No</th>
              <th className="px-4 py-3">Date & Time</th>
              <th className="px-4 py-3">Mode / Table</th>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Items</th>
              <th className="px-4 py-3">Payment</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Total</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {filteredOrders.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-4 py-10 text-center text-stone-400">
                  No invoices match your filters.
                </td>
              </tr>
            ) : (
              filteredOrders.map((o) => (
                <tr key={o.id} className="hover:bg-stone-50/70">
                  <td className="px-4 py-3 font-mono text-xs font-bold text-stone-900">
                    {o.orderNumber}
                  </td>
                  <td className="px-4 py-3 text-xs text-stone-600">
                    {formatDateTimeIN(o.createdAt)}
                  </td>
                  <td className="px-4 py-3 text-xs font-medium text-stone-800">
                    {o.orderType === "DINE_IN" ? `Table ${o.tableNumber ?? "-"}` : o.orderType}
                  </td>
                  <td className="px-4 py-3 text-xs text-stone-600">
                    {o.customerName || o.customerPhone
                      ? `${o.customerName || "Guest"} ${o.customerPhone ? `(${o.customerPhone})` : ""}`
                      : "—"}
                  </td>
                  <td className="px-4 py-3 text-xs text-stone-600">
                    {o.items.reduce((s, i) => s + i.quantity, 0)} items
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] font-bold text-stone-700">
                      {o.paymentMode || "—"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        o.status === "COMPLETED"
                          ? "bg-emerald-100 text-emerald-800"
                          : o.status === "PARKED"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-red-100 text-red-800"
                      }`}
                    >
                      {o.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right font-bold text-[#4A1811]">
                    {formatINR(o.grandTotal)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setKotModalOrder(o)}
                        className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-semibold text-stone-700 hover:bg-stone-50"
                      >
                        <Printer className="h-3 w-3" /> KOT
                      </button>
                      <button
                        type="button"
                        onClick={() => setBillModalOrder(o)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#4A1811] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#3a120d]"
                      >
                        <Printer className="h-3 w-3" /> View / Print
                      </button>
                      {o.status !== "CANCELLED" && (
                        <button
                          type="button"
                          onClick={() => cancelOrder(o)}
                          title="Cancel Bill"
                          className="rounded-lg p-1 text-stone-400 hover:bg-red-50 hover:text-red-600"
                        >
                          <XCircle className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <KotPrintModal
        open={Boolean(kotModalOrder)}
        onClose={() => setKotModalOrder(null)}
        order={kotModalOrder}
        receiptWidth={profile.receiptWidth}
      />
      <BillPrintModal
        open={Boolean(billModalOrder)}
        onClose={() => setBillModalOrder(null)}
        order={billModalOrder}
        profile={profile}
      />
    </div>
  );
}
