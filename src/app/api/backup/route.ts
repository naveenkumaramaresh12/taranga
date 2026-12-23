import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import os from "os";
import { prisma } from "@/lib/prisma";
import { ensureSchema } from "@/lib/ensure-schema";

function resolveSqlitePath(): string {
  const url = process.env.DATABASE_URL || "file:./dev.db";
  const raw = url.replace(/^file:/, "");
  if (path.isAbsolute(raw)) return raw;
  const candidate1 = path.resolve(/*turbopackIgnore: true*/ process.cwd(), "prisma", raw);
  if (fs.existsSync(/*turbopackIgnore: true*/ candidate1)) return candidate1;
  return path.resolve(/*turbopackIgnore: true*/ process.cwd(), raw);
}

function getDefaultBackupDir(dbPath: string): string {
  const dbDir = path.dirname(dbPath);
  return path.join(dbDir, "backups");
}

async function buildJsonSnapshot() {
  const [settings, categories, menuItems, inventoryItems, orders, expenses] =
    await Promise.all([
      prisma.cafeSettings.findUnique({ where: { id: 1 } }),
      prisma.category.findMany(),
      prisma.menuItem.findMany({ include: { recipes: true } }),
      prisma.inventoryItem.findMany(),
      prisma.order.findMany({ include: { items: true } }),
      prisma.expense.findMany(),
    ]);

  return {
    exportedAt: new Date().toISOString(),
    app: "Taranga Cafe POS",
    counts: {
      categories: categories.length,
      menuItems: menuItems.length,
      inventoryItems: inventoryItems.length,
      orders: orders.length,
      expenses: expenses.length,
    },
    data: {
      settings,
      categories,
      menuItems,
      inventoryItems,
      orders,
      expenses,
    },
  };
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const download = searchParams.get("download");

  try {
    await ensureSchema();
    if (download === "json") {
      const snapshot = await buildJsonSnapshot();
      const stamp = new Date().toISOString().slice(0, 10);
      return new NextResponse(JSON.stringify(snapshot, null, 2), {
        headers: {
          "Content-Type": "application/json",
          "Content-Disposition": `attachment; filename="taranga-backup-${stamp}.json"`,
        },
      });
    }

    if (download === "db") {
      const dbUrl = process.env.DATABASE_URL || "";
      if (dbUrl.startsWith("postgres://") || dbUrl.startsWith("postgresql://")) {
        const snapshot = await buildJsonSnapshot();
        const stamp = new Date().toISOString().slice(0, 10);
        return new NextResponse(JSON.stringify(snapshot, null, 2), {
          headers: {
            "Content-Type": "application/json",
            "Content-Disposition": `attachment; filename="taranga-cloud-backup-${stamp}.json"`,
          },
        });
      }
      const dbPath = resolveSqlitePath();
      if (!fs.existsSync(/*turbopackIgnore: true*/ dbPath)) {
        return NextResponse.json({ error: "Database file not found" }, { status: 404 });
      }
      const buffer = fs.readFileSync(/*turbopackIgnore: true*/ dbPath);
      const stamp = new Date().toISOString().slice(0, 10);
      return new NextResponse(buffer, {
        headers: {
          "Content-Type": "application/octet-stream",
          "Content-Disposition": `attachment; filename="taranga-backup-${stamp}.db"`,
        },
      });
    }

    let settings = await prisma.cafeSettings.findUnique({ where: { id: 1 } });
    if (!settings) {
      settings = await prisma.cafeSettings.create({ data: { id: 1 } });
    }

    const logs = await prisma.backupLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 20,
    });

    const dbPath = resolveSqlitePath();
    return NextResponse.json({
      settings,
      logs,
      defaultBackupDir: getDefaultBackupDir(dbPath),
      suggestedDriveDir: path.join(os.homedir(), "My Drive", "Taranga Cafe Backups"),
    });
  } catch (error) {
    console.error("GET /api/backup error:", error);
    return NextResponse.json({ error: "Failed to load backup info" }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    await ensureSchema();
    const body = await request.json();
    const updated = await prisma.cafeSettings.upsert({
      where: { id: 1 },
      update: {
        autoBackupEnabled: Boolean(body.autoBackupEnabled ?? true),
        backupTime: String(body.backupTime ?? "22:30"),
        backupFolderPath: String(body.backupFolderPath ?? "").trim(),
        driveWebhookUrl: String(body.driveWebhookUrl ?? "").trim(),
        backupRetentionDays: Math.max(1, Math.min(365, Number(body.backupRetentionDays ?? 30))),
      },
      create: {
        id: 1,
        autoBackupEnabled: Boolean(body.autoBackupEnabled ?? true),
        backupTime: String(body.backupTime ?? "22:30"),
        backupFolderPath: String(body.backupFolderPath ?? "").trim(),
        driveWebhookUrl: String(body.driveWebhookUrl ?? "").trim(),
        backupRetentionDays: Math.max(1, Math.min(365, Number(body.backupRetentionDays ?? 30))),
      },
    });
    return NextResponse.json(updated);
  } catch (error) {
    console.error("PUT /api/backup error:", error);
    return NextResponse.json({ error: "Failed to update backup settings" }, { status: 400 });
  }
}

export async function POST(request: Request) {
  try {
    await ensureSchema();
    const body = await request.json().catch(() => ({}));
    const trigger = body.trigger === "AUTO" ? "AUTO" : "MANUAL";

    let settings = await prisma.cafeSettings.findUnique({ where: { id: 1 } });
    if (!settings) {
      settings = await prisma.cafeSettings.create({ data: { id: 1 } });
    }

    const dbPath = resolveSqlitePath();
    const targetDir = settings.backupFolderPath?.trim() || getDefaultBackupDir(dbPath);
    const now = new Date();
    const stamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
      now.getDate()
    ).padStart(2, "0")}_${String(now.getHours()).padStart(2, "0")}-${String(
      now.getMinutes()
    ).padStart(2, "0")}-${String(now.getSeconds()).padStart(2, "0")}`;

    const results: { target: string; status: string; message: string }[] = [];

    // 1. Local / Synced Drive Folder Backup (.db + .json)
    try {
      fs.mkdirSync(targetDir, { recursive: true });
      const dbBackupName = `taranga-backup-${stamp}.db`;
      const dbBackupPath = path.join(targetDir, dbBackupName);

      if (fs.existsSync(/*turbopackIgnore: true*/ dbPath)) {
        fs.copyFileSync(dbPath, dbBackupPath);
      }

      const snapshot = await buildJsonSnapshot();
      const jsonBackupName = `taranga-backup-${stamp}.json`;
      const jsonBackupPath = path.join(targetDir, jsonBackupName);
      const jsonText = JSON.stringify(snapshot, null, 2);
      fs.writeFileSync(jsonBackupPath, jsonText, "utf8");

      const sizeBytes = fs.existsSync(dbBackupPath)
        ? fs.statSync(dbBackupPath).size
        : Buffer.byteLength(jsonText);

      // Retention cleanup
      const cutoff = Date.now() - (settings.backupRetentionDays || 30) * 24 * 60 * 60 * 1000;
      for (const file of fs.readdirSync(/*turbopackIgnore: true*/ targetDir)) {
        if (file.startsWith("taranga-backup-")) {
          const full = path.join(targetDir, file);
          const stat = fs.statSync(full);
          if (stat.mtimeMs < cutoff) {
            fs.unlinkSync(full);
          }
        }
      }

      await prisma.backupLog.create({
        data: {
          target: "LOCAL_FOLDER",
          fileName: dbBackupName,
          sizeBytes,
          status: "SUCCESS",
          message: `${trigger}: Saved to ${targetDir}`,
        },
      });
      results.push({ target: "LOCAL_FOLDER", status: "SUCCESS", message: dbBackupPath });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      await prisma.backupLog.create({
        data: {
          target: "LOCAL_FOLDER",
          fileName: `taranga-backup-${stamp}.db`,
          sizeBytes: 0,
          status: "FAILED",
          message: msg,
        },
      });
      results.push({ target: "LOCAL_FOLDER", status: "FAILED", message: msg });
    }

    // 2. Google Drive Webhook Upload (if configured)
    if (settings.driveWebhookUrl && settings.driveWebhookUrl.trim()) {
      const driveFileName = `taranga-drive-backup-${stamp}.json`;
      try {
        const snapshot = await buildJsonSnapshot();
        const payload = JSON.stringify({
          fileName: driveFileName,
          trigger,
          cafeName: settings.cafeName,
          snapshot,
        });

        const res = await fetch(settings.driveWebhookUrl.trim(), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: payload,
        });

        if (!res.ok) {
          throw new Error(`HTTP ${res.status} from Google Drive webhook`);
        }

        await prisma.backupLog.create({
          data: {
            target: "GOOGLE_DRIVE",
            fileName: driveFileName,
            sizeBytes: Buffer.byteLength(payload),
            status: "SUCCESS",
            message: `${trigger}: Uploaded to Google Drive`,
          },
        });
        results.push({ target: "GOOGLE_DRIVE", status: "SUCCESS", message: driveFileName });
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        await prisma.backupLog.create({
          data: {
            target: "GOOGLE_DRIVE",
            fileName: driveFileName,
            sizeBytes: 0,
            status: "FAILED",
            message: msg,
          },
        });
        results.push({ target: "GOOGLE_DRIVE", status: "FAILED", message: msg });
      }
    }

    const overallOk = results.every((r) => r.status === "SUCCESS");
    const statusText = overallOk
      ? "SUCCESS"
      : results.some((r) => r.status === "SUCCESS")
      ? "PARTIAL"
      : "FAILED";

    await prisma.cafeSettings.update({
      where: { id: 1 },
      data: {
        lastBackupAt: now,
        lastBackupStatus: statusText,
      },
    });

    return NextResponse.json({ status: statusText, results });
  } catch (error) {
    console.error("POST /api/backup error:", error);
    return NextResponse.json({ error: "Backup execution failed" }, { status: 500 });
  }
}
