CREATE TABLE `GunsmithPayout` (
 `id` INTEGER NOT NULL AUTO_INCREMENT, `requestId` VARCHAR(36) NOT NULL,
 `requestHash` CHAR(64) NOT NULL, `gunsmithId` INTEGER NOT NULL,
 `method` ENUM('CASH','GCASH') NOT NULL, `reference` VARCHAR(120) NULL,
 `recordedBy` VARCHAR(254) NOT NULL, `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 UNIQUE INDEX `GunsmithPayout_requestId_key` (`requestId`), PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE `GunsmithPayoutItem` (
 `id` INTEGER NOT NULL AUTO_INCREMENT, `payoutId` INTEGER NOT NULL,
 `ticketId` INTEGER NOT NULL, `item` VARCHAR(160) NOT NULL, `amount` DECIMAL(12,2) NOT NULL,
 UNIQUE INDEX `GunsmithPayoutItem_ticketId_key` (`ticketId`), PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `GunsmithPayout` ADD CONSTRAINT `GunsmithPayout_gunsmithId_fkey` FOREIGN KEY (`gunsmithId`) REFERENCES `RepairAccount` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `GunsmithPayoutItem` ADD CONSTRAINT `GunsmithPayoutItem_payoutId_fkey` FOREIGN KEY (`payoutId`) REFERENCES `GunsmithPayout` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `GunsmithPayoutItem` ADD CONSTRAINT `GunsmithPayoutItem_ticketId_fkey` FOREIGN KEY (`ticketId`) REFERENCES `RepairTicket` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
