import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureSchema } from "@/lib/ensure-schema";
import { calculateBillTotals } from "@/lib/format";
import { upsertCustomerFromOrder } from "@/lib/customer-upsert";

async function generateOrderNumber() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const prefix = `TC-${y}${m}${d}`;

  const latest = await prisma.order.findFirst({
    where: { orderNumber: { startsWith: `${prefix}-` } },
    orderBy: { orderNumber: "desc" },
    select: { orderNumber: true },
  });

  const lastSeq = latest ? Number(latest.orderNumber.split("-").pop() || 0) : 0;
  const nextSeq = Number.isFinite(lastSeq) ? lastSeq + 1 : 1;
  return `${prefix}-${String(nextSeq).padStart(3, "0")}`;
}

export async function POST(request: Request) {
  try {
    await ensureSchema();
    const body = await request.json();

    const tableNumber = Number(body.tableNumber);
    const customerName = String(body.customerName ?? "").trim();
    const customerPhone = String(body.customerPhone ?? "").trim();
    const orderNotes = String(body.notes ?? "").trim();
    const rawItems: { menuItemId: number; quantity: number; notes?: string }[] = Array.isArray(
      body.items
    )
      ? body.items
      : [];

    if (!tableNumber || tableNumber < 1) {
      return NextResponse.json({ error: "Please select a valid table number" }, { status: 400 });
    }
    if (!customerName || !customerPhone) {
      return NextResponse.json(
        { error: "Please enter your name and phone number" },
        { status: 400 }
      );
    }
    if (rawItems.length === 0) {
      return NextResponse.json({ error: "Your cart is empty" }, { status: 400 });
    }

    // Load authoritative menu items & category stations
    const menuIds = rawItems.map((it) => Number(it.menuItemId));
    const dbMenuItems = await prisma.menuItem.findMany({
      where: { id: { in: menuIds }, isAvailable: true },
      include: { category: true },
    });
    const menuMap = new Map(dbMenuItems.map((m) => [m.id, m]));

    interface NewBatchItem {
      menuItemId: number;
      itemName: string;
      shortCode: string;
      foodType: string;
      quantity: number;
      unitPrice: number;
      taxPercent: number;
      discountAmount: number;
      lineTotal: number;
      notes: string | null;
      kotStation: string;
    }

    const newBatchItems: NewBatchItem[] = [];
    for (const it of rawItems) {
      const m = menuMap.get(Number(it.menuItemId));
      if (!m) continue;
      const qty = Math.max(1, Number(it.quantity) || 1);
      newBatchItems.push({
        menuItemId: m.id,
        itemName: m.name,
        shortCode: m.shortCode,
        foodType: m.foodType,
        quantity: qty,
        unitPrice: m.price,
        taxPercent: m.taxPercent,
        discountAmount: 0,
        lineTotal: Number((m.price * qty).toFixed(2)),
        notes: it.notes ? String(it.notes).trim() : null,
        kotStation: m.category.kotStation || "KITCHEN",
      });
    }

    if (newBatchItems.length === 0) {
      return NextResponse.json({ error: "Selected items are unavailable" }, { status: 400 });
    }

    const settings = await prisma.cafeSettings.findUnique({ where: { id: 1 } });
    const gstMode = settings?.gstMode === "INCLUSIVE" ? "INCLUSIVE" : "EXCLUSIVE";

    const result = await prisma.$transaction(async (tx) => {
      // Check if an active PARKED Dine-In order already exists for this table
      const existingOrder = await tx.order.findFirst({
        where: {
          orderType: "DINE_IN",
          tableNumber,
          status: "PARKED",
        },
        include: { items: true },
        orderBy: { createdAt: "desc" },
      });

      let savedOrder;
      let nextKotNum = 1;
      let appended = false;

      if (existingOrder) {
        appended = true;
        nextKotNum = (existingOrder.kotCount || 0) + 1;

        // Combine existing items + newly added items for accurate order totals
        const combinedForCalc = [
          ...existingOrder.items.map((it) => ({
            unitPrice: it.unitPrice,
            quantity: it.quantity,
            taxPercent: it.taxPercent,
            discountAmount: it.discountAmount,
          })),
          ...newBatchItems.map((it) => ({
            unitPrice: it.unitPrice,
            quantity: it.quantity,
            taxPercent: it.taxPercent,
            discountAmount: 0,
          })),
        ];

        const calc = calculateBillTotals(
          combinedForCalc,
          existingOrder.discountType as "NONE" | "PERCENT" | "FLAT",
          existingOrder.discountValue,
          gstMode
        );

        // Append new items as OrderItem rows
        await tx.orderItem.createMany({
          data: newBatchItems.map((it) => ({
            orderId: existingOrder.id,
            menuItemId: it.menuItemId,
            itemName: it.itemName,
            shortCode: it.shortCode,
            foodType: it.foodType,
            quantity: it.quantity,
            unitPrice: it.unitPrice,
            taxPercent: it.taxPercent,
            discountAmount: 0,
            lineTotal: it.lineTotal,
            notes: it.notes,
          })),
        });

        const mergedNotes = [existingOrder.notes, orderNotes].filter(Boolean).join(" | ");

        savedOrder = await tx.order.update({
          where: { id: existingOrder.id },
          data: {
            customerName: customerName || existingOrder.customerName,
            customerPhone: customerPhone || existingOrder.customerPhone,
            kotCount: nextKotNum,
            subtotal: calc.subtotal,
            discountAmount: calc.totalDiscount,
            cgstAmount: calc.cgstAmount,
            sgstAmount: calc.sgstAmount,
            roundOff: calc.roundOff,
            grandTotal: calc.grandTotal,
            notes: mergedNotes || null,
          },
          include: { items: true },
        });
      } else {
        const orderNumber = await generateOrderNumber();
        const calc = calculateBillTotals(
          newBatchItems.map((it) => ({
            unitPrice: it.unitPrice,
            quantity: it.quantity,
            taxPercent: it.taxPercent,
            discountAmount: 0,
          })),
          "NONE",
          0,
          gstMode
        );

        savedOrder = await tx.order.create({
          data: {
            orderNumber,
            orderType: "DINE_IN",
            tableNumber,
            customerName,
            customerPhone,
            status: "PARKED",
            kotCount: 1,
            subtotal: calc.subtotal,
            discountType: "NONE",
            discountValue: 0,
            discountAmount: calc.totalDiscount,
            cgstAmount: calc.cgstAmount,
            sgstAmount: calc.sgstAmount,
            roundOff: calc.roundOff,
            grandTotal: calc.grandTotal,
            notes: orderNotes || null,
            items: {
              create: newBatchItems.map((it) => ({
                menuItemId: it.menuItemId,
                itemName: it.itemName,
                shortCode: it.shortCode,
                foodType: it.foodType,
                quantity: it.quantity,
                unitPrice: it.unitPrice,
                taxPercent: it.taxPercent,
                discountAmount: 0,
                lineTotal: it.lineTotal,
                notes: it.notes,
              })),
            },
          },
          include: { items: true },
        });
      }

      await upsertCustomerFromOrder(tx, customerName, customerPhone, 0, false);

      // Enqueue KOT auto-print job on POS machine (only newly placed items!)
      await tx.kotPrintJob.create({
        data: {
          orderId: savedOrder.id,
          orderNumber: savedOrder.orderNumber,
          tableNumber,
          orderType: "DINE_IN",
          kotNumber: nextKotNum,
          itemsJson: JSON.stringify(
            newBatchItems.map((it) => ({
              itemName: it.itemName,
              shortCode: it.shortCode,
              quantity: it.quantity,
              notes: it.notes,
              kotStation: it.kotStation,
            }))
          ),
          orderNotes: orderNotes || null,
          printed: false,
        },
      });

      return { order: savedOrder, appended, kotNumber: nextKotNum };
    }, { maxWait: 10000, timeout: 30000 });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    console.error("POST /api/qr-order error:", error);
    return NextResponse.json({ error: "Failed to place order" }, { status: 500 });
  }
}
