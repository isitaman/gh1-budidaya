function assert_(cond, msg) {
  if (!cond) throw new Error(msg);
}

function sheet_(nama) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(nama);
  if (!sh) throw new Error('Sheet tidak ditemukan: ' + nama + '. Jalankan setupSpreadsheet() dulu.');
  return sh;
}

function readRows_(nama) {
  const sh = sheet_(nama);
  const last = sh.getLastRow();
  if (last < 2) return [];
  const numCols = Math.max(sh.getLastColumn(), 1);
  return sh.getRange(2, 1, last - 1, numCols).getValues()
    .filter(r => r.some(c => c !== '' && c !== null && c !== undefined));
}

/** Baris data + rowIndex asli sheet (baris 1 = header). Baris kosong dilewati tanpa menggeser rowIndex. */
function readRowsIndexed_(nama) {
  const sh = sheet_(nama);
  const last = sh.getLastRow();
  if (last < 2) return [];
  const vals = sh.getRange(2, 1, last - 1, Math.max(sh.getLastColumn(), 1)).getValues();
  const out = [];
  vals.forEach(function (r, i) {
    if (r.some(function (c) { return c !== '' && c != null; })) out.push({ rowIndex: i + 2, row: r });
  });
  return out;
}

/** Ambil baris rowIndex dan pastikan isinya masih cocok dengan klien; kalau tidak, tolak. */
function ambilBarisCocok_(nama, rowIndex, cocok) {
  assert_(Number.isInteger(rowIndex) && rowIndex >= 2, 'Indeks baris tidak valid');
  const sh = sheet_(nama);
  assert_(rowIndex <= sh.getLastRow(), 'Data sudah berubah, muat ulang');
  const cur = sh.getRange(rowIndex, 1, 1, HEADER[nama].length).getValues()[0];
  assert_(cur.some(function (c) { return c !== '' && c != null; }), 'Data sudah berubah, muat ulang');
  assert_(cocok(cur), 'Data sudah berubah, muat ulang');
  return cur;
}

function writeSheet_(nama, rows) {
  const sh = sheet_(nama);
  const header = HEADER[nama];
  assert_(header, 'Header tidak dikenal: ' + nama);
  let numCols = header.length;
  rows.forEach(r => { if (r.length > numCols) numCols = r.length; });
  const pad = (arr, n) => arr.concat(new Array(Math.max(n - arr.length, 0)).fill(''));
  const all = [pad(header.slice(), numCols)].concat(rows.map(r => pad(r.slice(), numCols)));
  sh.clearContents();
  sh.getRange(1, 1, all.length, numCols).setValues(all);
}

function withLock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}

function esc_(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function toDate_(v) {
  if (v instanceof Date) return isNaN(v.getTime()) ? null : new Date(v.getTime());
  if (v === '' || v == null) return null;
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
}

function iso_(v) {
  const d = toDate_(v);
  return d ? Utilities.formatDate(d, 'UTC', "yyyy-MM-dd'T'HH:mm:ss.SSS'Z'") : '';
}

function fmtTanggal_(v, pola) {
  const d = toDate_(v);
  if (!d) return '';
  return Utilities.formatDate(d, Session.getScriptTimeZone(), pola || 'dd/MM/yyyy HH:mm');
}

function tglInput_(v) {
  if (v === '' || v == null) return new Date();
  const d = toDate_(v);
  assert_(d, 'Tanggal tidak valid');
  return d;
}

function intPos_(v, label) {
  assert_(v !== '' && v != null && typeof v !== 'boolean', label + ' wajib diisi');
  const n = Number(v);
  assert_(Number.isInteger(n) && n > 0, label + ' harus bilangan bulat > 0');
  return n;
}

function intNonNeg_(v, label) {
  assert_(v !== '' && v != null && typeof v !== 'boolean', label + ' wajib diisi');
  const n = Number(v);
  assert_(Number.isInteger(n) && n >= 0, label + ' harus bilangan bulat >= 0');
  return n;
}

function intNonZero_(v, label) {
  assert_(v !== '' && v != null && typeof v !== 'boolean', label + ' wajib diisi');
  const n = Number(v);
  assert_(Number.isInteger(n) && n !== 0, label + ' harus bilangan bulat != 0');
  return n;
}

function strWajib_(v, label) {
  const s = String(v == null ? '' : v).trim();
  assert_(s !== '', label + ' wajib diisi');
  return s;
}

function normKode_(v) {
  return String(v == null ? '' : v).trim().toUpperCase();
}

function getKatalogMap_() {
  const m = {};
  readRows_(SH.katalog).forEach(r => {
    const kode = String(r[0] == null ? '' : r[0]).trim();
    if (!kode) return;
    const key = kode.toUpperCase();
    if (m[key]) return;
    m[key] = {
      kode: kode,
      nama: String(r[1] == null ? '' : r[1]),
      genus: String(r[2] == null ? '' : r[2]),
      kodePersamaan: String(r[3] == null ? '' : r[3]),
      jenis: String(r[5] == null ? '' : r[5])
    };
  });
  return m;
}

function canonicalKode_(kode, katalog) {
  const key = normKode_(kode);
  assert_(key !== '', 'Kode wajib diisi');
  const found = (katalog || getKatalogMap_())[key];
  assert_(found, 'Kode tidak ditemukan di LIST KODE TO SHARE: ' + key);
  return found.kode;
}

function canonicalWadah_(w) {
  const s = String(w == null ? '' : w).trim();
  assert_(s !== '', 'Wadah Tanam wajib dipilih');
  const found = readRows_(SH.wadah).find(r => String(r[0]).trim().toLowerCase() === s.toLowerCase());
  assert_(found, 'Wadah Tanam tidak ditemukan di master: ' + s);
  return String(found[0]).trim();
}

function getFaseWadah_(w) {
  const s = String(w == null ? '' : w).trim().toLowerCase();
  const found = readRows_(SH.wadah).find(r => String(r[0]).trim().toLowerCase() === s);
  return found ? String(found[3] == null ? '' : found[3]).trim() : '';
}

function cekKurang_(permintaan, stokMap, izinkanMinus) {
  const kurang = [];
  Object.keys(permintaan).forEach(k => {
    const p = permintaan[k];
    const sisa = Number(stokMap[k]) || 0;
    if (p.qty > sisa) kurang.push(p.kode + ' @ ' + p.wadah + ' (tersedia ' + sisa + ', butuh ' + p.qty + ')');
  });
  if (kurang.length && izinkanMinus !== true) {
    throw new Error('Stok kurang: ' + kurang.join('; '));
  }
}

function namaUnik_(list, nama, label, kecuali) {
  const low = nama.toLowerCase();
  const k = kecuali == null ? null : String(kecuali).trim().toLowerCase();
  const dup = list.some(x => x.toLowerCase() === low && x.toLowerCase() !== k);
  assert_(!dup, label + ' sudah ada: ' + nama);
}

function cekNamaMaster_(v, label, tolakPlus) {
  const s = strWajib_(v, label);
  assert_(!(tolakPlus && s.indexOf('+') >= 0), label + ' tidak boleh mengandung karakter +');
  return s;
}
