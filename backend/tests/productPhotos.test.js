import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readdir, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { crc32 } from 'node:zlib';
import { productPhotoExtension, storeProductPhoto, maxProductPhotoBytes } from '../src/productPhotos.js';
import { matchPhotoFiles, photoProblem } from '../../ISANDE1 Prototype/src/photoRules.js';

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a8a0AAAAASUVORK5CYII=', 'base64');
test('camera JPEG and WebP photos are accepted with the correct media type', async () => {
 assert.equal(productPhotoExtension(await readFile(new URL('./fixtures/product-photo.jpg',import.meta.url)), 'image/jpeg'), 'jpg');
 assert.equal(productPhotoExtension(await readFile(new URL('./fixtures/product-photo.webp',import.meta.url)), 'image/webp'), 'webp');
 const malformed=Buffer.alloc(20,255);malformed[1]=216;malformed[19]=217;
 assert.throws(()=>productPhotoExtension(malformed,'image/jpeg'),{status:400});
});
test('photo uploads reject unsupported, disguised, empty and oversized content', () => {
 assert.equal(productPhotoExtension(png, 'image/png'), 'png');
 for (const [body,type] of [[Buffer.from('<svg/>'),'image/svg+xml'], [png,'image/jpeg'], [Buffer.alloc(0),'image/png'], [png.subarray(0,24),'image/png'], [Buffer.alloc(maxProductPhotoBytes+1),'image/png']]) {
  assert.throws(()=>productPhotoExtension(body,type),{status:400});
 }
 const bomb=Buffer.from(png);bomb.writeUInt32BE(20000,16);
 assert.throws(()=>productPhotoExtension(bomb,'image/png'),/too large to display/);
});
test('identical upload retries reuse immutable photo bytes and a safe generated path',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'onedepot-photo-test-'));
 try {
  const [a,b]=await Promise.all([storeProductPhoto(png,'image/png',dir),storeProductPhoto(png,'image/png',dir)]);
  assert.equal(a,b);assert.match(a,/^\/product-photos\/uploads\/[a-f0-9]{64}\.png$/);
  const names=await readdir(dir);assert.equal(names.length,1);assert.deepEqual(await readFile(join(dir,names[0])),png);
 } finally {await rm(dir,{recursive:true,force:true});}
});
test('concurrent uploads publish complete assets before returning a public path',async()=>{
 const text=Buffer.concat([Buffer.from('Comment\0'),Buffer.alloc(3*1024*1024,97)]);
 const type=Buffer.from('tEXt');const chunk=Buffer.alloc(text.length+12);
 chunk.writeUInt32BE(text.length,0);type.copy(chunk,4);text.copy(chunk,8);
 chunk.writeUInt32BE(crc32(Buffer.concat([type,text])),chunk.length-4);
 const image=Buffer.concat([png.subarray(0,-12),chunk,png.subarray(-12)]);
 const dir=await mkdtemp(join(tmpdir(),'onedepot-photo-race-'));
 try {
  await Promise.all(Array.from({length:8},async()=>{
   const path=await storeProductPhoto(image,'image/png',dir);
   assert.deepEqual(await readFile(join(dir,path.split('/').pop())),image);
  }));
  assert.equal((await readdir(dir)).length,1);
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('batch matching prefers exact SKU, allows unique names, and leaves ambiguity for owner review',()=>{
 const products=[{sku:'OD-0050',name:'Tactical Vest'},{sku:'OD-0051',name:'Carry Bag'},{sku:'OD-0052',name:'Same name'},{sku:'OD-0053',name:'Same name'}];
 const files=[{name:'od_0050.JPG'},{name:'Tactical Vest.png'},{name:'Carry Bag.webp'},{name:'Same name.jpg'},{name:'unrelated.jpg'}];
 const result=matchPhotoFiles(products,files);
 assert.equal(result['OD-0050'],files[0]);assert.equal(result['OD-0051'],files[2]);
 assert.equal(result['OD-0052'],undefined);assert.equal(result['OD-0053'],undefined);
 assert.deepEqual(Object.keys(matchPhotoFiles(products,[{name:'OD-0050.jpg'},{name:'OD-0050.png'}])),[]);
});
test('owner receives actionable messages for unsupported or oversized files',()=>{
 assert.match(photoProblem({name:'photo.heic',type:'image/heic',size:10}),/export it as JPG/);
 assert.match(photoProblem({name:'photo.jpg',type:'image/jpeg',size:maxProductPhotoBytes+1}),/5 MB/);
 assert.equal(photoProblem({name:'photo.png',type:'',size:100}), '');
});
