const fs = require('fs');
const path = require('path');
const assert = require('assert');

const src = fs.readFileSync(path.join(__dirname, '..', 'stok.gs'), 'utf8');
const hitungStok = new Function(src + '\nreturn hitungStok;')();

const D = s => new Date(s);
const masterWadah = [['Wadah A', 'Pot A', 'Media A', 'Seedling'], ['Wadah B', 'Pot B', 'Media B', 'Remaja']];
const katalog = [['K1', 'Anggrek 1', 'Dendrobium', 'KP1', '', 'Spesies'], ['K2', 'Anggrek 2', '', '', '', '']];
const t1 = D('2026-01-02T00:00:00Z');
const t2 = D('2026-01-01T00:00:00Z');
const t3 = D('2026-01-03T00:00:00Z');

function run(partial) {
  return hitungStok(Object.assign({
    penerimaan: [], distribusi: [], perpindahan: [], split: [], stokKeluar: [],
    opname: [], minus: [], masterWadah: [], katalog: []
  }, partial));
}

// 1. penerimaan + distribusi, nama & fase lookup
let r = run({
  penerimaan: [[t1, 'N1', 'C1', 'K1', 10, 10, 'Wadah A', 'Tervalidasi']],
  distribusi: [[t3, 'R1', 'C1', 'Budi', 'Wadah A', 'K1', 3, 1000, 3000]],
  masterWadah, katalog
});
assert.deepStrictEqual(r, [['K1', 'Anggrek 1', 'Wadah A', 'Seedling', t1, 10, 3, 7]]);

// 2. perpindahan keluar/masuk + tanggal paling awal
r = run({
  penerimaan: [[t1, 'N1', 'C1', 'K1', 10, 10, 'Wadah A', 'Tervalidasi']],
  perpindahan: [[t2, 'TRF1', 'K1', 'Wadah A', 'Wadah B', 2, '']],
  masterWadah, katalog
});
assert.deepStrictEqual(r, [
  ['K1', 'Anggrek 1', 'Wadah A', 'Seedling', t2, 10, 2, 8],
  ['K1', 'Anggrek 1', 'Wadah B', 'Remaja', t2, 2, 0, 2]
]);

// 3. split: awal keluar, akhir masuk, qtyAkhir 0 valid
r = run({
  split: [[t1, 'SPL1', 'Split', 'K1', 'Wadah A', 5, 4], [t1, 'SPL2', 'Keiki', 'K1', 'Wadah A', 1, 0]]
});
assert.deepStrictEqual(r, [['K1', '', 'Wadah A', '', t1, 4, 6, -2]]);

// 4. opname hanya disetujui; + masuk, - keluar
r = run({
  opname: [
    [t1, 'K1', 'Wadah A', 8, 10, -2, '', 'disetujui'],
    [t1, 'K1', 'Wadah A', 1, 10, -9, '', 'pending'],
    [t1, 'K1', 'Wadah A', 9, 10, -1, '', 'ditolak'],
    [t2, 'K2', 'Wadah B', 5, 2, 3, '', ' Disetujui ']
  ]
});
assert.deepStrictEqual(r, [
  ['K1', '', 'Wadah A', '', t1, 0, 2, -2],
  ['K2', '', 'Wadah B', '', t2, 3, 0, 3]
]);

// 5. minus: hanya disetujui; Jumlah bertanda
r = run({
  minus: [
    [t1, 'K1', 'Anggrek 1', 'Wadah A', -4, '', 'disetujui', 'a@b'],
    [t1, 'K1', 'Anggrek 1', 'Wadah A', -5, '', 'pending', ''],
    [t2, 'K2', 'Anggrek 2', 'Wadah B', 2, '', 'disetujui', 'a@b']
  ],
  masterWadah, katalog
});
assert.deepStrictEqual(r, [
  ['K1', 'Anggrek 1', 'Wadah A', 'Seedling', t1, 0, 4, -4],
  ['K2', 'Anggrek 2', 'Wadah B', 'Remaja', t2, 2, 0, 2]
]);

// 6. wadah tidak ada di master -> fase '' tetap muncul; stok keluar lain mengurangi; sel kosong = 0
r = run({
  stokKeluar: [[t1, 'REF1', 'Rusak', 'K1', 'Wadah X', 2, ''], [t1, 'REF2', 'Rusak', 'K1', 'Wadah X', null, '']],
  masterWadah, katalog
});
assert.deepStrictEqual(r, [['K1', 'Anggrek 1', 'Wadah X', '', t1, 0, 2, -2]]);

// 7. urutan kode lalu wadah
r = run({
  penerimaan: [[t1, 'N1', 'C1', 'K2', 1, 1, 'Wadah B', ''], [t1, 'N1', 'C1', 'K2', 1, 1, 'Wadah A', ''], [t1, 'N1', 'C1', 'K1', 1, 1, 'Wadah B', '']],
  masterWadah, katalog
});
assert.deepStrictEqual(r.map(x => [x[0], x[2]]), [['K1', 'Wadah B'], ['K2', 'Wadah A'], ['K2', 'Wadah B']]);

// 8. transaksi bernilai 0 tidak membuat baris
r = run({ distribusi: [[t1, 'R1', 'C1', 'Budi', 'Wadah A', 'K1', 0, 0, 0]] });
assert.deepStrictEqual(r, []);

console.log('OK 8 kasus');
