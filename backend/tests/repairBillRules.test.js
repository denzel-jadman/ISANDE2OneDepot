import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cents,pesos,billTotal,requireBuildDeposit,requirePaidBill} from '../src/repairBillRules.js';
const ticket={jobType:'REPAIR',serviceFee:'700.00',quoteTotal:null,approvedTotal:null,payments:[],partSales:[]};
test('labor plus parts uses saved price snapshots',()=>{assert.equal(pesos(billTotal({...ticket,partSales:[{items:[{price:'250.00',quantity:2}]}]})),'1200.00');});
test('money parsing rejects negative and fractional cents',()=>{assert.throws(()=>cents('-1'));assert.throws(()=>cents('1.001'));assert.equal(cents('700.01'),70001n);});
test('builds require quotation and rounded-up half deposit',()=>{assert.throws(()=>requireBuildDeposit({...ticket,jobType:'BUILD'}));assert.throws(()=>requireBuildDeposit({...ticket,jobType:'BUILD',quoteTotal:'1000.01',payments:[{amount:'500.00'}]}));assert.doesNotThrow(()=>requireBuildDeposit({...ticket,jobType:'BUILD',quoteTotal:'1000.01',payments:[{amount:'500.01'}]}));assert.doesNotThrow(()=>requireBuildDeposit(ticket));});
test('release needs owner-approved bill and exact full payment',()=>{assert.throws(()=>requirePaidBill(ticket));assert.throws(()=>requirePaidBill({...ticket,approvedTotal:'700.00',payments:[{amount:'699.99'}]}));assert.doesNotThrow(()=>requirePaidBill({...ticket,approvedTotal:'950',payments:[{amount:'500.01'},{amount:'449.99'}]}));});
test('recorded refunds reduce net paid and permit release only at the settled total',()=>{
 const refunded={...ticket,approvedTotal:'700.00',payments:[{amount:'1000.00'}],refunds:[{amount:'300.00'}]};
 assert.doesNotThrow(()=>requirePaidBill(refunded));
 assert.throws(()=>requirePaidBill({...refunded,refunds:[{amount:'299.99'}]}));
 assert.throws(()=>requirePaidBill({...refunded,refunds:[{amount:'300.01'}]}));
});
test('voided parts and payments remain historical but do not affect current bill or release',()=>{
 const corrected={...ticket,approvedTotal:'700',partSales:[{voidedAt:new Date(),items:[{price:'500',quantity:2}]}],payments:[{amount:'700',voidedAt:new Date()}]};
 assert.equal(billTotal(corrected),70000n);
 assert.throws(()=>requirePaidBill(corrected));
 assert.doesNotThrow(()=>requirePaidBill({...corrected,payments:[...corrected.payments,{amount:'700'}]}));
});
