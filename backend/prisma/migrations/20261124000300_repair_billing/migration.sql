-- AlterTable
ALTER TABLE `RepairTicket` ADD COLUMN `approvedTotal` DECIMAL(12, 2) NULL,
    ADD COLUMN `billApprovedAt` DATETIME(3) NULL,
    ADD COLUMN `billingVersion` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `jobType` ENUM('REPAIR', 'UPGRADE', 'BUILD') NOT NULL DEFAULT 'REPAIR',
    ADD COLUMN `quoteTotal` DECIMAL(12, 2) NULL,
    ADD COLUMN `serviceFee` DECIMAL(12, 2) NOT NULL DEFAULT 700;

-- CreateTable
CREATE TABLE `RepairPayment` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `ticketId` INTEGER NOT NULL,
    `requestId` VARCHAR(36) NOT NULL,
    `amount` DECIMAL(12, 2) NOT NULL,
    `method` ENUM('CASH', 'GCASH') NOT NULL,
    `reference` VARCHAR(120) NULL,
    `recordedBy` VARCHAR(254) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `RepairPayment_requestId_key`(`requestId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `RepairPayment` ADD CONSTRAINT `RepairPayment_ticketId_fkey` FOREIGN KEY (`ticketId`) REFERENCES `RepairTicket`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
