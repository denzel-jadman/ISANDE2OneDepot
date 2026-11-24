-- AlterTable
ALTER TABLE `Supplier` ADD COLUMN `catalogConfigured` BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE `SupplierProduct` (
    `supplierId` INTEGER NOT NULL,
    `productId` INTEGER NOT NULL,

    INDEX `SupplierProduct_productId_idx`(`productId`),
    PRIMARY KEY (`supplierId`, `productId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `SupplierProduct` ADD CONSTRAINT `SupplierProduct_supplierId_fkey` FOREIGN KEY (`supplierId`) REFERENCES `Supplier`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `SupplierProduct` ADD CONSTRAINT `SupplierProduct_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `Product`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
