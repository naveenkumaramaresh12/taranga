import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const [categories, menuItems, parkedOrders, settings, coupons, customers] =
      await Promise.all([
        prisma.category.findMany({
          where: { isActive: true },
          orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
        }),
        prisma.menuItem.findMany({
          where: { category: { isActive: true } },
          orderBy: [{ category: { sortOrder: "asc" } }, { name: "asc" }],
          include: {
            category: true,
          },
        }),
        prisma.order.findMany({
          where: { status: "PARKED" },
          orderBy: { createdAt: "desc" },
          include: { items: true },
        }),
        prisma.cafeSettings.findUnique({ where: { id: 1 } }),
        prisma.coupon.findMany({
          where: { isActive: true },
          orderBy: { createdAt: "desc" },
        }),
        prisma.customer.findMany({
          orderBy: { lastVisitAt: "desc" },
          take: 200,
        }),
      ]);

    return NextResponse.json(
      {
        categories,
        menuItems,
        parkedOrders,
        settings,
        coupons,
        customers,
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("GET /api/pos-init error:", error);
    return NextResponse.json({ error: "Failed to load POS data" }, { status: 500 });
  }
}
