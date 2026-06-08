-- CreateTable
CREATE TABLE "AutoDmRule" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "threadId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "keywords" TEXT NOT NULL,
    "gateMessage" TEXT NOT NULL,
    "linkMessage" TEXT NOT NULL,
    "sinceReplyId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "AutoDmRule_threadId_fkey" FOREIGN KEY ("threadId") REFERENCES "Thread" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AutoDmRecipient" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "ruleId" TEXT NOT NULL,
    "xUserId" TEXT NOT NULL,
    "xUsername" TEXT NOT NULL,
    "gateSentCount" INTEGER NOT NULL DEFAULT 0,
    "lastGateAt" DATETIME,
    "linkSentAt" DATETIME,
    "lastError" TEXT,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "AutoDmRecipient_ruleId_fkey" FOREIGN KEY ("ruleId") REFERENCES "AutoDmRule" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "AutoDmRule_threadId_key" ON "AutoDmRule"("threadId");

-- CreateIndex
CREATE UNIQUE INDEX "AutoDmRecipient_ruleId_xUserId_key" ON "AutoDmRecipient"("ruleId", "xUserId");
