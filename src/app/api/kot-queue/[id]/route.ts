import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureSchema } from "@/lib/ensure-schema";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSchema();
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const updated = await prisma.kotPrintJob.update({
      where: { id: Number(id) },
      data: { printed: body.printed !== undefined ? Boolean(body.printed) : true },
    });
    return NextResponse.json(updated);
  } catch (error) {
    console.error("PATCH /api/kot-queue/[id] error:", error);
    return NextResponse.json({ error: "Failed to update KOT job" }, { status: 400 });
  }
}
