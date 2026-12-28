/**
 * Mesin stok kanonik. hitungStok() murni (tanpa API Apps Script) agar bisa diuji Node
 * lewat test-stok.js. Urutan kolom tiap baris = HEADER di config.gs.
 */
function hitungStok(sumber) {
  const s = sumber || {};
  const map = {};
  const str = v => String(v == null ? '' : v).trim();
  const num = v => Number(v) || 0;
  const isDisetujui = v => str(v).toLowerCase() === 'disetujui';

  function add(kode, wadah, tgl, masuk, keluar) {
    kode = str(kode);
    wadah = str(wadah);
    if (!kode || !wadah) return;
    masuk = num(masuk);
    keluar = num(keluar);
    if (masuk === 0 && keluar === 0) return;
    const key = kode + '|' + wadah;
    let e = map[key];
    if (!e) e = map[key] = { kode: kode, wadah: wadah, tgl: null, masuk: 0, keluar: 0 };
    const d = tgl instanceof Date && !isNaN(tgl.getTime()) ? tgl : null;
    if (d && (!e.tgl || d.getTime() < e.tgl.getTime())) e.tgl = d;
    e.masuk += masuk;
    e.keluar += keluar;
  }

  (s.penerimaan || []).forEach(r => add(r[3], r[6], r[0], r[5], 0));
  (s.distribusi || []).forEach(r => add(r[5], r[4], r[0], 0, r[6]));
  (s.perpindahan || []).forEach(r => {
    add(r[2], r[3], r[0], 0, r[5]);
    add(r[2], r[4], r[0], r[5], 0);
  });
  (s.split || []).forEach(r => {
    add(r[3], r[4], r[0], 0, r[5]);
    add(r[3], r[4], r[0], r[6], 0);
  });
  (s.stokKeluar || []).forEach(r => add(r[3], r[4], r[0], 0, r[5]));
  (s.opname || []).forEach(r => {
    if (!isDisetujui(r[7])) return;
    const sel = num(r[5]);
    add(r[1], r[2], r[0], sel > 0 ? sel : 0, sel < 0 ? -sel : 0);
  });
  (s.minus || []).forEach(r => {
    if (!isDisetujui(r[6])) return;
    const j = num(r[4]);
    add(r[1], r[3], r[0], j > 0 ? j : 0, j < 0 ? -j : 0);
  });

  const namaMap = {};
  (s.katalog || []).forEach(r => {
    const k = str(r[0]).toUpperCase();
    if (k && !(k in namaMap)) namaMap[k] = str(r[1]);
  });
  const faseMap = {};
  (s.masterWadah || []).forEach(r => {
    const w = str(r[0]).toLowerCase();
    if (w) faseMap[w] = str(r[3]);
  });

  const out = Object.keys(map).map(key => {
    const e = map[key];
    return [
      e.kode,
      namaMap[e.kode.toUpperCase()] || '',
      e.wadah,
      faseMap[e.wadah.toLowerCase()] || '',
      e.tgl,
      e.masuk,
      e.keluar,
      e.masuk - e.keluar
    ];
  });
  out.sort((a, b) => {
    if (a[0] !== b[0]) return a[0] < b[0] ? -1 : 1;
    if (a[2] !== b[2]) return a[2] < b[2] ? -1 : 1;
    return 0;
  });
  return out;
}

function bacaSumberStok_() {
  return {
    penerimaan: readRows_(SH.penerimaan),
    distribusi: readRows_(SH.distribusi),
    perpindahan: readRows_(SH.perpindahan),
    split: readRows_(SH.split),
    stokKeluar: readRows_(SH.stokKeluar),
    opname: readRows_(SH.opname),
    minus: readRows_(SH.minus),
    masterWadah: readRows_(SH.wadah),
    katalog: readRows_(SH.katalog)
  };
}

function stokMapDari_(sumber) {
  const map = {};
  hitungStok(sumber).forEach(r => {
    map[stokKey_(r[0], r[2])] = Number(r[7]) || 0;
  });
  return map;
}

function recomputeStok_() {
  const hasil = hitungStok(bacaSumberStok_());
  writeSheet_(SH.ringkasan, hasil);
  return hasil;
}

function updateRingkasanStok() {
  withLock_(function () {
    recomputeStok_();
  });
  return { ok: true };
}

function stokKey_(kode, wadah) {
  return normKode_(kode) + '|' + String(wadah == null ? '' : wadah).trim().toLowerCase();
}

/** Recompute lalu kembalikan map {kode|wadah(lower): sisa}. Dipanggil di dalam lock. */
function getStokSegar_() {
  const map = {};
  recomputeStok_().forEach(r => {
    map[stokKey_(r[0], r[2])] = Number(r[7]) || 0;
  });
  return map;
}

function sisaStok_(stokMap, kode, wadah) {
  return Number(stokMap[stokKey_(kode, wadah)]) || 0;
}

function getStokData() {
  const katalog = getKatalogMap_();
  return readRows_(SH.ringkasan).map(r => {
    const kode = String(r[0] == null ? '' : r[0]).trim();
    const info = katalog[kode.toUpperCase()] || { genus: '', kodePersamaan: '', jenis: '' };
    const row = [
      kode,
      r[1] == null ? '' : r[1],
      r[2] == null ? '' : r[2],
      r[3] == null ? '' : r[3],
      iso_(r[4]),
      Number(r[5]) || 0,
      Number(r[6]) || 0,
      Number(r[7]) || 0
    ];
    return row.concat([info.genus, info.kodePersamaan, info.jenis]);
  });
}

function getKatalogList() {
  const map = getKatalogMap_();
  return Object.keys(map).sort().map(k => ({ kode: map[k].kode, nama: map[k].nama }));
}
