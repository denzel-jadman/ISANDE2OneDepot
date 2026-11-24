export function stockSuggestions(products, orderItems) {
  const incoming = new Map();
  for (const item of orderItems) {
    const outstanding = Math.max(0, item.orderedQuantity - item.receivedQuantity - item.damagedQuantity);
    incoming.set(item.productId, (incoming.get(item.productId) ?? 0) + outstanding);
  }
  return products.filter((p) => !p.archivedAt && p.quantity <= p.lowStockAt).map((p) => {
    const target = Math.min(2147483647, Math.max(1, p.lowStockAt * 2));
    const onOrder = incoming.get(p.id) ?? 0;
    const candidates = p.availableSuppliers.map(({ supplier }) => supplier);
    if (p.supplier && (!p.supplier.catalogConfigured || candidates.some(({ id }) => id === p.supplier.id))) {
      candidates.unshift(p.supplier);
    }
    const suppliers = [...new Map(candidates.map((s) => [s.id, { id: s.id, name: s.name }])).values()];
    return {
      id: p.id, sku: p.sku, name: p.name, quantity: p.quantity, lowStockAt: p.lowStockAt,
      target, onOrder, suggestedQuantity: Math.max(0, target - p.quantity - onOrder), suppliers,
    };
  }).sort((a, b) => (a.quantity === 0 ? 0 : 1) - (b.quantity === 0 ? 0 : 1) || a.name.localeCompare(b.name));
}
