-- AlterTable
ALTER TABLE "Farm" ADD COLUMN     "careTemplateSeeded" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "CareTemplateTask" (
    "id" UUID NOT NULL,
    "farmId" UUID NOT NULL,
    "dayAge" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'CARE',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CareTemplateTask_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CareTemplateTask_farmId_dayAge_idx" ON "CareTemplateTask"("farmId", "dayAge");

-- AddForeignKey
ALTER TABLE "CareTemplateTask" ADD CONSTRAINT "CareTemplateTask_farmId_fkey" FOREIGN KEY ("farmId") REFERENCES "Farm"("id") ON DELETE CASCADE ON UPDATE CASCADE;
