"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Search,
  Plus,
  Minus,
  Trash2,
  Printer,
  PauseCircle,
  PlayCircle,
  CreditCard,
  Smartphone,
  Banknote,
  Split,
  StickyNote,
  Percent,
  IndianRupee,
  X,
  Utensils,
  ShoppingBag,
  Truck,
  CheckCircle2,
  History,
  RefreshCw,
  Tag,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { calculateBillTotals, formatDateTimeIN, formatINR } from "@/lib/format";
import {
  BillPrintModal,
  CafeProfile,
  KotPrintModal,
  ReceiptOrderData,
} from "@/components/ThermalModals";

interface Category {
  id: number;
  name: string;
  kotStation?: string;
  isActive: boolean;
}

interface MenuItem {
  id: number;
  name: string;
  shortCode: string;
  categoryId: number;
  category: Category;
  price: number;
  taxPercent: number;
  foodType: "VEG" | "NON_VEG";
  isAvailable: boolean;
}

interface CartItem {
  menuItemId: number;
  itemName: string;
  shortCode: string;
  foodType: "VEG" | "NON_VEG";
  unitPrice: number;
  taxPercent: number;
  quantity: number;
  discountAmount: number;
  notes: string;
  kotStation?: string;
}

interface Customer {
  id: number;
  name: string;
  phone: string;
}

interface Coupon {
  id: number;
  code: string;
  discountType: "PERCENT" | "FLAT";
  discountValue: number;
  minOrderAmount: number;
  isActive: boolean;
}

interface ParkedOrder {
  id: number;
  orderNumber: string;
  orderType: "DINE_IN" | "TAKEAWAY" | "DELIVERY";
  tableNumber: number | null;
  customerName: string | null;
  customerPhone: string | null;
  kotCount: number;
  discountType: "NONE" | "PERCENT" | "FLAT";
  discountValue: number;
  grandTotal: number;
  createdAt: string;
  items: {
    menuItemId: number | null;
    itemName: string;
    shortCode: string;
    foodType: string;
    quantity: number;
    unitPrice: number;
    taxPercent: number;
    discountAmount: number;
    notes: string | null;
  }[];
}

function VegBadge({ foodType }: { foodType: string }) {
  const isVeg = foodType !== "NON_VEG";
  return (
    <span
      title={isVeg ? "Veg" : "Non-Veg"}
      className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border ${
        isVeg ? "border-emerald-600" : "border-red-600"
      }`}
    >
      <span
        className={`h-2 w-2 rounded-full ${isVeg ? "bg-emerald-600" : "bg-red-600"}`}
      />
    </span>
  );
}

export default function PosBillingPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [parkedOrders, setParkedOrders] = useState<ParkedOrder[]>([]);
  const [recentOrders, setRecentOrders] = useState<ReceiptOrderData[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [showCustSuggest, setShowCustSuggest] = useState(false);
  const [orderNotes, setOrderNotes] = useState("");
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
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
    gstMode: "EXCLUSIVE",
  });
  const [tableCount, setTableCount] = useState(12);

  // Filters
  const [selectedCategory, setSelectedCategory] = useState<number | "ALL">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Active Order State
  const [activeOrderId, setActiveOrderId] = useState<number | null>(null);
  const [activeOrderNumber, setActiveOrderNumber] = useState<string | null>(null);
  const [activeKotCount, setActiveKotCount] = useState<number>(0);
  const [orderType, setOrderType] = useState<"DINE_IN" | "TAKEAWAY" | "DELIVERY">("DINE_IN");
  const [tableNumber, setTableNumber] = useState<number | null>(null);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [discountType, setDiscountType] = useState<"NONE" | "PERCENT" | "FLAT">("NONE");
  const [discountValue, setDiscountValue] = useState<number>(0);
  const [editingNoteIdx, setEditingNoteIdx] = useState<number | null>(null);

  // Modals
  const [showParkedModal, setShowParkedModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [historySearch, setHistorySearch] = useState("");
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [kotModalOrder, setKotModalOrder] = useState<ReceiptOrderData | null>(null);
  const [billModalOrder, setBillModalOrder] = useState<ReceiptOrderData | null>(null);

  // Checkout state
  const [paymentMode, setPaymentMode] = useState<"CASH" | "UPI" | "CARD" | "SPLIT">("UPI");
  const [cashTendered, setCashTendered] = useState<string>("");
  const [splitCash, setSplitCash] = useState<string>("0");
  const [splitUpi, setSplitUpi] = useState<string>("0");
  const [splitCard, setSplitCard] = useState<string>("0");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const loadPosData = async () => {
    try {
      const [catRes, menuRes, parkedRes, setRes, coupRes, histRes, custRes] = await Promise.all([
        fetch("/api/categories", { cache: "no-store" }),
        fetch("/api/menu", { cache: "no-store" }),
        fetch("/api/orders?status=PARKED", { cache: "no-store" }),
        fetch("/api/settings", { cache: "no-store" }),
        fetch("/api/coupons", { cache: "no-store" }),
        fetch("/api/orders?status=COMPLETED&limit=60", { cache: "no-store" }),
        fetch("/api/customers", { cache: "no-store" }),
      ]);
      const [cats, items, parked, settings, coups, hist, custs] = await Promise.all([
        catRes.json(),
        menuRes.json(),
        parkedRes.json(),
        setRes.json(),
        coupRes.json(),
        histRes.json(),
        custRes.json(),
      ]);
      if (Array.isArray(cats)) setCategories(cats.filter((c: Category) => c.isActive));
      if (Array.isArray(items)) setMenuItems(items);
      if (Array.isArray(parked)) setParkedOrders(parked);
      if (Array.isArray(coups)) setCoupons(coups.filter((c: Coupon) => c.isActive));
      if (Array.isArray(hist)) setRecentOrders(hist);
      if (Array.isArray(custs)) setCustomers(custs);
      if (settings && settings.cafeName) {
        setProfile(settings);
        setTableCount(settings.tableCount || 12);
      }
    } catch (e) {
      console.error("Failed to load POS data", e);
    }
  };

  useEffect(() => {
    loadPosData();
    const onFocus = () => loadPosData();
    window.addEventListener("focus", onFocus);

    // Live-sync parked QR table orders every 4 seconds
    const parkedTimer = setInterval(async () => {
      try {
        const res = await fetch("/api/orders?status=PARKED", { cache: "no-store" });
        if (!res.ok) return;
        const parked = await res.json();
        if (Array.isArray(parked)) setParkedOrders(parked);
      } catch {
        // ignore polling error
      }
    }, 4000);

    return () => {
      window.removeEventListener("focus", onFocus);
      clearInterval(parkedTimer);
    };
  }, []);

  // Keyboard shortcuts: '/' focuses search, 'Esc' closes modals
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isInput =
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT";

      if (e.key === "/" && !isInput) {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === "Escape") {
        setShowCheckoutModal(false);
        setShowParkedModal(false);
        setShowHistoryModal(false);
        setKotModalOrder(null);
        setBillModalOrder(null);
        setEditingNoteIdx(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return menuItems.filter((item) => {
      if (selectedCategory !== "ALL" && item.categoryId !== selectedCategory) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.shortCode.toLowerCase().includes(q)
      );
    });
  }, [menuItems, selectedCategory, searchQuery]);

  const occupiedTables = useMemo(() => {
    const set = new Set<number>();
    for (const p of parkedOrders) {
      if (p.orderType === "DINE_IN" && p.tableNumber) {
        set.add(p.tableNumber);
      }
    }
    return set;
  }, [parkedOrders]);

  const billCalc = useMemo(
    () =>
      calculateBillTotals(
        cart,
        discountType,
        discountValue,
        profile.gstMode === "INCLUSIVE" ? "INCLUSIVE" : "EXCLUSIVE"
      ),
    [cart, discountType, discountValue, profile.gstMode]
  );

  const addToCart = (item: MenuItem) => {
    if (!item.isAvailable) return;
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.menuItemId === item.id && !c.notes);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        return next;
      }
      return [
        ...prev,
        {
          menuItemId: item.id,
          itemName: item.name,
          shortCode: item.shortCode,
          foodType: item.foodType,
          unitPrice: item.price,
          taxPercent: item.taxPercent,
          quantity: 1,
          discountAmount: 0,
          notes: "",
          kotStation: item.category?.kotStation || "KITCHEN",
        },
      ];
    });
  };

  const updateQty = (index: number, delta: number) => {
    setCart((prev) => {
      const next = [...prev];
      const target = next[index];
      if (!target) return prev;
      const newQty = target.quantity + delta;
      if (newQty <= 0) {
        next.splice(index, 1);
      } else {
        next[index] = { ...target, quantity: newQty };
      }
      return next;
    });
  };

  const updateItemNote = (index: number, notes: string) => {
    setCart((prev) => prev.map((c, i) => (i === index ? { ...c, notes } : c)));
  };

  const updateItemDiscount = (index: number, disc: number) => {
    setCart((prev) =>
      prev.map((c, i) => (i === index ? { ...c, discountAmount: Math.max(0, disc) } : c))
    );
  };

  const applyCouponCode = (rawCode: string) => {
    const code = rawCode.trim().toUpperCase();
    if (!code) return;
    const found = coupons.find((c) => c.code === code && c.isActive);
    if (!found) {
      showToast("Invalid or inactive coupon code");
      return;
    }
    if (billCalc.subtotal < found.minOrderAmount) {
      showToast(`Minimum bill ${formatINR(found.minOrderAmount)} required for ${found.code}`);
      return;
    }
    setDiscountType(found.discountType);
    setDiscountValue(found.discountValue);
    setAppliedCoupon(found.code);
    setCouponInput(found.code);
    showToast(`Coupon ${found.code} applied!`);
  };

  const clearCart = () => {
    setActiveOrderId(null);
    setActiveOrderNumber(null);
    setActiveKotCount(0);
    setCart([]);
    setDiscountType("NONE");
    setDiscountValue(0);
    setAppliedCoupon(null);
    setCouponInput("");
    setTableNumber(null);
    setCustomerName("");
    setCustomerPhone("");
    setOrderNotes("");
    setEditingNoteIdx(null);
  };

  const handleParkBill = async (silent = false) => {
    if (cart.length === 0) return null;
    if (orderType === "DINE_IN" && !tableNumber) {
      showToast("Please select a Table Number first!");
      return null;
    }
    setIsSubmitting(true);
    try {
      const payload = {
        orderType,
        tableNumber: orderType === "DINE_IN" ? tableNumber : null,
        customerName,
        customerPhone,
        status: "PARKED",
        kotCount: activeKotCount,
        discountType,
        discountValue,
        notes: orderNotes,
        items: cart,
      };
      const res = activeOrderId
        ? await fetch(`/api/orders/${activeOrderId}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          })
        : await fetch("/api/orders", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
      if (!res.ok) throw new Error("Failed to park bill");
      const saved = await res.json();
      await loadPosData();
      if (!silent) {
        showToast(`Order ${saved.orderNumber} parked successfully`);
        clearCart();
      }
      return saved;
    } catch (err) {
      console.error(err);
      showToast("Error parking bill");
      return null;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePrintKot = async () => {
    if (cart.length === 0) return;
    if (orderType === "DINE_IN" && !tableNumber) {
      showToast("Please select a Table Number first!");
      return;
    }
    const nextKot = activeKotCount + 1;
    setActiveKotCount(nextKot);

    // If order is already parked, update its kotCount in DB
    if (activeOrderId) {
      await fetch(`/api/orders/${activeOrderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kotCount: nextKot, items: cart, discountType, discountValue }),
      }).catch(() => {});
    }

    setKotModalOrder({
      orderNumber: activeOrderNumber || "NEW-KOT",
      orderType,
      tableNumber: orderType === "DINE_IN" ? tableNumber : null,
      createdAt: new Date(),
      kotCount: nextKot,
      subtotal: billCalc.subtotal,
      discountAmount: billCalc.totalDiscount,
      cgstAmount: billCalc.cgstAmount,
      sgstAmount: billCalc.sgstAmount,
      roundOff: billCalc.roundOff,
      grandTotal: billCalc.grandTotal,
      notes: orderNotes,
      items: cart.map((c) => ({
        itemName: c.itemName,
        shortCode: c.shortCode,
        quantity: c.quantity,
        unitPrice: c.unitPrice,
        lineTotal: c.unitPrice * c.quantity - c.discountAmount,
        notes: c.notes,
        kotStation: c.kotStation || "KITCHEN",
      })),
    });
  };

  const resumeParkedOrder = (p: ParkedOrder) => {
    setActiveOrderId(p.id);
    setActiveOrderNumber(p.orderNumber);
    setActiveKotCount(p.kotCount);
    setOrderType(p.orderType);
    if (p.tableNumber) setTableNumber(p.tableNumber);
    setCustomerName(p.customerName || "");
    setCustomerPhone(p.customerPhone || "");
    setDiscountType(p.discountType || "NONE");
    setDiscountValue(p.discountValue || 0);
    setCart(
      p.items.map((it) => ({
        menuItemId: it.menuItemId ?? 0,
        itemName: it.itemName,
        shortCode: it.shortCode,
        foodType: it.foodType === "NON_VEG" ? "NON_VEG" : "VEG",
        unitPrice: it.unitPrice,
        taxPercent: it.taxPercent,
        quantity: it.quantity,
        discountAmount: it.discountAmount || 0,
        notes: it.notes || "",
      }))
    );
    setShowParkedModal(false);
    showToast(`Resumed ${p.orderNumber}`);
  };

  const openCheckout = () => {
    if (cart.length === 0) return;
    if (orderType === "DINE_IN" && !tableNumber) {
      showToast("Please select a Table Number first!");
      return;
    }
    setCashTendered(String(billCalc.grandTotal));
    setSplitCash(String(billCalc.grandTotal));
    setSplitUpi("0");
    setSplitCard("0");
    setShowCheckoutModal(true);
  };

  const handleCompleteAndPrint = async () => {
    if (cart.length === 0) return;
    const total = billCalc.grandTotal;
    let cashAmount = 0;
    let upiAmount = 0;
    let cardAmount = 0;
    let tendered = 0;
    let change = 0;

    if (paymentMode === "CASH") {
      cashAmount = total;
      tendered = Number(cashTendered) || total;
      change = Math.max(0, tendered - total);
    } else if (paymentMode === "UPI") {
      upiAmount = total;
    } else if (paymentMode === "CARD") {
      cardAmount = total;
    } else if (paymentMode === "SPLIT") {
      cashAmount = Number(splitCash) || 0;
      upiAmount = Number(splitUpi) || 0;
      cardAmount = Number(splitCard) || 0;
      if (Math.abs(cashAmount + upiAmount + cardAmount - total) > 0.5) {
        showToast(`Split amounts must sum to ${formatINR(total)}`);
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const payload = {
        orderType,
        tableNumber: orderType === "DINE_IN" ? tableNumber : null,
        customerName,
        customerPhone,
        status: "COMPLETED",
        kotCount: activeKotCount,
        discountType,
        discountValue,
        notes: orderNotes,
        paymentMode,
        cashAmount,
        upiAmount,
        cardAmount,
        cashTendered: tendered,
        changeReturned: change,
        items: cart,
      };

      const res = activeOrderId
        ? await fetch(`/api/orders/${activeOrderId}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          })
        : await fetch("/api/orders", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Failed to complete order");
      }
      const savedOrder = await res.json();

      setShowCheckoutModal(false);
      setBillModalOrder(savedOrder);
      clearCart();
      await loadPosData();
      showToast(`Bill ${savedOrder.orderNumber} generated & stock updated`);
    } catch (err) {
      console.error(err);
      showToast(err instanceof Error ? err.message : "Failed to complete checkout");
    } finally {
      setIsSubmitting(false);
    }
  };

  const upiUri = `upi://pay?pa=${encodeURIComponent(profile.upiId || "tarangacafe@okaxis")}&pn=${encodeURIComponent(profile.cafeName)}&am=${billCalc.grandTotal}&cu=INR`;

  return (
    <div className="flex h-full flex-col lg:flex-row overflow-hidden">
      {/* Toast Notification */}
      {toast && (
        <div className="no-print fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-[#1E1310] px-4 py-2.5 text-sm font-medium text-white shadow-xl flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          {toast}
        </div>
      )}

      {/* LEFT: Menu Catalog */}
      <div className="flex flex-1 flex-col overflow-hidden border-r border-stone-200 bg-[#f7f5f2]">
        {/* Top Bar: Search + Parked Bills */}
        <div className="flex flex-wrap items-center gap-3 border-b border-stone-200 bg-white px-4 py-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search menu by name or short code (press '/')..."
              className="w-full rounded-xl border border-stone-200 bg-stone-50 py-2.5 pl-10 pr-8 text-sm text-stone-900 placeholder:text-stone-400 focus:border-[#4A1811] focus:bg-white focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-stone-400 hover:text-stone-700"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              loadPosData();
              showToast("Menu & settings refreshed");
            }}
            title="Refresh Menu & Settings"
            className="inline-flex items-center justify-center rounded-xl border border-stone-200 bg-stone-50 p-2.5 text-stone-700 hover:bg-stone-100 transition-colors"
          >
            <RefreshCw className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              loadPosData();
              setShowHistoryModal(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-stone-800 hover:bg-stone-100 transition-colors"
          >
            <History className="h-4 w-4 text-[#4A1811]" />
            Previous Bills
          </button>

          <button
            type="button"
            onClick={() => setShowParkedModal(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-sm font-semibold text-amber-900 hover:bg-amber-100 transition-colors"
          >
            <PauseCircle className="h-4 w-4 text-amber-700" />
            Parked Bills
            <span className="rounded-full bg-amber-700 px-2 py-0.5 text-xs text-white">
              {parkedOrders.length}
            </span>
          </button>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto border-b border-stone-200 bg-white px-4 py-2.5">
          <button
            type="button"
            onClick={() => setSelectedCategory("ALL")}
            className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition-all ${
              selectedCategory === "ALL"
                ? "bg-[#4A1811] text-white shadow-sm"
                : "bg-stone-100 text-stone-700 hover:bg-stone-200"
            }`}
          >
            All Items
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition-all ${
                selectedCategory === cat.id
                  ? "bg-[#4A1811] text-white shadow-sm"
                  : "bg-stone-100 text-stone-700 hover:bg-stone-200"
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {/* Menu Item Grid */}
        <div className="flex-1 overflow-y-auto p-4">
          {filteredItems.length === 0 ? (
            <div className="flex h-64 flex-col items-center justify-center text-stone-500">
              <p className="text-sm font-medium">No menu items match your search.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {filteredItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  disabled={!item.isAvailable}
                  onClick={() => addToCart(item)}
                  className={`group relative flex flex-col justify-between rounded-2xl border p-3.5 text-left transition-all ${
                    item.isAvailable
                      ? "border-stone-200 bg-white hover:border-[#4A1811]/60 hover:shadow-md active:scale-[0.98]"
                      : "cursor-not-allowed border-stone-200 bg-stone-100 opacity-55"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-md bg-stone-100 px-2 py-0.5 font-mono text-[11px] font-bold text-stone-700">
                        {item.shortCode}
                      </span>
                      <VegBadge foodType={item.foodType} />
                    </div>
                    <h3 className="mt-2 font-semibold text-sm text-stone-900 line-clamp-2 leading-snug">
                      {item.name}
                    </h3>
                    <p className="mt-0.5 text-[11px] text-stone-500">{item.category.name}</p>
                  </div>

                  <div className="mt-3 flex items-center justify-between">
                    <span className="text-base font-bold text-[#4A1811]">
                      {formatINR(item.price)}
                    </span>
                    {item.isAvailable ? (
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-stone-100 text-stone-700 group-hover:bg-[#4A1811] group-hover:text-white transition-colors">
                        <Plus className="h-4 w-4" />
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold uppercase text-red-600">
                        Out of Stock
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* RIGHT: Active Order Cart & Billing */}
      <div className="flex w-full flex-col bg-white lg:w-[420px] xl:w-[450px] shrink-0 shadow-lg">
        {/* Order Mode Selector */}
        <div className="border-b border-stone-200 p-3.5 space-y-3 bg-stone-50/70">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-500">
              {activeOrderNumber ? `Resumed: ${activeOrderNumber}` : "New Order"}
            </span>
            {cart.length > 0 && (
              <button
                type="button"
                onClick={clearCart}
                className="text-xs font-medium text-red-600 hover:underline"
              >
                Clear Cart
              </button>
            )}
          </div>

          <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-stone-200/70 p-1">
            {[
              { id: "DINE_IN", label: "Dine-In", icon: Utensils },
              { id: "TAKEAWAY", label: "Takeaway", icon: ShoppingBag },
              { id: "DELIVERY", label: "Delivery", icon: Truck },
            ].map((mode) => {
              const Icon = mode.icon;
              const active = orderType === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setOrderType(mode.id as "DINE_IN" | "TAKEAWAY" | "DELIVERY")}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all ${
                    active
                      ? "bg-[#4A1811] text-white shadow-sm"
                      : "text-stone-700 hover:bg-white/60"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {mode.label}
                </button>
              );
            })}
          </div>

          {orderType === "DINE_IN" && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <span className="text-xs font-semibold text-stone-600 shrink-0">Table:</span>
              {Array.from({ length: tableCount }, (_, i) => i + 1).map((t) => {
                const isOccupied = occupiedTables.has(t);
                const isSelected = tableNumber === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTableNumber(t)}
                    className={`relative h-8 min-w-[36px] rounded-lg px-2 text-xs font-bold transition-all shrink-0 ${
                      isSelected
                        ? "bg-[#4A1811] text-white ring-2 ring-[#4A1811]/30"
                        : isOccupied
                        ? "bg-amber-100 text-amber-900 border border-amber-400"
                        : "bg-white text-stone-700 border border-stone-200 hover:bg-stone-100"
                    }`}
                  >
                    T{t}
                  </button>
                );
              })}
            </div>
          )}

          {/* Optional Customer Name & Phone (auto-saved to Customer DB) */}
          <div className="relative">
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Customer Phone (Optional)"
                value={customerPhone}
                onFocus={() => setShowCustSuggest(true)}
                onBlur={() => setTimeout(() => setShowCustSuggest(false), 180)}
                onChange={(e) => {
                  setCustomerPhone(e.target.value);
                  setShowCustSuggest(true);
                }}
                className="rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-mono focus:border-[#4A1811] focus:outline-none"
              />
              <input
                type="text"
                placeholder="Customer Name (Optional)"
                value={customerName}
                onFocus={() => setShowCustSuggest(true)}
                onBlur={() => setTimeout(() => setShowCustSuggest(false), 180)}
                onChange={(e) => {
                  setCustomerName(e.target.value);
                  setShowCustSuggest(true);
                }}
                className="rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs focus:border-[#4A1811] focus:outline-none"
              />
            </div>

            {showCustSuggest && (customerPhone.trim() || customerName.trim()) && (
              (() => {
                const qPhone = customerPhone.trim().toLowerCase();
                const qName = customerName.trim().toLowerCase();
                const matches = customers
                  .filter(
                    (c) =>
                      (qPhone && c.phone.toLowerCase().includes(qPhone)) ||
                      (qName && c.name.toLowerCase().includes(qName))
                  )
                  .slice(0, 5);
                if (matches.length === 0) return null;
                return (
                  <div className="absolute left-0 right-0 top-full z-30 mt-1 rounded-xl border border-stone-200 bg-white shadow-lg overflow-hidden">
                    {matches.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setCustomerPhone(c.phone);
                          setCustomerName(c.name);
                          setShowCustSuggest(false);
                        }}
                        className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-amber-50 border-b border-stone-100 last:border-0"
                      >
                        <span className="font-semibold text-stone-900">{c.name}</span>
                        <span className="font-mono text-stone-500">{c.phone}</span>
                      </button>
                    ))}
                  </div>
                );
              })()
            )}
          </div>
        </div>

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto divide-y divide-stone-100 px-3.5">
          {cart.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-12 text-center text-stone-400">
              <ShoppingBag className="h-10 w-10 mb-2 opacity-30" />
              <p className="text-sm font-medium text-stone-500">Cart is empty</p>
              <p className="text-xs mt-1">Tap items on the left to start billing</p>
            </div>
          ) : (
            cart.map((item, idx) => (
              <div key={`${item.menuItemId}-${idx}`} className="py-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2 min-w-0">
                    <div className="mt-0.5">
                      <VegBadge foodType={item.foodType} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-stone-900 truncate">
                        {item.itemName}
                      </p>
                      <p className="text-xs text-stone-500">
                        {formatINR(item.unitPrice)} × {item.quantity}
                        {item.discountAmount > 0 && (
                          <span className="ml-1.5 text-emerald-700">
                            (-{formatINR(item.discountAmount)})
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => updateQty(idx, -1)}
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-200"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-6 text-center text-sm font-bold">{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateQty(idx, 1)}
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-200"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                    <span className="ml-1.5 w-16 text-right text-sm font-bold text-stone-900">
                      {formatINR(Math.max(0, item.unitPrice * item.quantity - item.discountAmount))}
                    </span>
                  </div>
                </div>

                {/* Note & Line Discount Row */}
                <div className="mt-1.5 flex items-center justify-between gap-2 pl-6">
                  <button
                    type="button"
                    onClick={() => setEditingNoteIdx(editingNoteIdx === idx ? null : idx)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-stone-500 hover:text-[#4A1811]"
                  >
                    <StickyNote className="h-3 w-3" />
                    {item.notes ? `"${item.notes}"` : "Add Note / Disc"}
                  </button>
                  <button
                    type="button"
                    onClick={() => updateQty(idx, -item.quantity)}
                    className="text-stone-400 hover:text-red-600"
                    title="Remove item"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                {editingNoteIdx === idx && (
                  <div className="mt-2 ml-6 space-y-2 rounded-xl bg-stone-50 p-2.5 border border-stone-200">
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        type="text"
                        placeholder="Food instruction (e.g. Less sugar)"
                        value={item.notes}
                        onChange={(e) => updateItemNote(idx, e.target.value)}
                        className="col-span-2 rounded-lg border border-stone-200 bg-white px-2 py-1 text-xs focus:border-[#4A1811] focus:outline-none"
                      />
                      <input
                        type="number"
                        min={0}
                        placeholder="Disc ₹"
                        value={item.discountAmount || ""}
                        onChange={(e) => updateItemDiscount(idx, Number(e.target.value))}
                        className="rounded-lg border border-stone-200 bg-white px-2 py-1 text-xs focus:border-[#4A1811] focus:outline-none"
                      />
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {["Less Sugar", "No Sugar", "Extra Strong", "Less Ice", "Extra Spicy", "No Onion", "Parcel"].map(
                        (preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() =>
                              updateItemNote(
                                idx,
                                item.notes ? `${item.notes}, ${preset}` : preset
                              )
                            }
                            className="rounded-md border border-stone-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-stone-700 hover:bg-amber-50 hover:border-amber-300"
                          >
                            + {preset}
                          </button>
                        )
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        {/* Bill Summary & Actions */}
        <div className="border-t border-stone-200 bg-stone-50 p-4 space-y-3">
          {/* Order-level Food / Kitchen Instructions */}
          <input
            type="text"
            value={orderNotes}
            onChange={(e) => setOrderNotes(e.target.value)}
            placeholder="Kitchen / Food Instructions for this order (Optional)..."
            className="w-full rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs focus:border-[#4A1811] focus:outline-none"
          />
          {/* Bill-level Discount */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-stone-600">Discount:</span>
            <div className="flex rounded-lg border border-stone-200 bg-white overflow-hidden">
              <button
                type="button"
                onClick={() => {
                  setDiscountType("NONE");
                  setDiscountValue(0);
                }}
                className={`px-2.5 py-1 text-xs font-medium ${
                  discountType === "NONE" ? "bg-[#4A1811] text-white" : "text-stone-600"
                }`}
              >
                None
              </button>
              <button
                type="button"
                onClick={() => setDiscountType("PERCENT")}
                className={`px-2 py-1 text-xs font-medium flex items-center ${
                  discountType === "PERCENT" ? "bg-[#4A1811] text-white" : "text-stone-600"
                }`}
              >
                <Percent className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => setDiscountType("FLAT")}
                className={`px-2 py-1 text-xs font-medium flex items-center ${
                  discountType === "FLAT" ? "bg-[#4A1811] text-white" : "text-stone-600"
                }`}
              >
                <IndianRupee className="h-3 w-3" />
              </button>
            </div>
            {discountType !== "NONE" && (
              <input
                type="number"
                min={0}
                value={discountValue || ""}
                onChange={(e) => {
                  setAppliedCoupon(null);
                  setDiscountValue(Number(e.target.value));
                }}
                placeholder={discountType === "PERCENT" ? "%" : "₹"}
                className="w-20 rounded-lg border border-stone-200 bg-white px-2 py-1 text-xs font-semibold focus:border-[#4A1811] focus:outline-none"
              />
            )}
          </div>

          {/* Coupon Code Row */}
          {coupons.length > 0 && (
            <div className="flex items-center gap-1.5">
              <Tag className="h-3.5 w-3.5 text-stone-400 shrink-0" />
              <input
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                placeholder="Coupon code..."
                className="flex-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs font-mono uppercase focus:border-[#4A1811] focus:outline-none"
              />
              <select
                value=""
                onChange={(e) => {
                  if (e.target.value) applyCouponCode(e.target.value);
                }}
                className="rounded-lg border border-stone-200 bg-white px-2 py-1 text-xs text-stone-700"
              >
                <option value="">Pick Coupon</option>
                {coupons.map((c) => (
                  <option key={c.id} value={c.code}>
                    {c.code} ({c.discountType === "PERCENT" ? `${c.discountValue}%` : `₹${c.discountValue}`})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => applyCouponCode(couponInput)}
                className="rounded-lg bg-stone-800 px-2.5 py-1 text-xs font-semibold text-white hover:bg-black"
              >
                Apply
              </button>
              {appliedCoupon && (
                <span className="text-[10px] font-bold text-emerald-700">✓ {appliedCoupon}</span>
              )}
            </div>
          )}

          {/* Totals */}
          <div className="space-y-1 text-xs text-stone-600">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span className="font-medium text-stone-900">{formatINR(billCalc.subtotal)}</span>
            </div>
            {billCalc.totalDiscount > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Discount</span>
                <span>-{formatINR(billCalc.totalDiscount)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>
                CGST (2.5%) + SGST (2.5%){" "}
                <span className="text-[10px] text-stone-400">
                  ({profile.gstMode === "INCLUSIVE" ? "Incl." : "Excl."})
                </span>
              </span>
              <span className="font-medium text-stone-900">
                {formatINR(billCalc.cgstAmount + billCalc.sgstAmount)}
              </span>
            </div>
            {billCalc.roundOff !== 0 && (
              <div className="flex justify-between">
                <span>Round Off</span>
                <span>
                  {billCalc.roundOff > 0 ? `+${billCalc.roundOff.toFixed(2)}` : billCalc.roundOff.toFixed(2)}
                </span>
              </div>
            )}
            <div className="flex justify-between border-t border-stone-200 pt-2 text-base font-bold text-stone-900">
              <span>Grand Total</span>
              <span className="text-lg text-[#4A1811]">{formatINR(billCalc.grandTotal)}</span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={cart.length === 0 || isSubmitting}
              onClick={handlePrintKot}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-stone-300 bg-white py-2.5 text-xs font-bold text-stone-800 hover:bg-stone-100 disabled:opacity-40"
            >
              <Printer className="h-4 w-4" />
              Print KOT
            </button>
            <button
              type="button"
              disabled={cart.length === 0 || isSubmitting}
              onClick={() => handleParkBill(false)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 py-2.5 text-xs font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-40"
            >
              <PauseCircle className="h-4 w-4" />
              Hold / Park Bill
            </button>
          </div>

          <button
            type="button"
            disabled={cart.length === 0 || isSubmitting}
            onClick={openCheckout}
            className="w-full rounded-xl bg-[#4A1811] py-3.5 text-sm font-bold text-white shadow-sm hover:bg-[#3a120d] disabled:opacity-40 transition-colors"
          >
            Checkout & Generate Bill ({formatINR(billCalc.grandTotal)})
          </button>
        </div>
      </div>

      {/* PARKED BILLS MODAL */}
      {showParkedModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4">
              <h3 className="text-base font-bold text-stone-900">
                Parked / Active Table Bills ({parkedOrders.length})
              </h3>
              <button
                type="button"
                onClick={() => setShowParkedModal(false)}
                className="rounded-lg p-1 text-stone-500 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="max-h-[65vh] overflow-y-auto divide-y divide-stone-100 p-4">
              {parkedOrders.length === 0 ? (
                <p className="py-8 text-center text-sm text-stone-500">
                  No parked bills right now.
                </p>
              ) : (
                parkedOrders.map((p) => (
                  <div key={p.id} className="flex items-center justify-between py-3 gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-stone-900">{p.orderNumber}</span>
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900">
                          {p.orderType === "DINE_IN"
                            ? `Table ${p.tableNumber}`
                            : p.orderType}
                        </span>
                      </div>
                      <p className="text-xs text-stone-500 mt-0.5">
                        {p.items.length} items · {formatDateTimeIN(p.createdAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-[#4A1811]">
                        {formatINR(p.grandTotal)}
                      </span>
                      <button
                        type="button"
                        onClick={() => resumeParkedOrder(p)}
                        className="inline-flex items-center gap-1 rounded-xl border border-[#4A1811] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#4A1811] hover:bg-amber-50"
                      >
                        <PlayCircle className="h-3.5 w-3.5" />
                        Resume
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          resumeParkedOrder(p);
                          setShowCheckoutModal(true);
                        }}
                        className="inline-flex items-center gap-1 rounded-xl bg-[#4A1811] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#3a120d]"
                      >
                        Settle Bill
                      </button>
                      <button
                        type="button"
                        title="Delete parked bill"
                        onClick={async () => {
                          await fetch(`/api/orders/${p.id}`, { method: "DELETE" });
                          await loadPosData();
                          showToast(`Removed parked bill ${p.orderNumber}`);
                        }}
                        className="rounded-lg p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* PREVIOUS BILLS / INVOICES MODAL */}
      {showHistoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
            <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4">
              <h3 className="text-base font-bold text-stone-900">
                Previous Bills & Invoices ({recentOrders.length})
              </h3>
              <button
                type="button"
                onClick={() => setShowHistoryModal(false)}
                className="rounded-lg p-1 text-stone-500 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="border-b border-stone-100 px-5 py-3 bg-stone-50">
              <input
                type="text"
                placeholder="Search by Bill #, Table #, or Customer..."
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm focus:border-[#4A1811] focus:outline-none"
              />
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-stone-100 p-4">
              {recentOrders
                .filter((o) => {
                  const q = historySearch.trim().toLowerCase();
                  if (!q) return true;
                  return (
                    o.orderNumber.toLowerCase().includes(q) ||
                    (o.customerName || "").toLowerCase().includes(q) ||
                    `table ${o.tableNumber ?? ""}`.includes(q)
                  );
                })
                .map((o) => (
                  <div key={o.orderNumber} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-sm text-stone-900">
                          {o.orderNumber}
                        </span>
                        <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-semibold text-stone-700">
                          {o.orderType === "DINE_IN" ? `Table ${o.tableNumber}` : o.orderType}
                        </span>
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                          {o.paymentMode || "CASH"}
                        </span>
                      </div>
                      <p className="text-xs text-stone-500 mt-0.5">
                        {o.items.length} items · {formatDateTimeIN(o.createdAt)}
                        {o.customerName ? ` · ${o.customerName}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-[#4A1811] mr-1">
                        {formatINR(o.grandTotal)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setShowHistoryModal(false);
                          setKotModalOrder(o);
                        }}
                        className="inline-flex items-center gap-1 rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        KOT
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowHistoryModal(false);
                          setBillModalOrder(o);
                        }}
                        className="inline-flex items-center gap-1 rounded-xl bg-[#4A1811] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#3a120d]"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        View / Print Bill
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* CHECKOUT MODAL */}
      {showCheckoutModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4">
              <div>
                <h3 className="text-base font-bold text-stone-900">Settle & Print Bill</h3>
                <p className="text-xs text-stone-500">
                  Payable Amount:{" "}
                  <span className="font-bold text-[#4A1811]">{formatINR(billCalc.grandTotal)}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCheckoutModal(false)}
                className="rounded-lg p-1 text-stone-500 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {/* Payment Mode Tabs */}
              <div className="grid grid-cols-4 gap-2">
                {[
                  { id: "UPI", label: "UPI QR", icon: Smartphone },
                  { id: "CASH", label: "Cash", icon: Banknote },
                  { id: "CARD", label: "Card", icon: CreditCard },
                  { id: "SPLIT", label: "Split", icon: Split },
                ].map((pm) => {
                  const Icon = pm.icon;
                  const active = paymentMode === pm.id;
                  return (
                    <button
                      key={pm.id}
                      type="button"
                      onClick={() => setPaymentMode(pm.id as "CASH" | "UPI" | "CARD" | "SPLIT")}
                      className={`flex flex-col items-center gap-1 rounded-xl border py-2.5 text-xs font-semibold transition-all ${
                        active
                          ? "border-[#4A1811] bg-[#4A1811] text-white"
                          : "border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      {pm.label}
                    </button>
                  );
                })}
              </div>

              {/* UPI QR Display */}
              {paymentMode === "UPI" && (
                <div className="flex flex-col items-center rounded-2xl border border-stone-200 bg-stone-50 p-4 text-center">
                  <div className="rounded-xl bg-white p-3 shadow-sm">
                    <QRCodeSVG value={upiUri} size={148} />
                  </div>
                  <p className="mt-2.5 text-xs font-semibold text-stone-800">
                    Scan to Pay {formatINR(billCalc.grandTotal)}
                  </p>
                  <p className="text-[11px] text-stone-500">UPI ID: {profile.upiId}</p>
                </div>
              )}

              {/* Cash Tendered & Balance Return */}
              {paymentMode === "CASH" && (
                <div className="space-y-3 rounded-2xl border border-stone-200 bg-stone-50 p-4">
                  <div>
                    <label className="block text-xs font-semibold text-stone-600 mb-1">
                      Cash Tendered (₹)
                    </label>
                    <input
                      type="number"
                      value={cashTendered}
                      onChange={(e) => setCashTendered(e.target.value)}
                      className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-base font-bold text-stone-900 focus:border-[#4A1811] focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[billCalc.grandTotal, 100, 200, 500, 1000, 2000].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setCashTendered(String(amt))}
                        className="rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                      >
                        {amt === billCalc.grandTotal ? "Exact" : `₹${amt}`}
                      </button>
                    ))}
                  </div>
                  <div className="flex justify-between border-t border-stone-200 pt-2 text-sm font-bold">
                    <span className="text-stone-600">Balance to Return:</span>
                    <span className="text-emerald-700">
                      {formatINR(Math.max(0, (Number(cashTendered) || 0) - billCalc.grandTotal))}
                    </span>
                  </div>
                </div>
              )}

              {/* Card Info */}
              {paymentMode === "CARD" && (
                <div className="rounded-2xl border border-stone-200 bg-stone-50 p-4 text-center text-xs text-stone-600">
                  Swipe / Tap customer card on POS terminal for{" "}
                  <span className="font-bold text-stone-900">{formatINR(billCalc.grandTotal)}</span>
                  , then click Generate & Print Bill.
                </div>
              )}

              {/* Split Payment */}
              {paymentMode === "SPLIT" && (
                <div className="space-y-2.5 rounded-2xl border border-stone-200 bg-stone-50 p-4">
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                        Cash (₹)
                      </label>
                      <input
                        type="number"
                        value={splitCash}
                        onChange={(e) => setSplitCash(e.target.value)}
                        className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                        UPI (₹)
                      </label>
                      <input
                        type="number"
                        value={splitUpi}
                        onChange={(e) => setSplitUpi(e.target.value)}
                        className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                        Card (₹)
                      </label>
                      <input
                        type="number"
                        value={splitCard}
                        onChange={(e) => setSplitCard(e.target.value)}
                        className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm font-bold"
                      />
                    </div>
                  </div>
                  <p className="text-[11px] text-stone-500">
                    Entered Total:{" "}
                    <span className="font-bold text-stone-900">
                      {formatINR(
                        (Number(splitCash) || 0) + (Number(splitUpi) || 0) + (Number(splitCard) || 0)
                      )}
                    </span>{" "}
                    / {formatINR(billCalc.grandTotal)}
                  </p>
                </div>
              )}

              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleCompleteAndPrint}
                className="w-full rounded-xl bg-[#4A1811] py-3.5 text-sm font-bold text-white shadow-sm hover:bg-[#3a120d] disabled:opacity-50"
              >
                {isSubmitting ? "Processing..." : "Generate & Print Bill"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* THERMAL PRINT MODALS */}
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
