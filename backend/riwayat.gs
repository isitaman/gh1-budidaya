function getDaftarKode() {
  return getKatalogList();
}

function getRiwayatKode(kode) {
  const target = normKode_(kode);
  assert_(target !== '', 'Kode wajib diisi');
  const master = getMasterData();
  const faseMap = {};
  master.wadah.forEach(function (w) { faseMap[w.wadah.toLowerCase()] = w.fase; });
  const str = function (v) { return String(v == null ? '' : v).trim(); };
  const ev = [];

  function isDisetujui(v) { return str(v).toLowerCase() === 'disetujui'; }

  function pushEv(tgl, wadah, jenis, ket, masuk, keluar, ref) {
    masuk = Number(masuk) || 0;
    keluar = Number(keluar) || 0;
    const w = str(wadah);
    if (!w || (masuk === 0 && keluar === 0)) return;
    const d = toDate_(tgl);
    ev.push({
      t: d ? d.getTime() : 0,
      tanggal: d ? iso_(d) : '',
      wadah: w,
      jenis: jenis,
      keterangan: ket,
      masuk: masuk,
      keluar: keluar,
      referensi: str(ref),
      seq: ev.length
    });
  }

  readRows_(SH.penerimaan).forEach(function (r) {
    if (normKode_(r[3]) !== target) return;
    pushEv(r[0], r[6], 'Penerimaan', 'No Nota: ' + str(r[1]) + ', ID: ' + str(r[2]), r[5], 0, r[1]);
  });
  readRows_(SH.distribusi).forEach(function (r) {
    if (normKode_(r[5]) !== target) return;
    pushEv(r[0], r[4], 'Distribusi', 'Penerima: ' + str(r[3]) + ' (' + str(r[2]) + ')', 0, r[6], r[1]);
  });
  readRows_(SH.perpindahan).forEach(function (r) {
    if (normKode_(r[2]) !== target) return;
    pushEv(r[0], r[3], 'Perpindahan Keluar', 'Ke: ' + str(r[4]) + ', Batch: ' + str(r[1]) + ', Catatan: ' + str(r[6]), 0, r[5], r[1]);
    pushEv(r[0], r[4], 'Perpindahan Masuk', 'Dari: ' + str(r[3]) + ', Batch: ' + str(r[1]) + ', Catatan: ' + str(r[6]), r[5], 0, r[1]);
  });
  readRows_(SH.split).forEach(function (r) {
    if (normKode_(r[3]) !== target) return;
    const jenis = str(r[2]) || 'Split';
    pushEv(r[0], r[4], jenis + ' Keluar', 'Batch: ' + str(r[1]), 0, r[5], r[1]);
    pushEv(r[0], r[4], jenis + ' Masuk', 'Batch: ' + str(r[1]), r[6], 0, r[1]);
  });
  readRows_(SH.stokKeluar).forEach(function (r) {
    if (normKode_(r[3]) !== target) return;
    const ket = str(r[2]) + (str(r[6]) ? ', ' + str(r[6]) : '');
    pushEv(r[0], r[4], 'Stok Keluar Lain', ket, 0, r[5], r[1]);
  });
  readRows_(SH.opname).forEach(function (r) {
    if (normKode_(r[1]) !== target || !isDisetujui(r[7])) return;
    const sel = Number(r[5]) || 0;
    pushEv(r[0], r[2], 'Opname', str(r[6]), sel > 0 ? sel : 0, sel < 0 ? -sel : 0, '');
  });
  readRows_(SH.minus).forEach(function (r) {
    if (normKode_(r[1]) !== target || !isDisetujui(r[6])) return;
    const j = Number(r[4]) || 0;
    pushEv(r[0], r[3], 'Penyesuaian Stok Minus', str(r[5]), j > 0 ? j : 0, j < 0 ? -j : 0, '');
  });

  ev.sort(function (a, b) { return (a.t - b.t) || (a.seq - b.seq); });

  const saldo = {};
  const namaWadah = {};
  const baris = ev.map(function (e) {
    const k = e.wadah.toLowerCase();
    namaWadah[k] = namaWadah[k] || e.wadah;
    saldo[k] = (saldo[k] || 0) + e.masuk - e.keluar;
    return {
      tanggal: e.tanggal,
      wadah: e.wadah,
      fase: faseMap[k] || '',
      jenis: e.jenis,
      keterangan: e.keterangan,
      masuk: e.masuk,
      keluar: e.keluar,
      sisaWadah: saldo[k],
      referensi: e.referensi
    };
  });

  const perWadah = Object.keys(saldo).map(function (k) {
    return { wadah: namaWadah[k], fase: faseMap[k] || '', sisa: saldo[k] };
  }).sort(function (a, b) { return a.wadah < b.wadah ? -1 : a.wadah > b.wadah ? 1 : 0; });
  let totalStok = 0;
  perWadah.forEach(function (x) { totalStok += x.sisa; });
  return { totalStok: totalStok, perWadah: perWadah, baris: baris };
}
