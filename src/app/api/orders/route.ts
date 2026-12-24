import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { calculateBillTotals } from "@/lib/format";
import { deductInventoryForOrder } from "@/lib/inventory-deduction";
import { upsertCustomerFromOrder } from "@/lib/customer-upsert";
import { ensureSchema } from "@/lib/ensure-schema";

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

export async function GET(request: Request) {
  try {
    await ensureSchema();
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const limit = Number(searchParams.get("limit") ?? 50);

    const orders = await prisma.order.findMany({
      where: status ? { status } : undefined,
      orderBy: { createdAt: "desc" },
      take: Math.min(200, Math.max(1, limit)),
      include: {
        items: true,
      },
    });
    return NextResponse.json(orders, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (error) {
    console.error("GET /api/orders error:", error);
    return NextResponse.json({ error: "Failed to load orders" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await ensureSchema();
    const body = await request.json();
    const rawItems = Array.isArray(body.items) ? body.items : [];
    if (rawItems.length === 0) {
      return NextResponse.json({ error: "Order must have at least one item" }, { status: 400 });
    }

    const status = body.status === "PARKED" ? "PARKED" : "COMPLETED";
    const discountType =
      body.discountType === "PERCENT" || body.discountType === "FLAT" ? body.discountType : "NONE";
    const discountValue = Number(body.discountValue ?? 0);

    const settings = await prisma.cafeSettings.findUnique({ where: { id: 1 } });
    const gstMode = settings?.gstMode === "INCLUSIVE" ? "INCLUSIVE" : "EXCLUSIVE";

    const calc = calculateBillTotals(
      rawItems.map((it: { unitPrice: number; quantity: number; taxPercent: number; discountAmount?: number }) => ({
        unitPrice: Number(it.unitPrice),
        quantity: Number(it.quantity),
        taxPercent: Number(it.taxPercent ?? 5),
        discountAmount: Number(it.discountAmount ?? 0),
      })),
      discountType,
      discountValue,
      gstMode
    );

    const orderNumber = await generateOrderNumber();

    const created = await prisma.$transaction(async (tx) => {
      const orderType =
        body.orderType === "TAKEAWAY" || body.orderType === "DELIVERY"
          ? body.orderType
          : "DINE_IN";
      const tableNum =
        orderType === "DINE_IN" && body.tableNumber ? Number(body.tableNumber) : null;

      // If parking a Dine-In order and this table already has an active PARKED bill, merge into it
      if (status === "PARKED" && orderType === "DINE_IN" && tableNum) {
        const existingParked = await tx.order.findFirst({
          where: {
            orderType: "DINE_IN",
            tableNumber: tableNum,
            status: "PARKED",
          },
          include: { items: true },
          orderBy: { createdAt: "desc" },
        });

        if (existingParked) {
          for (const it of rawItems as {
            menuItemId?: number | null;
            itemName: string;
            shortCode: string;
            foodType?: string;
            quantity: number;
            unitPrice: number;
            taxPercent?: number;
            discountAmount?: number;
            notes?: string;
          }[]) {
            const qty = Number(it.quantity);
            const price = Number(it.unitPrice);
            const disc = Number(it.discountAmount ?? 0);
            const itemNote = it.notes ? String(it.notes).trim() : null;

            const match = existingParked.items.find(
              (ex) =>
                ex.menuItemId === (it.menuItemId ? Number(it.menuItemId) : null) &&
                (ex.notes || null) === itemNote
            );

            if (match) {
              const newQty = match.quantity + qty;
              const newDisc = match.discountAmount + disc;
              await tx.orderItem.update({
                where: { id: match.id },
                data: {
                  quantity: newQty,
                  discountAmount: newDisc,
                  lineTotal: Number(Math.max(0, price * newQty - newDisc).toFixed(2)),
                },
              });
              match.quantity = newQty;
              match.discountAmount = newDisc;
            } else {
              const newItem = await tx.orderItem.create({
                data: {
                  orderId: existingParked.id,
                  menuItemId: it.menuItemId ? Number(it.menuItemId) : null,
                  itemName: String(it.itemName),
                  shortCode: String(it.shortCode),
                  foodType: it.foodType === "NON_VEG" ? "NON_VEG" : "VEG",
                  quantity: qty,
                  unitPrice: price,
                  taxPercent: Number(it.taxPercent ?? 5),
                  discountAmount: disc,
                  lineTotal: Number(Math.max(0, price * qty - disc).toFixed(2)),
                  notes: itemNote,
                },
              });
              existingParked.items.push(newItem);
            }
          }

          const mergedCalc = calculateBillTotals(
            existingParked.items.map((it) => ({
              unitPrice: it.unitPrice,
              quantity: it.quantity,
              taxPercent: it.taxPercent,
              discountAmount: it.discountAmount,
            })),
            discountType !== "NONE"
              ? discountType
              : (existingParked.discountType as "NONE" | "PERCENT" | "FLAT"),
            discountType !== "NONE" ? discountValue : existingParked.discountValue,
            gstMode
          );

          const mergedNotes = [existingParked.notes, body.notes ? String(body.notes) : null]
            .filter(Boolean)
            .join(" | ");

          const updatedParked = await tx.order.update({
            where: { id: existingParked.id },
            data: {
              customerName: body.customerName
                ? String(body.customerName).trim()
                : existingParked.customerName,
              customerPhone: body.customerPhone
                ? String(body.customerPhone).trim()
                : existingParked.customerPhone,
              kotCount: existingParked.kotCount + Number(body.kotCount ?? 0),
              subtotal: mergedCalc.subtotal,
              discountType:
                discountType !== "NONE" ? discountType : existingParked.discountType,
              discountValue:
                discountType !== "NONE" ? discountValue : existingParked.discountValue,
              discountAmount: mergedCalc.totalDiscount,
              cgstAmount: mergedCalc.cgstAmount,
              sgstAmount: mergedCalc.sgstAmount,
              roundOff: mergedCalc.roundOff,
              grandTotal: mergedCalc.grandTotal,
              notes: mergedNotes || null,
            },
            include: { items: true },
          });

          await upsertCustomerFromOrder(
            tx,
            updatedParked.customerName,
            updatedParked.customerPhone,
            updatedParked.grandTotal,
            false
          );

          return updatedParked;
        }
      }

      const order = await tx.order.create({
        data: {
          orderNumber,
          orderType,
          tableNumber: tableNum,
          customerName: body.customerName ? String(body.customerName).trim() : null,
          customerPhone: body.customerPhone ? String(body.customerPhone).trim() : null,
          status,
          kotCount: Number(body.kotCount ?? 0),
          subtotal: calc.subtotal,
          discountType,
          discountValue,
          discountAmount: calc.totalDiscount,
          cgstAmount: calc.cgstAmount,
          sgstAmount: calc.sgstAmount,
          roundOff: calc.roundOff,
          grandTotal: calc.grandTotal,
          paymentMode: status === "COMPLETED" ? String(body.paymentMode ?? "CASH") : null,
          cashAmount: Number(body.cashAmount ?? 0),
          upiAmount: Number(body.upiAmount ?? 0),
          cardAmount: Number(body.cardAmount ?? 0),
          cashTendered: Number(body.cashTendered ?? 0),
          changeReturned: Number(body.changeReturned ?? 0),
          notes: body.notes ? String(body.notes) : null,
          items: {
            create: rawItems.map(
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
          },
        },
        include: { items: true },
      });

      if (status === "COMPLETED") {
        await deductInventoryForOrder(tx, order.items, order.orderNumber);
      }

      await upsertCustomerFromOrder(
        tx,
        order.customerName,
        order.customerPhone,
        order.grandTotal,
        status === "COMPLETED"
      );

      return order;
    }, { maxWait: 10000, timeout: 30000 });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error("POST /api/orders error:", error);
    return NextResponse.json({ error: "Failed to save order" }, { status: 500 });
  }
}
