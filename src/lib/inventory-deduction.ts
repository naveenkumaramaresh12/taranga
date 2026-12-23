import { Prisma } from "@prisma/client";

interface DeductItem {
  menuItemId: number | null;
  quantity: number;
  itemName: string;
}

export async function deductInventoryForOrder(
  tx: Prisma.TransactionClient,
  items: DeductItem[],
  orderNumber: string
) {
  const deductions = new Map<number, number>();

  for (const item of items) {
    if (!item.menuItemId || item.quantity <= 0) continue;
    const recipes = await tx.recipeIngredient.findMany({
      where: { menuItemId: item.menuItemId },
    });
    for (const r of recipes) {
      const prev = deductions.get(r.inventoryItemId) ?? 0;
      deductions.set(r.inventoryItemId, prev + r.quantityRequired * item.quantity);
    }
  }

  for (const [inventoryItemId, totalUsed] of deductions.entries()) {
    const inv = await tx.inventoryItem.findUnique({ where: { id: inventoryItemId } });
    if (!inv) continue;

    const nextStock = Math.max(0, Number((inv.currentStock - totalUsed).toFixed(3)));
    await tx.inventoryItem.update({
      where: { id: inventoryItemId },
      data: { currentStock: nextStock },
    });

    await tx.stockMovement.create({
      data: {
        inventoryItemId,
        type: "ORDER_DEDUCTION",
        quantity: -Number(totalUsed.toFixed(3)),
        notes: `Auto-deducted for Order ${orderNumber}`,
      },
    });
  }
}
