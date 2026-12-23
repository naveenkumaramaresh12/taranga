import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const itemId = Number(id);
    const body = await request.json();

    const updated = await prisma.$transaction(async (tx) => {
      if (Array.isArray(body.recipes)) {
        await tx.recipeIngredient.deleteMany({ where: { menuItemId: itemId } });
        const validRecipes = body.recipes.filter(
          (r: { inventoryItemId?: number; quantityRequired?: number }) =>
            Number(r.inventoryItemId) > 0 && Number(r.quantityRequired) > 0
        );
        if (validRecipes.length > 0) {
          await tx.recipeIngredient.createMany({
            data: validRecipes.map((r: { inventoryItemId: number; quantityRequired: number }) => ({
              menuItemId: itemId,
              inventoryItemId: Number(r.inventoryItemId),
              quantityRequired: Number(r.quantityRequired),
            })),
          });
        }
      }

      return tx.menuItem.update({
        where: { id: itemId },
        data: {
          ...(body.name !== undefined ? { name: String(body.name).trim() } : {}),
          ...(body.shortCode !== undefined ? { shortCode: String(body.shortCode).trim().toUpperCase() } : {}),
          ...(body.categoryId !== undefined ? { categoryId: Number(body.categoryId) } : {}),
          ...(body.price !== undefined ? { price: Number(body.price) } : {}),
          ...(body.taxPercent !== undefined ? { taxPercent: Number(body.taxPercent) } : {}),
          ...(body.foodType !== undefined ? { foodType: body.foodType === "NON_VEG" ? "NON_VEG" : "VEG" } : {}),
          ...(body.imageUrl !== undefined ? { imageUrl: body.imageUrl ? String(body.imageUrl).trim() : null } : {}),
          ...(body.isAvailable !== undefined ? { isAvailable: Boolean(body.isAvailable) } : {}),
        },
        include: {
          category: true,
          recipes: { include: { inventoryItem: true } },
        },
      });
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("PATCH /api/menu/[id] error:", error);
    return NextResponse.json({ error: "Failed to update menu item" }, { status: 400 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    await prisma.menuItem.delete({ where: { id: Number(id) } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/menu/[id] error:", error);
    return NextResponse.json({ error: "Failed to delete menu item" }, { status: 400 });
  }
}
