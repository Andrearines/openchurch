-- CreateEnum
CREATE TYPE "SermonStatus" AS ENUM ('draft', 'published');

-- CreateTable
CREATE TABLE "Sermon" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "audioKey" TEXT NOT NULL,
    "audioMime" TEXT NOT NULL,
    "audioSizeBytes" INTEGER NOT NULL,
    "coverKey" TEXT,
    "coverMime" TEXT,
    "coverSize" INTEGER,
    "sedeId" TEXT,
    "authorId" TEXT NOT NULL,
    "preachedAt" TIMESTAMP(3) NOT NULL,
    "passage" TEXT NOT NULL,
    "speaker" TEXT NOT NULL,
    "status" "SermonStatus" NOT NULL DEFAULT 'draft',
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Sermon_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Sermon_sedeId_slug_key" ON "Sermon"("sedeId", "slug");

-- CreateIndex
CREATE INDEX "Sermon_sedeId_status_idx" ON "Sermon"("sedeId", "status");

-- AddForeignKey
ALTER TABLE "Sermon" ADD CONSTRAINT "Sermon_sedeId_fkey" FOREIGN KEY ("sedeId") REFERENCES "Sede"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sermon" ADD CONSTRAINT "Sermon_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
