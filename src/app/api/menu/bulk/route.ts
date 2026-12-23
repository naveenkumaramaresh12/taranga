import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

interface BulkRowInput {
  category: string;
  name: string;
  shortCode: string;
  price: number | string;
  foodType?: string;
  taxPercent?: number | string;
}

function normalizeFoodType(raw?: string): "VEG" | "NON_VEG" {
  const val = String(raw ?? "VEG").trim().toUpperCase().replace(/[\s-]/g, "_");
  if (val === "NON_VEG" || val === "NONVEG" || val === "NV") return "NON_VEG";
  return "VEG";
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const rows: BulkRowInput[] = Array.isArray(body.items) ? body.items : [];

    if (rows.length === 0) {
      return NextResponse.json({ error: "No menu items provided" }, { status: 400 });
    }

    const result = await prisma.$transaction(async (tx) => {
      const existingCats = await tx.category.findMany();
      const catMap = new Map<string, number>();
      let maxOrder = existingCats.reduce((acc, c) => Math.max(acc, c.sortOrder), 0);

      for (const c of existingCats) {
        catMap.set(c.name.toLowerCase(), c.id);
      }

      let createdCount = 0;
      let updatedCount = 0;
      let createdCategories = 0;
      const errors: { row: number; message: string }[] = [];

      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        const catName = String(r.category ?? "").trim();
        const name = String(r.name ?? "").trim();
        const shortCode = String(r.shortCode ?? "").trim().toUpperCase();
        const price = Number(r.price);
        const taxPercent = r.taxPercent !== undefined && r.taxPercent !== "" ? Number(r.taxPercent) : 5;
        const foodType = normalizeFoodType(r.foodType);

        if (!catName || !name || !shortCode || Number.isNaN(price) || price < 0) {
          errors.push({ row: i + 1, message: "Missing or invalid Category, Item Name, Short Code, or Price" });
          continue;
        }

        let categoryId = catMap.get(catName.toLowerCase());
        if (!categoryId) {
          maxOrder += 1;
          const newCat = await tx.category.create({
            data: { name: catName, sortOrder: maxOrder, isActive: true },
          });
          categoryId = newCat.id;
          catMap.set(catName.toLowerCase(), categoryId);
          createdCategories += 1;
        }

        const existing = await tx.menuItem.findUnique({ where: { shortCode } });
        if (existing) {
          await tx.menuItem.update({
            where: { id: existing.id },
            data: { name, categoryId, price, taxPercent, foodType, isAvailable: true },
          });
          updatedCount += 1;
        } else {
          await tx.menuItem.create({
            data: { name, shortCode, categoryId, price, taxPercent, foodType, isAvailable: true },
          });
          createdCount += 1;
        }
      }

      return { createdCount, updatedCount, createdCategories, errors };
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error("POST /api/menu/bulk error:", error);
    return NextResponse.json({ error: "Bulk import failed" }, { status: 500 });
  }
}
