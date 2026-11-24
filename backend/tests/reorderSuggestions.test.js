import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stockSuggestions } from '../src/reorderSuggestions.js';
const supplier = { id: 1, name: 'General supplier', catalogConfigured: true };
const product = (extra = {}) => ({ id: 1, name: 'Item', sku: 'ITEM', quantity: 3, lowStockAt: 5, supplier, availableSuppliers: [{ supplier }], ...extra });
test('threshold boundary, zero threshold, archived and healthy items', () => {
 const rows=stockSuggestions([product({quantity:5}),product({id:2,quantity:0,lowStockAt:0}),product({id:3,quantity:6}),product({id:4,archivedAt:new Date()})],[]);
 assert.equal(rows.length,2);assert.equal(rows[0].id,2);assert.equal(rows[0].suggestedQuantity,1);assert.equal(rows[1].suggestedQuantity,5);
});
test('outstanding orders reduce suggestions and exclude received or damaged units', () => {
 const items=[{productId:1,orderedQuantity:10,receivedQuantity:3,damagedQuantity:2}];
 const [row]=stockSuggestions([product()],items);assert.equal(row.onOrder,5);assert.equal(row.suggestedQuantity,2);
 const [covered]=stockSuggestions([product()], [...items,{productId:1,orderedQuantity:10,receivedQuantity:0,damagedQuantity:0}]);assert.equal(covered.suggestedQuantity,0);
});
test('configured supplier must carry the item; shared alternatives retained', () => {
 const other={id:2,name:'Alternative',catalogConfigured:true};
 assert.deepEqual(stockSuggestions([product({availableSuppliers:[{supplier:other}]})],[])[0].suppliers,[{id:2,name:'Alternative'}]);
 assert.deepEqual(stockSuggestions([product({availableSuppliers:[]})],[])[0].suppliers,[]);
});
test('large thresholds remain within supported integer range', () => {
 assert.equal(stockSuggestions([product({quantity:0,lowStockAt:2147483647})],[])[0].suggestedQuantity,2147483647);
});
