"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Search,
  Plus,
  Minus,
  ShoppingBag,
  CheckCircle2,
  X,
  Utensils,
} from "lucide-react";
import { formatINR } from "@/lib/format";

interface Category {
  id: number;
  name: string;
  sortOrder: number;
  isActive: boolean;
}

interface MenuItem {
  id: number;
  name: string;
  shortCode: string;
  categoryId: number;
  category: Category;
  price: number;
  foodType: "VEG" | "NON_VEG";
  imageUrl?: string | null;
  isAvailable: boolean;
}

interface QrCartItem {
  menuItemId: number;
  name: string;
  price: number;
  foodType: string;
  quantity: number;
  notes: string;
}

const MUST_TRY_CODES = new Set([
  "MCS", "BAS", "CPS", "LCF", "SCB", "TMN", "PWR", "MNC", "ICP", "MBR",
  "ABS", "ABB", "SSB", "WFB", "DFB", "WBI", "DBI", "BLR", "CCF", "SFC", "AIC", "CAC",
]);

const CHEF_SPECIAL_CODES = new Set(["MCS", "SCB", "TMN", "ICP", "CCF"]);

function QrOrderContent() {
  const searchParams = useSearchParams();
  const parsedTable = Number(searchParams.get("table"));
  const initialTable = parsedTable > 0 ? parsedTable : null;

  const [cafeName, setCafeName] = useState("TARANGA");
  const [tagline, setTagline] = useState("Global flavours | Local stories");
  const [tableCount, setTableCount] = useState(12);
  const [categories, setCategories] = useState<Category[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [loadingMenu, setLoadingMenu] = useState(true);

  const [searchQuery, setSearchQuery] = useState("");
  const [cart, setCart] = useState<QrCartItem[]>([]);

  const [tableNumber, setTableNumber] = useState<number | null>(initialTable);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [orderNotes, setOrderNotes] = useState("");

  const [cartOpen, setCartOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<{
    orderNumber: string;
    kotNumber: number;
    appended: boolean;
    tableNumber: number;
  } | null>(null);

  useEffect(() => {
    const syncMenu = () => {
      fetch("/api/public-menu")
        .then((r) => r.json())
        .then((data) => {
          if (data?.settings?.cafeName) setCafeName(data.settings.cafeName);
          if (data?.settings?.tagline) setTagline(data.settings.tagline);
          if (data?.settings?.tableCount) setTableCount(data.settings.tableCount);
          if (Array.isArray(data?.categories)) setCategories(data.categories);
          if (Array.isArray(data?.menuItems)) setMenuItems(data.menuItems);
        })
        .catch(() => {})
        .finally(() => setLoadingMenu(false));
    };

    syncMenu();
    const timer = setInterval(syncMenu, 30000);
    return () => {
      clearInterval(timer);
    };
  }, []);

  const visibleCategories = useMemo(() => {
    const sorted = [...categories].sort((a, b) => a.sortOrder - b.sortOrder);
    return sorted.filter((cat) => menuItems.some((i) => i.categoryId === cat.id));
  }, [categories, menuItems]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return menuItems.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.shortCode.toLowerCase().includes(q) ||
        item.category.name.toLowerCase().includes(q)
    );
  }, [menuItems, searchQuery]);

  const addToCart = (item: MenuItem) => {
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.menuItemId === item.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        return next;
      }
      return [
        ...prev,
        {
          menuItemId: item.id,
          name: item.name,
          price: item.price,
          foodType: item.foodType,
          quantity: 1,
          notes: "",
        },
      ];
    });
  };

  const updateQty = (menuItemId: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => (c.menuItemId === menuItemId ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0)
    );
  };

  const totalItems = cart.reduce((s, c) => s + c.quantity, 0);
  const subtotal = cart.reduce((s, c) => s + c.price * c.quantity, 0);

  const placeOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!tableNumber || tableNumber < 1) {
      setErrorMsg("Please select your Table Number before placing the order.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/qr-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tableNumber,
          customerName,
          customerPhone,
          notes: orderNotes,
          items: cart.map((c) => ({
            menuItemId: c.menuItemId,
            quantity: c.quantity,
            notes: c.notes,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not place order");
      }
      setConfirmed({
        orderNumber: data.order.orderNumber,
        kotNumber: data.kotNumber,
        appended: data.appended,
        tableNumber,
      });
      setCart([]);
      setOrderNotes("");
      setCartOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to place order");
    } finally {
      setSubmitting(false);
    }
  };

  const renderItemCard = (item: MenuItem) => {
    const inCart = cart.find((c) => c.menuItemId === item.id);
    const isMustTry = MUST_TRY_CODES.has(item.shortCode);
    const isChefSpecial = CHEF_SPECIAL_CODES.has(item.shortCode);
    return (
      <div
        key={item.id}
        className="flex items-center justify-between gap-3 border-b border-[#E5D7BC] py-3.5 last:border-0"
      >
        {item.imageUrl && (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={item.imageUrl}
            alt={item.name}
            className="h-16 w-16 shrink-0 rounded-xl object-cover border border-[#E5D7BC] bg-white"
          />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            {isMustTry && (
              <span className="text-[#8B4513] text-xs font-bold" title="Must Try">
                ✦
              </span>
            )}
            <h3 className="font-semibold text-[15px] text-[#2B1B12] leading-snug">
              {item.name}
            </h3>
          </div>
          <div className="mt-0.5 flex items-center gap-2">
            <span className="text-sm font-bold text-[#3A1F14]">{formatINR(item.price)}</span>
            {isChefSpecial && (
              <span className="rounded-full bg-[#3A1F14]/10 px-2 py-0.5 text-[10px] font-bold tracking-wider text-[#6B2D16] uppercase">
                Chef&apos;s Special
              </span>
            )}
          </div>
        </div>

        {inCart ? (
          <div className="flex items-center gap-2 rounded-full border border-[#3A1F14] bg-[#FDF8E7] px-2.5 py-1 shadow-xs">
            <button
              type="button"
              onClick={() => updateQty(item.id, -1)}
              className="p-0.5 text-[#3A1F14]"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="w-5 text-center text-sm font-bold text-[#2B1B12]">
              {inCart.quantity}
            </span>
            <button
              type="button"
              onClick={() => updateQty(item.id, 1)}
              className="p-0.5 text-[#3A1F14]"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => addToCart(item)}
            className="rounded-full border border-[#3A1F14] bg-white px-4 py-1.5 text-xs font-bold text-[#3A1F14] hover:bg-[#3A1F14] hover:text-[#FDF8E7] transition-colors shrink-0"
          >
            + Add
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#FDF8E7] text-[#2B1B12] pb-28">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 border-b border-[#E5D7BC] bg-[#FDF8E7]/95 backdrop-blur-sm px-4 py-3">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setSearchQuery("");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="text-left"
          >
            <div className="font-serif text-xl font-bold tracking-wide text-[#2B1B12]">
              {cafeName.toUpperCase()}
            </div>
            <div className="text-[11px] tracking-wide text-[#6B4E3D]">{tagline}</div>
          </button>

          <div className="flex items-center gap-1.5 rounded-full border border-[#D4C3A3] bg-white px-3 py-1 text-xs font-bold text-[#3A1F14]">
            <Utensils className="h-3.5 w-3.5" />
            <span>{tableNumber ? `Table ${tableNumber}` : "Select Table"}</span>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-xl px-5 py-5 space-y-5">
        {confirmed && (
          <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-emerald-950 shadow-sm space-y-1">
            <div className="flex items-center gap-2 font-bold text-sm">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
              {confirmed.appended
                ? `Added to Table ${confirmed.tableNumber} Order (${confirmed.orderNumber})!`
                : `Order ${confirmed.orderNumber} Sent to Kitchen!`}
            </div>
            <p className="text-xs text-emerald-800">
              KOT #{confirmed.kotNumber} printed at the counter. Any more items you add will join the same table bill.
            </p>
          </div>
        )}

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8C7462]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search dishes, coffee, smoothies..."
            className="w-full rounded-full border border-[#D4C3A3] bg-white py-2.5 pl-10 pr-4 text-sm text-[#2B1B12] placeholder:text-[#9A8575] focus:border-[#3A1F14] focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#8C7462]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* SEARCH RESULTS */}
        {searchQuery.trim() ? (
          <div className="rounded-2xl border border-[#E5D7BC] bg-white/80 px-4 py-2">
            <p className="py-2 text-xs font-bold uppercase tracking-wider text-[#6B4E3D] border-b border-[#E5D7BC]">
              Search Results ({searchResults.length})
            </p>
            {searchResults.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#8C7462]">No matching items found.</p>
            ) : (
              searchResults.map(renderItemCard)
            )}
          </div>
        ) : (
          /* FULL-FLOW MENU (All active categories one by one) */
          <div className="space-y-6">
            <div className="text-center pt-1">
              <h2 className="font-serif text-3xl font-extrabold text-[#2B1B12]">The Menu</h2>
            </div>

            {visibleCategories.length > 0 && (
              <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
                {visibleCategories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      document
                        .getElementById(`cat-${cat.id}`)
                        ?.scrollIntoView({ behavior: "smooth", block: "start" });
                    }}
                    className="shrink-0 rounded-full border border-[#D4C3A3] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#2B1B12] hover:bg-[#2B1B12] hover:text-[#FDF8E7] transition-colors"
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            )}

            <div className="space-y-6">
              {loadingMenu && visibleCategories.length === 0 ? (
                <div className="space-y-3 py-4">
                  {[1, 2, 3, 4].map((n) => (
                    <div
                      key={n}
                      className="h-20 animate-pulse rounded-2xl border border-[#E5D7BC] bg-white/70"
                    />
                  ))}
                </div>
              ) : (
                visibleCategories.map((cat) => {
                  const items = menuItems.filter((i) => i.categoryId === cat.id);
                  if (items.length === 0) return null;
                  return (
                    <section key={cat.id} id={`cat-${cat.id}`} className="scroll-mt-24 space-y-2">
                      <h3 className="font-serif text-2xl font-bold text-center text-[#2B1B12] py-1">
                        {cat.name}
                      </h3>
                      <div className="rounded-2xl border border-[#E5D7BC] bg-white/90 px-4 py-1 shadow-xs">
                        {items.map(renderItemCard)}
                      </div>
                    </section>
                  );
                })
              )}
            </div>

            <p className="pt-2 text-center text-xs font-semibold tracking-[0.35em] text-[#6B4E3D]">
              MYSURU
            </p>
          </div>
        )}
      </div>

      {/* Bottom Cart Bar */}
      {totalItems > 0 && (
        <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-[#D4C3A3] bg-[#2B1B12] p-3 text-[#FDF8E7] shadow-2xl">
          <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
            <div>
              <p className="text-xs text-[#D4C3A3]">
                {totalItems} item(s) · {tableNumber ? `Table ${tableNumber}` : "Table not selected"}
              </p>
              <p className="text-base font-bold">{formatINR(subtotal)}</p>
            </div>
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="inline-flex items-center gap-2 rounded-full bg-[#FDF8E7] px-5 py-2.5 text-sm font-bold text-[#2B1B12] shadow-md"
            >
              <ShoppingBag className="h-4 w-4" />
              View Cart & Order
            </button>
          </div>
        </div>
      )}

      {/* Checkout Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl bg-[#FDF8E7] text-[#2B1B12] shadow-2xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#D4C3A3] px-5 py-4 bg-white">
              <h3 className="font-serif text-lg font-bold">Confirm Table Order</h3>
              <button type="button" onClick={() => setCartOpen(false)}>
                <X className="h-5 w-5 text-[#6B4E3D]" />
              </button>
            </div>

            <form onSubmit={placeOrder} className="flex-1 overflow-y-auto p-5 space-y-4">
              <div className="divide-y divide-[#E5D7BC] rounded-xl border border-[#D4C3A3] bg-white px-3">
                {cart.map((c) => (
                  <div key={c.menuItemId} className="py-2.5 space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-semibold">
                        {c.name} × {c.quantity}
                      </span>
                      <span className="font-bold">{formatINR(c.price * c.quantity)}</span>
                    </div>
                    <input
                      type="text"
                      placeholder="Food instruction (e.g., Less sugar, No ice)"
                      value={c.notes}
                      onChange={(e) =>
                        setCart((prev) =>
                          prev.map((it) =>
                            it.menuItemId === c.menuItemId ? { ...it, notes: e.target.value } : it
                          )
                        )
                      }
                      className="w-full rounded-lg border border-[#E5D7BC] bg-[#FDF8E7] px-2.5 py-1 text-xs"
                    />
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-xs font-bold text-[#6B4E3D] mb-1">
                  Table Number *
                </label>
                <select
                  required
                  value={tableNumber ?? ""}
                  onChange={(e) => setTableNumber(e.target.value ? Number(e.target.value) : null)}
                  className="w-full rounded-xl border border-[#D4C3A3] bg-white px-3 py-2 text-sm font-bold"
                >
                  <option value="">-- Select Table Number --</option>
                  {Array.from({ length: tableCount }, (_, i) => i + 1).map((t) => (
                    <option key={t} value={t}>
                      Table {t}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#6B4E3D] mb-1">
                    Your Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Your name"
                    className="w-full rounded-xl border border-[#D4C3A3] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#6B4E3D] mb-1">
                    Phone Number *
                  </label>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="9876543210"
                    className="w-full rounded-xl border border-[#D4C3A3] bg-white px-3 py-2 text-sm font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#6B4E3D] mb-1">
                  Kitchen Instructions (Optional)
                </label>
                <input
                  type="text"
                  value={orderNotes}
                  onChange={(e) => setOrderNotes(e.target.value)}
                  placeholder="Any special request..."
                  className="w-full rounded-xl border border-[#D4C3A3] bg-white px-3 py-2 text-sm"
                />
              </div>

              {errorMsg && (
                <p className="rounded-xl bg-red-50 p-2.5 text-xs font-semibold text-red-700">
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-full bg-[#2B1B12] py-3.5 text-sm font-bold text-[#FDF8E7] hover:bg-[#3A1F14] disabled:opacity-50"
              >
                {submitting ? "Sending to Kitchen..." : `Place Order (${formatINR(subtotal)})`}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function QrOrderPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-[#6B4E3D]">Loading Taranga Menu...</div>}>
      <QrOrderContent />
    </Suspense>
  );
}
