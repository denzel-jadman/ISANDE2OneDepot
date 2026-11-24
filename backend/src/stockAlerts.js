import { db } from "./db.js";

import { stockSuggestions } from "./reorderSuggestions.js";

export async function listStockAlerts(_req, res) {
  const alerts = await db.$transaction(async (tx) => {
    const products = await tx.product.findMany({
      where: { archivedAt: null },
      include: { supplier: true, availableSuppliers: { include: { supplier: true } } },
    });
    const items = await tx.purchaseOrderItem.findMany({
      where: { purchaseOrder: { status: { in: ["DRAFT", "SENT", "PARTIAL"] } } },
      select: { productId: true, orderedQuantity: true, receivedQuantity: true, damagedQuantity: true },
    });
    return stockSuggestions(products, items);
  });
  res.json({ alerts, checkedAt: new Date().toISOString() });
}
