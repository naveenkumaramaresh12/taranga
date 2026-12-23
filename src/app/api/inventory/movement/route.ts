import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const inventoryItemId = Number(body.inventoryItemId);
    const type = String(body.type ?? "STOCK_IN").toUpperCase(); // STOCK_IN | WASTAGE | ADJUSTMENT
    const rawQty = Number(body.quantity);

    if (!inventoryItemId || Number.isNaN(rawQty) || rawQty <= 0) {
      return NextResponse.json({ error: "Valid item and positive quantity are required" }, { status: 400 });
    }

    const signedQty = type === "STOCK_IN" ? rawQty : -rawQty;
    const totalCost = body.totalCost ? Number(body.totalCost) : null;
    const supplierName = body.supplierName ? String(body.supplierName).trim() : null;
    const invoiceRef = body.invoiceRef ? String(body.invoiceRef).trim() : null;
    const notes = body.notes ? String(body.notes).trim() : null;
    const autoLogExpense = Boolean(body.autoLogExpense);
    const expensePaymentMode = String(body.expensePaymentMode ?? "CASH").toUpperCase();

    const result = await prisma.$transaction(async (tx) => {
      const item = await tx.inventoryItem.findUnique({ where: { id: inventoryItemId } });
      if (!item) {
        throw new Error("Inventory item not found");
      }

      const nextStock = Math.max(0, Number((item.currentStock + signedQty).toFixed(3)));

      const updatedItem = await tx.inventoryItem.update({
        where: { id: inventoryItemId },
        data: {
          currentStock: nextStock,
          ...(type === "STOCK_IN" && totalCost && rawQty > 0
            ? { costPerUnit: Number((totalCost / rawQty).toFixed(2)) }
            : {}),
        },
      });

      const movement = await tx.stockMovement.create({
        data: {
          inventoryItemId,
          type,
          quantity: signedQty,
          supplierName,
          invoiceRef,
          totalCost,
          notes,
        },
      });

      if (type === "STOCK_IN" && autoLogExpense && totalCost && totalCost > 0) {
        await tx.expense.create({
          data: {
            date: new Date(),
            category: "Raw Materials",
            description: `Stock In: ${item.name} (${rawQty} ${item.unit})${invoiceRef ? ` - Ref ${invoiceRef}` : ""}`,
            amount: totalCost,
            paymentMode: expensePaymentMode === "UPI" || expensePaymentMode === "BANK" ? expensePaymentMode : "CASH",
            paidTo: supplierName || "Supplier",
          },
        });
      }

      return { updatedItem, movement };
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    console.error("POST /api/inventory/movement error:", error);
    return NextResponse.json({ error: "Failed to record stock movement" }, { status: 400 });
  }
}
