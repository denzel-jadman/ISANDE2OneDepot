CREATE TABLE `RepairRefund` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `ticketId` INTEGER NOT NULL,
    `requestId` VARCHAR(36) NOT NULL,
    `amount` DECIMAL(12, 2) NOT NULL,
    `method` ENUM('CASH', 'GCASH') NOT NULL,
    `reference` VARCHAR(120) NULL,
    `reason` VARCHAR(1000) NOT NULL,
    `recordedBy` VARCHAR(254) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    UNIQUE INDEX `RepairRefund_requestId_key`(`requestId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `RepairRefund` ADD CONSTRAINT `RepairRefund_ticketId_fkey` FOREIGN KEY (`ticketId`) REFERENCES `RepairTicket`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
