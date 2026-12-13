// Audit artefak spesifikasi, bukan test aplikasi yang belum diimplementasikan.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import assert from 'node:assert/strict';
const root = dirname(fileURLToPath(import.meta.url));
const spec = await readFile(join(root, 'SPESIFIKASI-SOLTI.md'), 'utf8');
const snapshot = JSON.parse(await readFile(join(root, 'reference-snapshot.json'), 'utf8'));
const formula = JSON.parse(await readFile(join(root, 'reference-formulas.json'), 'utf8'));
const calculation = JSON.parse(await readFile(join(root, 'reference-calculation.json'), 'utf8'));
let count = 0;
function check(name, fn) { fn(); count++; console.log(`PASS ${name}`); }
check('8 tab sumber tersimpan dan cocok metadata', () => {
  assert.equal(snapshot.sheets.length, 8);
  assert.deepEqual(snapshot.sheets.map(s => s.sheetId), snapshot.source.sheets.map(s => s.properties.sheetId));
});
const ingredients = snapshot.sheets.find(s => s.title === 'INGREDIENT LIST');
check('157 baris bahan bernama; bukan checkbox kosong', () => {
  assert.equal(ingredients.values.filter((v, i) => i >= 10 && v[3]).length, 157);
});
check('28 kebutuhan referensi mempunyai kriteria penerimaan', () => {
  for (let i = 1; i <= 28; i++) assert.match(spec, new RegExp(`^\\| R${String(i).padStart(2, '0')} \\|[^\\n]+\\|$`, 'm'));
});
check('18 tambahan wajib mempunyai perilaku minimum', () => {
  for (let i = 1; i <= 18; i++) assert.match(spec, new RegExp(`^\\| A${String(i).padStart(2, '0')} \\|[^\\n]+\\|$`, 'm'));
});
check('40 skenario penerimaan mempunyai hasil yang diharapkan', () => {
  for (let i = 1; i <= 40; i++) assert.match(spec, new RegExp(`^\\| T${String(i).padStart(2, '0')} \\|[^\\n]+\\|$`, 'm'));
});
check('kontrak teknologi memakai Node/React/OpenLiteSpeed', () => {
  for (const term of ['Fastify', 'React', 'OpenLiteSpeed', 'decimal.js', 'systemd', 'mysql2']) assert.ok(spec.includes(term), term);
});
check('masalah diskon, markup, pajak dan review tercantum', () => {
  for (const term of ['diskon menaikkan harga', 'ini markup', '#VALUE!', '1900']) assert.ok(spec.includes(term), term);
});
const recipeSheet = formula.sheets.find(s => s.properties.title === 'Solti OG recipe 178');
const cells = new Map();
for (const grid of recipeSheet.data) for (const [r, row] of grid.rowData.entries()) {
  for (const [c, cell] of (row.values ?? []).entries()) {
    cells.set(`${String.fromCharCode(65 + grid.startColumn + c)}${grid.startRow + r + 1}`, cell);
  }
}
check('formula sumber membuktikan diskon dijumlahkan dan profit markup', () => {
  assert.equal(cells.get('L12').userEnteredValue.formulaValue, '=SUM(L9:L11)');
  assert.equal(cells.get('L11').userEnteredValue.formulaValue, '=L9*$C$13');
  assert.ok(cells.get('C14').userEnteredValue.stringValue);
});
// Rational arithmetic dengan BigInt agar audit tidak memakai pembulatan IEEE-754.
const gcd = (a, b) => b ? gcd(b, a % b) : a;
const frac = (n, d = 1n) => { const g = gcd(n, d); return [n / g, d / g]; };
const add = (a, b) => frac(a[0] * b[1] + b[0] * a[1], a[1] * b[1]);
const mul = (a, b) => frac(a[0] * b[0], a[1] * b[1]);
const fromDecimal = n => {
  const s = String(n), parts = s.split('.');
  return frac(BigInt(parts.join('')), 10n ** BigInt(parts[1]?.length ?? 0));
};
const calculationCells = new Map();
for (const sheet of calculation.sheets) for (const grid of sheet.data) {
  for (const [r, row] of grid.rowData.entries()) for (const [c, cell] of (row.values ?? []).entries()) {
    calculationCells.set(`${String.fromCharCode(65 + grid.startColumn + c)}${grid.startRow + r + 1}`, cell);
  }
}
const inputValue = address => fromDecimal(calculationCells.get(address).effectiveValue.numberValue);
const divide = (a, b) => mul(a, [b[1], b[0]]);
const rounded = a => ((a[0] * 2n + a[1]) / (a[1] * 2n)).toString();
let total = [0n, 1n];
for (let row = 19; row <= 32; row++) {
  total = add(total, divide(mul(inputValue(`D${row}`), inputValue(`G${row}`)), inputValue(`F${row}`)));
}
check('golden source 14 baris: bahan Rp406169; per pcs Rp2282', () => {
  assert.equal(rounded(total), '406169');
  assert.equal(rounded(divide(total, inputValue('C10'))), '2282');
});
check('golden source markup 177%: harga batch Rp1125089; pcs Rp6321', () => {
  const price = mul(total, add([1n, 1n], inputValue('C13')));
  assert.equal(rounded(price), '1125089');
  assert.equal(rounded(divide(price, inputValue('C10'))), '6321');
});
check('scaffold PHP dinyatakan bukan implementasi final', () => {
  assert.ok(spec.includes('bukan schema final'));
  assert.ok(spec.includes('belum menyatakan aplikasi lulus'));
});
console.log(`RESULT ${count} checks passed; application tests NOT RUN (planning only).`);
