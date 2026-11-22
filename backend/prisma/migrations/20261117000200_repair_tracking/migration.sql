-- CreateTable
CREATE TABLE `RepairTicket` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `trackingKey` VARCHAR(36) NOT NULL,
    `customerName` VARCHAR(160) NOT NULL,
    `item` VARCHAR(160) NOT NULL,
    `issue` VARCHAR(1000) NOT NULL,
    `status` ENUM('RECEIVED', 'IN_REPAIR', 'READY_FOR_PICKUP', 'PICKED_UP') NOT NULL DEFAULT 'RECEIVED',
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `RepairTicket_trackingKey_key`(`trackingKey`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
