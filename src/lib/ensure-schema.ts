import { prisma } from "./prisma";

let schemaChecked = false;
let schemaPromise: Promise<void> | null = null;

async function runSchemaCheck() {
  const dbUrl = process.env.DATABASE_URL || "";
  if (dbUrl.startsWith("postgres://") || dbUrl.startsWith("postgresql://")) {
    schemaChecked = true;
    return;
  }

  try {
    // 1. Ensure new tables exist for upgraded desktop installations
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "BackupLog" (
        "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
        "target" TEXT NOT NULL,
        "fileName" TEXT NOT NULL,
        "sizeBytes" INTEGER NOT NULL DEFAULT 0,
        "status" TEXT NOT NULL,
        "message" TEXT,
        "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "Coupon" (
        "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
        "code" TEXT NOT NULL,
        "discountType" TEXT NOT NULL DEFAULT 'PERCENT',
        "discountValue" REAL NOT NULL,
        "minOrderAmount" REAL NOT NULL DEFAULT 0,
        "isActive" BOOLEAN NOT NULL DEFAULT true,
        "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await prisma.$executeRawUnsafe(
      `CREATE UNIQUE INDEX IF NOT EXISTS "Coupon_code_key" ON "Coupon"("code")`
    );

    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "Customer" (
        "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
        "name" TEXT NOT NULL,
        "phone" TEXT NOT NULL,
        "visitCount" INTEGER NOT NULL DEFAULT 1,
        "totalSpent" REAL NOT NULL DEFAULT 0,
        "lastVisitAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await prisma.$executeRawUnsafe(
      `CREATE UNIQUE INDEX IF NOT EXISTS "Customer_phone_key" ON "Customer"("phone")`
    );

    // 2. Ensure new columns on CafeSettings exist
    const cols = await prisma.$queryRawUnsafe<{ name: string }[]>(
      `PRAGMA table_info("CafeSettings")`
    );
    const existing = new Set(cols.map((c) => c.name));

    const alterStatements: [string, string][] = [
      ["gstMode", `ALTER TABLE "CafeSettings" ADD COLUMN "gstMode" TEXT NOT NULL DEFAULT 'EXCLUSIVE'`],
      ["autoBackupEnabled", `ALTER TABLE "CafeSettings" ADD COLUMN "autoBackupEnabled" BOOLEAN NOT NULL DEFAULT true`],
      ["backupTime", `ALTER TABLE "CafeSettings" ADD COLUMN "backupTime" TEXT NOT NULL DEFAULT '22:30'`],
      ["backupFolderPath", `ALTER TABLE "CafeSettings" ADD COLUMN "backupFolderPath" TEXT NOT NULL DEFAULT ''`],
      ["driveWebhookUrl", `ALTER TABLE "CafeSettings" ADD COLUMN "driveWebhookUrl" TEXT NOT NULL DEFAULT ''`],
      ["backupRetentionDays", `ALTER TABLE "CafeSettings" ADD COLUMN "backupRetentionDays" INTEGER NOT NULL DEFAULT 30`],
      ["lastBackupAt", `ALTER TABLE "CafeSettings" ADD COLUMN "lastBackupAt" DATETIME`],
      ["lastBackupStatus", `ALTER TABLE "CafeSettings" ADD COLUMN "lastBackupStatus" TEXT`],
    ];

    for (const [col, sql] of alterStatements) {
      if (!existing.has(col)) {
        await prisma.$executeRawUnsafe(sql);
      }
    }

    // 3. Ensure KotPrintJob table & Category.kotStation exist
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "KotPrintJob" (
        "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
        "orderId" INTEGER NOT NULL,
        "orderNumber" TEXT NOT NULL,
        "tableNumber" INTEGER,
        "orderType" TEXT NOT NULL DEFAULT 'DINE_IN',
        "kotNumber" INTEGER NOT NULL DEFAULT 1,
        "itemsJson" TEXT NOT NULL,
        "orderNotes" TEXT,
        "printed" BOOLEAN NOT NULL DEFAULT false,
        "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    const catCols = await prisma.$queryRawUnsafe<{ name: string }[]>(
      `PRAGMA table_info("Category")`
    );
    const catSet = new Set(catCols.map((c) => c.name));
    if (!catSet.has("kotStation")) {
      await prisma.$executeRawUnsafe(
        `ALTER TABLE "Category" ADD COLUMN "kotStation" TEXT NOT NULL DEFAULT 'KITCHEN'`
      );
      await prisma.$executeRawUnsafe(`
        UPDATE "Category"
        SET "kotStation" = 'BEVERAGE'
        WHERE LOWER("name") LIKE '%beverage%'
           OR LOWER("name") LIKE '%coffee%'
           OR LOWER("name") LIKE '%tea%'
           OR LOWER("name") LIKE '%chai%'
           OR LOWER("name") LIKE '%brew%'
           OR LOWER("name") LIKE '%juice%'
           OR LOWER("name") LIKE '%shake%'
           OR LOWER("name") LIKE '%mocktail%'
           OR LOWER("name") LIKE '%drink%'
      `);
    }

    const menuCols = await prisma.$queryRawUnsafe<{ name: string }[]>(
      `PRAGMA table_info("MenuItem")`
    );
    const menuSet = new Set(menuCols.map((c) => c.name));
    if (!menuSet.has("imageUrl")) {
      await prisma.$executeRawUnsafe(
        `ALTER TABLE "MenuItem" ADD COLUMN "imageUrl" TEXT`
      );
    }

    schemaChecked = true;
  } catch (err) {
    console.error("[ensureSchema] Error:", err);
  }
}

export async function ensureSchema(): Promise<void> {
  if (schemaChecked) return;
  if (!schemaPromise) {
    schemaPromise = runSchemaCheck().finally(() => {
      schemaPromise = null;
    });
  }
  await schemaPromise;
}
