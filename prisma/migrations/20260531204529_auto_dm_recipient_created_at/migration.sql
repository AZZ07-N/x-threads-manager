-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_AutoDmRecipient" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "ruleId" TEXT NOT NULL,
    "xUserId" TEXT NOT NULL,
    "xUsername" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "gateSentCount" INTEGER NOT NULL DEFAULT 0,
    "lastGateAt" DATETIME,
    "linkSentAt" DATETIME,
    "lastError" TEXT,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "AutoDmRecipient_ruleId_fkey" FOREIGN KEY ("ruleId") REFERENCES "AutoDmRule" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_AutoDmRecipient" ("gateSentCount", "id", "lastError", "lastGateAt", "linkSentAt", "ruleId", "updatedAt", "xUserId", "xUsername") SELECT "gateSentCount", "id", "lastError", "lastGateAt", "linkSentAt", "ruleId", "updatedAt", "xUserId", "xUsername" FROM "AutoDmRecipient";
DROP TABLE "AutoDmRecipient";
ALTER TABLE "new_AutoDmRecipient" RENAME TO "AutoDmRecipient";
CREATE UNIQUE INDEX "AutoDmRecipient_ruleId_xUserId_key" ON "AutoDmRecipient"("ruleId", "xUserId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
