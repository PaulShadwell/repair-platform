-- CreateEnum
CREATE TYPE "RepairResearchStatus" AS ENUM ('PENDING', 'RUNNING', 'COMPLETED', 'FAILED');

-- CreateTable
CREATE TABLE "RepairResearch" (
    "id" TEXT NOT NULL,
    "repairId" TEXT NOT NULL,
    "status" "RepairResearchStatus" NOT NULL DEFAULT 'PENDING',
    "trigger" TEXT NOT NULL DEFAULT 'AUTO',
    "requestedByUserId" TEXT,
    "model" TEXT,
    "input" JSONB NOT NULL,
    "result" JSONB,
    "errorMessage" TEXT,
    "searchCount" INTEGER,
    "inputTokens" INTEGER,
    "outputTokens" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "RepairResearch_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RepairResearch_repairId_createdAt_idx" ON "RepairResearch"("repairId", "createdAt");

-- AddForeignKey
ALTER TABLE "RepairResearch" ADD CONSTRAINT "RepairResearch_repairId_fkey" FOREIGN KEY ("repairId") REFERENCES "Repair"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RepairResearch" ADD CONSTRAINT "RepairResearch_requestedByUserId_fkey" FOREIGN KEY ("requestedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
