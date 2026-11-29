// Run from backend: node --env-file=.env scripts/normalize-catalog-skus.mjs
// Uses the reviewed, fixed mapping; safe to rerun and never renumbers new products.
import { readFile, writeFile } from 'node:fs/promises';
import { parse } from 'csv-parse/sync';
import { db } from '../src/db.js';
const root=new URL('../../',import.meta.url);
const mapping=parse(await readFile(new URL('outputs/product-sku-map.csv',root),'utf8'),{columns:true,skip_empty_lines:true});
if(mapping.length!==49||new Set(mapping.map(x=>x.sku)).size!==49)throw Error('Invalid SKU mapping');
const paths=['outputs/catalog-batch-2/inventory-import.csv','outputs/onedepot-facebook-catalog/first-batch-inventory.csv','outputs/onedepot-facebook-catalog/catalog-review.csv'];
const edits=[];
for(const path of paths){
 const url=new URL(path,root);let text;
 try{text=await readFile(url,'utf8');}catch(err){if(path.endsWith('/catalog-review.csv')&&err.code==='ENOENT')continue;throw err;}
 // Only replace complete first-column SKU cells; preserve every other field and original formatting.
 const lines=text.split(/(?<=\n)/);
 text=lines.map(line=>{const comma=line.indexOf(',');if(comma<0)return line;const old=line.slice(0,comma);const row=mapping.find(x=>x.oldSku===old);return row?row.sku+line.slice(comma):line;}).join('');
 edits.push({url,text});
}
try{
 let changed=0;
 await db.$transaction(async tx=>{
  for(const row of mapping){
   const old=await tx.product.findUnique({where:{sku:row.oldSku}});
   const current=await tx.product.findUnique({where:{sku:row.sku}});
   if(!old){if(current&&current.name===row.name)continue;throw Error(`Product missing or mismatched: ${row.oldSku}`);}
   if(current||old.archivedAt||old.name!==row.name)throw Error(`Product collision or changed identity: ${row.oldSku}`);
   const updated=await tx.product.updateMany({where:{id:old.id,sku:row.oldSku,version:old.version,archivedAt:null},data:{sku:row.sku,version:{increment:1}}});
   if(updated.count!==1)throw Error(`Product changed during update: ${row.oldSku}`);
   changed++;
  }
 },{timeout:15000});
 for(const {url,text} of edits)await writeFile(url,text);
 console.log(`Updated ${changed} product codes; synchronized import/review files. Historical transactions preserved.`);
}finally{await db.$disconnect();}
