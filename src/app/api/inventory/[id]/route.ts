import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const updated = await prisma.inventoryItem.update({
      where: { id: Number(id) },
      data: {
        ...(body.name !== undefined ? { name: String(body.name).trim() } : {}),
        ...(body.unit !== undefined ? { unit: String(body.unit).trim() } : {}),
        ...(body.lowStockThreshold !== undefined ? { lowStockThreshold: Number(body.lowStockThreshold) } : {}),
        ...(body.costPerUnit !== undefined ? { costPerUnit: Number(body.costPerUnit) } : {}),
      },
    });
    return NextResponse.json(updated);
  } catch (error) {
    console.error("PATCH /api/inventory/[id] error:", error);
    return NextResponse.json({ error: "Failed to update inventory item" }, { status: 400 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    await prisma.inventoryItem.delete({ where: { id: Number(id) } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/inventory/[id] error:", error);
    return NextResponse.json({ error: "Failed to delete inventory item" }, { status: 400 });
  }
}
