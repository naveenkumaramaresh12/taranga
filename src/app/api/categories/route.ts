import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureSchema } from "@/lib/ensure-schema";

export async function GET() {
  try {
    await ensureSchema();
    const categories = await prisma.category.findMany({
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      include: {
        _count: { select: { items: true } },
      },
    });
    return NextResponse.json(categories, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (error) {
    console.error("GET /api/categories error:", error);
    return NextResponse.json({ error: "Failed to load categories" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const name = String(body.name ?? "").trim();
    if (!name) {
      return NextResponse.json({ error: "Category name is required" }, { status: 400 });
    }
    const maxOrder = await prisma.category.aggregate({ _max: { sortOrder: true } });
    const kotStation = body.kotStation === "BEVERAGE" ? "BEVERAGE" : "KITCHEN";
    const category = await prisma.category.create({
      data: {
        name,
        kotStation,
        sortOrder: body.sortOrder !== undefined ? Number(body.sortOrder) : (maxOrder._max.sortOrder ?? 0) + 1,
        isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
      },
    });
    return NextResponse.json(category, { status: 201 });
  } catch (error: unknown) {
    console.error("POST /api/categories error:", error);
    return NextResponse.json({ error: "Category already exists or invalid data" }, { status: 400 });
  }
}
