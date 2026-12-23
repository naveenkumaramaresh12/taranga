import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureSchema } from "@/lib/ensure-schema";
import { TARANGA_CATEGORIES, TARANGA_MENU_ITEMS } from "@/lib/taranga-menu-data";

export async function POST() {
  try {
    await ensureSchema();

    await prisma.$transaction(async (tx) => {
      await tx.menuItem.deleteMany({});
      await tx.category.deleteMany({});

      const catMap = new Map<string, number>();
      for (const cat of TARANGA_CATEGORIES) {
        const created = await tx.category.create({
          data: {
            name: cat.name,
            sortOrder: cat.sortOrder,
            kotStation: cat.kotStation,
            isActive: true,
          },
        });
        catMap.set(cat.name, created.id);
      }

      for (const item of TARANGA_MENU_ITEMS) {
        await tx.menuItem.create({
          data: {
            name: item.name,
            shortCode: item.shortCode,
            categoryId: catMap.get(item.category)!,
            price: item.price,
            taxPercent: 5,
            foodType: item.foodType,
            imageUrl: item.imageUrl,
            isAvailable: true,
          },
        });
      }
    });

    return NextResponse.json({
      categories: TARANGA_CATEGORIES.length,
      items: TARANGA_MENU_ITEMS.length,
    });
  } catch (error) {
    console.error("POST /api/menu/sync-taranga error:", error);
    return NextResponse.json({ error: "Failed to sync Taranga menu" }, { status: 500 });
  }
}
