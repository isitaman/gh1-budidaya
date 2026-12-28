const fs = require('fs');
const path = require('path');
const assert = require('assert');

const src = fs.readFileSync(path.join(__dirname, '..', 'auth-core.gs'), 'utf8');
const auth = new Function(src + '\nreturn {emailAktif_, tokenKey_, validasiKlaim_, sesiSignatureCocok_};')();

// sesiSignatureCocok_
assert.strictEqual(auth.sesiSignatureCocok_('abc123', 'abc123'), true);
assert.strictEqual(auth.sesiSignatureCocok_('abc123', 'abc124'), false);
assert.strictEqual(auth.sesiSignatureCocok_('abc', 'abcd'), false);
assert.strictEqual(auth.sesiSignatureCocok_('', ''), false);
assert.strictEqual(auth.sesiSignatureCocok_(null, null), false);

// emailAktif_
const rows = [
  ['Admin@Java.co.id', 'Admin', 'Ya'],
  ['off@java.co.id', 'Off', 'tidak'],
  ['true@java.co.id', 'T', ' TRUE '],
  ['one@java.co.id', 'O', 1],
  ['kosong@java.co.id', 'K', ''],
  ['aktif@java.co.id', 'A', 'aktif']
];
assert.strictEqual(auth.emailAktif_(rows, 'admin@java.co.id'), true);
assert.strictEqual(auth.emailAktif_(rows, '  OFF@java.co.id '), false);
assert.strictEqual(auth.emailAktif_(rows, 'true@java.co.id'), true);
assert.strictEqual(auth.emailAktif_(rows, 'one@java.co.id'), true);
assert.strictEqual(auth.emailAktif_(rows, 'kosong@java.co.id'), false);
assert.strictEqual(auth.emailAktif_(rows, 'aktif@java.co.id'), true);
assert.strictEqual(auth.emailAktif_(rows, 'asing@java.co.id'), false);
assert.strictEqual(auth.emailAktif_(rows, ''), false);
assert.strictEqual(auth.emailAktif_(null, 'admin@java.co.id'), false);

// tokenKey_
const k1 = auth.tokenKey_('token-abc');
const k2 = auth.tokenKey_('token-abc');
const k3 = auth.tokenKey_('token-abd');
assert.match(k1, /^[0-9a-f]{8}$/);
assert.strictEqual(k1, k2);
assert.notStrictEqual(k1, k3);

// validasiKlaim_
const now = 1700000000;
const ok = { aud: 'cid', email: 'a@b.c', email_verified: true, exp: now + 300 };
assert.deepStrictEqual(auth.validasiKlaim_(ok, 'cid', now), { email: 'a@b.c' });
// tokeninfo mengembalikan exp & email_verified sebagai string
const okStr = { aud: 'cid', email: ' A@B.C ', email_verified: 'true', exp: String(now + 300) };
assert.deepStrictEqual(auth.validasiKlaim_(okStr, 'cid', now), { email: 'a@b.c' });

function err(fn, msg) {
  assert.throws(fn, function (e) { return e.message === msg; });
}
err(() => auth.validasiKlaim_(null, 'cid', now), 'TOKEN_KEDALUWARSA');
err(() => auth.validasiKlaim_({ aud: 'cid', email: 'a@b.c', email_verified: true, exp: now - 1 }, 'cid', now), 'TOKEN_KEDALUWARSA');
err(() => auth.validasiKlaim_({ aud: 'cid', email: 'a@b.c', email_verified: true, exp: now }, 'cid', now), 'TOKEN_KEDALUWARSA');
err(() => auth.validasiKlaim_({ aud: 'cid', email: 'a@b.c', email_verified: 'true', exp: String(now) }, 'cid', now), 'TOKEN_KEDALUWARSA');
err(() => auth.validasiKlaim_({ aud: 'cid', email: 'a@b.c', email_verified: true, exp: 'abc' }, 'cid', now), 'TOKEN_KEDALUWARSA');
err(() => auth.validasiKlaim_({ aud: 'lain', email: 'a@b.c', email_verified: true, exp: now + 99 }, 'cid', now), 'AKSES_DITOLAK');
err(() => auth.validasiKlaim_({ aud: 'cid', email: 'a@b.c', email_verified: false, exp: now + 99 }, 'cid', now), 'AKSES_DITOLAK');
err(() => auth.validasiKlaim_({ aud: 'cid', email: 'a@b.c', email_verified: 'false', exp: now + 99 }, 'cid', now), 'AKSES_DITOLAK');
err(() => auth.validasiKlaim_({ aud: 'cid', email: 'a@b.c', email_verified: 'ya', exp: now + 99 }, 'cid', now), 'AKSES_DITOLAK');
err(() => auth.validasiKlaim_({ aud: 'cid', email_verified: true, exp: now + 99 }, 'cid', now), 'TOKEN_KEDALUWARSA');
err(() => auth.validasiKlaim_({ aud: 'cid', email: 'a@b.c', email_verified: true }, 'cid', now), 'TOKEN_KEDALUWARSA');
err(() => auth.validasiKlaim_({ aud: 'cid', email: 'a@b.c', email_verified: true, exp: '' }, 'cid', now), 'TOKEN_KEDALUWARSA');

// cekBatasLogin_ (auth.gs) dengan CacheService tiruan
const authGsSrc = fs.readFileSync(path.join(__dirname, '..', 'auth.gs'), 'utf8');
const store = {};
const CacheService = { getScriptCache: () => ({ get: k => (k in store ? store[k] : null), put: (k, v) => { store[k] = v; } }) };
const authGs = new Function('CacheService', authGsSrc + '\nreturn {cekBatasLogin_};')(CacheService);
for (let i = 0; i < 30; i++) authGs.cekBatasLogin_();
err(() => authGs.cekBatasLogin_(), 'Terlalu banyak percobaan login. Coba lagi beberapa menit lagi.');

console.log('OK auth-core');
