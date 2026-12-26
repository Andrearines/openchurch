-- AlterTable
ALTER TABLE "SiteImage" ADD COLUMN IF NOT EXISTS "sedeId" TEXT;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "SiteImage_sedeId_slot_position_idx" ON "SiteImage"("sedeId", "slot", "position");

-- AddForeignKey
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'SiteImage_sedeId_fkey'
  ) THEN
    ALTER TABLE "SiteImage" ADD CONSTRAINT "SiteImage_sedeId_fkey" FOREIGN KEY ("sedeId") REFERENCES "Sede"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END
$$;

-- AlterTable
ALTER TABLE "Sede" ADD COLUMN IF NOT EXISTS "siteTitle" TEXT,
ADD COLUMN IF NOT EXISTS "contactEmail" TEXT,
ADD COLUMN IF NOT EXISTS "phone" TEXT;
