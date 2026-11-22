-- AlterTable
ALTER TABLE `RepairTicket` ADD COLUMN `customerId` INTEGER NULL,
    ADD COLUMN `diagnosis` VARCHAR(1000) NULL,
    ADD COLUMN `gunsmithId` INTEGER NULL,
    ADD COLUMN `workDone` VARCHAR(1000) NULL;

-- CreateTable
CREATE TABLE `RepairAccount` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(160) NOT NULL,
    `email` VARCHAR(254) NOT NULL,
    `role` ENUM('CUSTOMER', 'GUNSMITH') NOT NULL,
    `passwordHash` VARCHAR(128) NOT NULL,

    UNIQUE INDEX `RepairAccount_email_key`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `RepairTicket` ADD CONSTRAINT `RepairTicket_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `RepairAccount`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `RepairTicket` ADD CONSTRAINT `RepairTicket_gunsmithId_fkey` FOREIGN KEY (`gunsmithId`) REFERENCES `RepairAccount`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
