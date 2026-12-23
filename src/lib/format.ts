export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: safe % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function formatINRStrict(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function formatDateIN(dateInput: Date | string): string {
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return "";
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

export function formatDateTimeIN(dateInput: Date | string): string {
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return "";
  const datePart = formatDateIN(d);
  const timePart = d.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
  return `${datePart} ${timePart}`;
}

export interface BillCalcItem {
  unitPrice: number;
  quantity: number;
  taxPercent: number;
  discountAmount?: number; // per-line discount in INR
}

export interface BillCalculation {
  subtotal: number;
  itemDiscountTotal: number;
  billDiscountAmount: number;
  totalDiscount: number;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  rawTotal: number;
  roundOff: number;
  grandTotal: number;
}

export function calculateBillTotals(
  items: BillCalcItem[],
  discountType: "NONE" | "PERCENT" | "FLAT" = "NONE",
  discountValue: number = 0,
  gstMode: "EXCLUSIVE" | "INCLUSIVE" = "EXCLUSIVE"
): BillCalculation {
  let subtotal = 0;
  let itemDiscountTotal = 0;

  for (const item of items) {
    const gross = item.unitPrice * item.quantity;
    const itemDisc = Math.min(gross, Math.max(0, item.discountAmount ?? 0));
    subtotal += gross;
    itemDiscountTotal += itemDisc;
  }

  const afterItemDisc = Math.max(0, subtotal - itemDiscountTotal);
  let billDiscountAmount = 0;
  if (discountType === "PERCENT") {
    const pct = Math.min(100, Math.max(0, discountValue));
    billDiscountAmount = (afterItemDisc * pct) / 100;
  } else if (discountType === "FLAT") {
    billDiscountAmount = Math.min(afterItemDisc, Math.max(0, discountValue));
  }

  const totalDiscount = Number((itemDiscountTotal + billDiscountAmount).toFixed(2));
  const netAfterDiscount = Math.max(0, subtotal - totalDiscount);

  let totalTax = 0;
  let taxableAmount = netAfterDiscount;
  const billDiscRatio = afterItemDisc > 0 ? billDiscountAmount / afterItemDisc : 0;

  if (gstMode === "INCLUSIVE") {
    let baseSum = 0;
    for (const item of items) {
      const gross = item.unitPrice * item.quantity;
      const itemDisc = Math.min(gross, Math.max(0, item.discountAmount ?? 0));
      const itemNet = (gross - itemDisc) * (1 - billDiscRatio);
      const base = itemNet / (1 + item.taxPercent / 100);
      baseSum += base;
      totalTax += itemNet - base;
    }
    taxableAmount = baseSum;
  } else {
    for (const item of items) {
      const gross = item.unitPrice * item.quantity;
      const itemDisc = Math.min(gross, Math.max(0, item.discountAmount ?? 0));
      const itemNet = (gross - itemDisc) * (1 - billDiscRatio);
      totalTax += (itemNet * item.taxPercent) / 100;
    }
  }

  const cgstAmount = Number((totalTax / 2).toFixed(2));
  const sgstAmount = Number((totalTax / 2).toFixed(2));
  const rawTotal = gstMode === "INCLUSIVE" ? netAfterDiscount : taxableAmount + cgstAmount + sgstAmount;
  const grandTotal = Math.round(rawTotal);
  const roundOff = Number((grandTotal - rawTotal).toFixed(2));

  return {
    subtotal: Number(subtotal.toFixed(2)),
    itemDiscountTotal: Number(itemDiscountTotal.toFixed(2)),
    billDiscountAmount: Number(billDiscountAmount.toFixed(2)),
    totalDiscount,
    taxableAmount: Number(taxableAmount.toFixed(2)),
    cgstAmount,
    sgstAmount,
    rawTotal: Number(rawTotal.toFixed(2)),
    roundOff,
    grandTotal,
  };
}
