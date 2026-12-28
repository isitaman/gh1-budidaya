/**
 * Inti API murni (tanpa layanan Apps Script) agar bisa diuji Node.
 * Respons selalu {ok:true,data} atau {ok:false,error:{code,message}}.
 */
const API_ACTIONS = [
  'ping', 'login',
  'getMasterData', 'getWadahTanamAktif',
  'tambahFase', 'ubahFase', 'hapusFase',
  'tambahPot', 'ubahPot', 'hapusPot',
  'tambahMedia', 'ubahMedia', 'hapusMedia',
  'tambahWadah', 'hapusWadah',
  'getRiwayatDistribusi', 'simpanDistribusi', 'gantiDistribusi', 'hapusDistribusi',
  'generateSuratJalanHtml', 'downloadSuratJalanPdf',
  'getNotaList', 'getDistribusiByNota', 'simpanValidasi',
  'getRiwayatPerpindahan', 'simpanPerpindahan', 'gantiPerpindahan',
  'hapusPerpindahan', 'hapusPerpindahanBaris',
  'getRiwayatSplit', 'simpanSplit', 'gantiSplit', 'hapusSplit',
  'getStokByKodeWadah', 'getRiwayatStokKeluar', 'simpanStokKeluar',
  'ubahStokKeluar', 'hapusStokKeluar',
  'getDashboardOpname', 'getStokSistem', 'simpanOpnameMassal',
  'getRiwayatOpname', 'ubahOpname', 'hapusOpname',
  'getStokMinus', 'simpanPenyesuaian', 'setujuiPenyesuaian',
  'getRiwayatPenyesuaian', 'ubahPenyesuaian', 'hapusPenyesuaian',
  'getRiwayatKode', 'getDaftarKode', 'updateRingkasanStok',
  'getStokData', 'getKatalogList'
];

const POLA_VALIDASI = ['Kode tidak ditemukan', 'wajib', 'harus', 'tidak valid', 'melebihi', 'tidak boleh', 'sudah ada', 'tidak ditemukan', 'terlalu banyak'];

function kodeError_(msg) {
  const m = String(msg == null ? '' : msg).trim();
  if (m === 'TOKEN_KEDALUWARSA' || m === 'AKSES_DITOLAK' || m === 'NOT_FOUND') return m;
  if (m.indexOf('Stok kurang') === 0) return 'STOK_KURANG';
  if (m.indexOf('Data sudah berubah') === 0) return 'DATA_BERUBAH';
  if (m === 'Token wajib diisi') return 'VALIDASI';
  for (let i = 0; i < POLA_VALIDASI.length; i++) {
    if (m.toLowerCase().indexOf(POLA_VALIDASI[i].toLowerCase()) >= 0) return 'VALIDASI';
  }
  return 'INTERNAL';
}

function formatSukses_(data) {
  return { ok: true, data: data === undefined ? null : data };
}

function formatError_(err) {
  const msg = String(err && err.message ? err.message : err == null ? '' : err);
  const code = kodeError_(msg);
  return { ok: false, error: { code: code, message: code === 'INTERNAL' ? 'Terjadi kesalahan server' : msg } };
}

function prosesApi_(body, ctx) {
  ctx = ctx || {};
  try {
    let req = body;
    if (typeof req === 'string') {
      try { req = JSON.parse(req); } catch (e) { throw new Error('Format permintaan tidak valid'); }
    }
    if (!req || typeof req !== 'object' || Array.isArray(req)) throw new Error('Format permintaan tidak valid');
    const action = req.action;
    if (typeof action !== 'string' || !action.trim()) throw new Error('Action wajib diisi');
    const handlers = ctx.handlers || {};
    if (!Object.prototype.hasOwnProperty.call(handlers, action)) throw new Error('NOT_FOUND');
    const exempt = ctx.authExempt || [];
    if (exempt.indexOf(action) < 0) {
      if (!req.token) throw new Error('AKSES_DITOLAK');
      if (typeof ctx.verifyToken !== 'function') throw new Error('AKSES_DITOLAK');
      ctx.verifyToken(String(req.token));
    }
    const data = handlers[action](req.payload || {});
    return { status: 'ok', body: formatSukses_(data) };
  } catch (e) {
    return { status: 'error', body: formatError_(e) };
  }
}
