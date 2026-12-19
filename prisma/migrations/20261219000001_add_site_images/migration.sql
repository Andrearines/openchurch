-- CreateTable
CREATE TABLE "SiteImage" (
    "id" TEXT NOT NULL,
    "settingsId" TEXT NOT NULL,
    "slot" TEXT NOT NULL,
    "objectKey" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "alt" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SiteImage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SiteImage_settingsId_slot_position_idx" ON "SiteImage"("settingsId", "slot", "position");

-- AddForeignKey
ALTER TABLE "SiteImage" ADD CONSTRAINT "SiteImage_settingsId_fkey" FOREIGN KEY ("settingsId") REFERENCES "ChurchSettings"("id") ON DELETE CASCADE ON UPDATE CASCADE;
