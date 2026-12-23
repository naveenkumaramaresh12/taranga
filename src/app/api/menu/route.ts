import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const includeInactive = searchParams.get("all") === "true";

    const items = await prisma.menuItem.findMany({
      where: includeInactive ? undefined : { category: { isActive: true } },
      orderBy: [{ category: { sortOrder: "asc" } }, { name: "asc" }],
      include: {
        category: true,
        recipes: {
          include: {
            inventoryItem: true,
          },
        },
      },
    });
    return NextResponse.json(items, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (error) {
    console.error("GET /api/menu error:", error);
    return NextResponse.json({ error: "Failed to load menu items" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const name = String(body.name ?? "").trim();
    const shortCode = String(body.shortCode ?? "").trim().toUpperCase();
    const categoryId = Number(body.categoryId);
    const price = Number(body.price);

    if (!name || !shortCode || !categoryId || Number.isNaN(price) || price < 0) {
      return NextResponse.json({ error: "Invalid menu item fields" }, { status: 400 });
    }

    const recipesInput = Array.isArray(body.recipes) ? body.recipes : [];

    const created = await prisma.menuItem.create({
      data: {
        name,
        shortCode,
        categoryId,
        price,
        taxPercent: body.taxPercent !== undefined ? Number(body.taxPercent) : 5,
        foodType: body.foodType === "NON_VEG" ? "NON_VEG" : "VEG",
        imageUrl: body.imageUrl ? String(body.imageUrl).trim() : null,
        isAvailable: body.isAvailable !== undefined ? Boolean(body.isAvailable) : true,
        recipes: {
          create: recipesInput
            .filter((r: { inventoryItemId?: number; quantityRequired?: number }) => Number(r.inventoryItemId) > 0 && Number(r.quantityRequired) > 0)
            .map((r: { inventoryItemId: number; quantityRequired: number }) => ({
              inventoryItemId: Number(r.inventoryItemId),
              quantityRequired: Number(r.quantityRequired),
            })),
        },
      },
      include: {
        category: true,
        recipes: { include: { inventoryItem: true } },
      },
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error("POST /api/menu error:", error);
    return NextResponse.json({ error: "Short code may already exist or invalid data" }, { status: 400 });
  }
}
