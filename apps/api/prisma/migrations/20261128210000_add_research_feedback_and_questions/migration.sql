-- AlterTable
ALTER TABLE "RepairResearch" ADD COLUMN "feedbackHelpful" BOOLEAN,
ADD COLUMN "feedbackCauseIndex" INTEGER,
ADD COLUMN "feedbackNote" TEXT,
ADD COLUMN "feedbackByUserId" TEXT,
ADD COLUMN "feedbackAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "RepairResearchQuestion" (
    "id" TEXT NOT NULL,
    "researchId" TEXT NOT NULL,
    "askedByUserId" TEXT,
    "question" TEXT NOT NULL,
    "status" "RepairResearchStatus" NOT NULL DEFAULT 'PENDING',
    "answer" JSONB,
    "errorMessage" TEXT,
    "searchCount" INTEGER,
    "inputTokens" INTEGER,
    "outputTokens" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "RepairResearchQuestion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RepairResearchQuestion_researchId_createdAt_idx" ON "RepairResearchQuestion"("researchId", "createdAt");

-- AddForeignKey
ALTER TABLE "RepairResearchQuestion" ADD CONSTRAINT "RepairResearchQuestion_researchId_fkey" FOREIGN KEY ("researchId") REFERENCES "RepairResearch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RepairResearchQuestion" ADD CONSTRAINT "RepairResearchQuestion_askedByUserId_fkey" FOREIGN KEY ("askedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
