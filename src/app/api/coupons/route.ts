import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureSchema } from "@/lib/ensure-schema";

export async function GET() {
  try {
    await ensureSchema();
    const coupons = await prisma.coupon.findMany({
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(coupons, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (error) {
    console.error("GET /api/coupons error:", error);
    return NextResponse.json({ error: "Failed to load coupons" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await ensureSchema();
    const body = await request.json();

    // Support either single coupon or bulk array of coupons
    const list = Array.isArray(body.coupons) ? body.coupons : [body];
    let created = 0;
    let updated = 0;

    for (const c of list) {
      const code = String(c.code ?? "").trim().toUpperCase();
      const discountValue = Number(c.discountValue);
      if (!code || Number.isNaN(discountValue) || discountValue <= 0) continue;

      const discountType = c.discountType === "FLAT" ? "FLAT" : "PERCENT";
      const minOrderAmount = Math.max(0, Number(c.minOrderAmount ?? 0));
      const isActive = c.isActive !== undefined ? Boolean(c.isActive) : true;

      const existing = await prisma.coupon.findUnique({ where: { code } });
      if (existing) {
        await prisma.coupon.update({
          where: { id: existing.id },
          data: { discountType, discountValue, minOrderAmount, isActive },
        });
        updated += 1;
      } else {
        await prisma.coupon.create({
          data: { code, discountType, discountValue, minOrderAmount, isActive },
        });
        created += 1;
      }
    }

    return NextResponse.json({ created, updated }, { status: 201 });
  } catch (error) {
    console.error("POST /api/coupons error:", error);
    return NextResponse.json({ error: "Failed to save coupon(s)" }, { status: 400 });
  }
}
