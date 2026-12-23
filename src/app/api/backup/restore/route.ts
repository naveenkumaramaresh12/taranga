import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureSchema } from "@/lib/ensure-schema";

export async function POST(request: Request) {
  try {
    await ensureSchema();
    const body = await request.json();
    const snap = body?.data ?? body;

    if (!snap || (!Array.isArray(snap.categories) && !Array.isArray(snap.orders))) {
      return NextResponse.json(
        { error: "Invalid Taranga backup JSON format" },
        { status: 400 }
      );
    }

    const stats = {
      categories: 0,
      menuItems: 0,
      inventoryItems: 0,
      orders: 0,
      expenses: 0,
      customers: 0,
    };

    await prisma.$transaction(async (tx) => {
      // 1. Settings
      if (snap.settings) {
        const s = snap.settings;
        await tx.cafeSettings.upsert({
          where: { id: 1 },
          update: {
            cafeName: s.cafeName ?? "Taranga Cafe",
            tagline: s.tagline ?? "Global flavours | Local stories",
            address: s.address ?? "",
            phone: s.phone ?? "",
            gstin: s.gstin ?? "",
            fssai: s.fssai ?? "",
            upiId: s.upiId ?? "",
            receiptFooter: s.receiptFooter ?? "",
            defaultTaxPercent: Number(s.defaultTaxPercent ?? 5),
            gstMode: s.gstMode === "INCLUSIVE" ? "INCLUSIVE" : "EXCLUSIVE",
            tableCount: Number(s.tableCount ?? 12),
            receiptWidth: s.receiptWidth === "58mm" ? "58mm" : "80mm",
            openingCash: Number(s.openingCash ?? 2500),
          },
          create: {
            id: 1,
            cafeName: s.cafeName ?? "Taranga Cafe",
            tagline: s.tagline ?? "Global flavours | Local stories",
            address: s.address ?? "",
            phone: s.phone ?? "",
            gstin: s.gstin ?? "",
            fssai: s.fssai ?? "",
            upiId: s.upiId ?? "",
            receiptFooter: s.receiptFooter ?? "",
            defaultTaxPercent: Number(s.defaultTaxPercent ?? 5),
            gstMode: s.gstMode === "INCLUSIVE" ? "INCLUSIVE" : "EXCLUSIVE",
            tableCount: Number(s.tableCount ?? 12),
            receiptWidth: s.receiptWidth === "58mm" ? "58mm" : "80mm",
            openingCash: Number(s.openingCash ?? 2500),
          },
        });
      }

      // 2. Categories (map old ID -> new ID)
      const catIdMap = new Map<number, number>();
      if (Array.isArray(snap.categories)) {
        for (const c of snap.categories) {
          const upserted = await tx.category.upsert({
            where: { name: c.name },
            update: {
              sortOrder: Number(c.sortOrder ?? 0),
              ...(c.kotStation !== undefined
                ? { kotStation: c.kotStation === "BEVERAGE" ? "BEVERAGE" : "KITCHEN" }
                : {}),
              isActive: c.isActive !== undefined ? Boolean(c.isActive) : true,
            },
            create: {
              name: c.name,
              sortOrder: Number(c.sortOrder ?? 0),
              kotStation: c.kotStation === "BEVERAGE" ? "BEVERAGE" : "KITCHEN",
              isActive: c.isActive !== undefined ? Boolean(c.isActive) : true,
            },
          });
          catIdMap.set(Number(c.id), upserted.id);
          stats.categories += 1;
        }
      }

      // 3. Inventory Items (map old ID -> new ID)
      const invIdMap = new Map<number, number>();
      if (Array.isArray(snap.inventoryItems)) {
        for (const inv of snap.inventoryItems) {
          const upserted = await tx.inventoryItem.upsert({
            where: { name: inv.name },
            update: {
              unit: inv.unit ?? "kg",
              currentStock: Number(inv.currentStock ?? 0),
              lowStockThreshold: Number(inv.lowStockThreshold ?? 10),
              costPerUnit: Number(inv.costPerUnit ?? 0),
            },
            create: {
              name: inv.name,
              unit: inv.unit ?? "kg",
              currentStock: Number(inv.currentStock ?? 0),
              lowStockThreshold: Number(inv.lowStockThreshold ?? 10),
              costPerUnit: Number(inv.costPerUnit ?? 0),
            },
          });
          invIdMap.set(Number(inv.id), upserted.id);
          stats.inventoryItems += 1;
        }
      }

      // 4. Menu Items (map old ID -> new ID)
      const menuIdMap = new Map<number, number>();
      if (Array.isArray(snap.menuItems)) {
        for (const m of snap.menuItems) {
          const mappedCatId = catIdMap.get(Number(m.categoryId));
          if (!mappedCatId) continue;

          const upserted = await tx.menuItem.upsert({
            where: { shortCode: String(m.shortCode).toUpperCase() },
            update: {
              name: m.name,
              categoryId: mappedCatId,
              price: Number(m.price),
              taxPercent: Number(m.taxPercent ?? 5),
              foodType: m.foodType === "NON_VEG" ? "NON_VEG" : "VEG",
              ...(m.imageUrl !== undefined ? { imageUrl: m.imageUrl } : {}),
              isAvailable: m.isAvailable !== undefined ? Boolean(m.isAvailable) : true,
            },
            create: {
              name: m.name,
              shortCode: String(m.shortCode).toUpperCase(),
              categoryId: mappedCatId,
              price: Number(m.price),
              taxPercent: Number(m.taxPercent ?? 5),
              foodType: m.foodType === "NON_VEG" ? "NON_VEG" : "VEG",
              imageUrl: m.imageUrl ?? null,
              isAvailable: m.isAvailable !== undefined ? Boolean(m.isAvailable) : true,
            },
          });
          menuIdMap.set(Number(m.id), upserted.id);
          stats.menuItems += 1;
        }
      }

      // 5. Orders (skip duplicates by orderNumber)
      if (Array.isArray(snap.orders)) {
        const existingOrders = await tx.order.findMany({
          select: { orderNumber: true },
        });
        const existingOrderNumbers = new Set(existingOrders.map((o) => o.orderNumber));
        for (const o of snap.orders) {
          if (existingOrderNumbers.has(o.orderNumber)) continue;

          await tx.order.create({
            data: {
              orderNumber: o.orderNumber,
              orderType: o.orderType ?? "DINE_IN",
              tableNumber: o.tableNumber ?? null,
              customerName: o.customerName ?? null,
              customerPhone: o.customerPhone ?? null,
              status: o.status ?? "COMPLETED",
              kotCount: Number(o.kotCount ?? 0),
              subtotal: Number(o.subtotal ?? 0),
              discountType: o.discountType ?? "NONE",
              discountValue: Number(o.discountValue ?? 0),
              discountAmount: Number(o.discountAmount ?? 0),
              cgstAmount: Number(o.cgstAmount ?? 0),
              sgstAmount: Number(o.sgstAmount ?? 0),
              roundOff: Number(o.roundOff ?? 0),
              grandTotal: Number(o.grandTotal ?? 0),
              paymentMode: o.paymentMode ?? null,
              cashAmount: Number(o.cashAmount ?? 0),
              upiAmount: Number(o.upiAmount ?? 0),
              cardAmount: Number(o.cardAmount ?? 0),
              cashTendered: Number(o.cashTendered ?? 0),
              changeReturned: Number(o.changeReturned ?? 0),
              notes: o.notes ?? null,
              createdAt: o.createdAt ? new Date(o.createdAt) : new Date(),
              items: {
                create: Array.isArray(o.items)
                  ? o.items.map(
                      (it: {
                        menuItemId?: number | null;
                        itemName: string;
                        shortCode: string;
                        foodType?: string;
                        quantity: number;
                        unitPrice: number;
                        taxPercent?: number;
                        discountAmount?: number;
                        lineTotal: number;
                        notes?: string | null;
                      }) => ({
                        menuItemId: it.menuItemId
                          ? menuIdMap.get(Number(it.menuItemId)) ?? null
                          : null,
                        itemName: it.itemName,
                        shortCode: it.shortCode,
                        foodType: it.foodType === "NON_VEG" ? "NON_VEG" : "VEG",
                        quantity: Number(it.quantity ?? 1),
                        unitPrice: Number(it.unitPrice ?? 0),
                        taxPercent: Number(it.taxPercent ?? 5),
                        discountAmount: Number(it.discountAmount ?? 0),
                        lineTotal: Number(it.lineTotal ?? 0),
                        notes: it.notes ?? null,
                      })
                    )
                  : [],
              },
            },
          });
          stats.orders += 1;

          if (o.customerPhone) {
            const phone = String(o.customerPhone).trim();
            await tx.customer.upsert({
              where: { phone },
              update: {
                ...(o.customerName ? { name: String(o.customerName).trim() } : {}),
                visitCount: { increment: o.status === "COMPLETED" ? 1 : 0 },
                totalSpent: { increment: o.status === "COMPLETED" ? Number(o.grandTotal ?? 0) : 0 },
              },
              create: {
                name: o.customerName ? String(o.customerName).trim() : "Guest",
                phone,
                visitCount: o.status === "COMPLETED" ? 1 : 0,
                totalSpent: o.status === "COMPLETED" ? Number(o.grandTotal ?? 0) : 0,
              },
            });
            stats.customers += 1;
          }
        }
      }

      // 6. Expenses
      if (Array.isArray(snap.expenses)) {
        const existingExpCount = await tx.expense.count();
        if (existingExpCount === 0) {
          for (const e of snap.expenses) {
            await tx.expense.create({
              data: {
                date: e.date ? new Date(e.date) : new Date(),
                category: e.category ?? "Misc",
                description: e.description ?? "",
                amount: Number(e.amount ?? 0),
                paymentMode: e.paymentMode ?? "CASH",
                paidTo: e.paidTo ?? "Vendor",
              },
            });
            stats.expenses += 1;
          }
        }
      }
    }, { maxWait: 10000, timeout: 120000 });

    return NextResponse.json({ success: true, stats });
  } catch (error) {
    console.error("POST /api/backup/restore error:", error);
    return NextResponse.json({ error: "Failed to restore backup" }, { status: 500 });
  }
}
