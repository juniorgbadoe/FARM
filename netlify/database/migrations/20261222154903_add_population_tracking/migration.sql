-- CreateEnum
CREATE TYPE "PopulationMovementType" AS ENUM ('SALE', 'DEATH', 'LOSS');

-- AlterTable
ALTER TABLE "Batch" ADD COLUMN     "isExisting" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "PopulationMovement" (
    "id" UUID NOT NULL,
    "batchId" UUID NOT NULL,
    "type" "PopulationMovementType" NOT NULL,
    "quantity" INTEGER NOT NULL,
    "movementDate" DATE NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PopulationMovement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PopulationMovement_batchId_movementDate_idx" ON "PopulationMovement"("batchId", "movementDate");

-- AddForeignKey
ALTER TABLE "PopulationMovement" ADD CONSTRAINT "PopulationMovement_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "Batch"("id") ON DELETE CASCADE ON UPDATE CASCADE;
