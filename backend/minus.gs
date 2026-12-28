function getStokMinus() {
  const daftar = readRows_(SH.ringkasan)
    .filter(function (r) { return (Number(r[7]) || 0) < 0; })
    .map(function (r) {
      return {
        kode: String(r[0] == null ? '' : r[0]).trim(),
        nama: String(r[1] == null ? '' : r[1]),
        wadah: String(r[2] == null ? '' : r[2]).trim(),
        fase: String(r[3] == null ? '' : r[3]).trim(),
        sisa: Number(r[7]) || 0
      };
    });
  let totalMinus = 0;
  daftar.forEach(function (x) { totalMinus += x.sisa; });
  const pending = readRows_(SH.minus).filter(function (r) {
    return String(r[6] == null ? '' : r[6]).trim().toLowerCase() === 'pending';
  }).length;
  return {
    daftar: daftar,
    totalProdukMinus: daftar.length,
    totalMinus: Math.abs(totalMinus),
    penyesuaianPending: pending
  };
}

function simpanPenyesuaian(data) {
  return withLock_(function () {
    data = data || {};
    const tanggal = tglInput_(data.tanggal);
    const katalog = getKatalogMap_();
    const kode = canonicalKode_(data.kode, katalog);
    const wadah = canonicalWadah_(data.wadah);
    const jumlah = intNonZero_(data.jumlah, 'Jumlah');
    const keterangan = String(data.keterangan == null ? '' : data.keterangan).trim();
    const lama = readRows_(SH.minus);
    const targetK = normKode_(kode);
    const targetW = wadah.toLowerCase();
    const adaPending = lama.some(function (r) {
      return normKode_(r[1]) === targetK &&
        String(r[3] == null ? '' : r[3]).trim().toLowerCase() === targetW &&
        String(r[6] == null ? '' : r[6]).trim().toLowerCase() === 'pending';
    });
    assert_(!adaPending, 'Masih ada penyesuaian pending untuk kode & wadah ini');
    const nama = katalog[targetK].nama;
    lama.push([tanggal, kode, nama, wadah, jumlah, keterangan, 'pending', '']);
    writeSheet_(SH.minus, lama);
    recomputeStok_();
    return { ok: true };
  });
}

function getRiwayatPenyesuaian() {
  return readRowsIndexed_(SH.minus).map(function (x) {
    const r = x.row;
    return {
      rowIndex: x.rowIndex,
      tanggal: iso_(r[0]),
      kode: String(r[1] == null ? '' : r[1]).trim(),
      namaProduk: String(r[2] == null ? '' : r[2]),
      wadah: String(r[3] == null ? '' : r[3]).trim(),
      jumlah: Number(r[4]) || 0,
      keterangan: String(r[5] == null ? '' : r[5]),
      status: String(r[6] == null ? '' : r[6]).trim() || 'pending',
      disetujuiOleh: String(r[7] == null ? '' : r[7])
    };
  }).reverse();
}

function cocokBarisMinus_(kode, wadah) {
  return function (r) {
    return normKode_(r[1]) === normKode_(kode) &&
      String(r[3] == null ? '' : r[3]).trim().toLowerCase() === String(wadah == null ? '' : wadah).trim().toLowerCase();
  };
}

function setujuiPenyesuaian(rowIndex, lama) {
  return withLock_(function () {
    lama = lama || {};
    const cur = ambilBarisCocok_(SH.minus, rowIndex, function (r) {
      return cocokBarisMinus_(lama.kode, lama.wadah)(r) &&
        String(r[6] == null ? '' : r[6]).trim().toLowerCase() === 'pending';
    });
    let oleh = '';
    try { oleh = Session.getActiveUser().getEmail() || '-'; } catch (e) { oleh = '-'; }
    sheet_(SH.minus).getRange(rowIndex, 7, 1, 2).setValues([['disetujui', oleh]]);
    recomputeStok_();
    return { ok: true };
  });
}

function ubahPenyesuaian(rowIndex, data) {
  return withLock_(function () {
    data = data || {};
    const cur = ambilBarisCocok_(SH.minus, rowIndex, function (r) {
      return cocokBarisMinus_(data.kode, data.wadah)(r) &&
        String(r[6] == null ? '' : r[6]).trim().toLowerCase() === 'pending';
    });
    const jumlah = intNonZero_(data.jumlah, 'Jumlah');
    const keterangan = String(data.keterangan == null ? '' : data.keterangan).trim();
    sheet_(SH.minus).getRange(rowIndex, 1, 1, 8).setValues([[
      cur[0], cur[1], cur[2], cur[3], jumlah, keterangan, 'pending', ''
    ]]);
    recomputeStok_();
    return { ok: true };
  });
}

function hapusPenyesuaian(rowIndex, lama) {
  return withLock_(function () {
    lama = lama || {};
    ambilBarisCocok_(SH.minus, rowIndex, cocokBarisMinus_(lama.kode, lama.wadah));
    sheet_(SH.minus).deleteRow(rowIndex);
    recomputeStok_();
    return { ok: true };
  });
}
