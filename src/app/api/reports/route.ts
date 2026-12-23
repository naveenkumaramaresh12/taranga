import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureSchema } from "@/lib/ensure-schema";

function getRangeBounds(range: string, startDateParam?: string | null, endDateParam?: string | null) {
  const now = new Date();
  const start = new Date(now);
  const end = new Date(now);

  if (range === "today") {
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
  } else if (range === "yesterday") {
    start.setDate(start.getDate() - 1);
    start.setHours(0, 0, 0, 0);
    end.setDate(end.getDate() - 1);
    end.setHours(23, 59, 59, 999);
  } else if (range === "7d") {
    start.setDate(start.getDate() - 6);
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
  } else if (range === "month") {
    start.setDate(1);
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
  } else if (range === "custom" && startDateParam && endDateParam) {
    const s = new Date(startDateParam);
    const e = new Date(endDateParam);
    s.setHours(0, 0, 0, 0);
    e.setHours(23, 59, 59, 999);
    return { start: s, end: e };
  } else {
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
  }

  return { start, end };
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const range = searchParams.get("range") ?? "today";
  const startDateParam = searchParams.get("startDate");
  const endDateParam = searchParams.get("endDate");

  try {
    await ensureSchema();
    const { start, end } = getRangeBounds(range, startDateParam, endDateParam);

    const [orders, expenses, settings, menuItems, inventory] = await Promise.all([
      prisma.order.findMany({
        where: { createdAt: { gte: start, lte: end } },
        include: { items: true },
        orderBy: { createdAt: "asc" },
      }),
      prisma.expense.findMany({
        where: { date: { gte: start, lte: end } },
        orderBy: { date: "desc" },
      }),
      prisma.cafeSettings.findUnique({ where: { id: 1 } }),
      prisma.menuItem.findMany({ include: { category: true } }),
      prisma.inventoryItem.findMany(),
    ]);

    const menuCategoryMap = new Map<number, string>();
    for (const m of menuItems) {
      menuCategoryMap.set(m.id, m.category.name);
    }

    const completedOrders = orders.filter((o) => o.status === "COMPLETED");
    const cancelledOrders = orders.filter((o) => o.status === "CANCELLED");

    const grossSales = completedOrders.reduce((sum, o) => sum + o.grandTotal, 0);
    const totalDiscount = completedOrders.reduce((sum, o) => sum + o.discountAmount, 0);
    const totalCgst = completedOrders.reduce((sum, o) => sum + o.cgstAmount, 0);
    const totalSgst = completedOrders.reduce((sum, o) => sum + o.sgstAmount, 0);
    const totalTax = totalCgst + totalSgst;
    const netRevenue = completedOrders.reduce((sum, o) => sum + (o.subtotal - o.discountAmount), 0);
    const totalOrders = completedOrders.length;
    const aov = totalOrders > 0 ? grossSales / totalOrders : 0;

    const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);
    const cashExpenses = expenses
      .filter((e) => e.paymentMode === "CASH")
      .reduce((sum, e) => sum + e.amount, 0);

    const netProfit = netRevenue - totalExpenses;

    // Payment mode breakdown
    let cashSales = 0;
    let upiSales = 0;
    let cardSales = 0;
    for (const o of completedOrders) {
      if (o.paymentMode === "CASH") cashSales += o.grandTotal;
      else if (o.paymentMode === "UPI") upiSales += o.grandTotal;
      else if (o.paymentMode === "CARD") cardSales += o.grandTotal;
      else if (o.paymentMode === "SPLIT") {
        cashSales += o.cashAmount;
        upiSales += o.upiAmount;
        cardSales += o.cardAmount;
      }
    }

    const paymentBreakdown = [
      { name: "UPI", value: Number(upiSales.toFixed(2)) },
      { name: "Cash", value: Number(cashSales.toFixed(2)) },
      { name: "Card", value: Number(cardSales.toFixed(2)) },
    ];

    // Sales by category & top selling items
    const catTotals = new Map<string, number>();
    const itemStats = new Map<string, { name: string; shortCode: string; quantity: number; revenue: number }>();

    for (const o of completedOrders) {
      for (const it of o.items) {
        const catName = (it.menuItemId ? menuCategoryMap.get(it.menuItemId) : undefined) ?? "Other";
        catTotals.set(catName, (catTotals.get(catName) ?? 0) + it.lineTotal);

        const key = it.shortCode || it.itemName;
        const prev = itemStats.get(key) ?? {
          name: it.itemName,
          shortCode: it.shortCode,
          quantity: 0,
          revenue: 0,
        };
        prev.quantity += it.quantity;
        prev.revenue += it.lineTotal;
        itemStats.set(key, prev);
      }
    }

    const categorySales = Array.from(catTotals.entries())
      .map(([name, value]) => ({ name, value: Number(value.toFixed(2)) }))
      .sort((a, b) => b.value - a.value);

    const topItems = Array.from(itemStats.values())
      .sort((a, b) => b.quantity - a.quantity || b.revenue - a.revenue)
      .slice(0, 10);

    // Trend chart: hourly for single-day ranges, daily for multi-day ranges
    const isSingleDay = range === "today" || range === "yesterday";
    const trendMap = new Map<string, { label: string; sales: number; orders: number }>();

    for (const o of completedOrders) {
      const d = new Date(o.createdAt);
      const key = isSingleDay
        ? `${String(d.getHours()).padStart(2, "0")}:00`
        : `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
      const prev = trendMap.get(key) ?? { label: key, sales: 0, orders: 0 };
      prev.sales += o.grandTotal;
      prev.orders += 1;
      trendMap.set(key, prev);
    }

    const salesTrend = Array.from(trendMap.values());

    const openingCash = settings?.openingCash ?? 0;
    const expectedClosingCash = Number((openingCash + cashSales - cashExpenses).toFixed(2));
    const lowStockItems = inventory.filter((i) => i.currentStock <= i.lowStockThreshold);

    return NextResponse.json({
      range: { start: start.toISOString(), end: end.toISOString(), type: range },
      kpis: {
        grossSales: Number(grossSales.toFixed(2)),
        netRevenue: Number(netRevenue.toFixed(2)),
        totalOrders,
        cancelledOrders: cancelledOrders.length,
        aov: Number(aov.toFixed(2)),
        totalExpenses: Number(totalExpenses.toFixed(2)),
        netProfit: Number(netProfit.toFixed(2)),
        totalDiscount: Number(totalDiscount.toFixed(2)),
        totalCgst: Number(totalCgst.toFixed(2)),
        totalSgst: Number(totalSgst.toFixed(2)),
        totalTax: Number(totalTax.toFixed(2)),
      },
      cashDrawer: {
        openingCash,
        cashSales: Number(cashSales.toFixed(2)),
        upiSales: Number(upiSales.toFixed(2)),
        cardSales: Number(cardSales.toFixed(2)),
        cashExpenses: Number(cashExpenses.toFixed(2)),
        expectedClosingCash,
      },
      paymentBreakdown,
      categorySales,
      topItems,
      salesTrend,
      lowStockCount: lowStockItems.length,
      orders: completedOrders.slice().reverse().slice(0, 30),
    });
  } catch (error) {
    console.error("GET /api/reports error:", error);
    return NextResponse.json({ error: "Failed to generate reports" }, { status: 500 });
  }
}
