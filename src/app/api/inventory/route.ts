import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const items = await prisma.inventoryItem.findMany({
      orderBy: { name: "asc" },
      include: {
        movements: {
          orderBy: { createdAt: "desc" },
          take: 10,
        },
      },
    });
    return NextResponse.json(items);
  } catch (error) {
    console.error("GET /api/inventory error:", error);
    return NextResponse.json({ error: "Failed to load inventory" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const name = String(body.name ?? "").trim();
    const unit = String(body.unit ?? "kg").trim();
    if (!name) {
      return NextResponse.json({ error: "Item name is required" }, { status: 400 });
    }
    const created = await prisma.inventoryItem.create({
      data: {
        name,
        unit,
        currentStock: Number(body.currentStock ?? 0),
        lowStockThreshold: Number(body.lowStockThreshold ?? 10),
        costPerUnit: Number(body.costPerUnit ?? 0),
      },
    });
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error("POST /api/inventory error:", error);
    return NextResponse.json({ error: "Inventory item already exists or invalid data" }, { status: 400 });
  }
}
