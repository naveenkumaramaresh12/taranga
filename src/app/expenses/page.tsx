"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Trash2, X, CheckCircle2, Wallet, TrendingDown } from "lucide-react";
import { formatDateIN, formatINR } from "@/lib/format";

const EXPENSE_CATEGORIES = [
  "Raw Materials",
  "Milk & Dairy",
  "Staff Salary/Advance",
  "Electricity/Gas",
  "Rent",
  "Packaging",
  "Maintenance",
  "Misc",
];

interface Expense {
  id: number;
  date: string;
  category: string;
  description: string;
  amount: number;
  paymentMode: "CASH" | "UPI" | "BANK";
  paidTo: string;
}

export default function ExpensesPage() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [filterCat, setFilterCat] = useState("ALL");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Form
  const [date, setDate] = useState("");
  const [category, setCategory] = useState("Raw Materials");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [paymentMode, setPaymentMode] = useState<"CASH" | "UPI" | "BANK">("CASH");
  const [paidTo, setPaidTo] = useState("");

  useEffect(() => {
    setDate(new Date().toISOString().slice(0, 10));
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const loadExpenses = useCallback(async () => {
    const params = new URLSearchParams();
    if (filterCat !== "ALL") params.set("category", filterCat);
    if (startDate) params.set("startDate", startDate);
    if (endDate) params.set("endDate", endDate);
    const res = await fetch(`/api/expenses?${params.toString()}`);
    const data = await res.json();
    if (Array.isArray(data)) setExpenses(data);
  }, [filterCat, startDate, endDate]);

  useEffect(() => {
    loadExpenses();
  }, [loadExpenses]);

  const submitExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/expenses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        date,
        category,
        description,
        amount: Number(amount),
        paymentMode,
        paidTo,
      }),
    });
    if (res.ok) {
      setModalOpen(false);
      setDescription("");
      setAmount("");
      setPaidTo("");
      await loadExpenses();
      showToast("Expense recorded");
    } else {
      showToast("Failed to record expense");
    }
  };

  const deleteExpense = async (id: number) => {
    await fetch(`/api/expenses/${id}`, { method: "DELETE" });
    await loadExpenses();
    showToast("Expense deleted");
  };

  const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);
  const cashDrawerImpact = expenses
    .filter((e) => e.paymentMode === "CASH")
    .reduce((s, e) => s + e.amount, 0);
  const digitalExpenses = totalExpenses - cashDrawerImpact;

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
          <h1 className="text-2xl font-bold text-stone-900">Daily Expense Tracker</h1>
          <p className="text-sm text-stone-500">
            Track cafe operational expenses and monitor cash-in-drawer impact
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-[#4A1811] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#3a120d]"
        >
          <Plus className="h-4 w-4" />
          Add Expense
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-stone-500">
            <span>Total Expenses</span>
            <TrendingDown className="h-4 w-4 text-red-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-stone-900">{formatINR(totalExpenses)}</p>
          <p className="text-xs text-stone-500 mt-1">{expenses.length} entries in view</p>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-amber-800">
            <span>Cash-in-Drawer Impact</span>
            <Wallet className="h-4 w-4 text-amber-700" />
          </div>
          <p className="mt-2 text-2xl font-bold text-amber-950">-{formatINR(cashDrawerImpact)}</p>
          <p className="text-xs text-amber-800 mt-1">Paid directly from counter cash</p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase text-stone-500">
            <span>UPI / Bank Paid</span>
          </div>
          <p className="mt-2 text-2xl font-bold text-stone-900">{formatINR(digitalExpenses)}</p>
          <p className="text-xs text-stone-500 mt-1">Non-cash operational payouts</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
        <select
          value={filterCat}
          onChange={(e) => setFilterCat(e.target.value)}
          className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm"
        >
          <option value="ALL">All Categories</option>
          {EXPENSE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm"
        />
        <span className="text-xs text-stone-400">to</span>
        <input
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm"
        />
        {(filterCat !== "ALL" || startDate || endDate) && (
          <button
            type="button"
            onClick={() => {
              setFilterCat("ALL");
              setStartDate("");
              setEndDate("");
            }}
            className="text-xs font-semibold text-[#4A1811] hover:underline"
          >
            Reset Filters
          </button>
        )}
      </div>

      {/* Expenses Table */}
      <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500">
            <tr>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Description</th>
              <th className="px-4 py-3">Paid To</th>
              <th className="px-4 py-3">Mode</th>
              <th className="px-4 py-3 text-right">Amount</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {expenses.map((exp) => (
              <tr key={exp.id} className="hover:bg-stone-50/70">
                <td className="px-4 py-3 text-stone-600">{formatDateIN(exp.date)}</td>
                <td className="px-4 py-3">
                  <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-semibold text-stone-700">
                    {exp.category}
                  </span>
                </td>
                <td className="px-4 py-3 font-medium text-stone-900">{exp.description}</td>
                <td className="px-4 py-3 text-stone-600">{exp.paidTo}</td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                      exp.paymentMode === "CASH"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-blue-100 text-blue-800"
                    }`}
                  >
                    {exp.paymentMode}
                  </span>
                </td>
                <td className="px-4 py-3 text-right font-bold text-stone-900">
                  {formatINR(exp.amount)}
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => deleteExpense(exp.id)}
                    className="rounded-lg p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add Expense Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4">
              <h3 className="text-base font-bold text-stone-900">Record Expense</h3>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="h-5 w-5 text-stone-500" />
              </button>
            </div>
            <form onSubmit={submitExpense} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm bg-white"
                  >
                    {EXPENSE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">
                  Description *
                </label>
                <input
                  type="text"
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1">
                    Amount (₹) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="0.5"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1">
                    Payment Mode
                  </label>
                  <select
                    value={paymentMode}
                    onChange={(e) => setPaymentMode(e.target.value as "CASH" | "UPI" | "BANK")}
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="CASH">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="BANK">Bank</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">
                  Paid To *
                </label>
                <input
                  type="text"
                  required
                  value={paidTo}
                  onChange={(e) => setPaidTo(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-stone-300 px-4 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#4A1811] px-5 py-2 text-sm font-semibold text-white"
                >
                  Save Expense
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
