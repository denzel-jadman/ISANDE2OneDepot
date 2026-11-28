-- AlterTable
ALTER TABLE `CustomerOrderRequest` ADD COLUMN `customerId` INTEGER NULL;

-- CreateIndex
CREATE INDEX `CustomerOrderRequest_customerId_id_idx` ON `CustomerOrderRequest`(`customerId`, `id`);

-- AddForeignKey
ALTER TABLE `CustomerOrderRequest` ADD CONSTRAINT `CustomerOrderRequest_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `RepairAccount`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
