function doGet() {
  return outputJson_({ ok: true, data: { service: 'Budidaya Terpadu' } });
}

function doPost(e) {
  let body = null;
  if (e && e.postData && e.postData.contents) body = e.postData.contents;
  else if (e && e.parameter) body = e.parameter;
  const hasil = prosesApi_(body, {
    authExempt: ['ping', 'login'],
    handlers: apiHandlers_(),
    verifyToken: verifyToken_
  });
  return outputJson_(hasil.body);
}

function outputJson_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function apiHandlers_() {
  return {
    ping: function () { return { pong: true, time: Date.now() }; },
    login: function (p) { return loginGoogle_(p.credential); },
    getMasterData: function () { return getMasterData(); },
    getWadahTanamAktif: function () { return getWadahTanamAktif(); },
    tambahFase: function (p) { return tambahFase(p.nama); },
    ubahFase: function (p) { return ubahFase(p.lama, p.baru); },
    hapusFase: function (p) { return hapusFase(p.nama); },
    tambahPot: function (p) { return tambahPot(p.nama, p.fase); },
    ubahPot: function (p) { return ubahPot(p.lama, p.baru, p.fase); },
    hapusPot: function (p) { return hapusPot(p.nama); },
    tambahMedia: function (p) { return tambahMedia(p.nama); },
    ubahMedia: function (p) { return ubahMedia(p.lama, p.baru); },
    hapusMedia: function (p) { return hapusMedia(p.nama); },
    tambahWadah: function (p) { return tambahWadah(p.pot, p.media); },
    hapusWadah: function (p) { return hapusWadah(p.nama); },
    getRiwayatDistribusi: function () { return getRiwayatDistribusi(); },
    simpanDistribusi: function (p) { return simpanDistribusi(p); },
    gantiDistribusi: function (p) { return gantiDistribusi(p.noRef, p.data); },
    hapusDistribusi: function (p) { return hapusDistribusi(p.noRef); },
    generateSuratJalanHtml: function (p) {
      return generateSuratJalanHtml(p.noReferensi, p.itemsJson, p.tanggal, p.penerima, p.idPenerima, p.wadah);
    },
    downloadSuratJalanPdf: function (p) {
      return downloadSuratJalanPdf(p.noReferensi, p.itemsJson, p.tanggal, p.penerima, p.idPenerima, p.wadah);
    },
    getNotaList: function () { return getNotaList(); },
    getDistribusiByNota: function (p) { return getDistribusiByNota(p.noNota); },
    simpanValidasi: function (p) { return simpanValidasi(p); },
    getRiwayatPerpindahan: function () { return getRiwayatPerpindahan(); },
    simpanPerpindahan: function (p) { return simpanPerpindahan(p); },
    gantiPerpindahan: function (p) { return gantiPerpindahan(p.batchId, p.data); },
    hapusPerpindahan: function (p) { return hapusPerpindahan(p.batchId); },
    hapusPerpindahanBaris: function (p) { return hapusPerpindahanBaris(p.batchId, p.kode); },
    getRiwayatSplit: function () { return getRiwayatSplit(); },
    simpanSplit: function (p) { return simpanSplit(p); },
    gantiSplit: function (p) { return gantiSplit(p.batchId, p.data); },
    hapusSplit: function (p) { return hapusSplit(p.batchId); },
    getStokByKodeWadah: function (p) { return getStokByKodeWadah(p.kode, p.wadah); },
    getRiwayatStokKeluar: function () { return getRiwayatStokKeluar(); },
    simpanStokKeluar: function (p) { return simpanStokKeluar(p); },
    ubahStokKeluar: function (p) { return ubahStokKeluar(p.rowIndex, p.data); },
    hapusStokKeluar: function (p) { return hapusStokKeluar(p.rowIndex, p.lama); },
    getDashboardOpname: function () { return getDashboardOpname(); },
    getStokSistem: function (p) { return getStokSistem(p.kode, p.wadah); },
    simpanOpnameMassal: function (p) { return simpanOpnameMassal(p); },
    getRiwayatOpname: function () { return getRiwayatOpname(); },
    ubahOpname: function (p) { return ubahOpname(p.rowIndex, p.data); },
    hapusOpname: function (p) { return hapusOpname(p.rowIndex, p.lama); },
    getStokMinus: function () { return getStokMinus(); },
    simpanPenyesuaian: function (p) { return simpanPenyesuaian(p); },
    setujuiPenyesuaian: function (p) { return setujuiPenyesuaian(p.rowIndex, p.lama); },
    getRiwayatPenyesuaian: function () { return getRiwayatPenyesuaian(); },
    ubahPenyesuaian: function (p) { return ubahPenyesuaian(p.rowIndex, p.data); },
    hapusPenyesuaian: function (p) { return hapusPenyesuaian(p.rowIndex, p.lama); },
    getRiwayatKode: function (p) { return getRiwayatKode(p.kode); },
    getDaftarKode: function () { return getDaftarKode(); },
    updateRingkasanStok: function () { return updateRingkasanStok(); },
    getStokData: function () { return getStokData(); },
    getKatalogList: function () { return getKatalogList(); }
  };
}
