function getRiwayatPerpindahan() {
  const map = {};
  const urutan = [];
  readRows_(SH.perpindahan).forEach(function (r) {
    const batchId = String(r[1] == null ? '' : r[1]).trim();
    if (!batchId) return;
    if (!map[batchId]) {
      map[batchId] = {
        batchId: batchId,
        tanggal: iso_(r[0]),
        wadahAsal: String(r[3] == null ? '' : r[3]).trim(),
        wadahTujuan: String(r[4] == null ? '' : r[4]).trim(),
        totalQty: 0,
        items: []
      };
      urutan.push(batchId);
    }
    const qty = Number(r[5]) || 0;
    map[batchId].totalQty += qty;
    map[batchId].items.push({
      kode: String(r[2] == null ? '' : r[2]).trim(),
      qty: qty,
      catatan: String(r[6] == null ? '' : r[6])
    });
  });
  return urutan.map(function (b) { return map[b]; }).reverse();
}

function validasiPerpindahan_(data, katalog, wadahAsal, wadahTujuan) {
  const items = data.items || [];
  assert_(Array.isArray(items) && items.length > 0, 'Minimal satu item perpindahan');
  const permintaan = {};
  const rows = items.map(function (it) {
    it = it || {};
    const kode = canonicalKode_(it.kode, katalog);
    const qty = intPos_(it.qty, 'Qty ' + kode);
    const key = stokKey_(kode, wadahAsal);
    if (!permintaan[key]) permintaan[key] = { kode: kode, wadah: wadahAsal, qty: 0 };
    permintaan[key].qty += qty;
    return { kode: kode, qty: qty, catatan: String(it.catatan == null ? '' : it.catatan).trim() };
  });
  return { rows: rows, permintaan: permintaan };
}

function simpanPerpindahan(data) {
  return withLock_(function () {
    data = data || {};
    const tanggal = tglInput_(data.tanggal);
    const wadahAsal = canonicalWadah_(data.wadahAsal);
    const wadahTujuan = canonicalWadah_(data.wadahTujuan);
    assert_(wadahAsal.toLowerCase() !== wadahTujuan.toLowerCase(), 'Wadah asal dan tujuan tidak boleh sama');
    const katalog = getKatalogMap_();
    const v = validasiPerpindahan_(data, katalog, wadahAsal, wadahTujuan);
    const lama = readRows_(SH.perpindahan);
    const batchId = refUnik_('TRF', lama, 1);
    const stokMap = getStokSegar_();
    cekKurang_(v.permintaan, stokMap, data.izinkanMinus === true);
    const baru = v.rows.map(function (it) {
      return [tanggal, batchId, it.kode, wadahAsal, wadahTujuan, it.qty, it.catatan];
    });
    writeSheet_(SH.perpindahan, lama.concat(baru));
    recomputeStok_();
    return { ok: true, batchId: batchId };
  });
}

function gantiPerpindahan(batchId, data) {
  return withLock_(function () {
    batchId = strWajib_(batchId, 'Batch ID');
    data = data || {};
    const lama = readRows_(SH.perpindahan);
    const refLama = lama.filter(function (r) { return String(r[1]).trim() === batchId; });
    assert_(refLama.length > 0, 'Data perpindahan tidak ditemukan: ' + batchId);
    const wadahAsal = canonicalWadah_(data.wadahAsal);
    const wadahTujuan = canonicalWadah_(data.wadahTujuan);
    assert_(wadahAsal.toLowerCase() !== wadahTujuan.toLowerCase(), 'Wadah asal dan tujuan tidak boleh sama');
    const tanggal = data.tanggal ? tglInput_(data.tanggal) : (toDate_(refLama[0][0]) || new Date());
    const katalog = getKatalogMap_();
    const v = validasiPerpindahan_(data, katalog, wadahAsal, wadahTujuan);
    const sumber = bacaSumberStok_();
    sumber.perpindahan = lama.filter(function (r) { return String(r[1]).trim() !== batchId; });
    cekKurang_(v.permintaan, stokMapDari_(sumber), data.izinkanMinus === true);
    const baru = v.rows.map(function (it) {
      return [tanggal, batchId, it.kode, wadahAsal, wadahTujuan, it.qty, it.catatan];
    });
    const firstIdx = lama.findIndex(function (r) { return String(r[1]).trim() === batchId; });
    const sebelum = lama.slice(0, firstIdx);
    const sesudah = lama.slice(firstIdx).filter(function (r) { return String(r[1]).trim() !== batchId; });
    writeSheet_(SH.perpindahan, sebelum.concat(baru, sesudah));
    recomputeStok_();
    return { ok: true, batchId: batchId };
  });
}

function hapusPerpindahan(batchId) {
  return withLock_(function () {
    batchId = strWajib_(batchId, 'Batch ID');
    const lama = readRows_(SH.perpindahan);
    assert_(lama.some(function (r) { return String(r[1]).trim() === batchId; }), 'Data perpindahan tidak ditemukan: ' + batchId);
    writeSheet_(SH.perpindahan, lama.filter(function (r) { return String(r[1]).trim() !== batchId; }));
    recomputeStok_();
    return { ok: true };
  });
}

function hapusPerpindahanBaris(batchId, kode) {
  return withLock_(function () {
    batchId = strWajib_(batchId, 'Batch ID');
    const target = normKode_(kode);
    const lama = readRows_(SH.perpindahan);
    const sisa = lama.filter(function (r) {
      return !(String(r[1]).trim() === batchId && normKode_(r[2]) === target);
    });
    assert_(sisa.length < lama.length, 'Item perpindahan tidak ditemukan');
    writeSheet_(SH.perpindahan, sisa);
    recomputeStok_();
    return { ok: true };
  });
}
