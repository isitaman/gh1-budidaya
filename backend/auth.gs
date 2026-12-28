/**
 * Verifikasi Google ID token (GIS) + whitelist Master Users.
 * Hasil positif di-cache 5 menit; penolakan di-cache 60 detik.
 */
function verifyToken_(token) {
  const t = String(token == null ? '' : token).trim();
  if (!t) throw new Error('AKSES_DITOLAK');
  const cache = CacheService.getScriptCache();
  const key = 'tk_' + tokenKey_(t);
  const hit = cache.get(key);
  if (hit) {
    if (hit.indexOf('DENY:') === 0) throw new Error(hit.slice(5));
    return { email: hit };
  }
  const clientId = PropertiesService.getScriptProperties().getProperty('CLIENT_ID');
  if (!clientId) throw new Error('Server belum dikonfigurasi');

  let klaim;
  try {
    const res = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(t), { muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) {
      cache.put(key, 'DENY:TOKEN_KEDALUWARSA', 60);
      throw new Error('TOKEN_KEDALUWARSA');
    }
    klaim = JSON.parse(res.getContentText());
  } catch (e) {
    if (String(e.message) === 'TOKEN_KEDALUWARSA') throw e;
    cache.put(key, 'DENY:TOKEN_KEDALUWARSA', 60);
    throw new Error('TOKEN_KEDALUWARSA');
  }

  let hasil;
  try {
    hasil = validasiKlaim_(klaim, clientId, Math.floor(Date.now() / 1000));
    if (!emailAktif_(readRows_(SH.users), hasil.email)) throw new Error('AKSES_DITOLAK');
  } catch (e) {
    const code = String(e.message) === 'AKSES_DITOLAK' ? 'AKSES_DITOLAK' : 'TOKEN_KEDALUWARSA';
    cache.put(key, 'DENY:' + code, 60);
    throw new Error(code);
  }

  const sisa = Math.min(300, Math.max(30, Math.floor(klaim.exp - Date.now() / 1000) - 30));
  cache.put(key, hasil.email, sisa);
  return hasil;
}
