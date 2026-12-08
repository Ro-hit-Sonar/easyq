-- AlterTable
ALTER TABLE "staff" ADD COLUMN     "invite_token" TEXT,
ADD COLUMN     "user_id" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "staff_user_id_key" ON "staff"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "staff_invite_token_key" ON "staff"("invite_token");

