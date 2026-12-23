"use client";

import React, { useEffect, useRef } from "react";
import { Printer, X } from "lucide-react";
import { formatDateTimeIN, formatINRStrict } from "@/lib/format";
import { isSilentPrintEnabled, triggerThermalPrint } from "@/lib/print-receipt";

export interface ReceiptItem {
  itemName: string;
  shortCode: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  notes?: string | null;
  kotStation?: string;
}

export interface ReceiptOrderData {
  id?: number;
  orderNumber: string;
  orderType: string;
  tableNumber?: number | null;
  customerName?: string | null;
  customerPhone?: string | null;
  createdAt: string | Date;
  kotCount?: number;
  subtotal: number;
  discountAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  roundOff: number;
  grandTotal: number;
  paymentMode?: string | null;
  cashAmount?: number;
  upiAmount?: number;
  cardAmount?: number;
  cashTendered?: number;
  changeReturned?: number;
  notes?: string | null;
  items: ReceiptItem[];
}

export interface CafeProfile {
  cafeName: string;
  tagline: string;
  address: string;
  phone: string;
  gstin: string;
  fssai: string;
  upiId: string;
  receiptFooter: string;
  receiptWidth: string;
  gstMode?: "EXCLUSIVE" | "INCLUSIVE";
}

export function KotPrintModal({
  open,
  onClose,
  order,
  receiptWidth = "80mm",
}: {
  open: boolean;
  onClose: () => void;
  order: ReceiptOrderData | null;
  receiptWidth?: string;
}) {
  const printedOrderRef = useRef<string | null>(null);

  useEffect(() => {
    if (!open || !order) {
      printedOrderRef.current = null;
      return;
    }
    const key = `${order.orderNumber}-${order.kotCount || 1}`;
    if (
      printedOrderRef.current !== key &&
      typeof window !== "undefined" &&
      window.tarangaElectron?.isElectron &&
      isSilentPrintEnabled()
    ) {
      printedOrderRef.current = key;
      const t = setTimeout(() => {
        triggerThermalPrint();
      }, 250);
      return () => clearTimeout(t);
    }
  }, [open, order]);

  if (!open || !order) return null;

  // Group items by KOT station (BEVERAGE vs KITCHEN)
  const beverageItems = order.items.filter((i) => i.kotStation === "BEVERAGE");
  const kitchenItems = order.items.filter((i) => i.kotStation !== "BEVERAGE");

  const slips: { title: string; items: ReceiptItem[] }[] = [];
  if (beverageItems.length > 0 && kitchenItems.length > 0) {
    slips.push({ title: "BEVERAGE / BAR KOT", items: beverageItems });
    slips.push({ title: "KITCHEN / FOOD KOT", items: kitchenItems });
  } else if (beverageItems.length > 0) {
    slips.push({ title: "BEVERAGE / BAR KOT", items: beverageItems });
  } else {
    slips.push({ title: "KITCHEN KOT", items: kitchenItems });
  }

  return (
    <div className="thermal-print-modal-root fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="thermal-print-modal-card flex max-h-[90vh] w-full max-w-md flex-col rounded-2xl bg-white shadow-2xl overflow-hidden">
        <div className="no-print flex items-center justify-between border-b border-stone-200 px-5 py-3.5">
          <h3 className="text-base font-bold text-stone-900">
            Kitchen Order Ticket ({slips.length} {slips.length > 1 ? "KOTs Split" : "KOT"})
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="thermal-print-scroll overflow-y-auto bg-stone-100 p-5 flex flex-col items-center gap-4">
          <div className="thermal-print-stack flex flex-col items-center gap-4">
            {slips.map((slip, sIdx) => (
              <div
                key={slip.title}
                className={`thermal-print-area bg-white p-3 text-black shadow-sm border border-stone-200 font-mono text-xs tabular-nums ${
                  receiptWidth === "58mm" ? "width-58mm w-[52mm]" : "w-[76mm]"
                } ${sIdx < slips.length - 1 ? "thermal-page-break" : ""}`}
              >
                <div className="text-center border-b-2 border-dashed border-black pb-2 mb-2">
                  <div className="text-sm font-black tracking-wider">*** {slip.title} ***</div>
                  <div className="font-black text-lg mt-0.5">
                    {order.orderType === "DINE_IN"
                      ? `TABLE ${order.tableNumber ?? "-"}`
                      : order.orderType}
                  </div>
                </div>

                <div className="flex justify-between text-[11px] font-bold mb-0.5">
                  <span>Order: {order.orderNumber}</span>
                  <span>KOT #{order.kotCount || 1}</span>
                </div>
                <div className="text-[11px] border-b border-dashed border-black pb-2 mb-2">
                  Time: {formatDateTimeIN(order.createdAt)}
                </div>

                <table className="w-full table-fixed border-collapse border-b-2 border-dashed border-black mb-2">
                  <colgroup>
                    <col className="w-[78%]" />
                    <col className="w-[22%]" />
                  </colgroup>
                  <thead>
                    <tr className="border-b border-black text-[11px] font-black">
                      <th className="py-1 text-left">ITEM</th>
                      <th className="py-1 text-right">QTY</th>
                    </tr>
                  </thead>
                  <tbody>
                    {slip.items.map((it, idx) => (
                      <tr key={idx} className="border-b border-dotted border-stone-400 last:border-0">
                        <td className="py-1.5 pr-2 align-top">
                          <div className="text-[15px] font-black leading-tight uppercase break-words">
                            {it.itemName}
                          </div>
                          {it.notes && (
                            <div className="text-[11px] font-bold italic mt-0.5">
                              &gt; Note: {it.notes}
                            </div>
                          )}
                        </td>
                        <td className="py-1.5 text-right align-top text-base font-black">
                          x{it.quantity}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="text-center text-xs font-black">
                  Station Items: {slip.items.reduce((s, i) => s + i.quantity, 0)}
                </div>
                {order.notes && (
                  <div className="mt-2 border-t border-dashed border-black pt-1.5 text-xs font-black">
                    CHEF NOTE: {order.notes}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="no-print flex items-center justify-end gap-2 border-t border-stone-200 px-5 py-3.5 bg-white">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => triggerThermalPrint()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#4A1811] px-4 py-2 text-sm font-semibold text-white hover:bg-[#3a120d]"
          >
            <Printer className="h-4 w-4" />
            Print KOT
          </button>
        </div>
      </div>
    </div>
  );
}

export function BillPrintModal({
  open,
  onClose,
  order,
  profile,
}: {
  open: boolean;
  onClose: () => void;
  order: ReceiptOrderData | null;
  profile: CafeProfile;
}) {
  const printedBillRef = useRef<string | null>(null);

  useEffect(() => {
    if (!open || !order) {
      printedBillRef.current = null;
      return;
    }
    if (
      printedBillRef.current !== order.orderNumber &&
      typeof window !== "undefined" &&
      window.tarangaElectron?.isElectron &&
      isSilentPrintEnabled()
    ) {
      printedBillRef.current = order.orderNumber;
      const t = setTimeout(() => {
        triggerThermalPrint();
      }, 250);
      return () => clearTimeout(t);
    }
  }, [open, order]);

  if (!open || !order) return null;

  return (
    <div className="thermal-print-modal-root fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="thermal-print-modal-card flex max-h-[90vh] w-full max-w-md flex-col rounded-2xl bg-white shadow-2xl overflow-hidden">
        <div className="no-print flex items-center justify-between border-b border-stone-200 px-5 py-3.5">
          <h3 className="text-base font-bold text-stone-900">Tax Invoice ({profile.receiptWidth})</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="thermal-print-scroll overflow-y-auto bg-stone-100 p-5 flex justify-center">
          <div className="thermal-print-stack">
          <div
            className={`thermal-print-area bg-white p-3 text-black shadow-sm border border-stone-200 font-mono text-[11px] leading-snug tabular-nums ${
              profile.receiptWidth === "58mm" ? "width-58mm w-[52mm]" : "w-[76mm]"
            }`}
          >
            <div className="text-center border-b border-dashed border-black pb-2 mb-2">
              <div className="text-base font-black uppercase tracking-wide">{profile.cafeName}</div>
              {profile.tagline && <div className="text-[10px] font-bold">{profile.tagline}</div>}
              {profile.address && <div className="text-[10px] mt-1">{profile.address}</div>}
              {profile.phone && <div className="text-[10px]">Ph: {profile.phone}</div>}
              {profile.gstin && <div className="text-[10px] font-bold">GSTIN: {profile.gstin}</div>}
              {profile.fssai && <div className="text-[10px]">FSSAI: {profile.fssai}</div>}
            </div>

            <div className="border-b border-dashed border-black pb-2 mb-2 space-y-0.5 text-[10px]">
              <div className="flex justify-between font-bold">
                <span>Bill: {order.orderNumber}</span>
                <span>
                  {order.orderType === "DINE_IN"
                    ? `Table ${order.tableNumber ?? "-"}`
                    : order.orderType}
                </span>
              </div>
              <div>Date: {formatDateTimeIN(order.createdAt)}</div>
              {order.customerName && <div>Cust: {order.customerName}</div>}
            </div>

            <table className="w-full table-fixed border-collapse border-b border-dashed border-black mb-2">
              <colgroup>
                <col className="w-[46%]" />
                <col className="w-[12%]" />
                <col className="w-[18%]" />
                <col className="w-[24%]" />
              </colgroup>
              <thead>
                <tr className="border-b border-black text-[10px] font-black">
                  <th className="py-1 text-left">ITEM</th>
                  <th className="py-1 text-right">QTY</th>
                  <th className="py-1 text-right">RATE</th>
                  <th className="py-1 text-right">AMT</th>
                </tr>
              </thead>
              <tbody>
                {order.items.map((it, idx) => (
                  <tr key={idx} className="border-b border-dotted border-stone-300 last:border-0">
                    <td className="py-1 pr-1 align-top text-[13px] font-black leading-tight break-words">
                      {it.itemName}
                    </td>
                    <td className="py-1 text-right align-top text-[11px] font-bold">
                      {it.quantity}
                    </td>
                    <td className="py-1 text-right align-top text-[11px]">
                      {it.unitPrice.toFixed(0)}
                    </td>
                    <td className="py-1 text-right align-top text-[11px] font-bold">
                      {it.lineTotal.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="space-y-0.5 text-[11px] border-b border-dashed border-black pb-2 mb-2">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{formatINRStrict(order.subtotal)}</span>
              </div>
              {order.discountAmount > 0 && (
                <div className="flex justify-between font-bold">
                  <span>Discount</span>
                  <span>-{formatINRStrict(order.discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>CGST (2.5%)</span>
                <span>{formatINRStrict(order.cgstAmount)}</span>
              </div>
              <div className="flex justify-between">
                <span>SGST (2.5%)</span>
                <span>{formatINRStrict(order.sgstAmount)}</span>
              </div>
              {order.roundOff !== 0 && (
                <div className="flex justify-between">
                  <span>Round Off</span>
                  <span>{order.roundOff > 0 ? `+${order.roundOff.toFixed(2)}` : order.roundOff.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between font-black text-sm border-t border-black pt-1 mt-1">
                <span>GRAND TOTAL</span>
                <span>{formatINRStrict(order.grandTotal)}</span>
              </div>
            </div>

            <div className="text-[10px] border-b border-dashed border-black pb-2 mb-2 space-y-0.5">
              <div className="flex justify-between">
                <span>Payment Mode:</span>
                <span className="font-bold">{order.paymentMode || "CASH"}</span>
              </div>
              {order.paymentMode === "CASH" && (order.cashTendered ?? 0) > 0 && (
                <>
                  <div className="flex justify-between">
                    <span>Cash Tendered:</span>
                    <span>{formatINRStrict(order.cashTendered ?? 0)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Change Returned:</span>
                    <span>{formatINRStrict(order.changeReturned ?? 0)}</span>
                  </div>
                </>
              )}
              {order.paymentMode === "SPLIT" && (
                <div className="text-[10px]">
                  Cash: {formatINRStrict(order.cashAmount ?? 0)} | UPI:{" "}
                  {formatINRStrict(order.upiAmount ?? 0)} | Card:{" "}
                  {formatINRStrict(order.cardAmount ?? 0)}
                </div>
              )}
            </div>

            <div className="text-center text-[10px] pt-1">
              <div>{profile.receiptFooter}</div>
              <div className="mt-1 font-bold">** Powered by Taranga Cafe POS **</div>
            </div>
          </div>
          </div>
        </div>

        <div className="no-print flex items-center justify-end gap-2 border-t border-stone-200 px-5 py-3.5 bg-white">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50"
          >
            Done
          </button>
          <button
            type="button"
            onClick={() => triggerThermalPrint()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#4A1811] px-4 py-2 text-sm font-semibold text-white hover:bg-[#3a120d]"
          >
            <Printer className="h-4 w-4" />
            Print Receipt
          </button>
        </div>
      </div>
    </div>
  );
}
