import {test} from 'node:test';
import assert from 'node:assert/strict';
import {formatSku} from '../src/domain/sku.js';
import {skuInput} from '../src/domain/costing.js';
test('SKU automatically identifies products, raw goods, packaging and consumables',()=>{
 assert.equal(formatSku('product','Salt Bread',1),'PRD-SALT-BREAD-0001');assert.equal(formatSku('raw','Tepung Cakra',12),'BHN-TEPUNG-CAKRA-0012');assert.equal(formatSku('packaging','Box Roti',2),'KMS-BOX-ROTI-0002');assert.equal(formatSku('consumable','Sarung tangan',3),'BHP-SARUNG-TANGAN-0003');
});
test('SKU normalizes accents, spaces and punctuation',()=>{assert.equal(formatSku('product','  SÖLTI — Crème brûlée! ',9),'PRD-SOLTI-CREME-BRULEE-0009');});
test('SKU preserves unique number within 50 characters for long names',()=>{const s=formatSku('product','Nama produk '.repeat(20),2147483647,99);assert.ok(s.length<=50);assert.ok(s.endsWith('-2147483647-100'));assert.match(s,/^[A-Z0-9-]+$/);});
test('SKU has deterministic fallback and manual collision suffix',()=>{assert.equal(formatSku('product','你好',4),'PRD-PRODUK-0004');assert.equal(formatSku('raw','!!!',7),'BHN-BARANG-0007');assert.equal(formatSku('product','Salt Bread',1,1),'PRD-SALT-BREAD-0001-2');});
test('SKU allows blank/omitted for automatic mode but validates manual codes',()=>{assert.equal(skuInput.parse(undefined),'');assert.equal(skuInput.parse('  '),'');assert.equal(skuInput.parse(' LEGACY-01 '),'LEGACY-01');assert.equal(skuInput.safeParse('A').success,false);assert.equal(skuInput.safeParse('A'.repeat(51)).success,false);assert.equal(skuInput.safeParse('~AUTO~reserved').success,false);});
test('SKU rejects invalid sequence values',()=>{for(const id of[0,-1,1.5,NaN,Infinity])assert.throws(()=>formatSku('raw','Tepung',id));assert.throws(()=>formatSku('raw','Tepung',1,-1));});
