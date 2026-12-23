-- CreateTable
CREATE TABLE "BackupLog" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "target" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL,
    "message" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_CafeSettings" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT DEFAULT 1,
    "cafeName" TEXT NOT NULL DEFAULT 'Taranga Cafe',
    "tagline" TEXT NOT NULL DEFAULT 'Kaapi | Haadu | Harate',
    "address" TEXT NOT NULL DEFAULT '12th Main, Indiranagar, Bengaluru - 560038',
    "phone" TEXT NOT NULL DEFAULT '+91 98765 43210',
    "gstin" TEXT NOT NULL DEFAULT '29AABCT1234F1Z5',
    "fssai" TEXT NOT NULL DEFAULT '11223344556677',
    "upiId" TEXT NOT NULL DEFAULT 'tarangacafe@okaxis',
    "receiptFooter" TEXT NOT NULL DEFAULT 'Thank you for visiting Taranga Cafe!',
    "defaultTaxPercent" REAL NOT NULL DEFAULT 5.0,
    "tableCount" INTEGER NOT NULL DEFAULT 12,
    "receiptWidth" TEXT NOT NULL DEFAULT '80mm',
    "openingCash" REAL NOT NULL DEFAULT 2000.0,
    "autoBackupEnabled" BOOLEAN NOT NULL DEFAULT true,
    "backupTime" TEXT NOT NULL DEFAULT '22:30',
    "backupFolderPath" TEXT NOT NULL DEFAULT '',
    "driveWebhookUrl" TEXT NOT NULL DEFAULT '',
    "backupRetentionDays" INTEGER NOT NULL DEFAULT 30,
    "lastBackupAt" DATETIME,
    "lastBackupStatus" TEXT,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_CafeSettings" ("address", "cafeName", "defaultTaxPercent", "fssai", "gstin", "id", "openingCash", "phone", "receiptFooter", "receiptWidth", "tableCount", "tagline", "updatedAt", "upiId") SELECT "address", "cafeName", "defaultTaxPercent", "fssai", "gstin", "id", "openingCash", "phone", "receiptFooter", "receiptWidth", "tableCount", "tagline", "updatedAt", "upiId" FROM "CafeSettings";
DROP TABLE "CafeSettings";
ALTER TABLE "new_CafeSettings" RENAME TO "CafeSettings";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
