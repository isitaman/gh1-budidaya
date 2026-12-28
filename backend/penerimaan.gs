/**
 * Mapping kolom sheet "Data Distribusi dari Internal" berbasis nama header.
 * Fallback legacy mengikuti layout app lama (data mulai baris 3, kolom B..M).
 * Verifikasi header aktual saat pasang; tambah alias di sini bila perlu.
 */
const MAP_INTERNAL = {
  tanggal: ['tanggal', 'tgl', 'tanggal distribusi', 'tgl distribusi'],
  noNota: ['no nota', 'no. nota', 'nomor nota', 'nota'],
  idCust: ['id cust', 'id customer', 'id penerima', 'id'],
  nama: ['nama petani', 'nama penerima', 'nama'],
  kode: ['kode', 'kode kebun', 'kode project', 'kode produk'],
  qty: ['qty', 'jumlah', 'qty distribusi', 'qty dist', 'kuantitas']
};

function bacaInternal_() {
  const sh = sheet_(SH.distribusiInternal);
  const vals = sh.getDataRange().getValues();
  if (!vals.length) return [];
  const norm = function (v) { return String(v == null ? '' : v).trim().toLowerCase(); };
  let headerRow = -1;
  let idx = null;
  const limit = Math.min(vals.length, 6);
  for (let i = 0; i < limit; i++) {
    const found = {};
    vals[i].forEach(function (cell, c) {
      const h = norm(cell);
      if (!h) return;
      Object.keys(MAP_INTERNAL).forEach(function (field) {
        if (found[field] == null && MAP_INTERNAL[field].indexOf(h) >= 0) found[field] = c;
      });
    });
    if (found.noNota != null && found.kode != null && found.qty != null) {
      headerRow = i;
      idx = found;
      break;
    }
  }
  if (!idx) {
    // Fallback legacy: kolom B tanggal, C no nota, D id cust, F kode, I nama, K qty; data mulai baris 3.
    idx = { tanggal: 1, noNota: 2, idCust: 3, nama: 8, kode: 5, qty: 10 };
    headerRow = 1;
  }
  const get = function (r, name) {
    return idx[name] == null ? '' : r[idx[name]];
  };
  return vals.slice(headerRow + 1)
    .filter(function (r) { return r.some(function (c) { return c !== '' && c != null; }); })
    .map(function (r) {
      return {
        tanggal: iso_(get(r, 'tanggal')),
        noNota: String(get(r, 'noNota') == null ? '' : get(r, 'noNota')).trim(),
        idCust: String(get(r, 'idCust') == null ? '' : get(r, 'idCust')).trim(),
        nama: String(get(r, 'nama') == null ? '' : get(r, 'nama')).trim(),
        kode: String(get(r, 'kode') == null ? '' : get(r, 'kode')).trim(),
        qty: Number(get(r, 'qty')) || 0
      };
    })
    .filter(function (x) { return x.noNota && x.kode && x.qty > 0; });
}

function getNotaList() {
  const sudah = {};
  readRows_(SH.penerimaan).forEach(function (r) {
    const n = String(r[1] == null ? '' : r[1]).trim().toLowerCase();
    if (n) sudah[n] = true;
  });
  const map = {};
  const urutan = [];
  bacaInternal_().forEach(function (row) {
    const key = row.noNota.toLowerCase();
    if (sudah[key]) return;
    if (!map[key]) {
      map[key] = { noNota: row.noNota, nama: row.nama, tanggal: row.tanggal, totalQty: 0 };
      urutan.push(key);
    }
    map[key].totalQty += row.qty;
    if (!map[key].nama && row.nama) map[key].nama = row.nama;
  });
  return urutan.map(function (k) { return map[k]; });
}

function getDistribusiByNota(noNota) {
  noNota = strWajib_(noNota, 'No Nota');
  const target = noNota.toLowerCase();
  return bacaInternal_()
    .filter(function (row) { return row.noNota.toLowerCase() === target; })
    .map(function (row) {
      return {
        tanggal: row.tanggal,
        noNota: row.noNota,
        idCust: row.idCust,
        nama: row.nama,
        kode: row.kode,
        qtyDist: row.qty
      };
    });
}

function simpanValidasi(data) {
  return withLock_(function () {
    data = data || {};
    const noNota = strWajib_(data.noNota, 'No Nota');
    const wadah = canonicalWadah_(data.wadah);
    const items = data.items || [];
    assert_(Array.isArray(items) && items.length > 0, 'Tidak ada item untuk divalidasi');
    const katalog = getKatalogMap_();
    const lama = readRows_(SH.penerimaan);
    const target = noNota.toLowerCase();
    assert_(!lama.some(function (r) { return String(r[1] == null ? '' : r[1]).trim().toLowerCase() === target; }), 'Nota sudah pernah divalidasi: ' + noNota);
    const tanggalDefault = tglInput_(data.tanggal);
    const rows = items.map(function (it) {
      it = it || {};
      const kode = canonicalKode_(it.kode, katalog);
      const qtyDist = intPos_(it.qtyDist, 'Qty Distribusi ' + kode);
      const qtyVal = intPos_(it.qtyVal, 'Qty Validasi ' + kode);
      assert_(qtyVal <= qtyDist, 'Qty Validasi ' + kode + ' melebihi Qty Distribusi (' + qtyDist + ')');
      const tgl = it.tanggal ? tglInput_(it.tanggal) : tanggalDefault;
      const idCust = String(it.idCust == null ? (data.idCust || '') : it.idCust).trim();
      return [tgl, noNota, idCust, kode, qtyDist, qtyVal, wadah, 'Tervalidasi'];
    });
    writeSheet_(SH.penerimaan, lama.concat(rows));
    recomputeStok_();
    return { ok: true };
  });
}
