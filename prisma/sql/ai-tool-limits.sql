-- Run before deploying the new Prisma client. Existing exam and resume purchases stay intact.
ALTER TABLE "Profile"
  ADD COLUMN IF NOT EXISTS "doubtsUsed" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "pdfGenerationsUsed" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "hasUnlockedDoubts" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "hasUnlockedPdf" BOOLEAN NOT NULL DEFAULT false;
