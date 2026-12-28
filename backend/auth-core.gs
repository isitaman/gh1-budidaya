/**
 * Logika auth murni (Tanpa UrlFetchApp/CacheService) agar bisa diuji Node.
 */
function emailAktif_(rows, email) {
  const target = String(email == null ? '' : email).trim().toLowerCase();
  if (!target || !Array.isArray(rows)) return false;
  const aktif = ['ya', 'true', '1', 'aktif', 'yes'];
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i] || [];
    if (String(r[0] == null ? '' : r[0]).trim().toLowerCase() !== target) continue;
    const a = String(r[2] == null ? '' : r[2]).trim().toLowerCase();
    return aktif.indexOf(a) >= 0;
  }
  return false;
}

function sesiSignatureCocok_(a, b) {
  const x = String(a == null ? '' : a);
  const y = String(b == null ? '' : b);
  if (x.length === 0 || x.length !== y.length) return false;
  let beda = 0;
  for (let i = 0; i < x.length; i++) beda |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return beda === 0;
}

function tokenKey_(token) {
  let h = 0x811c9dc5;
  const s = String(token == null ? '' : token);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return ('00000000' + h.toString(16)).slice(-8);
}

function validasiKlaim_(klaim, clientId, nowSec) {
  if (!klaim || typeof klaim !== 'object') throw new Error('TOKEN_KEDALUWARSA');
  if (!klaim.email || typeof klaim.email !== 'string') throw new Error('TOKEN_KEDALUWARSA');
  // endpoint tokeninfo mengembalikan exp & email_verified sebagai string
  if (klaim.exp === undefined || klaim.exp === null || klaim.exp === '') throw new Error('TOKEN_KEDALUWARSA');
  const exp = Number(klaim.exp);
  if (!isFinite(exp)) throw new Error('TOKEN_KEDALUWARSA');
  if (typeof klaim.aud !== 'string') throw new Error('TOKEN_KEDALUWARSA');
  if (klaim.aud !== clientId) throw new Error('AKSES_DITOLAK');
  if (klaim.email_verified !== true && String(klaim.email_verified).toLowerCase() !== 'true') throw new Error('AKSES_DITOLAK');
  if (exp <= nowSec) throw new Error('TOKEN_KEDALUWARSA');
  return { email: String(klaim.email).trim().toLowerCase() };
}
