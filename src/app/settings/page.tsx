"use client";

import React, { useEffect, useState } from "react";
import {
  Save,
  CheckCircle2,
  CloudUpload,
  Download,
  HardDrive,
  Clock,
  Copy,
  RefreshCw,
  Tag,
  Plus,
  Trash2,
  QrCode,
  Printer,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { downloadTableQRsA6Pdf } from "@/lib/qr-pdf";
import {
  getSavedPrinterName,
  isSilentPrintEnabled,
  PrinterInfo,
  setSavedPrinterName,
  setSilentPrintEnabled,
} from "@/lib/print-receipt";
import { formatDateTimeIN } from "@/lib/format";

interface Coupon {
  id: number;
  code: string;
  discountType: "PERCENT" | "FLAT";
  discountValue: number;
  minOrderAmount: number;
  isActive: boolean;
}

interface BackupLog {
  id: number;
  target: string;
  fileName: string;
  sizeBytes: number;
  status: string;
  message: string | null;
  createdAt: string;
}

const APPS_SCRIPT_SNIPPET = `function doPost(e) {
  var body = JSON.parse(e.postData.contents);
  var folderName = "Taranga Cafe Backups";
  var folders = DriveApp.getFoldersByName(folderName);
  var folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(folderName);
  var file = folder.createFile(body.fileName, JSON.stringify(body.snapshot, null, 2), MimeType.PLAIN_TEXT);
  return ContentService.createTextOutput(JSON.stringify({ ok: true, id: file.getId() }))
    .setMimeType(ContentService.MimeType.JSON);
}`;

export default function SettingsPage() {
  const [form, setForm] = useState({
    cafeName: "Taranga Cafe",
    tagline: "Kaapi | Haadu | Harate",
    address: "",
    phone: "",
    gstin: "",
    fssai: "",
    upiId: "",
    receiptFooter: "Thank you for visiting Taranga Cafe!",
    defaultTaxPercent: 5,
    gstMode: "EXCLUSIVE" as "EXCLUSIVE" | "INCLUSIVE",
    tableCount: 12,
    receiptWidth: "80mm",
    openingCash: 2500,
  });

  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [couponCode, setCouponCode] = useState("");
  const [couponType, setCouponType] = useState<"PERCENT" | "FLAT">("PERCENT");
  const [couponValue, setCouponValue] = useState("");
  const [couponMinOrder, setCouponMinOrder] = useState("0");
  const [bulkCouponText, setBulkCouponText] = useState("");
  const [showBulkCoupons, setShowBulkCoupons] = useState(false);
  const [qrBaseUrl, setQrBaseUrl] = useState("");
  const [showQrModal, setShowQrModal] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [printers, setPrinters] = useState<PrinterInfo[]>([]);
  const [selectedPrinter, setSelectedPrinter] = useState("");
  const [silentPrint, setSilentPrint] = useState(true);

  const [backup, setBackup] = useState({
    autoBackupEnabled: true,
    backupTime: "22:30",
    backupFolderPath: "",
    driveWebhookUrl: "",
    backupRetentionDays: 30,
    lastBackupAt: null as string | null,
    lastBackupStatus: null as string | null,
  });
  const [defaultBackupDir, setDefaultBackupDir] = useState("");
  const [suggestedDriveDir, setSuggestedDriveDir] = useState("");
  const [backupLogs, setBackupLogs] = useState<BackupLog[]>([]);
  const [showScriptHelp, setShowScriptHelp] = useState(false);

  const [saving, setSaving] = useState(false);
  const [backingUp, setBackingUp] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const loadBackupInfo = async () => {
    const res = await fetch("/api/backup");
    const data = await res.json();
    if (data?.settings) {
      setBackup({
        autoBackupEnabled: data.settings.autoBackupEnabled ?? true,
        backupTime: data.settings.backupTime ?? "22:30",
        backupFolderPath: data.settings.backupFolderPath ?? "",
        driveWebhookUrl: data.settings.driveWebhookUrl ?? "",
        backupRetentionDays: data.settings.backupRetentionDays ?? 30,
        lastBackupAt: data.settings.lastBackupAt ?? null,
        lastBackupStatus: data.settings.lastBackupStatus ?? null,
      });
    }
    if (Array.isArray(data?.logs)) setBackupLogs(data.logs);
    if (data?.defaultBackupDir) setDefaultBackupDir(data.defaultBackupDir);
    if (data?.suggestedDriveDir) setSuggestedDriveDir(data.suggestedDriveDir);
  };

  const loadCoupons = async () => {
    const res = await fetch("/api/coupons", { cache: "no-store" });
    const data = await res.json();
    if (Array.isArray(data)) setCoupons(data);
  };

  useEffect(() => {
    setQrBaseUrl(window.location.origin);
    setSelectedPrinter(getSavedPrinterName());
    setSilentPrint(isSilentPrintEnabled());
    if (window.tarangaElectron?.getPrinters) {
      window.tarangaElectron
        .getPrinters()
        .then((list) => {
          if (Array.isArray(list)) {
            setPrinters(list);
            if (!getSavedPrinterName()) {
              const tvse = list.find((p) => p.name.toLowerCase().includes("tvse") || p.name.toLowerCase().includes("rp3200"));
              const def = tvse || list.find((p) => p.isDefault);
              if (def) {
                setSelectedPrinter(def.name);
                setSavedPrinterName(def.name);
              }
            }
          }
        })
        .catch(() => {});
    }
    fetch("/api/settings", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (data && data.cafeName) setForm(data);
      });
    loadBackupInfo();
    loadCoupons();
  }, []);

  const addCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/coupons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: couponCode,
        discountType: couponType,
        discountValue: Number(couponValue),
        minOrderAmount: Number(couponMinOrder || 0),
      }),
    });
    if (res.ok) {
      setCouponCode("");
      setCouponValue("");
      setCouponMinOrder("0");
      await loadCoupons();
      showToast("Coupon saved");
    }
  };

  const submitBulkCoupons = async () => {
    const lines = bulkCouponText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const parsed = lines.map((line) => {
      const [code, type, val, min] = line.split(",").map((s) => s.trim());
      return {
        code,
        discountType: type?.toUpperCase() === "FLAT" ? "FLAT" : "PERCENT",
        discountValue: Number(val),
        minOrderAmount: Number(min || 0),
      };
    });
    const res = await fetch("/api/coupons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ coupons: parsed }),
    });
    if (res.ok) {
      const data = await res.json();
      setBulkCouponText("");
      setShowBulkCoupons(false);
      await loadCoupons();
      showToast(`Coupons imported: ${data.created} added, ${data.updated} updated`);
    }
  };

  const toggleCoupon = async (c: Coupon) => {
    await fetch(`/api/coupons/${c.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !c.isActive }),
    });
    await loadCoupons();
  };

  const deleteCoupon = async (id: number) => {
    await fetch(`/api/coupons/${id}`, { method: "DELETE" });
    await loadCoupons();
    showToast("Coupon deleted");
  };

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (res.ok) {
        showToast("Cafe settings saved successfully");
      }
    } finally {
      setSaving(false);
    }
  };

  const saveBackupSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/backup", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(backup),
      });
      if (res.ok) {
        showToast("Daily backup schedule saved");
        await loadBackupInfo();
      }
    } finally {
      setSaving(false);
    }
  };

  const runBackupNow = async () => {
    setBackingUp(true);
    try {
      // Save latest settings first
      await fetch("/api/backup", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(backup),
      });
      const res = await fetch("/api/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trigger: "MANUAL" }),
      });
      const data = await res.json();
      await loadBackupInfo();
      showToast(`Backup finished: ${data.status}`);
    } finally {
      setBackingUp(false);
    }
  };

  const copyAppsScript = () => {
    navigator.clipboard.writeText(APPS_SCRIPT_SNIPPET);
    showToast("Google Apps Script copied to clipboard");
  };

  return (
    <div className="h-full overflow-y-auto p-6">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl bg-[#1E1310] px-4 py-2.5 text-sm font-medium text-white shadow-xl flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          {toast}
        </div>
      )}

      <div className="mx-auto max-w-4xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Settings, Cafe Profile & Drive Backup</h1>
          <p className="text-sm text-stone-500">
            Configure GSTIN, FSSAI, UPI QR ID, thermal receipt sizing, and automated daily Google Drive backups
          </p>
        </div>

        {/* Cafe Profile Form */}
        <form
          onSubmit={saveSettings}
          className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm space-y-5"
        >
          <h2 className="text-base font-bold text-stone-900 border-b border-stone-100 pb-2">
            Cafe Profile & Receipt Settings
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">
                Cafe Name *
              </label>
              <input
                type="text"
                required
                value={form.cafeName}
                onChange={(e) => setForm({ ...form, cafeName: e.target.value })}
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">
                Tagline
              </label>
              <input
                type="text"
                value={form.tagline}
                onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-600 mb-1">
              Cafe Address
            </label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">Phone</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">GSTIN</label>
              <input
                type="text"
                value={form.gstin}
                onChange={(e) => setForm({ ...form, gstin: e.target.value })}
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">
                FSSAI License No.
              </label>
              <input
                type="text"
                value={form.fssai}
                onChange={(e) => setForm({ ...form, fssai: e.target.value })}
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm font-mono"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">
                Merchant UPI ID (for QR Checkout)
              </label>
              <input
                type="text"
                value={form.upiId}
                onChange={(e) => setForm({ ...form, upiId: e.target.value })}
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">
                Thermal Receipt Size
              </label>
              <select
                value={form.receiptWidth}
                onChange={(e) => setForm({ ...form, receiptWidth: e.target.value })}
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm bg-white"
              >
                <option value="80mm">80mm Standard Thermal</option>
                <option value="58mm">58mm Compact Thermal</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">
                Default GST %
              </label>
              <input
                type="number"
                step="0.5"
                value={form.defaultTaxPercent}
                onChange={(e) =>
                  setForm({ ...form, defaultTaxPercent: Number(e.target.value) })
                }
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">
                GST Mode
              </label>
              <select
                value={form.gstMode || "EXCLUSIVE"}
                onChange={(e) =>
                  setForm({ ...form, gstMode: e.target.value as "EXCLUSIVE" | "INCLUSIVE" })
                }
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm bg-white"
              >
                <option value="EXCLUSIVE">Exclusive (Add GST on top)</option>
                <option value="INCLUSIVE">Inclusive (Price incl. GST)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">
                Dine-In Tables
              </label>
              <input
                type="number"
                min="1"
                max="200"
                value={form.tableCount}
                onChange={(e) => setForm({ ...form, tableCount: Number(e.target.value) })}
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">
                Opening Cash (₹)
              </label>
              <input
                type="number"
                value={form.openingCash}
                onChange={(e) => setForm({ ...form, openingCash: Number(e.target.value) })}
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-600 mb-1">
              Receipt Footer Message
            </label>
            <input
              type="text"
              value={form.receiptFooter}
              onChange={(e) => setForm({ ...form, receiptFooter: e.target.value })}
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          {/* Direct Silent Thermal Printer (Electron .exe) */}
          <div className="rounded-xl border border-stone-200 bg-stone-50 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-stone-800">
                  Direct Thermal Printer (Skip Windows Print Dialog)
                </p>
                <p className="text-[11px] text-stone-500">
                  Prints KOTs & Bills straight to your thermal printer with zero popups
                </p>
              </div>
              <label className="flex items-center gap-2 text-xs font-semibold text-stone-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={silentPrint}
                  onChange={(e) => {
                    setSilentPrint(e.target.checked);
                    setSilentPrintEnabled(e.target.checked);
                  }}
                  className="h-4 w-4 accent-[#4A1811]"
                />
                Enable Silent Direct Print
              </label>
            </div>
            {printers.length > 0 && (
              <div>
                <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                  Select Windows Printer
                </label>
                <select
                  value={selectedPrinter}
                  onChange={(e) => {
                    setSelectedPrinter(e.target.value);
                    setSavedPrinterName(e.target.value);
                    showToast(`Default printer set to ${e.target.value || "System Default"}`);
                  }}
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">Windows Default Printer</option>
                  {printers.map((p) => (
                    <option key={p.name} value={p.name}>
                      {p.displayName || p.name} {p.isDefault ? "(Default)" : ""}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={() => setShowQrModal(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-[#4A1811] bg-white px-4 py-2.5 text-sm font-semibold text-[#4A1811] hover:bg-amber-50 mr-auto"
            >
              <QrCode className="h-4 w-4" />
              Table QR Codes ({form.tableCount})
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#4A1811] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#3a120d] disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {saving ? "Saving..." : "Save Profile Settings"}
            </button>
          </div>
        </form>

        {/* Bulk Discount & Coupon Codes Section */}
        <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
                <Tag className="h-5 w-5 text-[#4A1811]" />
                Discount Coupon Codes (Single & Bulk)
              </h2>
              <p className="text-xs text-stone-500 mt-0.5">
                Create promo/coupon codes for instant application on POS bills
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowBulkCoupons(!showBulkCoupons)}
              className="rounded-xl border border-[#4A1811] px-3 py-1.5 text-xs font-semibold text-[#4A1811] hover:bg-amber-50"
            >
              {showBulkCoupons ? "Single Add Mode" : "Bulk Add Coupons"}
            </button>
          </div>

          {showBulkCoupons ? (
            <div className="space-y-3 rounded-xl border border-stone-200 bg-stone-50 p-4">
              <p className="text-xs text-stone-600">
                Paste one coupon per line: <code>CODE, PERCENT|FLAT, VALUE, MIN_ORDER</code>
              </p>
              <textarea
                rows={4}
                placeholder={"TARANGA10, PERCENT, 10, 200\nWELCOME50, FLAT, 50, 300\nSTAFF20, PERCENT, 20, 0"}
                value={bulkCouponText}
                onChange={(e) => setBulkCouponText(e.target.value)}
                className="w-full rounded-xl border border-stone-300 bg-white p-3 text-xs font-mono"
              />
              <button
                type="button"
                onClick={submitBulkCoupons}
                className="rounded-xl bg-[#4A1811] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3a120d]"
              >
                Import Coupons
              </button>
            </div>
          ) : (
            <form onSubmit={addCoupon} className="grid gap-3 sm:grid-cols-5 items-end">
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">Code *</label>
                <input
                  type="text"
                  required
                  placeholder="TARANGA10"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm font-mono uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">Type</label>
                <select
                  value={couponType}
                  onChange={(e) => setCouponType(e.target.value as "PERCENT" | "FLAT")}
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="PERCENT">Percent (%)</option>
                  <option value="FLAT">Flat (₹)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">Value *</label>
                <input
                  type="number"
                  required
                  min="1"
                  value={couponValue}
                  onChange={(e) => setCouponValue(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">Min Bill (₹)</label>
                <input
                  type="number"
                  min="0"
                  value={couponMinOrder}
                  onChange={(e) => setCouponMinOrder(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#4A1811] px-4 py-2 text-sm font-semibold text-white hover:bg-[#3a120d]"
              >
                <Plus className="h-4 w-4" /> Add
              </button>
            </form>
          )}

          {coupons.length > 0 && (
            <div className="overflow-x-auto rounded-xl border border-stone-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-stone-50 text-stone-500 uppercase">
                  <tr>
                    <th className="px-3 py-2">Code</th>
                    <th className="px-3 py-2">Discount</th>
                    <th className="px-3 py-2">Min Order</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {coupons.map((c) => (
                    <tr key={c.id}>
                      <td className="px-3 py-2 font-mono font-bold text-stone-900">{c.code}</td>
                      <td className="px-3 py-2 font-semibold">
                        {c.discountType === "PERCENT" ? `${c.discountValue}%` : `₹${c.discountValue}`}
                      </td>
                      <td className="px-3 py-2 text-stone-600">₹{c.minOrderAmount}</td>
                      <td className="px-3 py-2">
                        <button
                          type="button"
                          onClick={() => toggleCoupon(c)}
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            c.isActive
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-stone-200 text-stone-600"
                          }`}
                        >
                          {c.isActive ? "Active" : "Paused"}
                        </button>
                      </td>
                      <td className="px-3 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => deleteCoupon(c.id)}
                          className="text-stone-400 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Daily Automated Drive Backup Section */}
        <form
          onSubmit={saveBackupSettings}
          className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
                <CloudUpload className="h-5 w-5 text-[#4A1811]" />
                Daily Automated Backup to Google Drive
              </h2>
              <p className="text-xs text-stone-500 mt-0.5">
                Automatically backs up your SQLite database & JSON snapshot daily to a synced Drive folder and/or Google Drive Cloud.
              </p>
            </div>
            {backup.lastBackupAt && (
              <span
                className={`rounded-full px-3 py-1 text-xs font-bold ${
                  backup.lastBackupStatus === "SUCCESS"
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                Last: {formatDateTimeIN(backup.lastBackupAt)} ({backup.lastBackupStatus})
              </span>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-3 items-end">
            <label className="flex items-center gap-2.5 rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-sm font-semibold text-stone-800 cursor-pointer">
              <input
                type="checkbox"
                checked={backup.autoBackupEnabled}
                onChange={(e) =>
                  setBackup({ ...backup, autoBackupEnabled: e.target.checked })
                }
                className="h-4 w-4 accent-[#4A1811]"
              />
              Enable Daily Auto-Backup
            </label>

            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1 flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" /> Daily Backup Time
              </label>
              <input
                type="time"
                value={backup.backupTime}
                onChange={(e) => setBackup({ ...backup, backupTime: e.target.value })}
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">
                Keep Backups (Days)
              </label>
              <input
                type="number"
                min="1"
                max="365"
                value={backup.backupRetentionDays}
                onChange={(e) =>
                  setBackup({ ...backup, backupRetentionDays: Number(e.target.value) })
                }
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-600 mb-1 flex items-center gap-1">
              <HardDrive className="h-3.5 w-3.5" /> Synced Google Drive / OneDrive / Local Folder Path
            </label>
            <input
              type="text"
              placeholder={suggestedDriveDir || defaultBackupDir}
              value={backup.backupFolderPath}
              onChange={(e) => setBackup({ ...backup, backupFolderPath: e.target.value })}
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm font-mono"
            />
            <p className="mt-1 text-[11px] text-stone-500">
              Leave blank to use default folder (<code className="text-stone-700">{defaultBackupDir}</code>), or paste your Google Drive for Desktop folder (e.g., <code className="text-stone-700">G:\My Drive\Taranga Cafe Backups</code>).
            </p>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-stone-600">
                Direct Google Drive Cloud Webhook URL (Optional — Google Apps Script)
              </label>
              <button
                type="button"
                onClick={() => setShowScriptHelp(!showScriptHelp)}
                className="text-xs font-semibold text-[#4A1811] hover:underline"
              >
                {showScriptHelp ? "Hide Setup Guide" : "1-Minute Google Drive Setup"}
              </button>
            </div>
            <input
              type="url"
              placeholder="https://script.google.com/macros/s/.../exec"
              value={backup.driveWebhookUrl}
              onChange={(e) => setBackup({ ...backup, driveWebhookUrl: e.target.value })}
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm font-mono"
            />

            {showScriptHelp && (
              <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-stone-700 space-y-2">
                <p className="font-bold text-stone-900">
                  Connect Google Drive directly without Google Cloud Console:
                </p>
                <ol className="list-decimal pl-4 space-y-1">
                  <li>Open <strong>script.google.com</strong> and click <strong>New Project</strong>.</li>
                  <li>Paste the script below, then click <strong>Deploy → New deployment → Web app</strong>.</li>
                  <li>Set <em>Who has access</em> to <strong>Anyone</strong>, authorize Drive access, and paste the Web App URL above.</li>
                </ol>
                <div className="relative">
                  <pre className="overflow-x-auto rounded-lg bg-[#1E1310] p-3 text-[11px] text-stone-200">
                    {APPS_SCRIPT_SNIPPET}
                  </pre>
                  <button
                    type="button"
                    onClick={copyAppsScript}
                    className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-md bg-white/15 px-2 py-1 text-[11px] font-semibold text-white hover:bg-white/25"
                  >
                    <Copy className="h-3 w-3" /> Copy
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-stone-100">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={backingUp}
                onClick={runBackupNow}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${backingUp ? "animate-spin" : ""}`} />
                {backingUp ? "Backing Up..." : "Backup Now"}
              </button>
              <a
                href="/api/backup?download=db"
                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50"
              >
                <Download className="h-3.5 w-3.5" /> Download .db
              </a>
              <a
                href="/api/backup?download=json"
                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50"
              >
                <Download className="h-3.5 w-3.5" /> Download .json
              </a>
              <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-[#4A1811] bg-white px-3.5 py-2 text-xs font-semibold text-[#4A1811] hover:bg-amber-50">
                Restore .json
                <input
                  type="file"
                  accept=".json"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = async (ev) => {
                      try {
                        const json = JSON.parse(String(ev.target?.result || "{}"));
                        setBackingUp(true);
                        const res = await fetch("/api/backup/restore", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify(json),
                        });
                        const out = await res.json();
                        if (res.ok) {
                          showToast(
                            `Restored: ${out.stats.orders} orders, ${out.stats.menuItems} items, ${out.stats.expenses} expenses`
                          );
                          await loadBackupInfo();
                        } else {
                          showToast(out.error || "Restore failed");
                        }
                      } catch {
                        showToast("Invalid JSON backup file");
                      } finally {
                        setBackingUp(false);
                      }
                    };
                    reader.readAsText(file);
                  }}
                />
              </label>
            </div>

            <button
              type="button"
              onClick={() => setShowQrModal(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-[#4A1811] bg-white px-4 py-2.5 text-sm font-semibold text-[#4A1811] hover:bg-amber-50 mr-auto"
            >
              <QrCode className="h-4 w-4" />
              Table QR Codes ({form.tableCount})
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#4A1811] px-5 py-2 text-sm font-semibold text-white hover:bg-[#3a120d]"
            >
              <Save className="h-4 w-4" />
              Save Backup Schedule
            </button>
          </div>

          {/* Backup History */}
          {backupLogs.length > 0 && (
            <div className="pt-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500 mb-2">
                Recent Backup History
              </h3>
              <div className="overflow-x-auto rounded-xl border border-stone-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-stone-50 text-stone-500 uppercase">
                    <tr>
                      <th className="px-3 py-2">Time</th>
                      <th className="px-3 py-2">Target</th>
                      <th className="px-3 py-2">File</th>
                      <th className="px-3 py-2 text-right">Size</th>
                      <th className="px-3 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {backupLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="px-3 py-2 text-stone-500">{formatDateTimeIN(log.createdAt)}</td>
                        <td className="px-3 py-2 font-semibold">{log.target}</td>
                        <td className="px-3 py-2 font-mono text-[11px]">{log.fileName}</td>
                        <td className="px-3 py-2 text-right">
                          {(log.sizeBytes / 1024).toFixed(1)} KB
                        </td>
                        <td className="px-3 py-2">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              log.status === "SUCCESS"
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-red-100 text-red-800"
                            }`}
                          >
                            {log.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </form>
      </div>

      {/* Table QR Codes Modal */}
      {showQrModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="flex max-h-[90vh] w-full max-w-4xl flex-col rounded-2xl bg-white shadow-2xl overflow-hidden">
            <div className="no-print flex items-center justify-between border-b border-stone-200 px-6 py-4">
              <div>
                <h3 className="text-lg font-bold text-stone-900">Table QR Ordering Links</h3>
                <p className="text-xs text-stone-500">
                  Customers scan these QR codes to order directly from their phone into POS & auto-print KOTs
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                className="rounded-lg px-3 py-1 text-sm font-semibold text-stone-600 hover:bg-stone-100"
              >
                Close
              </button>
            </div>

            <div className="no-print border-b border-stone-200 bg-stone-50 px-6 py-3 flex flex-wrap items-center gap-3">
              <label className="text-xs font-bold text-stone-700">Live Menu Base URL:</label>
              <input
                type="text"
                value={qrBaseUrl}
                onChange={(e) => setQrBaseUrl(e.target.value)}
                placeholder="http://192.168.1.50:3456 or https://menu.tarangacafe.in"
                className="flex-1 min-w-[260px] rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-mono"
              />
              <button
                type="button"
                disabled={exportingPdf}
                onClick={async () => {
                  setExportingPdf(true);
                  try {
                    const allTables = Array.from({ length: form.tableCount }, (_, i) => i + 1);
                    await downloadTableQRsA6Pdf(qrBaseUrl, allTables, "Taranga-All-Tables-A6.pdf");
                    showToast("Downloaded A6 PDF (1 QR per page)");
                  } finally {
                    setExportingPdf(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" />
                {exportingPdf ? "Generating PDF..." : "Download All A6 PDF"}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#4A1811] px-4 py-2 text-xs font-semibold text-white"
              >
                <Printer className="h-3.5 w-3.5" /> Print All QRs
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {Array.from({ length: form.tableCount }, (_, i) => i + 1).map((t) => {
                const cleanBase = qrBaseUrl.trim().replace(/\/order.*$/i, "").replace(/\/+$/, "");
                const url = `${cleanBase}/order?table=${t}`;
                return (
                  <div
                    key={t}
                    className="flex flex-col items-center rounded-2xl border border-[#D4C3A3] bg-[#FAF3E3] p-4 text-center shadow-sm"
                  >
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B4E3D]">
                      {form.cafeName}
                    </span>
                    <span className="text-base font-black text-[#3E140E] mb-2">
                      SCAN FOR MENU
                    </span>
                    <div className="rounded-xl border-2 border-[#3E140E] bg-white p-2">
                      <QRCodeSVG value={url} size={115} />
                    </div>
                    <span className="mt-2 text-sm font-black text-[#3E140E]">
                      TABLE {t}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        downloadTableQRsA6Pdf(qrBaseUrl, [t], `Taranga-Table-${t}-A6.pdf`)
                      }
                      className="no-print mt-2 inline-flex items-center gap-1 rounded-lg border border-[#3E140E]/40 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#3E140E] hover:bg-amber-50"
                    >
                      <Download className="h-3 w-3" /> A6 PDF
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
