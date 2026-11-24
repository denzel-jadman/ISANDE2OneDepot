import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cents,pesos,billTotal,requireBuildDeposit,requirePaidBill} from '../src/repairBillRules.js';
const ticket={jobType:'REPAIR',serviceFee:'700.00',quoteTotal:null,approvedTotal:null,payments:[],partSales:[]};
test('labor plus parts uses saved price snapshots',()=>{assert.equal(pesos(billTotal({...ticket,partSales:[{items:[{price:'250.00',quantity:2}]}]})),'1200.00');});
test('money parsing rejects negative and fractional cents',()=>{assert.throws(()=>cents('-1'));assert.throws(()=>cents('1.001'));assert.equal(cents('700.01'),70001n);});
test('builds require quotation and rounded-up half deposit',()=>{assert.throws(()=>requireBuildDeposit({...ticket,jobType:'BUILD'}));assert.throws(()=>requireBuildDeposit({...ticket,jobType:'BUILD',quoteTotal:'1000.01',payments:[{amount:'500.00'}]}));assert.doesNotThrow(()=>requireBuildDeposit({...ticket,jobType:'BUILD',quoteTotal:'1000.01',payments:[{amount:'500.01'}]}));assert.doesNotThrow(()=>requireBuildDeposit(ticket));});
test('release needs owner-approved bill and exact full payment',()=>{assert.throws(()=>requirePaidBill(ticket));assert.throws(()=>requirePaidBill({...ticket,approvedTotal:'700.00',payments:[{amount:'699.99'}]}));assert.doesNotThrow(()=>requirePaidBill({...ticket,approvedTotal:'950',payments:[{amount:'500.01'},{amount:'449.99'}]}));});
