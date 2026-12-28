/**
 * Verifikasi Google ID token (GIS) + whitelist Master Users.
 * Setelah login sekali, server menerbitkan token sesi HMAC tanpa kedaluwarsa
 * (tersimpan di perangkat) agar pengguna tidak perlu login ulang.
 * Status aktif user tetap dicek ke Master Users pada setiap request.
 */
const PREFIX_SESI = 's1.';
const PROP_SESI = 'SESSION_SECRET';

function secretSesi_() {
  const props = PropertiesService.getScriptProperties();
  let s = props.getProperty(PROP_SESI);
  if (!s) {
    s = Utilities.getUuid() + '-' + Utilities.getUuid() + '-' + Utilities.getUuid();
    props.setProperty(PROP_SESI, s);
  }
  return s;
}

function hex_(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    const n = bytes[i] < 0 ? bytes[i] + 256 : bytes[i];
    out += ('0' + n.toString(16)).slice(-2);
  }
  return out;
}

function tandaTanganSesi_(unsigned) {
  return hex_(Utilities.computeHmacSha256Signature(unsigned, secretSesi_()));
}

function buatSessionToken_(email) {
  const payload = Utilities.base64EncodeWebSafe(JSON.stringify({
    e: String(email).trim().toLowerCase(),
    iat: Math.floor(Date.now() / 1000)
  }));
  const unsigned = PREFIX_SESI + payload;
  return unsigned + '.' + tandaTanganSesi_(unsigned);
}

function verifikasiSession_(t) {
  const idx = t.lastIndexOf('.');
  if (idx < 0) throw new Error('TOKEN_KEDALUWARSA');
  const unsigned = t.slice(0, idx);
  if (unsigned.indexOf(PREFIX_SESI) !== 0) throw new Error('TOKEN_KEDALUWARSA');
  const sig = t.slice(idx + 1);
  if (!sesiSignatureCocok_(sig, tandaTanganSesi_(unsigned))) throw new Error('TOKEN_KEDALUWARSA');
  let obj = null;
  try {
    const json = Utilities.newBlob(Utilities.base64DecodeWebSafe(unsigned.slice(PREFIX_SESI.length))).getDataAsString();
    obj = JSON.parse(json);
  } catch (e) {
    throw new Error('TOKEN_KEDALUWARSA');
  }
  const email = String(obj && obj.e || '').trim().toLowerCase();
  if (!email) throw new Error('TOKEN_KEDALUWARSA');
  if (!emailAktif_(readRows_(SH.users), email)) throw new Error('AKSES_DITOLAK');
  return { email: email };
}

function cekBatasLogin_() {
  const cache = CacheService.getScriptCache();
  const key = 'rl_login';
  const n = Number(cache.get(key) || 0) + 1;
  cache.put(key, String(n), 600);
  if (n > 30) throw new Error('Terlalu banyak percobaan login. Coba lagi beberapa menit lagi.');
}

function loginGoogle_(credential) {
  cekBatasLogin_();
  const hasil = verifyTokenGoogle_(credential);
  return { token: buatSessionToken_(hasil.email), email: hasil.email };
}

function verifyToken_(token) {
  const t = String(token == null ? '' : token).trim();
  if (!t) throw new Error('AKSES_DITOLAK');
  if (t.indexOf(PREFIX_SESI) === 0) return verifikasiSession_(t);
  return verifyTokenGoogle_(t);
}

function verifyTokenGoogle_(token) {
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
