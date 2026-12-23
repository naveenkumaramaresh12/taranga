import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureSchema } from "@/lib/ensure-schema";

export async function GET() {
  try {
    await ensureSchema();
    let settings = await prisma.cafeSettings.findUnique({ where: { id: 1 } });
    if (!settings) {
      settings = await prisma.cafeSettings.create({ data: { id: 1 } });
    }
    return NextResponse.json(settings, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (error) {
    console.error("GET /api/settings error:", error);
    return NextResponse.json({ error: "Failed to load settings" }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    await ensureSchema();
    const body = await request.json();
    const settings = await prisma.cafeSettings.upsert({
      where: { id: 1 },
      update: {
        cafeName: String(body.cafeName ?? "Taranga Cafe"),
        tagline: String(body.tagline ?? "Kaapi | Haadu | Harate"),
        address: String(body.address ?? ""),
        phone: String(body.phone ?? ""),
        gstin: String(body.gstin ?? ""),
        fssai: String(body.fssai ?? ""),
        upiId: String(body.upiId ?? ""),
        receiptFooter: String(body.receiptFooter ?? "Thank you for visiting Taranga Cafe!"),
        defaultTaxPercent: Number(body.defaultTaxPercent ?? 5),
        gstMode: body.gstMode === "INCLUSIVE" ? "INCLUSIVE" : "EXCLUSIVE",
        tableCount: Math.max(1, Math.min(200, Number(body.tableCount ?? 12))),
        receiptWidth: body.receiptWidth === "58mm" ? "58mm" : "80mm",
        openingCash: Number(body.openingCash ?? 0),
      },
      create: {
        id: 1,
        cafeName: String(body.cafeName ?? "Taranga Cafe"),
        tagline: String(body.tagline ?? "Kaapi | Haadu | Harate"),
        address: String(body.address ?? ""),
        phone: String(body.phone ?? ""),
        gstin: String(body.gstin ?? ""),
        fssai: String(body.fssai ?? ""),
        upiId: String(body.upiId ?? ""),
        receiptFooter: String(body.receiptFooter ?? "Thank you for visiting Taranga Cafe!"),
        defaultTaxPercent: Number(body.defaultTaxPercent ?? 5),
        gstMode: body.gstMode === "INCLUSIVE" ? "INCLUSIVE" : "EXCLUSIVE",
        tableCount: Math.max(1, Math.min(200, Number(body.tableCount ?? 12))),
        receiptWidth: body.receiptWidth === "58mm" ? "58mm" : "80mm",
        openingCash: Number(body.openingCash ?? 0),
      },
    });
    return NextResponse.json(settings, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (error) {
    console.error("PUT /api/settings error:", error);
    return NextResponse.json({ error: "Failed to update settings" }, { status: 500 });
  }
}
