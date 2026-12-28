function doGet() {
  return HtmlService.createTemplateFromFile('index')
    .evaluate()
    .setTitle('Budidaya Terpadu')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1.0')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function include(nama) {
  return HtmlService.createHtmlOutputFromFile(nama).getContent();
}

/**
 * Jalankan manual dari editor sekali (atau setiap reset data).
 * - Pastikan semua sheet + header baru ada.
 * - Kosongkan sheet transaksi dan Ringkasan Stok.
 * - Seed Master Fase bila kosong.
 * - LIST KODE TO SHARE tidak disentuh.
 */
function setupSpreadsheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  [SH.ringkasan, SH.penerimaan, SH.distribusi, SH.perpindahan, SH.split, SH.stokKeluar, SH.opname, SH.minus].forEach(n => {
    let sh = ss.getSheetByName(n);
    if (!sh) sh = ss.insertSheet(n);
    sh.clearContents();
    sh.getRange(1, 1, 1, HEADER[n].length).setValues([HEADER[n]]);
  });

  [SH.fase, SH.pot, SH.media, SH.wadah].forEach(n => {
    let sh = ss.getSheetByName(n);
    if (!sh) sh = ss.insertSheet(n);
    sh.getRange(1, 1, 1, HEADER[n].length).setValues([HEADER[n]]);
  });

  const faseSh = ss.getSheetByName(SH.fase);
  if (faseSh.getLastRow() < 2) {
    faseSh.getRange(2, 1, 3, 1).setValues([['Seedling'], ['Remaja'], ['Dewasa']]);
  }

  let usersSh = ss.getSheetByName(SH.users);
  if (!usersSh) usersSh = ss.insertSheet(SH.users);
  if (usersSh.getLastRow() < 1) {
    usersSh.getRange(1, 1, 1, HEADER[SH.users].length).setValues([HEADER[SH.users]]);
  }
  return { ok: true };
}
