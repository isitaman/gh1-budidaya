function getRiwayatDistribusi() {
  return readRows_(SH.distribusi).map(r => ({
    tanggal: iso_(r[0]),
    noReferensi: String(r[1] == null ? '' : r[1]).trim(),
    idPenerima: String(r[2] == null ? '' : r[2]).trim(),
    namaPenerima: String(r[3] == null ? '' : r[3]).trim(),
    wadah: String(r[4] == null ? '' : r[4]).trim(),
    kode: String(r[5] == null ? '' : r[5]).trim(),
    qty: Number(r[6]) || 0,
    hargaSatuan: Number(r[7]) || 0,
    subtotal: Number(r[8]) || 0
  })).filter(x => x.noReferensi);
}

function refUnik_(prefix, rows, colIdx) {
  const ada = {};
  rows.forEach(r => {
    const v = String(r[colIdx] == null ? '' : r[colIdx]).trim();
    if (v) ada[v] = true;
  });
  let ref = prefix + '-' + Date.now();
  let i = 1;
  while (ada[ref]) ref = prefix + '-' + Date.now() + '-' + (i++);
  return ref;
}

function validasiDistribusi_(data, katalog, wadah) {
  const items = data.items || [];
  assert_(Array.isArray(items) && items.length > 0, 'Minimal satu item distribusi');
  const permintaan = {};
  const rows = items.map(function (it) {
    it = it || {};
    const kode = canonicalKode_(it.kode, katalog);
    const qty = intPos_(it.qty, 'Qty ' + kode);
    const harga = intNonNeg_(it.harga === '' || it.harga == null ? 0 : it.harga, 'Harga ' + kode);
    const key = stokKey_(kode, wadah);
    if (!permintaan[key]) permintaan[key] = { kode: kode, wadah: wadah, qty: 0 };
    permintaan[key].qty += qty;
    return { kode: kode, qty: qty, harga: harga, subtotal: qty * harga };
  });
  return { rows: rows, permintaan: permintaan };
}

function simpanDistribusi(data) {
  return withLock_(function () {
    data = data || {};
    const tanggal = tglInput_(data.tanggal);
    const wadah = canonicalWadah_(data.wadah);
    const idPenerima = strWajib_(data.idPenerima, 'ID Penerima');
    const namaPenerima = strWajib_(data.namaPenerima, 'Nama Penerima');
    const katalog = getKatalogMap_();
    const v = validasiDistribusi_(data, katalog, wadah);
    const lama = readRows_(SH.distribusi);
    let noRef = String(data.noRef == null ? '' : data.noRef).trim();
    if (noRef) {
      assert_(!lama.some(r => String(r[1]).trim() === noRef), 'No Referensi sudah ada: ' + noRef);
    } else {
      noRef = refUnik_('DIST', lama, 1);
    }
    const stokMap = getStokSegar_();
    cekKurang_(v.permintaan, stokMap, data.izinkanMinus === true);
    const baru = v.rows.map(it => [tanggal, noRef, idPenerima, namaPenerima, wadah, it.kode, it.qty, it.harga, it.subtotal]);
    writeSheet_(SH.distribusi, lama.concat(baru));
    recomputeStok_();
    return { ok: true, noRef: noRef };
  });
}

function gantiDistribusi(noRef, data) {
  return withLock_(function () {
    noRef = strWajib_(noRef, 'No Referensi');
    data = data || {};
    const lama = readRows_(SH.distribusi);
    const refLama = lama.filter(r => String(r[1]).trim() === noRef);
    assert_(refLama.length > 0, 'Data distribusi tidak ditemukan: ' + noRef);
    const wadah = canonicalWadah_(data.wadah);
    const idPenerima = strWajib_(data.idPenerima, 'ID Penerima');
    const namaPenerima = strWajib_(data.namaPenerima, 'Nama Penerima');
    const tanggal = data.tanggal ? tglInput_(data.tanggal) : (toDate_(refLama[0][0]) || new Date());
    const katalog = getKatalogMap_();
    const v = validasiDistribusi_(data, katalog, wadah);
    const sumber = bacaSumberStok_();
    sumber.distribusi = lama.filter(r => String(r[1]).trim() !== noRef);
    const stokMap = stokMapDari_(sumber);
    cekKurang_(v.permintaan, stokMap, data.izinkanMinus === true);
    const baru = v.rows.map(it => [tanggal, noRef, idPenerima, namaPenerima, wadah, it.kode, it.qty, it.harga, it.subtotal]);
    // Pertahankan posisi blok lama: ganti di posisi baris pertama ref tersebut.
    const firstIdx = lama.findIndex(r => String(r[1]).trim() === noRef);
    const sebelum = lama.slice(0, firstIdx);
    const sesudah = lama.slice(firstIdx).filter(r => String(r[1]).trim() !== noRef);
    writeSheet_(SH.distribusi, sebelum.concat(baru, sesudah));
    recomputeStok_();
    return { ok: true, noRef: noRef };
  });
}

function hapusDistribusi(noRef) {
  return withLock_(function () {
    noRef = strWajib_(noRef, 'No Referensi');
    const lama = readRows_(SH.distribusi);
    const ada = lama.some(r => String(r[1]).trim() === noRef);
    assert_(ada, 'Data distribusi tidak ditemukan: ' + noRef);
    writeSheet_(SH.distribusi, lama.filter(r => String(r[1]).trim() !== noRef));
    recomputeStok_();
    return { ok: true };
  });
}

function generateSuratJalanHtml(noReferensi, items, tanggal, penerima, idPenerima, wadah) {
  let parsedItems = items;
  if (typeof items === 'string') {
    try { parsedItems = JSON.parse(items); } catch (e) { throw new Error('Format item surat jalan tidak valid'); }
  }
  assert_(Array.isArray(parsedItems), 'Item surat jalan tidak valid');
  const e = esc_;
  const tableRows = parsedItems.map(function (item) {
    return '<tr>' +
      '<td>' + e(item.kode) + '</td>' +
      '<td class="text-center">' + (Number(item.qty) || 0) + '</td>' +
      '<td class="text-right"></td>' +
      '<td class="text-right"></td>' +
      '</tr>';
  }).join('');
  const total = parsedItems.reduce(function (sum, i) { return sum + (Number(i.qty) || 0); }, 0);

  let namapenerima = '';
  let jabatanpenerima = '';
  if (idPenerima === 'WGH01') {
    namapenerima = 'Anggi';
    jabatanpenerima = 'Staf Wijaya';
  } else if (idPenerima === 'KGH01') {
    namapenerima = 'Fahri Sunandar';
    jabatanpenerima = 'Admin GH 1';
  } else if (idPenerima === 'KGH02') {
    namapenerima = 'Fahri Sunandar';
    jabatanpenerima = 'Admin GH 2';
  } else if (idPenerima === 'KGH03') {
    namapenerima = 'Fahri Sunandar';
    jabatanpenerima = 'Admin GH 3';
  } else {
    namapenerima = String(penerima == null ? '' : penerima);
    jabatanpenerima = 'Petani Plasma';
  }
  const fase = getFaseWadah_(wadah);
  const tglTeks = (tanggal instanceof Date) ? fmtTanggal_(tanggal, 'dd/MM/yyyy') : String(tanggal == null ? '' : tanggal);
  const labelWadah = String(wadah == null ? '' : wadah) + (fase ? ' (Fase: ' + fase + ')' : '');

  return '<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"/>' +
    '<title>Surat Jalan - ' + e(noReferensi) + '</title><style>' +
    "body{font-family:'Google Sans',sans-serif;margin:20px;background-color:#f9fafb;color:#374151;}" +
    '.header{display:flex;align-items:center;justify-content:space-between;border-bottom:4px solid #E5A403;padding-bottom:16px;margin-bottom:10px;flex-wrap:wrap;}' +
    '.logo{display:flex;align-items:center;gap:16px;}.logo img{width:80px;height:80px;object-fit:contain;border-radius:8px;background:#f3f4f6;}' +
    '.company-info{font-weight:700;color:#0C5D25;font-size:1.75rem;letter-spacing:.05em;}' +
    '.company-details{font-weight:600;color:#4b5563;font-size:.9rem;margin-top:4px;line-height:1.3;}' +
    'table{width:100%;border-collapse:collapse;margin:20px 0;}th,td{border:1px solid #ddd;padding:8px;text-align:left;}th{background-color:#f8f9fa;}' +
    '.text-right{text-align:right;}.text-center{text-align:center;}.total-row{font-weight:bold;background-color:#f2f2f2;}' +
    '.signature-section{display:flex;justify-content:space-between;margin-top:50px;}.signature-box{width:30%;text-align:center;}' +
    '.signature-line{border-bottom:1px solid #333;margin:80px 0 5px;}@media print{body{margin:10mm;}}' +
    '</style></head><body>' +
    '<header class="header"><div class="logo">' + LOGO_IMG +
    '<div><div class="company-info">PT. JAVA INDO ARJUNA</div>' +
    '<div class="company-details">Kreweh - Indonesia<br/>Telepon: 0812-3463-5035</div></div></div></header>' +
    '<div style="margin-bottom:20px;"><div>' +
    '<p style="margin:10px;"><strong>Nama Penerima:</strong> ' + e(penerima) + '</p>' +
    '<p style="margin:10px;"><strong>No. Surat Jalan:</strong> ' + e(noReferensi) + '</p>' +
    '<p style="margin:10px;"><strong>Wadah Tanam:</strong> ' + e(labelWadah) + '</p>' +
    '<p style="margin:10px;"><strong>Tanggal:</strong> ' + e(tglTeks) + '</p>' +
    '</div></div>' +
    '<table><thead><tr><th>Kode</th><th class="text-center">Qty</th><th class="text-right">Qty Penerimaan</th><th class="text-right">Catatan</th></tr></thead>' +
    '<tbody>' + tableRows +
    '<tr class="total-row"><td class="text-left"><strong>TOTAL</strong></td><td class="text-center"><strong>' + total + '</strong></td><td class="text-center"></td><td class="text-center"></td></tr>' +
    '</tbody></table>' +
    '<div class="signature-section">' +
    '<div class="signature-box"><p>Dibuat Oleh,</p><div class="signature-line"></div><p><strong>Anggi Bahtiar</strong><br><em>PIC Budidaya Wijaya</em></p></div>' +
    '<div class="signature-box"><p>Diterima Oleh,</p><div class="signature-line"></div><p><strong>' + e(namapenerima) + '</strong><br><em>' + e(jabatanpenerima) + '</em></p></div>' +
    '</div></body></html>';
}

function downloadSuratJalanPdf(noReferensi, items, tanggal, penerima, idPenerima, wadah) {
  const htmlContent = generateSuratJalanHtml(noReferensi, items, tanggal, penerima, idPenerima, wadah);
  const htmlOutput = HtmlService.createHtmlOutput(htmlContent);
  const pdfBlob = htmlOutput.getAs(MimeType.PDF).setName('Surat_Jalan_' + noReferensi + '.pdf');
  return Utilities.base64Encode(pdfBlob.getBytes());
}
