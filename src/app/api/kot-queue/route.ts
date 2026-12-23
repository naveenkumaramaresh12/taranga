import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureSchema } from "@/lib/ensure-schema";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const pendingOnly = searchParams.get("pending") === "true";

  try {
    await ensureSchema();
    const jobs = await prisma.kotPrintJob.findMany({
      where: pendingOnly ? { printed: false } : undefined,
      orderBy: { createdAt: "asc" },
      take: 20,
    });
    return NextResponse.json(jobs, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (error) {
    console.error("GET /api/kot-queue error:", error);
    return NextResponse.json({ error: "Failed to load KOT queue" }, { status: 500 });
  }
}
