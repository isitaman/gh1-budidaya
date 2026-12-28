function getRiwayatSplit() {
  const map = {};
  const urutan = [];
  readRows_(SH.split).forEach(function (r) {
    const batchId = String(r[1] == null ? '' : r[1]).trim();
    if (!batchId) return;
    if (!map[batchId]) {
      map[batchId] = {
        batchId: batchId,
        tanggal: iso_(r[0]),
        jenisMutasi: String(r[2] == null ? '' : r[2]).trim(),
        wadah: String(r[4] == null ? '' : r[4]).trim(),
        totalQtyAwal: 0,
        items: []
      };
      urutan.push(batchId);
    }
    const awa = Number(r[5]) || 0;
    const akh = Number(r[6]) || 0;
    map[batchId].totalQtyAwal += awa;
    map[batchId].items.push({
      kode: String(r[3] == null ? '' : r[3]).trim(),
      qtyAwal: awa,
      qtyAkhir: akh
    });
  });
  return urutan.map(function (b) { return map[b]; }).reverse();
}

function jenisMutasiValid_(v) {
  const s = String(v == null ? '' : v).trim().toLowerCase();
  assert_(s === 'split' || s === 'keiki', 'Jenis mutasi harus Split atau Keiki');
  return s === 'split' ? 'Split' : 'Keiki';
}

function validasiSplit_(data, katalog, wadah) {
  const items = data.items || [];
  assert_(Array.isArray(items) && items.length > 0, 'Minimal satu item splitting');
  const permintaan = {};
  const rows = items.map(function (it) {
    it = it || {};
    const kode = canonicalKode_(it.kode, katalog);
    const qtyAwal = intPos_(it.qtyAwal, 'Qty Awal ' + kode);
    const qtyAkhir = intNonNeg_(it.qtyAkhir, 'Qty Akhir ' + kode);
    const key = stokKey_(kode, wadah);
    if (!permintaan[key]) permintaan[key] = { kode: kode, wadah: wadah, qty: 0 };
    permintaan[key].qty += qtyAwal;
    return { kode: kode, qtyAwal: qtyAwal, qtyAkhir: qtyAkhir };
  });
  return { rows: rows, permintaan: permintaan };
}

function simpanSplit(data) {
  return withLock_(function () {
    data = data || {};
    const tanggal = tglInput_(data.tanggal);
    const jenisMutasi = jenisMutasiValid_(data.jenisMutasi);
    const wadah = canonicalWadah_(data.wadah);
    const katalog = getKatalogMap_();
    const v = validasiSplit_(data, katalog, wadah);
    const lama = readRows_(SH.split);
    const batchId = refUnik_('SPL', lama, 1);
    const stokMap = getStokSegar_();
    cekKurang_(v.permintaan, stokMap, data.izinkanMinus === true);
    const baru = v.rows.map(function (it) {
      return [tanggal, batchId, jenisMutasi, it.kode, wadah, it.qtyAwal, it.qtyAkhir];
    });
    writeSheet_(SH.split, lama.concat(baru));
    recomputeStok_();
    return { ok: true, batchId: batchId };
  });
}

function gantiSplit(batchId, data) {
  return withLock_(function () {
    batchId = strWajib_(batchId, 'Batch ID');
    data = data || {};
    const lama = readRows_(SH.split);
    const refLama = lama.filter(function (r) { return String(r[1]).trim() === batchId; });
    assert_(refLama.length > 0, 'Data splitting tidak ditemukan: ' + batchId);
    const jenisMutasi = jenisMutasiValid_(data.jenisMutasi);
    const wadah = canonicalWadah_(data.wadah);
    const tanggal = data.tanggal ? tglInput_(data.tanggal) : (toDate_(refLama[0][0]) || new Date());
    const katalog = getKatalogMap_();
    const v = validasiSplit_(data, katalog, wadah);
    const sumber = bacaSumberStok_();
    sumber.split = lama.filter(function (r) { return String(r[1]).trim() !== batchId; });
    cekKurang_(v.permintaan, stokMapDari_(sumber), data.izinkanMinus === true);
    const baru = v.rows.map(function (it) {
      return [tanggal, batchId, jenisMutasi, it.kode, wadah, it.qtyAwal, it.qtyAkhir];
    });
    const firstIdx = lama.findIndex(function (r) { return String(r[1]).trim() === batchId; });
    const sebelum = lama.slice(0, firstIdx);
    const sesudah = lama.slice(firstIdx).filter(function (r) { return String(r[1]).trim() !== batchId; });
    writeSheet_(SH.split, sebelum.concat(baru, sesudah));
    recomputeStok_();
    return { ok: true, batchId: batchId };
  });
}

function hapusSplit(batchId) {
  return withLock_(function () {
    batchId = strWajib_(batchId, 'Batch ID');
    const lama = readRows_(SH.split);
    assert_(lama.some(function (r) { return String(r[1]).trim() === batchId; }), 'Data splitting tidak ditemukan: ' + batchId);
    writeSheet_(SH.split, lama.filter(function (r) { return String(r[1]).trim() !== batchId; }));
    recomputeStok_();
    return { ok: true };
  });
}

function getStokByKodeWadah(kode, wadah) {
  const targetK = normKode_(kode);
  const targetW = String(wadah == null ? '' : wadah).trim().toLowerCase();
  const found = readRows_(SH.ringkasan).find(function (r) {
    return normKode_(r[0]) === targetK && String(r[2] == null ? '' : r[2]).trim().toLowerCase() === targetW;
  });
  return { sisa: found ? (Number(found[7]) || 0) : 0 };
}
