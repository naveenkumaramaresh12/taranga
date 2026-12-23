import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { calculateBillTotals } from "@/lib/format";
import { deductInventoryForOrder } from "@/lib/inventory-deduction";
import { upsertCustomerFromOrder } from "@/lib/customer-upsert";
import { ensureSchema } from "@/lib/ensure-schema";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSchema();
    const { id } = await context.params;
    const order = await prisma.order.findUnique({
      where: { id: Number(id) },
      include: { items: true },
    });
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    return NextResponse.json(order);
  } catch (error) {
    console.error("GET /api/orders/[id] error:", error);
    return NextResponse.json({ error: "Failed to load order" }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSchema();
    const { id } = await context.params;
    const orderId = Number(id);
    const body = await request.json();

    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.order.findUnique({
        where: { id: orderId },
        include: { items: true },
      });
      if (!existing) {
        throw new Error("Order not found");
      }

      if (body.status === "CANCELLED") {
        return tx.order.update({
          where: { id: orderId },
          data: { status: "CANCELLED" },
          include: { items: true },
        });
      }

      const rawItems = Array.isArray(body.items) ? body.items : null;
      const nextStatus = body.status === "COMPLETED" ? "COMPLETED" : existing.status;

      let calc = {
        subtotal: existing.subtotal,
        totalDiscount: existing.discountAmount,
        cgstAmount: existing.cgstAmount,
        sgstAmount: existing.sgstAmount,
        roundOff: existing.roundOff,
        grandTotal: existing.grandTotal,
      };
      const discountType =
        body.discountType === "PERCENT" || body.discountType === "FLAT"
          ? body.discountType
          : body.discountType === "NONE"
          ? "NONE"
          : existing.discountType;
      const discountValue =
        body.discountValue !== undefined ? Number(body.discountValue) : existing.discountValue;

      if (rawItems && rawItems.length > 0) {
        const settings = await tx.cafeSettings.findUnique({ where: { id: 1 } });
        const gstMode = settings?.gstMode === "INCLUSIVE" ? "INCLUSIVE" : "EXCLUSIVE";
        calc = calculateBillTotals(
          rawItems.map((it: { unitPrice: number; quantity: number; taxPercent: number; discountAmount?: number }) => ({
            unitPrice: Number(it.unitPrice),
            quantity: Number(it.quantity),
            taxPercent: Number(it.taxPercent ?? 5),
            discountAmount: Number(it.discountAmount ?? 0),
          })),
          discountType as "NONE" | "PERCENT" | "FLAT",
          discountValue,
          gstMode
        );

        await tx.orderItem.deleteMany({ where: { orderId } });
        await tx.orderItem.createMany({
          data: rawItems.map(
            (it: {
              menuItemId?: number | null;
              itemName: string;
              shortCode: string;
              foodType?: string;
              quantity: number;
              unitPrice: number;
              taxPercent?: number;
              discountAmount?: number;
              notes?: string;
            }) => {
              const qty = Number(it.quantity);
              const price = Number(it.unitPrice);
              const disc = Number(it.discountAmount ?? 0);
              return {
                orderId,
                menuItemId: it.menuItemId ? Number(it.menuItemId) : null,
                itemName: String(it.itemName),
                shortCode: String(it.shortCode),
                foodType: it.foodType === "NON_VEG" ? "NON_VEG" : "VEG",
                quantity: qty,
                unitPrice: price,
                taxPercent: Number(it.taxPercent ?? 5),
                discountAmount: disc,
                lineTotal: Number(Math.max(0, price * qty - disc).toFixed(2)),
                notes: it.notes ? String(it.notes) : null,
              };
            }
          ),
        });
      }

      const order = await tx.order.update({
        where: { id: orderId },
        data: {
          ...(body.orderType !== undefined ? { orderType: body.orderType } : {}),
          ...(body.tableNumber !== undefined ? { tableNumber: body.tableNumber ? Number(body.tableNumber) : null } : {}),
          ...(body.customerName !== undefined ? { customerName: body.customerName || null } : {}),
          ...(body.customerPhone !== undefined ? { customerPhone: body.customerPhone || null } : {}),
          ...(body.kotCount !== undefined ? { kotCount: Number(body.kotCount) } : {}),
          status: nextStatus,
          subtotal: calc.subtotal,
          discountType,
          discountValue,
          discountAmount: calc.totalDiscount,
          cgstAmount: calc.cgstAmount,
          sgstAmount: calc.sgstAmount,
          roundOff: calc.roundOff,
          grandTotal: calc.grandTotal,
          ...(body.paymentMode !== undefined ? { paymentMode: body.paymentMode } : {}),
          ...(body.cashAmount !== undefined ? { cashAmount: Number(body.cashAmount) } : {}),
          ...(body.upiAmount !== undefined ? { upiAmount: Number(body.upiAmount) } : {}),
          ...(body.cardAmount !== undefined ? { cardAmount: Number(body.cardAmount) } : {}),
          ...(body.cashTendered !== undefined ? { cashTendered: Number(body.cashTendered) } : {}),
          ...(body.changeReturned !== undefined ? { changeReturned: Number(body.changeReturned) } : {}),
          ...(body.notes !== undefined ? { notes: body.notes } : {}),
        },
        include: { items: true },
      });

      if (existing.status !== "COMPLETED" && nextStatus === "COMPLETED") {
        await deductInventoryForOrder(tx, order.items, order.orderNumber);
        await upsertCustomerFromOrder(
          tx,
          order.customerName,
          order.customerPhone,
          order.grandTotal,
          true
        );
      } else if (order.customerPhone) {
        await upsertCustomerFromOrder(
          tx,
          order.customerName,
          order.customerPhone,
          order.grandTotal,
          false
        );
      }

      return order;
    }, { maxWait: 10000, timeout: 30000 });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("PATCH /api/orders/[id] error:", error);
    return NextResponse.json({ error: "Failed to update order" }, { status: 400 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSchema();
    const { id } = await context.params;
    await prisma.order.delete({ where: { id: Number(id) } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/orders/[id] error:", error);
    return NextResponse.json({ error: "Failed to delete order" }, { status: 400 });
  }
}
