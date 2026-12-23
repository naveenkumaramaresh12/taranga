import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const updated = await prisma.coupon.update({
      where: { id: Number(id) },
      data: {
        ...(body.isActive !== undefined ? { isActive: Boolean(body.isActive) } : {}),
        ...(body.discountType !== undefined
          ? { discountType: body.discountType === "FLAT" ? "FLAT" : "PERCENT" }
          : {}),
        ...(body.discountValue !== undefined ? { discountValue: Number(body.discountValue) } : {}),
        ...(body.minOrderAmount !== undefined ? { minOrderAmount: Number(body.minOrderAmount) } : {}),
      },
    });
    return NextResponse.json(updated);
  } catch (error) {
    console.error("PATCH /api/coupons/[id] error:", error);
    return NextResponse.json({ error: "Failed to update coupon" }, { status: 400 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    await prisma.coupon.delete({ where: { id: Number(id) } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/coupons/[id] error:", error);
    return NextResponse.json({ error: "Failed to delete coupon" }, { status: 400 });
  }
}
