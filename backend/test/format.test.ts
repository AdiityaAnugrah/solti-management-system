import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canonical,money,num } from '../../frontend/src/format.js';
test('input Indonesia dibaca eksplisit tanpa parseFloat',()=>{assert.equal(canonical('25.000'),'25000');assert.equal(canonical('0,5'),'0.5');assert.equal(canonical('Rp 2.281,85'),'2281.85');assert.equal(canonical('1.2'),'INVALID');assert.equal(canonical('abc'),'INVALID');});
test('format Rupiah sesuai keputusan pengguna',()=>{assert.equal(money('250000'),'Rp250.000');assert.equal(money('2281.85',2),'Rp2.281,85');assert.equal(num('0.5'),'0,5');});
test('string desimal besar tidak kehilangan presisi karena Number coercion',()=>assert.equal(money('9007199254740993.25',2),'Rp9.007.199.254.740.993,25'));
