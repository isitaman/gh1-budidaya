const fs = require('fs');
const path = require('path');
const assert = require('assert');

function load(file, names) {
  const src = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
  return new Function(src + '\nreturn {' + names.join(',') + '};')();
}

const api = load('api-core.gs', ['prosesApi_', 'kodeError_', 'formatSukses_', 'formatError_', 'API_ACTIONS']);

function ctx(over) {
  const calls = { auth: 0, h: [] };
  const base = {
    authExempt: ['ping'],
    handlers: {
      ping: () => ({ pong: true }),
      tambah: (p) => { calls.h.push(p); return { ok: true, nama: p.nama }; },
      kurang: () => { throw new Error('Stok kurang: K1 @ W (tersedia 0, butuh 2)'); },
      berubah: () => { throw new Error('Data sudah berubah, muat ulang'); },
      rahasia: () => { throw new Error('Exception: sheet internal bocor'); }
    },
    verifyToken: (t) => { calls.auth++; if (t === 'valid') return { email: 'a@b.c' }; throw new Error('TOKEN_KEDALUWARSA'); }
  };
  return { c: Object.assign(base, over || {}), calls };
}

// sukses + auth
let x = ctx();
let r = api.prosesApi_({ action: 'tambah', token: 'valid', payload: { nama: 'Dewasa' } }, x.c);
assert.strictEqual(r.status, 'ok');
assert.deepStrictEqual(r.body, { ok: true, data: { ok: true, nama: 'Dewasa' } });
assert.strictEqual(x.calls.auth, 1);
assert.deepStrictEqual(x.calls.h, [{ nama: 'Dewasa' }]);

// ping tanpa token
x = ctx();
r = api.prosesApi_({ action: 'ping', payload: {} }, x.c);
assert.strictEqual(r.status, 'ok');
assert.strictEqual(x.calls.auth, 0);
assert.deepStrictEqual(r.body.data, { pong: true });

// token invalid
x = ctx();
r = api.prosesApi_({ action: 'tambah', token: 'x', payload: {} }, x.c);
assert.strictEqual(r.status, 'error');
assert.strictEqual(r.body.ok, false);
assert.strictEqual(r.body.error.code, 'TOKEN_KEDALUWARSA');

// tanpa token
x = ctx();
r = api.prosesApi_({ action: 'tambah', payload: {} }, x.c);
assert.strictEqual(r.status, 'error');
assert.strictEqual(r.body.error.code, 'AKSES_DITOLAK');
assert.strictEqual(x.calls.auth, 0);

// body rusak / tanpa action
['', null, '{bukan objek}', {}, { action: '' }, { action: 12 }] .forEach(function (b) {
  const res = api.prosesApi_(b, ctx().c);
  assert.strictEqual(res.status, 'error');
  assert.strictEqual(res.body.error.code, 'VALIDASI');
});

// action tak dikenal
r = api.prosesApi_({ action: 'tidakAda', token: 'valid', payload: {} }, ctx().c);
assert.strictEqual(r.body.error.code, 'NOT_FOUND');

// Stok kurang
r = api.prosesApi_({ action: 'kurang', token: 'valid', payload: {} }, ctx().c);
assert.strictEqual(r.body.error.code, 'STOK_KURANG');
assert.ok(r.body.error.message.indexOf('Stok kurang') === 0);

// Data berubah
r = api.prosesApi_({ action: 'berubah', token: 'valid' }, ctx().c);
assert.strictEqual(r.body.error.code, 'DATA_BERUBAH');

// internal disamarkan
r = api.prosesApi_({ action: 'rahasia', token: 'valid' }, ctx().c);
assert.strictEqual(r.body.error.code, 'INTERNAL');
assert.strictEqual(r.body.error.message, 'Terjadi kesalahan server');

// kodeError_ validasi
assert.strictEqual(api.kodeError_('Fase wajib diisi'), 'VALIDASI');
assert.strictEqual(api.kodeError_('Kode tidak ditemukan di LIST'), 'VALIDASI');
assert.strictEqual(api.kodeError_('Qty melebihi batas'), 'VALIDASI');
assert.strictEqual(api.kodeError_('Token wajib diisi'), 'VALIDASI');
assert.strictEqual(api.kodeError_('Terlalu banyak percobaan login. Coba lagi.'), 'VALIDASI');

// registry actions lengkap
const wajib = ['ping', 'getMasterData', 'getWadahTanamAktif', 'tambahFase', 'ubahFase', 'hapusFase', 'tambahPot', 'ubahPot', 'hapusPot', 'tambahMedia', 'ubahMedia', 'hapusMedia', 'tambahWadah', 'hapusWadah', 'getRiwayatDistribusi', 'simpanDistribusi', 'gantiDistribusi', 'hapusDistribusi', 'generateSuratJalanHtml', 'downloadSuratJalanPdf', 'getNotaList', 'getDistribusiByNota', 'simpanValidasi', 'getRiwayatPerpindahan', 'simpanPerpindahan', 'gantiPerpindahan', 'hapusPerpindahan', 'hapusPerpindahanBaris', 'getRiwayatSplit', 'simpanSplit', 'gantiSplit', 'hapusSplit', 'getStokByKodeWadah', 'getRiwayatStokKeluar', 'simpanStokKeluar', 'ubahStokKeluar', 'hapusStokKeluar', 'getDashboardOpname', 'getStokSistem', 'simpanOpnameMassal', 'getRiwayatOpname', 'ubahOpname', 'hapusOpname', 'getStokMinus', 'simpanPenyesuaian', 'setujuiPenyesuaian', 'getRiwayatPenyesuaian', 'ubahPenyesuaian', 'hapusPenyesuaian', 'getRiwayatKode', 'getDaftarKode', 'updateRingkasanStok', 'getStokData', 'getKatalogList'];
assert.strictEqual(api.API_ACTIONS.length, new Set(api.API_ACTIONS).size);
wajib.forEach(function (a) { assert.ok(api.API_ACTIONS.indexOf(a) >= 0, 'kurang: ' + a); });
assert.ok(api.API_ACTIONS.indexOf('ubahWadah') < 0);
assert.ok(Object.keys(ctx().c.handlers).length > 0);

// format helpers
assert.deepStrictEqual(api.formatSukses_(1), { ok: true, data: 1 });
const f = api.formatError_(new Error('wajib diisi'));
assert.deepStrictEqual(f, { ok: false, error: { code: 'VALIDASI', message: 'wajib diisi' } });

console.log('OK api-core');
