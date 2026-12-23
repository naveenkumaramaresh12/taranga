import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category");
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");

    const where: Record<string, unknown> = {};
    if (category && category !== "ALL") {
      where.category = category;
    }
    if (startDate || endDate) {
      const dateFilter: Record<string, Date> = {};
      if (startDate) {
        const s = new Date(startDate);
        s.setHours(0, 0, 0, 0);
        dateFilter.gte = s;
      }
      if (endDate) {
        const e = new Date(endDate);
        e.setHours(23, 59, 59, 999);
        dateFilter.lte = e;
      }
      where.date = dateFilter;
    }

    const expenses = await prisma.expense.findMany({
      where,
      orderBy: [{ date: "desc" }, { id: "desc" }],
    });
    return NextResponse.json(expenses);
  } catch (error) {
    console.error("GET /api/expenses error:", error);
    return NextResponse.json({ error: "Failed to load expenses" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const category = String(body.category ?? "Misc").trim();
    const description = String(body.description ?? "").trim();
    const amount = Number(body.amount);
    const paymentMode = String(body.paymentMode ?? "CASH").toUpperCase();
    const paidTo = String(body.paidTo ?? "").trim();
    const date = body.date ? new Date(body.date) : new Date();

    if (!description || Number.isNaN(amount) || amount <= 0 || !paidTo) {
      return NextResponse.json({ error: "Description, positive amount, and Paid To are required" }, { status: 400 });
    }

    const created = await prisma.expense.create({
      data: {
        date,
        category,
        description,
        amount,
        paymentMode: paymentMode === "UPI" || paymentMode === "BANK" ? paymentMode : "CASH",
        paidTo,
      },
    });
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error("POST /api/expenses error:", error);
    return NextResponse.json({ error: "Failed to create expense" }, { status: 400 });
  }
}
