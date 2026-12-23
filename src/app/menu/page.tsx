"use client";

import React, { useEffect, useState } from "react";
import {
  Plus,
  Upload,
  Download,
  Edit2,
  Trash2,
  ArrowUp,
  ArrowDown,
  CheckCircle2,
  AlertCircle,
  X,
  FileSpreadsheet,
  Table2,
} from "lucide-react";
import { formatINR } from "@/lib/format";

interface Category {
  id: number;
  name: string;
  kotStation?: string;
  sortOrder: number;
  isActive: boolean;
  _count?: { items: number };
}

interface InventoryItem {
  id: number;
  name: string;
  unit: string;
}

interface RecipeLink {
  inventoryItemId: number;
  quantityRequired: number;
  inventoryItem?: InventoryItem;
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
  imageUrl?: string | null;
  isAvailable: boolean;
  recipes: RecipeLink[];
}

interface BulkRow {
  category: string;
  name: string;
  shortCode: string;
  price: string;
  foodType: string;
  taxPercent: string;
}

const EMPTY_BULK_ROW = (): BulkRow => ({
  category: "",
  name: "",
  shortCode: "",
  price: "",
  foodType: "VEG",
  taxPercent: "5",
});

export default function MenuManagementPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [activeTab, setActiveTab] = useState<"ITEMS" | "CATEGORIES">("ITEMS");
  const [filterCategory, setFilterCategory] = useState<number | "ALL">("ALL");
  const [toast, setToast] = useState<string | null>(null);

  // Item Modal
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [formName, setFormName] = useState("");
  const [formShortCode, setFormShortCode] = useState("");
  const [formCategoryId, setFormCategoryId] = useState<number>(0);
  const [formPrice, setFormPrice] = useState("");
  const [formTax, setFormTax] = useState("5");
  const [formFoodType, setFormFoodType] = useState<"VEG" | "NON_VEG">("VEG");
  const [formImageUrl, setFormImageUrl] = useState("");
  const [formAvailable, setFormAvailable] = useState(true);
  const [formRecipes, setFormRecipes] = useState<{ inventoryItemId: number; quantityRequired: string }[]>([]);

  // Category Modal
  const [catName, setCatName] = useState("");
  const [catStation, setCatStation] = useState<"KITCHEN" | "BEVERAGE">("KITCHEN");
  const [editingCat, setEditingCat] = useState<Category | null>(null);

  // Bulk Upload Modal
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkMode, setBulkMode] = useState<"GRID" | "CSV">("GRID");
  const [gridRows, setGridRows] = useState<BulkRow[]>(() =>
    Array.from({ length: 10 }, EMPTY_BULK_ROW)
  );
  const [csvRows, setCsvRows] = useState<BulkRow[]>([]);
  const [csvFileName, setCsvFileName] = useState("");
  const [bulkSaving, setBulkSaving] = useState(false);
  const [bulkResult, setBulkResult] = useState<{
    createdCount: number;
    updatedCount: number;
    createdCategories: number;
    errors: { row: number; message: string }[];
  } | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const loadData = async () => {
    const [cRes, mRes, iRes] = await Promise.all([
      fetch("/api/categories"),
      fetch("/api/menu?all=true"),
      fetch("/api/inventory"),
    ]);
    const [cats, items, inv] = await Promise.all([cRes.json(), mRes.json(), iRes.json()]);
    if (Array.isArray(cats)) setCategories(cats);
    if (Array.isArray(items)) setMenuItems(items);
    if (Array.isArray(inv)) setInventory(inv);
  };

  useEffect(() => {
    loadData();
  }, []);

  const openAddItem = () => {
    setEditingItem(null);
    setFormName("");
    setFormShortCode("");
    setFormCategoryId(categories[0]?.id ?? 0);
    setFormPrice("");
    setFormTax("5");
    setFormFoodType("VEG");
    setFormImageUrl("");
    setFormAvailable(true);
    setFormRecipes([]);
    setItemModalOpen(true);
  };

  const openEditItem = (item: MenuItem) => {
    setEditingItem(item);
    setFormName(item.name);
    setFormShortCode(item.shortCode);
    setFormCategoryId(item.categoryId);
    setFormPrice(String(item.price));
    setFormTax(String(item.taxPercent));
    setFormFoodType(item.foodType);
    setFormImageUrl(item.imageUrl || "");
    setFormAvailable(item.isAvailable);
    setFormRecipes(
      item.recipes.map((r) => ({
        inventoryItemId: r.inventoryItemId,
        quantityRequired: String(r.quantityRequired),
      }))
    );
    setItemModalOpen(true);
  };

  const saveMenuItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name: formName,
      shortCode: formShortCode,
      categoryId: formCategoryId,
      price: Number(formPrice),
      taxPercent: Number(formTax),
      foodType: formFoodType,
      imageUrl: formImageUrl || null,
      isAvailable: formAvailable,
      recipes: formRecipes
        .filter((r) => r.inventoryItemId > 0 && Number(r.quantityRequired) > 0)
        .map((r) => ({
          inventoryItemId: r.inventoryItemId,
          quantityRequired: Number(r.quantityRequired),
        })),
    };

    const res = editingItem
      ? await fetch(`/api/menu/${editingItem.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        })
      : await fetch("/api/menu", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

    if (res.ok) {
      setItemModalOpen(false);
      await loadData();
      showToast(editingItem ? "Menu item updated" : "Menu item added");
    } else {
      const err = await res.json();
      showToast(err.error || "Failed to save item");
    }
  };

  const toggleAvailability = async (item: MenuItem) => {
    await fetch(`/api/menu/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isAvailable: !item.isAvailable }),
    });
    await loadData();
  };

  const deleteMenuItem = async (id: number) => {
    await fetch(`/api/menu/${id}`, { method: "DELETE" });
    await loadData();
    showToast("Menu item deleted");
  };

  // Category CRUD
  const saveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    const res = editingCat
      ? await fetch(`/api/categories/${editingCat.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: catName, kotStation: catStation }),
        })
      : await fetch("/api/categories", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: catName, kotStation: catStation }),
        });

    if (res.ok) {
      setCatName("");
      setCatStation("KITCHEN");
      setEditingCat(null);
      await loadData();
      showToast("Category saved");
    }
  };

  const toggleCategoryActive = async (cat: Category) => {
    await fetch(`/api/categories/${cat.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !cat.isActive }),
    });
    await loadData();
  };

  const reorderCategory = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= categories.length) return;
    const current = categories[index];
    const swap = categories[targetIdx];
    await Promise.all([
      fetch(`/api/categories/${current.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sortOrder: swap.sortOrder }),
      }),
      fetch(`/api/categories/${swap.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sortOrder: current.sortOrder }),
      }),
    ]);
    await loadData();
  };

  // Bulk Upload Helpers
  const downloadSampleCsv = () => {
    const sample = [
      "Category,Item Name,Short Code,Price,Food Type,Tax %",
      "Hot Beverages,South Indian Filter Kaapi,SIFK,65,VEG,5",
      "Cold Brews & Shakes,Belgian Chocolate Shake,BCS,175,VEG,5",
      "Snacks & Sandwiches,Tandoori Chicken Panini,TCP,230,NON_VEG,5",
      "Desserts & Combos,Tiramisu Cup,TCUP,190,VEG,5",
    ].join("\n");
    const blob = new Blob([sample], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "taranga_menu_sample.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const parseCsvText = (text: string): BulkRow[] => {
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return [];

    // Skip header if first line contains "Category" or "Item Name"
    const startIdx =
      lines[0].toLowerCase().includes("category") && lines[0].toLowerCase().includes("price")
        ? 1
        : 0;

    return lines.slice(startIdx).map((line) => {
      const delimiter = line.includes("\t") ? "\t" : ",";
      const cols = line.split(delimiter).map((c) => c.trim().replace(/^"|"$/g, ""));
      return {
        category: cols[0] ?? "",
        name: cols[1] ?? "",
        shortCode: (cols[2] ?? "").toUpperCase(),
        price: cols[3] ?? "",
        foodType: (cols[4] ?? "VEG").toUpperCase(),
        taxPercent: cols[5] ?? "5",
      };
    });
  };

  const handleCsvFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvFileName(file.name);
    setBulkResult(null);
    const reader = new FileReader();
    reader.onload = (ev) => {
      const content = String(ev.target?.result ?? "");
      setCsvRows(parseCsvText(content));
    };
    reader.readAsText(file);
  };

  const handleGridPaste = (e: React.ClipboardEvent<HTMLInputElement>, rowIdx: number) => {
    const text = e.clipboardData.getData("text");
    if (!text.includes("\t") && !text.includes("\n")) return;
    e.preventDefault();
    const parsed = parseCsvText(text);
    if (parsed.length === 0) return;
    setGridRows((prev) => {
      const next = [...prev];
      parsed.forEach((p, offset) => {
        const target = rowIdx + offset;
        if (target < next.length) next[target] = p;
        else next.push(p);
      });
      return next;
    });
  };

  const submitBulkImport = async () => {
    const sourceRows = bulkMode === "GRID" ? gridRows : csvRows;
    const nonEmpty = sourceRows.filter(
      (r) => r.category.trim() || r.name.trim() || r.shortCode.trim() || r.price.trim()
    );
    if (nonEmpty.length === 0) {
      showToast("Please enter or upload at least one menu row");
      return;
    }

    setBulkSaving(true);
    try {
      const res = await fetch("/api/menu/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: nonEmpty }),
      });
      const data = await res.json();
      setBulkResult(data);
      await loadData();
      showToast(
        `Imported: ${data.createdCount} added, ${data.updatedCount} updated`
      );
    } finally {
      setBulkSaving(false);
    }
  };

  const displayedItems =
    filterCategory === "ALL"
      ? menuItems
      : menuItems.filter((m) => m.categoryId === filterCategory);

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
          <h1 className="text-2xl font-bold text-stone-900">Menu & Category Management</h1>
          <p className="text-sm text-stone-500">
            Manage items, recipe ingredient links, categories, and bulk CSV/grid imports
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={async () => {
              if (!confirm("Replace current menu with the 60-item Taranga Mysuru PDF menu?")) return;
              const res = await fetch("/api/menu/sync-taranga", { method: "POST" });
              if (res.ok) {
                await loadData();
                showToast("Loaded 13 categories & 60 Taranga menu items");
              }
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-sm font-semibold text-amber-900 hover:bg-amber-100"
          >
            Load Taranga PDF Menu (60)
          </button>
          <button
            type="button"
            onClick={() => {
              setBulkResult(null);
              setBulkOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-[#4A1811] bg-white px-4 py-2.5 text-sm font-semibold text-[#4A1811] hover:bg-amber-50"
          >
            <Upload className="h-4 w-4" />
            Bulk Add Menu
          </button>
          <button
            type="button"
            onClick={openAddItem}
            className="inline-flex items-center gap-2 rounded-xl bg-[#4A1811] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#3a120d]"
          >
            <Plus className="h-4 w-4" />
            Add Menu Item
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-stone-200">
        <button
          type="button"
          onClick={() => setActiveTab("ITEMS")}
          className={`border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
            activeTab === "ITEMS"
              ? "border-[#4A1811] text-[#4A1811]"
              : "border-transparent text-stone-500 hover:text-stone-800"
          }`}
        >
          Menu Items ({menuItems.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("CATEGORIES")}
          className={`border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
            activeTab === "CATEGORIES"
              ? "border-[#4A1811] text-[#4A1811]"
              : "border-transparent text-stone-500 hover:text-stone-800"
          }`}
        >
          Categories ({categories.length})
        </button>
      </div>

      {activeTab === "ITEMS" ? (
        <div className="space-y-4">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setFilterCategory("ALL")}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                filterCategory === "ALL"
                  ? "bg-[#4A1811] text-white"
                  : "bg-white border border-stone-200 text-stone-700"
              }`}
            >
              All Categories
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setFilterCategory(c.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold shrink-0 ${
                  filterCategory === c.id
                    ? "bg-[#4A1811] text-white"
                    : "bg-white border border-stone-200 text-stone-700"
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>

          <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Item Name</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3 text-right">Price</th>
                  <th className="px-4 py-3 text-right">GST %</th>
                  <th className="px-4 py-3">Recipe Links</th>
                  <th className="px-4 py-3 text-center">Available</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {displayedItems.map((item) => (
                  <tr key={item.id} className="hover:bg-stone-50/70">
                    <td className="px-4 py-3 font-mono text-xs font-bold text-stone-700">
                      {item.shortCode}
                    </td>
                    <td className="px-4 py-3 font-semibold text-stone-900">
                      <div className="flex items-center gap-2.5">
                        {item.imageUrl && (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={item.imageUrl}
                            alt={item.name}
                            className="h-8 w-8 rounded-lg object-cover border border-stone-200 shrink-0"
                          />
                        )}
                        <span>{item.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-stone-600">{item.category.name}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold ${
                          item.foodType === "VEG"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-red-100 text-red-800"
                        }`}
                      >
                        {item.foodType === "VEG" ? "VEG" : "NON-VEG"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-stone-900">
                      {formatINR(item.price)}
                    </td>
                    <td className="px-4 py-3 text-right text-stone-600">{item.taxPercent}%</td>
                    <td className="px-4 py-3 text-xs text-stone-500">
                      {item.recipes.length > 0
                        ? `${item.recipes.length} ingredient(s)`
                        : "—"}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <button
                        type="button"
                        onClick={() => toggleAvailability(item)}
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                          item.isAvailable
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-stone-200 text-stone-600"
                        }`}
                      >
                        {item.isAvailable ? "Active" : "Paused"}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditItem(item)}
                          className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-900"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteMenuItem(item.id)}
                          className="rounded-lg p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* CATEGORIES TAB */
        <div className="grid gap-6 lg:grid-cols-3">
          <form
            onSubmit={saveCategory}
            className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm h-fit space-y-4"
          >
            <h3 className="text-base font-bold text-stone-900">
              {editingCat ? "Edit Category" : "Add New Category"}
            </h3>
            <input
              type="text"
              required
              placeholder="e.g., Signature Filter Kaapi"
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-[#4A1811] focus:outline-none"
            />
            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">
                KOT Printer Station (Splits KOTs)
              </label>
              <select
                value={catStation}
                onChange={(e) => setCatStation(e.target.value as "KITCHEN" | "BEVERAGE")}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm bg-white"
              >
                <option value="KITCHEN">Kitchen / Food KOT</option>
                <option value="BEVERAGE">Beverage / Bar KOT (Coffee, Tea, Juices, Mocktails)</option>
              </select>
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 rounded-xl bg-[#4A1811] py-2.5 text-sm font-semibold text-white hover:bg-[#3a120d]"
              >
                {editingCat ? "Update" : "Create Category"}
              </button>
              {editingCat && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingCat(null);
                    setCatName("");
                  }}
                  className="rounded-xl border border-stone-300 px-3 py-2 text-sm text-stone-600"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-2 rounded-2xl border border-stone-200 bg-white shadow-sm overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500">
                <tr>
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">Category Name</th>
                  <th className="px-4 py-3">KOT Station</th>
                  <th className="px-4 py-3">Items</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {categories.map((cat, idx) => (
                  <tr key={cat.id}>
                    <td className="px-4 py-3">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => reorderCategory(idx, -1)}
                          className="rounded p-1 hover:bg-stone-100 disabled:opacity-30"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === categories.length - 1}
                          onClick={() => reorderCategory(idx, 1)}
                          className="rounded p-1 hover:bg-stone-100 disabled:opacity-30"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-semibold text-stone-900">{cat.name}</td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={async () => {
                          const next = cat.kotStation === "BEVERAGE" ? "KITCHEN" : "BEVERAGE";
                          await fetch(`/api/categories/${cat.id}`, {
                            method: "PATCH",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ kotStation: next }),
                          });
                          await loadData();
                        }}
                        className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                          cat.kotStation === "BEVERAGE"
                            ? "bg-amber-100 text-amber-900"
                            : "bg-stone-100 text-stone-700"
                        }`}
                      >
                        {cat.kotStation === "BEVERAGE" ? "Beverage / Bar" : "Kitchen / Food"}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-stone-600">{cat._count?.items ?? 0}</td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleCategoryActive(cat)}
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                          cat.isActive
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-stone-200 text-stone-600"
                        }`}
                      >
                        {cat.isActive ? "Active" : "Inactive"}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCat(cat);
                          setCatName(cat.name);
                          setCatStation(cat.kotStation === "BEVERAGE" ? "BEVERAGE" : "KITCHEN");
                        }}
                        className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ADD / EDIT MENU ITEM MODAL */}
      {itemModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4">
              <h3 className="text-base font-bold text-stone-900">
                {editingItem ? "Edit Menu Item" : "Add Menu Item"}
              </h3>
              <button
                type="button"
                onClick={() => setItemModalOpen(false)}
                className="rounded-lg p-1 text-stone-500 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={saveMenuItem} className="overflow-y-auto p-5 space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-stone-600 mb-1">
                    Item Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1">
                    Short Code *
                  </label>
                  <input
                    type="text"
                    required
                    value={formShortCode}
                    onChange={(e) => setFormShortCode(e.target.value.toUpperCase())}
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm font-mono uppercase"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1">
                    Category *
                  </label>
                  <select
                    value={formCategoryId}
                    onChange={(e) => setFormCategoryId(Number(e.target.value))}
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm bg-white"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1">
                    Price (₹) *
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    required
                    value={formPrice}
                    onChange={(e) => setFormPrice(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1">
                    GST %
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={formTax}
                    onChange={(e) => setFormTax(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <label className="text-xs font-semibold text-stone-600">Food Type:</label>
                  <button
                    type="button"
                    onClick={() => setFormFoodType("VEG")}
                    className={`rounded-lg px-3 py-1 text-xs font-bold ${
                      formFoodType === "VEG"
                        ? "bg-emerald-600 text-white"
                        : "bg-stone-100 text-stone-700"
                    }`}
                  >
                    VEG
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormFoodType("NON_VEG")}
                    className={`rounded-lg px-3 py-1 text-xs font-bold ${
                      formFoodType === "NON_VEG"
                        ? "bg-red-600 text-white"
                        : "bg-stone-100 text-stone-700"
                    }`}
                  >
                    NON-VEG
                  </button>
                </div>

                <label className="flex items-center gap-2 text-xs font-semibold text-stone-700">
                  <input
                    type="checkbox"
                    checked={formAvailable}
                    onChange={(e) => setFormAvailable(e.target.checked)}
                    className="h-4 w-4 rounded accent-[#4A1811]"
                  />
                  Available
                </label>
              </div>

              {/* Food Photo (URL or Upload) */}
              <div className="rounded-xl border border-stone-200 bg-stone-50 p-3 space-y-2">
                <label className="block text-xs font-semibold text-stone-700">
                  Food Item Photo (Shows on QR Menu)
                </label>
                <div className="flex items-center gap-2">
                  {formImageUrl && (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={formImageUrl}
                      alt="Preview"
                      className="h-12 w-12 rounded-xl object-cover border border-stone-200 shrink-0 bg-white"
                    />
                  )}
                  <input
                    type="text"
                    placeholder="Paste image URL or upload photo ->"
                    value={formImageUrl}
                    onChange={(e) => setFormImageUrl(e.target.value)}
                    className="flex-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                  <label className="cursor-pointer rounded-lg border border-[#4A1811] bg-white px-3 py-1.5 text-xs font-semibold text-[#4A1811] hover:bg-amber-50 shrink-0">
                    Upload
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = (ev) => {
                          const img = new Image();
                          img.onload = () => {
                            const canvas = document.createElement("canvas");
                            const size = 280;
                            canvas.width = size;
                            canvas.height = size;
                            const ctx = canvas.getContext("2d");
                            if (!ctx) return;
                            const minSide = Math.min(img.width, img.height);
                            const sx = (img.width - minSide) / 2;
                            const sy = (img.height - minSide) / 2;
                            ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
                            setFormImageUrl(canvas.toDataURL("image/jpeg", 0.78));
                          };
                          img.src = String(ev.target?.result || "");
                        };
                        reader.readAsDataURL(file);
                      }}
                    />
                  </label>
                  {formImageUrl && (
                    <button
                      type="button"
                      onClick={() => setFormImageUrl("")}
                      className="text-xs font-semibold text-red-600 hover:underline"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              {/* Recipe / Ingredient Mapping */}
              <div className="rounded-xl border border-stone-200 bg-stone-50 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-stone-700">
                    Recipe / Inventory Auto-Deduction (Optional)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setFormRecipes((prev) => [
                        ...prev,
                        { inventoryItemId: inventory[0]?.id ?? 0, quantityRequired: "0.1" },
                      ])
                    }
                    className="text-xs font-semibold text-[#4A1811] hover:underline"
                  >
                    + Add Ingredient
                  </button>
                </div>

                {formRecipes.length === 0 ? (
                  <p className="text-xs text-stone-400">
                    No ingredients linked. Link raw materials to deduct stock automatically per sale.
                  </p>
                ) : (
                  formRecipes.map((rec, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <select
                        value={rec.inventoryItemId}
                        onChange={(e) =>
                          setFormRecipes((prev) =>
                            prev.map((r, i) =>
                              i === idx ? { ...r, inventoryItemId: Number(e.target.value) } : r
                            )
                          )
                        }
                        className="flex-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs"
                      >
                        {inventory.map((inv) => (
                          <option key={inv.id} value={inv.id}>
                            {inv.name} ({inv.unit})
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        step="0.001"
                        min="0"
                        value={rec.quantityRequired}
                        onChange={(e) =>
                          setFormRecipes((prev) =>
                            prev.map((r, i) =>
                              i === idx ? { ...r, quantityRequired: e.target.value } : r
                            )
                          )
                        }
                        placeholder="Qty"
                        className="w-24 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setFormRecipes((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-red-500 p-1"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setItemModalOpen(false)}
                  className="rounded-xl border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#4A1811] px-5 py-2 text-sm font-semibold text-white hover:bg-[#3a120d]"
                >
                  Save Item
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* BULK ADD MENU MODAL */}
      {bulkOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="flex max-h-[92vh] w-full max-w-5xl flex-col rounded-2xl bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-stone-200 px-6 py-4">
              <div>
                <h3 className="text-lg font-bold text-stone-900">Bulk Add / Import Menu</h3>
                <p className="text-xs text-stone-500">
                  Missing categories are created automatically. Existing Short Codes are updated.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBulkOpen(false)}
                className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Mode Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 bg-stone-50 px-6 py-3">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setBulkMode("GRID")}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold ${
                    bulkMode === "GRID"
                      ? "bg-[#4A1811] text-white"
                      : "bg-white border border-stone-200 text-stone-700"
                  }`}
                >
                  <Table2 className="h-4 w-4" />
                  Spreadsheet Quick Grid
                </button>
                <button
                  type="button"
                  onClick={() => setBulkMode("CSV")}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold ${
                    bulkMode === "CSV"
                      ? "bg-[#4A1811] text-white"
                      : "bg-white border border-stone-200 text-stone-700"
                  }`}
                >
                  <FileSpreadsheet className="h-4 w-4" />
                  CSV / Excel Upload
                </button>
              </div>

              <button
                type="button"
                onClick={downloadSampleCsv}
                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-100"
              >
                <Download className="h-3.5 w-3.5" />
                Download Sample CSV
              </button>
            </div>

            {/* Bulk Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {bulkResult && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900">
                  <p className="font-bold">
                    Bulk Import Complete: {bulkResult.createdCount} created,{" "}
                    {bulkResult.updatedCount} updated, {bulkResult.createdCategories} new
                    categories created.
                  </p>
                  {bulkResult.errors.length > 0 && (
                    <ul className="mt-1 list-disc pl-4 text-red-700">
                      {bulkResult.errors.map((err, i) => (
                        <li key={i}>
                          Row {err.row}: {err.message}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {bulkMode === "GRID" ? (
                <div className="space-y-3">
                  <p className="text-xs text-stone-500">
                    Tip: You can type directly or paste tab-separated rows from Excel/Google Sheets
                    into the first cell of any row.
                  </p>
                  <div className="overflow-x-auto rounded-xl border border-stone-200">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-stone-100 text-stone-600 uppercase">
                        <tr>
                          <th className="px-3 py-2 w-10">#</th>
                          <th className="px-3 py-2">Category *</th>
                          <th className="px-3 py-2">Item Name *</th>
                          <th className="px-3 py-2 w-28">Short Code *</th>
                          <th className="px-3 py-2 w-24">Price (₹) *</th>
                          <th className="px-3 py-2 w-28">Food Type</th>
                          <th className="px-3 py-2 w-20">Tax %</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100">
                        {gridRows.map((row, idx) => (
                          <tr key={idx}>
                            <td className="px-3 py-1.5 text-stone-400 font-mono">{idx + 1}</td>
                            <td className="p-1">
                              <input
                                type="text"
                                placeholder="e.g. Hot Beverages"
                                value={row.category}
                                onPaste={(e) => handleGridPaste(e, idx)}
                                onChange={(e) =>
                                  setGridRows((prev) =>
                                    prev.map((r, i) =>
                                      i === idx ? { ...r, category: e.target.value } : r
                                    )
                                  )
                                }
                                className="w-full rounded border border-stone-200 px-2 py-1.5 focus:border-[#4A1811] focus:outline-none"
                              />
                            </td>
                            <td className="p-1">
                              <input
                                type="text"
                                placeholder="Item Name"
                                value={row.name}
                                onChange={(e) =>
                                  setGridRows((prev) =>
                                    prev.map((r, i) =>
                                      i === idx ? { ...r, name: e.target.value } : r
                                    )
                                  )
                                }
                                className="w-full rounded border border-stone-200 px-2 py-1.5 focus:border-[#4A1811] focus:outline-none"
                              />
                            </td>
                            <td className="p-1">
                              <input
                                type="text"
                                placeholder="CODE"
                                value={row.shortCode}
                                onChange={(e) =>
                                  setGridRows((prev) =>
                                    prev.map((r, i) =>
                                      i === idx
                                        ? { ...r, shortCode: e.target.value.toUpperCase() }
                                        : r
                                    )
                                  )
                                }
                                className="w-full rounded border border-stone-200 px-2 py-1.5 font-mono uppercase focus:border-[#4A1811] focus:outline-none"
                              />
                            </td>
                            <td className="p-1">
                              <input
                                type="number"
                                placeholder="0"
                                value={row.price}
                                onChange={(e) =>
                                  setGridRows((prev) =>
                                    prev.map((r, i) =>
                                      i === idx ? { ...r, price: e.target.value } : r
                                    )
                                  )
                                }
                                className="w-full rounded border border-stone-200 px-2 py-1.5 focus:border-[#4A1811] focus:outline-none"
                              />
                            </td>
                            <td className="p-1">
                              <select
                                value={row.foodType}
                                onChange={(e) =>
                                  setGridRows((prev) =>
                                    prev.map((r, i) =>
                                      i === idx ? { ...r, foodType: e.target.value } : r
                                    )
                                  )
                                }
                                className="w-full rounded border border-stone-200 bg-white px-2 py-1.5"
                              >
                                <option value="VEG">VEG</option>
                                <option value="NON_VEG">NON-VEG</option>
                              </select>
                            </td>
                            <td className="p-1">
                              <input
                                type="number"
                                value={row.taxPercent}
                                onChange={(e) =>
                                  setGridRows((prev) =>
                                    prev.map((r, i) =>
                                      i === idx ? { ...r, taxPercent: e.target.value } : r
                                    )
                                  )
                                }
                                className="w-full rounded border border-stone-200 px-2 py-1.5"
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setGridRows((prev) => [...prev, ...Array.from({ length: 10 }, EMPTY_BULK_ROW)])
                    }
                    className="text-xs font-semibold text-[#4A1811] hover:underline"
                  >
                    + Add 10 More Rows
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <label className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-stone-300 bg-stone-50 p-8 text-center cursor-pointer hover:border-[#4A1811]">
                    <Upload className="h-8 w-8 text-stone-400 mb-2" />
                    <span className="text-sm font-semibold text-stone-800">
                      {csvFileName ? `Selected: ${csvFileName}` : "Click to upload CSV file"}
                    </span>
                    <span className="text-xs text-stone-500 mt-1">
                      Columns: Category, Item Name, Short Code, Price, Food Type, Tax %
                    </span>
                    <input
                      type="file"
                      accept=".csv,.txt"
                      onChange={handleCsvFile}
                      className="hidden"
                    />
                  </label>

                  {csvRows.length > 0 && (
                    <div className="overflow-x-auto rounded-xl border border-stone-200">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-stone-100 text-stone-600 uppercase">
                          <tr>
                            <th className="px-3 py-2">#</th>
                            <th className="px-3 py-2">Category</th>
                            <th className="px-3 py-2">Item Name</th>
                            <th className="px-3 py-2">Code</th>
                            <th className="px-3 py-2">Price</th>
                            <th className="px-3 py-2">Type</th>
                            <th className="px-3 py-2">Tax %</th>
                            <th className="px-3 py-2">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stone-100">
                          {csvRows.map((r, i) => {
                            const valid =
                              r.category && r.name && r.shortCode && !Number.isNaN(Number(r.price)) && Number(r.price) >= 0;
                            return (
                              <tr key={i} className={valid ? "" : "bg-red-50"}>
                                <td className="px-3 py-2 font-mono">{i + 1}</td>
                                <td className="px-3 py-2">{r.category || "—"}</td>
                                <td className="px-3 py-2 font-medium">{r.name || "—"}</td>
                                <td className="px-3 py-2 font-mono">{r.shortCode || "—"}</td>
                                <td className="px-3 py-2">₹{r.price || "0"}</td>
                                <td className="px-3 py-2">{r.foodType}</td>
                                <td className="px-3 py-2">{r.taxPercent}%</td>
                                <td className="px-3 py-2">
                                  {valid ? (
                                    <span className="text-emerald-700 font-semibold">Ready</span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 text-red-600 font-semibold">
                                      <AlertCircle className="h-3 w-3" /> Invalid
                                    </span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-stone-200 px-6 py-4 bg-white">
              <button
                type="button"
                onClick={() => setBulkOpen(false)}
                className="rounded-xl border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700"
              >
                Close
              </button>
              <button
                type="button"
                disabled={bulkSaving}
                onClick={submitBulkImport}
                className="rounded-xl bg-[#4A1811] px-5 py-2 text-sm font-semibold text-white hover:bg-[#3a120d] disabled:opacity-50"
              >
                {bulkSaving ? "Importing..." : "Save & Import All"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
