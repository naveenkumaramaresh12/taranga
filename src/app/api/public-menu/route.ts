import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const [settings, categories, menuItems] = await Promise.all([
      prisma.cafeSettings.findUnique({
        where: { id: 1 },
        select: {
          cafeName: true,
          tagline: true,
          tableCount: true,
        },
      }),
      prisma.category.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
        select: {
          id: true,
          name: true,
          sortOrder: true,
          isActive: true,
        },
      }),
      prisma.menuItem.findMany({
        where: { isAvailable: true, category: { isActive: true } },
        orderBy: [{ category: { sortOrder: "asc" } }, { name: "asc" }],
        select: {
          id: true,
          name: true,
          shortCode: true,
          categoryId: true,
          price: true,
          foodType: true,
          imageUrl: true,
          isAvailable: true,
          category: {
            select: {
              id: true,
              name: true,
              sortOrder: true,
              isActive: true,
            },
          },
        },
      }),
    ]);

    return NextResponse.json(
      { settings, categories, menuItems },
      {
        headers: {
          "Cache-Control": "public, s-maxage=15, stale-while-revalidate=60",
        },
      }
    );
  } catch (error) {
    console.error("GET /api/public-menu error:", error);
    return NextResponse.json({ error: "Failed to load menu" }, { status: 500 });
  }
}
