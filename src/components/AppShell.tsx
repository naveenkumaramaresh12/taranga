"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ShoppingBag,
  UtensilsCrossed,
  Package,
  ReceiptIndianRupee,
  BarChart3,
  Settings,
  Menu,
  X,
  AlertTriangle,
  Users,
  FileText,
} from "lucide-react";
import { formatDateTimeIN } from "@/lib/format";
import { KotPrintModal, ReceiptOrderData } from "@/components/ThermalModals";
import { getSavedPrinterName, setSavedPrinterName, triggerThermalPrint } from "@/lib/print-receipt";

const NAV_ITEMS = [
  { href: "/", label: "POS Billing", icon: ShoppingBag },
  { href: "/invoices", label: "Bills & Invoices", icon: FileText },
  { href: "/menu", label: "Menu & Bulk Add", icon: UtensilsCrossed },
  { href: "/inventory", label: "Inventory & Stock", icon: Package },
  { href: "/expenses", label: "Daily Expenses", icon: ReceiptIndianRupee },
  { href: "/customers", label: "Customers", icon: Users },
  { href: "/reports", label: "Reports & Z-Report", icon: BarChart3 },
  { href: "/settings", label: "Cafe Settings", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [lowStockCount, setLowStockCount] = useState(0);
  const [clock, setClock] = useState("");
  const [autoKotOrder, setAutoKotOrder] = useState<ReceiptOrderData | null>(null);
  const [receiptWidth, setReceiptWidth] = useState("80mm");
  const isCustomerOrderPage = pathname.startsWith("/order");

  useEffect(() => {
    setClock(formatDateTimeIN(new Date()));
    const timer = setInterval(() => setClock(formatDateTimeIN(new Date())), 30000);

    // Auto-select TVS / thermal printer on first launch inside Electron
    if (
      typeof window !== "undefined" &&
      window.tarangaElectron?.getPrinters &&
      !getSavedPrinterName()
    ) {
      window.tarangaElectron
        .getPrinters()
        .then((list) => {
          if (!Array.isArray(list)) return;
          const thermal = list.find(
            (p) =>
              p.name.toLowerCase().includes("tvse") ||
              p.name.toLowerCase().includes("rp3200") ||
              p.name.toLowerCase().includes("pos") ||
              p.name.toLowerCase().includes("thermal")
          );
          if (thermal) setSavedPrinterName(thermal.name);
        })
        .catch(() => {});
    }

    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (isCustomerOrderPage) return;
    let active = true;
    fetch("/api/inventory")
      .then((r) => r.json())
      .then((data) => {
        if (!active || !Array.isArray(data)) return;
        const low = data.filter(
          (i: { currentStock: number; lowStockThreshold: number }) =>
            i.currentStock <= i.lowStockThreshold
        ).length;
        setLowStockCount(low);
      })
      .catch(() => {});
    fetch("/api/settings")
      .then((r) => r.json())
      .then((s) => {
        if (active && s?.receiptWidth) setReceiptWidth(s.receiptWidth);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [pathname, isCustomerOrderPage]);

  // Poll pending QR KOT print jobs every 4 seconds on POS
  useEffect(() => {
    if (isCustomerOrderPage) return;
    let busy = false;
    const poll = async () => {
      if (busy) return;
      busy = true;
      try {
        const res = await fetch("/api/kot-queue?pending=true", { cache: "no-store" });
        if (!res.ok) return;
        const jobs = await res.json();
        if (Array.isArray(jobs) && jobs.length > 0) {
          const job = jobs[0];
          const parsedItems = JSON.parse(job.itemsJson || "[]");
          await fetch(`/api/kot-queue/${job.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ printed: true }),
          });
          setAutoKotOrder({
            orderNumber: job.orderNumber,
            orderType: job.orderType || "DINE_IN",
            tableNumber: job.tableNumber,
            createdAt: job.createdAt,
            kotCount: job.kotNumber,
            subtotal: 0,
            discountAmount: 0,
            cgstAmount: 0,
            sgstAmount: 0,
            roundOff: 0,
            grandTotal: 0,
            notes: job.orderNotes,
            items: parsedItems.map(
              (it: {
                itemName: string;
                shortCode: string;
                quantity: number;
                notes?: string;
                kotStation?: string;
              }) => ({
                itemName: it.itemName,
                shortCode: it.shortCode,
                quantity: it.quantity,
                unitPrice: 0,
                lineTotal: 0,
                notes: it.notes,
                kotStation: it.kotStation || "KITCHEN",
              })
            ),
          });
          // KotPrintModal will auto-trigger silent print in Electron; fallback to window.print() in browser
          if (!window.tarangaElectron?.isElectron) {
            setTimeout(() => {
              triggerThermalPrint();
            }, 350);
          }
        }
      } catch {
        // ignore polling errors
      } finally {
        busy = false;
      }
    };

    const interval = setInterval(poll, 4000);
    return () => clearInterval(interval);
  }, [isCustomerOrderPage]);

  if (isCustomerOrderPage) {
    return <div className="h-full overflow-y-auto bg-[#f7f5f2]">{children}</div>;
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#f7f5f2]">
      {/* Mobile Sidebar Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden no-print"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Dark Espresso Sidebar */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-[#1E1310] text-stone-200 transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between border-b border-white/10 p-4">
          <div className="flex items-center gap-3 w-full">
            <div className="w-full rounded-xl bg-white p-2 shadow-sm flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/taranga-logo.jpg"
                alt="Taranga Cafe"
                className="h-12 w-auto object-contain"
              />
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="ml-2 rounded-lg p-1.5 text-stone-400 hover:bg-white/10 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Nav Links */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center justify-between rounded-xl px-3.5 py-3 text-sm font-medium transition-all ${
                  isActive
                    ? "bg-[#5C2018] text-white shadow-sm ring-1 ring-amber-400/30"
                    : "text-stone-300 hover:bg-white/5 hover:text-white"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className={`h-5 w-5 ${isActive ? "text-amber-300" : "text-stone-400"}`} />
                  {item.label}
                </span>
                {item.href === "/inventory" && lowStockCount > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-red-600 px-2 py-0.5 text-[11px] font-bold text-white">
                    <AlertTriangle className="h-3 w-3" />
                    {lowStockCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Footer Clock & Shortcut Hint */}
        <div className="border-t border-white/10 p-4 text-xs text-stone-400">
          <div className="flex items-center justify-between font-mono text-stone-300">
            <span>IST</span>
            <span>{clock || "--/--/----"}</span>
          </div>
          <p className="mt-1.5 text-[11px] text-stone-500">
            POS Keys: <kbd className="rounded bg-white/10 px-1 py-0.5 text-stone-300">/</kbd> Search ·{" "}
            <kbd className="rounded bg-white/10 px-1 py-0.5 text-stone-300">Esc</kbd> Close
          </p>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Mobile Top Bar */}
        <header className="no-print flex items-center justify-between border-b border-stone-200 bg-white px-4 py-2.5 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-lg border border-stone-200 p-2 text-stone-700 hover:bg-stone-100"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="font-bold text-[#4A1811]">Taranga Cafe POS</span>
          <div className="w-9" />
        </header>

        <main className="flex-1 overflow-y-auto">{children}</main>
      </div>

      <KotPrintModal
        open={Boolean(autoKotOrder)}
        onClose={() => setAutoKotOrder(null)}
        order={autoKotOrder}
        receiptWidth={receiptWidth}
      />
    </div>
  );
}
