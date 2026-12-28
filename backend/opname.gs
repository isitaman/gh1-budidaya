function getDashboardOpname() {
  const ringkasan = readRows_(SH.ringkasan);
  const opname = readRows_(SH.opname);
  let totalStok = 0;
  ringkasan.forEach(function (r) { totalStok += Number(r[7]) || 0; });
  let totalSelisih = 0;
  opname.forEach(function (r) { totalSelisih += Number(r[5]) || 0; });
  return {
    totalProduk: ringkasan.length,
    totalStok: totalStok,
    jumlahOpname: opname.length,
    totalSelisih: totalSelisih
  };
}

function getStokSistem(kode, wadah) {
  return getStokByKodeWadah(kode, wadah);
}

function simpanOpnameMassal(data) {
  return withLock_(function () {
    data = data || {};
    const items = data.items || [];
    assert_(Array.isArray(items) && items.length > 0, 'Minimal satu item opname');
    const tanggal = tglInput_(data.tanggal);
    const katalog = getKatalogMap_();
    const stokMap = getStokSegar_();
    const rows = items.map(function (it) {
      it = it || {};
      const kode = canonicalKode_(it.kode, katalog);
      const wadah = canonicalWadah_(it.wadah);
      const stokFisik = intNonNeg_(it.stokFisik, 'Stok Fisik ' + kode);
      const stokSistem = sisaStok_(stokMap, kode, wadah);
      const selisih = stokFisik - stokSistem;
      const ket = String(it.keterangan == null ? '' : it.keterangan).trim();
      return [tanggal, kode, wadah, stokFisik, stokSistem, selisih, ket, 'disetujui'];
    });
    const lama = readRows_(SH.opname);
    writeSheet_(SH.opname, lama.concat(rows));
    recomputeStok_();
    return { ok: true, jumlah: rows.length };
  });
}

function getRiwayatOpname() {
  return readRowsIndexed_(SH.opname).map(function (x) {
    const r = x.row;
    return {
      rowIndex: x.rowIndex,
      tanggal: iso_(r[0]),
      kode: String(r[1] == null ? '' : r[1]).trim(),
      wadah: String(r[2] == null ? '' : r[2]).trim(),
      stokFisik: Number(r[3]) || 0,
      stokSistem: Number(r[4]) || 0,
      selisih: Number(r[5]) || 0,
      keterangan: String(r[6] == null ? '' : r[6]),
      status: String(r[7] == null ? '' : r[7]).trim() || 'disetujui'
    };
  }).reverse();
}

function cocokBarisOpname_(kode, wadah) {
  return function (r) {
    return normKode_(r[1]) === normKode_(kode) &&
      String(r[2] == null ? '' : r[2]).trim().toLowerCase() === String(wadah == null ? '' : wadah).trim().toLowerCase();
  };
}

function ubahOpname(rowIndex, data) {
  return withLock_(function () {
    data = data || {};
    const cur = ambilBarisCocok_(SH.opname, rowIndex, cocokBarisOpname_(data.kode, data.wadah));
    const stokFisik = intNonNeg_(data.stokFisik, 'Stok Fisik');
    const stokSistemLama = Number(cur[4]) || 0;
    const selisih = stokFisik - stokSistemLama;
    const ket = String(data.keterangan == null ? '' : data.keterangan).trim();
    const status = String(cur[7] == null ? '' : cur[7]).trim() || 'disetujui';
    sheet_(SH.opname).getRange(rowIndex, 1, 1, 8).setValues([[
      cur[0], cur[1], cur[2], stokFisik, stokSistemLama, selisih, ket, status
    ]]);
    recomputeStok_();
    return { ok: true };
  });
}

function hapusOpname(rowIndex, lama) {
  return withLock_(function () {
    lama = lama || {};
    ambilBarisCocok_(SH.opname, rowIndex, cocokBarisOpname_(lama.kode, lama.wadah));
    sheet_(SH.opname).deleteRow(rowIndex);
    recomputeStok_();
    return { ok: true };
  });
}
