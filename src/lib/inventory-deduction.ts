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
  const menuItemIds = Array.from(
    new Set(
      items
        .filter((item) => item.menuItemId && item.quantity > 0)
        .map((item) => item.menuItemId as number)
    )
  );
  if (menuItemIds.length === 0) return;

  const recipes = await tx.recipeIngredient.findMany({
    where: { menuItemId: { in: menuItemIds } },
  });
  if (recipes.length === 0) return;

  const recipesByMenu = new Map<number, typeof recipes>();
  for (const r of recipes) {
    const list = recipesByMenu.get(r.menuItemId) ?? [];
    list.push(r);
    recipesByMenu.set(r.menuItemId, list);
  }

  const deductions = new Map<number, number>();
  for (const item of items) {
    if (!item.menuItemId || item.quantity <= 0) continue;
    const itemRecipes = recipesByMenu.get(item.menuItemId) ?? [];
    for (const r of itemRecipes) {
      const prev = deductions.get(r.inventoryItemId) ?? 0;
      deductions.set(r.inventoryItemId, prev + r.quantityRequired * item.quantity);
    }
  }
  if (deductions.size === 0) return;

  const invItems = await tx.inventoryItem.findMany({
    where: { id: { in: Array.from(deductions.keys()) } },
  });
  const invMap = new Map(invItems.map((inv) => [inv.id, inv]));

  const movementRows: {
    inventoryItemId: number;
    type: string;
    quantity: number;
    notes: string;
  }[] = [];

  for (const [inventoryItemId, totalUsed] of deductions.entries()) {
    const inv = invMap.get(inventoryItemId);
    if (!inv) continue;

    const nextStock = Math.max(0, Number((inv.currentStock - totalUsed).toFixed(3)));
    await tx.inventoryItem.update({
      where: { id: inventoryItemId },
      data: { currentStock: nextStock },
    });

    movementRows.push({
      inventoryItemId,
      type: "ORDER_DEDUCTION",
      quantity: -Number(totalUsed.toFixed(3)),
      notes: `Auto-deducted for Order ${orderNumber}`,
    });
  }

  if (movementRows.length > 0) {
    await tx.stockMovement.createMany({ data: movementRows });
  }
}
