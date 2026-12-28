function getRiwayatStokKeluar() {
  return readRowsIndexed_(SH.stokKeluar).map(function (x) {
    const r = x.row;
    return {
      rowIndex: x.rowIndex,
      tanggal: iso_(r[0]),
      noRef: String(r[1] == null ? '' : r[1]).trim(),
      mutasi: String(r[2] == null ? '' : r[2]).trim(),
      kode: String(r[3] == null ? '' : r[3]).trim(),
      wadah: String(r[4] == null ? '' : r[4]).trim(),
      qty: Number(r[5]) || 0,
      catatan: String(r[6] == null ? '' : r[6]).trim()
    };
  }).reverse();
}

function simpanStokKeluar(data) {
  return withLock_(function () {
    data = data || {};
    const tanggal = tglInput_(data.tanggal);
    const mutasi = strWajib_(data.mutasi, 'Mutasi Keluar');
    const wadah = canonicalWadah_(data.wadah);
    const items = data.items || [];
    assert_(Array.isArray(items) && items.length > 0, 'Minimal satu item stok keluar');
    const katalog = getKatalogMap_();
    const permintaan = {};
    const rows = items.map(function (it) {
      it = it || {};
      const kode = canonicalKode_(it.kode, katalog);
      const qty = intPos_(it.qty, 'Qty ' + kode);
      const key = stokKey_(kode, wadah);
      if (!permintaan[key]) permintaan[key] = { kode: kode, wadah: wadah, qty: 0 };
      permintaan[key].qty += qty;
      return { kode: kode, qty: qty, catatan: String(it.catatan == null ? '' : it.catatan).trim() };
    });
    const lama = readRows_(SH.stokKeluar);
    const noRef = refUnik_('REF', lama, 1);
    const stokMap = getStokSegar_();
    cekKurang_(permintaan, stokMap, data.izinkanMinus === true);
    const baru = rows.map(function (it) {
      return [tanggal, noRef, mutasi, it.kode, wadah, it.qty, it.catatan];
    });
    writeSheet_(SH.stokKeluar, lama.concat(baru));
    recomputeStok_();
    return { ok: true, noRef: noRef };
  });
}

function cocokBarisStokKeluar_(lama) {
  lama = lama || {};
  return function (r) {
    if (normKode_(r[3]) !== normKode_(lama.kode)) return false;
    if (String(r[4] == null ? '' : r[4]).trim().toLowerCase() !== String(lama.wadah == null ? '' : lama.wadah).trim().toLowerCase()) return false;
    if (lama.noRef != null && String(r[1] == null ? '' : r[1]).trim() !== String(lama.noRef).trim()) return false;
    return true;
  };
}

function ubahStokKeluar(rowIndex, data) {
  return withLock_(function () {
    data = data || {};
    const cur = ambilBarisCocok_(SH.stokKeluar, rowIndex, cocokBarisStokKeluar_(data.lama));
    const qty = intPos_(data.qty, 'Qty');
    const catatan = String(data.catatan == null ? '' : data.catatan).trim();
    const oldQty = Number(cur[5]) || 0;
    const stokMap = getStokSegar_();
    const sisaBaru = sisaStok_(stokMap, cur[3], cur[4]) + oldQty - qty;
    if (sisaBaru < -1e-9 && data.izinkanMinus !== true) {
      const tersedia = sisaStok_(stokMap, cur[3], cur[4]) + oldQty;
      throw new Error('Stok kurang: ' + String(cur[3]).trim() + ' @ ' + String(cur[4]).trim() + ' (tersedia ' + tersedia + ', butuh ' + qty + ')');
    }
    sheet_(SH.stokKeluar).getRange(rowIndex, 1, 1, 7).setValues([[
      cur[0], cur[1], cur[2], cur[3], cur[4], qty, catatan
    ]]);
    recomputeStok_();
    return { ok: true };
  });
}

function hapusStokKeluar(rowIndex, lama) {
  return withLock_(function () {
    ambilBarisCocok_(SH.stokKeluar, rowIndex, cocokBarisStokKeluar_(lama));
    sheet_(SH.stokKeluar).deleteRow(rowIndex);
    recomputeStok_();
    return { ok: true };
  });
}
