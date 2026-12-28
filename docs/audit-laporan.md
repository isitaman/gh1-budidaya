# Audit Laporan — Budidaya Terpadu v2

Audit terakhir: 2026-12-28 · Mode: targeted (area berubah: auth/sesi, endpoint baru `login`, integrasi token Google) · Stack: React 18 + Vite 5 + TS (GitHub Pages) → Apps Script API JSON → Google Spreadsheet

Ruang lingkup: perintah audit **2 (Security & Otorisasi)**. Perintah lain (1, 3, 4, 5) belum diverifikasi pada audit ini.

## Skor per atribut (0–5)
| Atribut | Skor | Bukti/ringkasan |
|---|---|---|
| Functional Suitability | — | Belum diverifikasi (targeted) |
| Reliability & Robustness | — | Belum diverifikasi (targeted) |
| Security | 3 | Auth 54 aksi ditegakkan terpusat; PoC live: tanpa token/spasi → `AKSES_DITOLAK`, token acak/tamper/prefix palsu → `TOKEN_KEDALUWARSA`, `login` kosong/token sesi → ditolak; error internal disamarkan; tidak ada secret di bundle. Catatan: A-001 s.d. A-005 |
| Performance Efficiency & Scalability | — | Belum diverifikasi (targeted) |
| Usability | — | Belum diverifikasi (targeted) |
| Maintainability | — | Belum diverifikasi (targeted); tes backend 4/4 OK, frontend 17 file / 55 tes PASS, build sukses |
| Compatibility & Portability | — | Belum diverifikasi (targeted) |

Skala: 0 belum ada, 1 banyak celah kritis, 2-3 sebagian dengan celah, 4 baik dengan catatan kecil, 5 teruji lengkap.

## Temuan
| ID | Atribut | Severity | Status | Lokasi | Bukti / Reproduksi | Dampak | Perbaikan |
|---|---|---|---|---|---|---|---|
| A-001 | Security | MEDIUM | Accepted | `backend/auth.gs` (`buatSessionToken_`, `verifikasiSession_`); `frontend/src/auth/AuthProvider.tsx` (`logout`) | Token sesi HMAC dibuat tanpa `exp`; verifikasi hanya cek tanda tangan + `emailAktif_`. `logout` hanya menghapus `localStorage` perangkat, tidak mencabut token di server. | Token yang tersalin (mis. dari perangkat bersama) tetap berlaku tanpa batas waktu sampai user dinonaktifkan di `Master Users`. | **Accepted**: sesi tanpa kedaluwarsa adalah permintaan eksplisit pemilik produk (login sekali per perangkat). Mitigasi operasional: nonaktifkan user di `Master Users` untuk mencabut akses; logout menghapus sesi di perangkat. |
| A-002 | Security | MEDIUM | Fixed | `frontend/package.json` (`react-router-dom`, toolchain Vite/Vitest) | `npm audit`: advisory HIGH pada `react-router` 6.x–7.17; `vite`/`vitest`/`jsdom` dev-only. **Perbaikan + bukti rerun**: `react-router-dom@7.18.8`, `vite@8.4.6`, `vitest@5.1.2`, `jsdom@31.3.0`, `@vitejs/plugin-react@6.4.0`; `npm audit` → `found 0 vulnerabilities`; 17 file / 55 tes PASS; `npm run build` sukses (`✓ built`). | Advisory react-router tidak dapat dieksploitasi di konfigurasi sekarang; toolchain dev tidak ikut ter-deploy ke GitHub Pages. Risiko naik bila routing diperluas/SSR ditambah. | Selesai — dependency di-upgrade dan teruji. |
| A-003 | Security | LOW | Fixed | `frontend/src/features/distribusi/SuratJalanModal.tsx:35`; `backend/distribusi.gs:109-177` | Pratinjau memakai `<iframe srcDoc={html}>` tanpa atribut `sandbox`; semua field dinamis sudah lewat `esc_()`. **Perbaikan**: `sandbox="allow-same-origin" referrerPolicy="no-referrer"` (skrip diblokir; `contentWindow.print()` tetap jalan). Bukti: build sukses, tes 55 PASS, bundle live memuat `allow-same-origin`. | Defense-in-depth: bila suatu saat ada field tidak ter-escape, skrip di iframe bisa berjalan dengan origin aplikasi. | Selesai. |
| A-004 | Security | LOW | Fixed | `backend/Api.gs` (`login` exempt), `backend/auth.gs` (`cekBatasLogin_`) | `action=login` tanpa auth memanggil `tokeninfo` Google untuk setiap kredensial berbeda; cache negatif per token 60 detik. **Perbaikan**: batas global 30 percobaan login / 10 menit (`CacheService` `rl_login`), pesan `Terlalu banyak percobaan login...` dipetakan ke `VALIDASI`. Bukti: `test-auth-core.js` (30 lolos, ke-31 ditolak) dan `test-api-core.js` (pemetaan kode) OK; deploy @6. | Spam token acak dapat memicu kuota/throttle `outbound` Apps Script. | Selesai. |
| A-005 | Security | LOW | Fixed | `frontend/index.html` | Font Awesome dimuat dari `cdnjs.cloudflare.com` dan Google Fonts tanpa atribut `integrity`. **Perbaikan**: Font Awesome 6.5.2 diberi `integrity="sha384-PPIZEGYM1v8zp5Py7UjFb79S58UeqCL9pYVnVPURKEqvioPROaVAJKKLzvH2rDnI" crossorigin="anonymous" referrerpolicy="no-referrer"`; ditambah `<meta name="referrer" content="strict-origin-when-cross-origin">`. Google Fonts & `gsi/client` memakai URL mutable sehingga tidak cocok untuk SRI (dimigasi kebijakan referrer). | Risiko supply-chain/CDN pihak ketiga (kecil). | Selesai — SRI terpasang di HTML build; cek `dist/index.html` memuat hash. |

## Bukti verifikasi (live, 2026-12-28)
Endpoint: `https://script.google.com/macros/s/AKfycby2I3jKp53mxpu5MF7SkF3GoF42jofDfHeaxBayq_TK4Ca-0v_2A3tnmOgGFHohnsQ/exec` (@5; audit awal)

```
tanpa-token       => 200 {"ok":false,"error":{"code":"AKSES_DITOLAK"}}
token-spasi       => 200 {"ok":false,"error":{"code":"AKSES_DITOLAK"}}
token-acak        => 200 {"ok":false,"error":{"code":"TOKEN_KEDALUWARSA"}}
sesi-tamper-sig   => 200 {"ok":false,"error":{"code":"TOKEN_KEDALUWARSA"}}
sesi-tamper-payload => 200 {"ok":false,"error":{"code":"TOKEN_KEDALUWARSA"}}
prefix-s2         => 200 {"ok":false,"error":{"code":"TOKEN_KEDALUWARSA"}}
login-kosong      => 200 {"ok":false,"error":{"code":"AKSES_DITOLAK"}}
login-token-sesi  => 200 {"ok":false,"error":{"code":"TOKEN_KEDALUWARSA"}}
action-proto      => 200 {"ok":false,"error":{"code":"NOT_FOUND"}}
action-constructor=> 200 {"ok":false,"error":{"code":"NOT_FOUND"}}
body-bukan-json   => 200 {"ok":false,"error":{"code":"VALIDASI","message":"Format permintaan tidak valid"}}
GET               => 200 {"ok":true,"data":{"service":"Budidaya Terpadu"}}
```

- Server hanya mengeksekusi action yang terdaftar (hasOwnProperty); semua non-`ping`/`login` lewat `verifyToken_` terpusat (`api-core.gs:64-69`).
- `login` memverifikasi `aud` = `CLIENT_ID`, `email_verified`, `exp`, dan whitelist `Master Users` (`auth-core.gs:27-46`, `auth.gs`).
- Sesi HMAC diverifikasi constant-time (`sesiSignatureCocok_`), secret acak di Script Property `SESSION_SECRET`; tidak ada di bundle live (`hasClientId=True`, `SESSION_SECRET=False`, `scriptId=False`, `spreadsheet=False`).
- Satu-satunya `dangerouslySetInnerHTML` = `Sprite.tsx` (aset statis lokal); tidak ada `eval`/`new Function`.
- Error internal disamarkan (`formatError_` → `INTERNAL` + "Terjadi kesalahan server"); teruji di `backend/test/test-api-core.js`.
- Matriks akses: semua email aktif di `Master Users` setara (tanpa role/admin) — tidak ada eskalasi antar-role karena tidak ada role.
- `npm audit`: lihat A-002.
- Tes: `node backend/test/test-*.js` → OK 8 kasus / OK api-core / OK auth-core / OK registry 55 aksi; frontend 17 file, 55 tes PASS; build sukses.

## Belum diverifikasi
- Perintah 1 (Robustness), 3 (Performance), 4 (Logging/Recovery), 5 (Usability/Guardrails), 6 (Maintainability), 7 (Compatibility) — di luar lingkup audit targeted ini.
- Login end-to-end dengan akun Google nyata + perilaku refresh perangkat → verifikasi manual pengguna, bukan bagian PoC audit ini.

## Gerbang rilis
- 0 CRITICAL/HIGH Open → **lulus** untuk area auth/sesi.
- MEDIUM: A-001 Accepted (permintaan eksplisit sesi tanpa kedaluwarsa; mitigasi nonaktifkan user), A-002 Fixed (diverifikasi).
- LOW: A-003, A-004, A-005 Fixed (diverifikasi).
- Deploy backend @6 (rate limit login); frontend di-build ulang dengan dependency terbaru + SRI + sandbox.
