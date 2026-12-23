"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { Download, Printer, X, FileText, TrendingUp } from "lucide-react";
import { formatDateIN, formatDateTimeIN, formatINR, formatINRStrict } from "@/lib/format";
import { BillPrintModal, CafeProfile, ReceiptOrderData } from "@/components/ThermalModals";
import { triggerThermalPrint } from "@/lib/print-receipt";

interface ReportResponse {
  range: { start: string; end: string; type: string };
  kpis: {
    grossSales: number;
    netRevenue: number;
    totalOrders: number;
    cancelledOrders: number;
    aov: number;
    totalExpenses: number;
    netProfit: number;
    totalDiscount: number;
    totalCgst: number;
    totalSgst: number;
    totalTax: number;
  };
  cashDrawer: {
    openingCash: number;
    cashSales: number;
    upiSales: number;
    cardSales: number;
    cashExpenses: number;
    expectedClosingCash: number;
  };
  paymentBreakdown: { name: string; value: number }[];
  categorySales: { name: string; value: number }[];
  topItems: { name: string; shortCode: string; quantity: number; revenue: number }[];
  salesTrend: { label: string; sales: number; orders: number }[];
  lowStockCount: number;
  orders: ReceiptOrderData[];
}

const PIE_COLORS = ["#4A1811", "#D97706", "#059669"];

export default function ReportsPage() {
  const [range, setRange] = useState("7d");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [data, setData] = useState<ReportResponse | null>(null);
  const [cafeName, setCafeName] = useState("Taranga Cafe");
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
  const [selectedBill, setSelectedBill] = useState<ReceiptOrderData | null>(null);
  const [zReportOpen, setZReportOpen] = useState(false);

  const loadReports = useCallback(async () => {
    const params = new URLSearchParams({ range });
    if (range === "custom" && startDate && endDate) {
      params.set("startDate", startDate);
      params.set("endDate", endDate);
    }
    const [repRes, setRes] = await Promise.all([
      fetch(`/api/reports?${params.toString()}`, { cache: "no-store" }),
      fetch("/api/settings", { cache: "no-store" }),
    ]);
    const rep = await repRes.json();
    const settings = await setRes.json();
    if (rep && rep.kpis) setData(rep);
    if (settings?.cafeName) {
      setCafeName(settings.cafeName);
      setProfile(settings);
    }
  }, [range, startDate, endDate]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const downloadCsv = (filename: string, rows: string[][]) => {
    const csv = rows
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportSalesCsv = () => {
    if (!data) return;
    const rows = [
      ["Order No", "Date", "Type", "Payment Mode", "Grand Total (INR)"],
      ...data.orders.map((o) => [
        o.orderNumber,
        formatDateTimeIN(o.createdAt),
        o.orderType,
        o.paymentMode || "-",
        String(o.grandTotal),
      ]),
    ];
    downloadCsv(`taranga_sales_${range}.csv`, rows);
  };

  const exportExpensesCsv = async () => {
    const res = await fetch("/api/expenses");
    const list = await res.json();
    if (!Array.isArray(list)) return;
    const rows = [
      ["Date", "Category", "Description", "Paid To", "Payment Mode", "Amount (INR)"],
      ...list.map((e) => [
        formatDateIN(e.date),
        e.category,
        e.description,
        e.paidTo,
        e.paymentMode,
        String(e.amount),
      ]),
    ];
    downloadCsv("taranga_expenses.csv", rows);
  };

  const exportInventoryCsv = async () => {
    const res = await fetch("/api/inventory");
    const list = await res.json();
    if (!Array.isArray(list)) return;
    const rows = [
      ["Item Name", "Unit", "Current Stock", "Low Stock Threshold", "Cost Per Unit (INR)"],
      ...list.map((i) => [
        i.name,
        i.unit,
        String(i.currentStock),
        String(i.lowStockThreshold),
        String(i.costPerUnit),
      ]),
    ];
    downloadCsv("taranga_inventory.csv", rows);
  };

  return (
    <div className="h-full overflow-y-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Reports & Analytics</h1>
          <p className="text-sm text-stone-500">
            Sales performance, GST summary, top items, CSV exports & Day-End Z-Report
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={exportSalesCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50"
          >
            <Download className="h-3.5 w-3.5" /> Sales CSV
          </button>
          <button
            type="button"
            onClick={exportExpensesCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50"
          >
            <Download className="h-3.5 w-3.5" /> Expenses CSV
          </button>
          <button
            type="button"
            onClick={exportInventoryCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50"
          >
            <Download className="h-3.5 w-3.5" /> Inventory CSV
          </button>
          <button
            type="button"
            onClick={() => setZReportOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#4A1811] px-4 py-2 text-xs font-bold text-white hover:bg-[#3a120d]"
          >
            <FileText className="h-3.5 w-3.5" /> Z-Report / Day-End
          </button>
        </div>
      </div>

      {/* Date Range Filter Bar */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-stone-200 bg-white p-3 shadow-sm">
        {[
          { id: "today", label: "Today" },
          { id: "yesterday", label: "Yesterday" },
          { id: "7d", label: "Last 7 Days" },
          { id: "month", label: "This Month" },
          { id: "custom", label: "Custom Range" },
        ].map((r) => (
          <button
            key={r.id}
            type="button"
            onClick={() => setRange(r.id)}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
              range === r.id
                ? "bg-[#4A1811] text-white"
                : "bg-stone-100 text-stone-700 hover:bg-stone-200"
            }`}
          >
            {r.label}
          </button>
        ))}

        {range === "custom" && (
          <div className="flex items-center gap-2 ml-2">
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs"
            />
            <span className="text-xs text-stone-400">to</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs"
            />
          </div>
        )}
      </div>

      {data && (
        <>
          {/* KPI Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            {[
              { label: "Gross Sales", value: formatINR(data.kpis.grossSales), sub: "Incl. GST" },
              { label: "Net Revenue", value: formatINR(data.kpis.netRevenue), sub: "Excl. GST" },
              { label: "Total Orders", value: String(data.kpis.totalOrders), sub: `${data.kpis.cancelledOrders} cancelled` },
              { label: "Avg Order Value", value: formatINR(data.kpis.aov), sub: "Per bill" },
              { label: "Total Expenses", value: formatINR(data.kpis.totalExpenses), sub: "Operational" },
              {
                label: "Net Profit",
                value: formatINR(data.kpis.netProfit),
                sub: "Revenue - Expenses",
                highlight: data.kpis.netProfit >= 0 ? "text-emerald-700" : "text-red-600",
              },
            ].map((kpi, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm"
              >
                <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
                  {kpi.label}
                </p>
                <p className={`mt-2 text-xl font-bold ${kpi.highlight || "text-stone-900"}`}>
                  {kpi.value}
                </p>
                <p className="mt-1 text-[11px] text-stone-400">{kpi.sub}</p>
              </div>
            ))}
          </div>

          {/* Charts Row */}
          <div className="grid gap-6 lg:grid-cols-3">
            {/* Sales Trend */}
            <div className="lg:col-span-2 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-bold text-stone-900 flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-[#4A1811]" />
                  Sales Trend
                </h3>
                <span className="text-xs text-stone-500">
                  {formatDateIN(data.range.start)} – {formatDateIN(data.range.end)}
                </span>
              </div>
              <div className="h-64 w-full">
                {data.salesTrend.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-sm text-stone-400">
                    No sales data in selected period
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.salesTrend}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                      <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="sales" fill="#4A1811" radius={[6, 6, 0, 0]} name="Sales (₹)" />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            {/* Payment Mode Breakdown */}
            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <h3 className="text-base font-bold text-stone-900 mb-4">Payment Breakdown</h3>
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.paymentBreakdown}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={72}
                      paddingAngle={3}
                    >
                      {data.paymentBreakdown.map((_, idx) => (
                        <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 space-y-1.5 text-xs">
                {data.paymentBreakdown.map((p, idx) => (
                  <div key={p.name} className="flex items-center justify-between">
                    <span className="flex items-center gap-2 font-medium text-stone-700">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                      />
                      {p.name}
                    </span>
                    <span className="font-bold text-stone-900">{formatINR(p.value)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Category Sales & Top 10 Selling Items */}
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <h3 className="text-base font-bold text-stone-900 mb-4">Sales by Category</h3>
              <div className="space-y-3">
                {data.categorySales.map((cat) => (
                  <div key={cat.name} className="space-y-1">
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="text-stone-700">{cat.name}</span>
                      <span className="text-stone-900">{formatINR(cat.value)}</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-stone-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#4A1811]"
                        style={{
                          width: `${
                            data.kpis.netRevenue > 0
                              ? Math.min(100, (cat.value / data.kpis.netRevenue) * 100)
                              : 0
                          }%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-2 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <h3 className="text-base font-bold text-stone-900 mb-4">Top 10 Selling Items</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-stone-200 text-stone-500 uppercase">
                    <tr>
                      <th className="py-2">#</th>
                      <th className="py-2">Code</th>
                      <th className="py-2">Item Name</th>
                      <th className="py-2 text-right">Qty Sold</th>
                      <th className="py-2 text-right">Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {data.topItems.map((it, idx) => (
                      <tr key={it.shortCode}>
                        <td className="py-2.5 text-stone-400 font-mono">{idx + 1}</td>
                        <td className="py-2.5 font-mono font-bold text-stone-600">
                          {it.shortCode}
                        </td>
                        <td className="py-2.5 font-semibold text-stone-900">{it.name}</td>
                        <td className="py-2.5 text-right font-bold">{it.quantity}</td>
                        <td className="py-2.5 text-right font-bold text-[#4A1811]">
                          {formatINR(it.revenue)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Recent Bills / Invoices */}
          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <h3 className="text-base font-bold text-stone-900 mb-4">
              Recent Bills / Invoices ({data.orders.length})
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-stone-200 text-stone-500 uppercase">
                  <tr>
                    <th className="py-2 pr-3">Bill No</th>
                    <th className="py-2 pr-3">Date & Time</th>
                    <th className="py-2 pr-3">Mode</th>
                    <th className="py-2 pr-3">Payment</th>
                    <th className="py-2 pr-3 text-right">Total</th>
                    <th className="py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {data.orders.map((o) => (
                    <tr key={o.orderNumber} className="hover:bg-stone-50">
                      <td className="py-2.5 pr-3 font-mono font-bold text-stone-900">
                        {o.orderNumber}
                      </td>
                      <td className="py-2.5 pr-3 text-stone-600">
                        {formatDateTimeIN(o.createdAt)}
                      </td>
                      <td className="py-2.5 pr-3">
                        {o.orderType === "DINE_IN" ? `Table ${o.tableNumber ?? "-"}` : o.orderType}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-bold text-stone-700">
                          {o.paymentMode || "CASH"}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 text-right font-bold text-[#4A1811]">
                        {formatINR(o.grandTotal)}
                      </td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedBill(o)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#4A1811] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#3a120d]"
                        >
                          <Printer className="h-3 w-3" />
                          View / Print
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      <BillPrintModal
        open={Boolean(selectedBill)}
        onClose={() => setSelectedBill(null)}
        order={selectedBill}
        profile={profile}
      />

      {/* Z-REPORT / DAY-END THERMAL MODAL */}
      {zReportOpen && data && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="flex max-h-[90vh] w-full max-w-md flex-col rounded-2xl bg-white shadow-2xl overflow-hidden">
            <div className="no-print flex items-center justify-between border-b border-stone-200 px-5 py-3.5">
              <h3 className="text-base font-bold text-stone-900">Z-Report / Day-End Summary</h3>
              <button type="button" onClick={() => setZReportOpen(false)}>
                <X className="h-5 w-5 text-stone-500" />
              </button>
            </div>

            <div className="overflow-y-auto bg-stone-100 p-5 flex justify-center">
              <div className="thermal-print-area w-[80mm] bg-white p-4 font-mono text-[11px] text-black shadow-sm border border-stone-200">
                <div className="text-center border-b border-dashed border-black pb-2 mb-2">
                  <div className="text-sm font-bold uppercase">{cafeName}</div>
                  <div className="font-bold">*** Z-REPORT SUMMARY ***</div>
                  <div className="text-[10px] mt-0.5">
                    {formatDateIN(data.range.start)} - {formatDateIN(data.range.end)}
                  </div>
                </div>

                <div className="space-y-1 border-b border-dashed border-black pb-2 mb-2">
                  <div className="flex justify-between">
                    <span>Completed Bills:</span>
                    <span className="font-bold">{data.kpis.totalOrders}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Cancelled Bills:</span>
                    <span>{data.kpis.cancelledOrders}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Gross Sales:</span>
                    <span className="font-bold">{formatINRStrict(data.kpis.grossSales)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Discounts Given:</span>
                    <span>{formatINRStrict(data.kpis.totalDiscount)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>CGST + SGST:</span>
                    <span>{formatINRStrict(data.kpis.totalTax)}</span>
                  </div>
                </div>

                <div className="space-y-1 border-b border-dashed border-black pb-2 mb-2">
                  <div className="font-bold underline">PAYMENT TOTALS</div>
                  <div className="flex justify-between">
                    <span>UPI Sales:</span>
                    <span>{formatINRStrict(data.cashDrawer.upiSales)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Cash Sales:</span>
                    <span>{formatINRStrict(data.cashDrawer.cashSales)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Card Sales:</span>
                    <span>{formatINRStrict(data.cashDrawer.cardSales)}</span>
                  </div>
                </div>

                <div className="space-y-1 border-b border-dashed border-black pb-2 mb-2">
                  <div className="font-bold underline">CASH DRAWER</div>
                  <div className="flex justify-between">
                    <span>Opening Cash:</span>
                    <span>{formatINRStrict(data.cashDrawer.openingCash)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>(+) Cash Sales:</span>
                    <span>{formatINRStrict(data.cashDrawer.cashSales)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>(-) Cash Expenses:</span>
                    <span>{formatINRStrict(data.cashDrawer.cashExpenses)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-xs border-t border-black pt-1 mt-1">
                    <span>CLOSING CASH:</span>
                    <span>{formatINRStrict(data.cashDrawer.expectedClosingCash)}</span>
                  </div>
                </div>

                <div className="text-center text-[10px]">
                  Printed: {formatDateTimeIN(new Date())}
                </div>
              </div>
            </div>

            <div className="no-print flex items-center justify-end gap-2 border-t border-stone-200 px-5 py-3.5 bg-white">
              <button
                type="button"
                onClick={() => setZReportOpen(false)}
                className="rounded-xl border border-stone-300 px-4 py-2 text-sm"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => triggerThermalPrint()}
                className="inline-flex items-center gap-2 rounded-xl bg-[#4A1811] px-4 py-2 text-sm font-semibold text-white"
              >
                <Printer className="h-4 w-4" />
                Print Z-Report
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
