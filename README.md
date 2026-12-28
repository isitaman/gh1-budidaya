# Budidaya Terpadu v2

Aplikasi internal PT Java Indo Arjuna untuk monitoring stok, distribusi, penerimaan, perpindahan, splitting/keiki, stok keluar lain, opname, stok minus, riwayat kode, dan master data.

Arsitektur: **frontend React (Vite + TypeScript + Tailwind, GitHub Pages)** → **API JSON Apps Script** (`POST /exec` `{action, token, payload}`, verifikasi ID token Google + whitelist sheet `Master Users`) → Google Spreadsheet.

## Struktur

- `backend/` — Apps Script (`Api.gs`, `auth.gs`, `api-core.gs`, `auth-core.gs`, + modul domain v1); tes Node di `backend/test/`; manifest `appsscript.json`.
- `frontend/` — React 18, Vite 5 (`base: '/budidaya-terpadu/'`), Tailwind 3.4 (token/komponen/aset dari template JAVINA), TanStack Query 5, React Router 6 (`HashRouter`), Vitest + Testing Library.
  - `src/api/client.ts` — satu-satunya tempat `fetch` ke API.
  - `src/auth/` — Google Sign-In + AuthProvider (token di sessionStorage, auto-logout saat `TOKEN_KEDALUWARSA`/`AKSES_DITOLAK`).
  - `src/features/<modul>/` — 10 modul: monitoring, distribusi, penerimaan, perpindahan, splitting, stokkeluar, opname, minus, riwayat, master.
- `docs/DEPLOY.md` — langkah deploy OAuth Client ID, Script Property `CLIENT_ID`, sheet `Master Users`, Apps Script, GitHub Pages, dan smoke test manual.
- `docs/CORS-SPIKE.md` — bukti spike CORS API v2.

## Perintah

```powershell
# Tes backend
node backend/test/test-stok.js
node backend/test/test-api-core.js
node backend/test/test-auth-core.js
node backend/test/test-registry.js

# Frontend
cd frontend
npm install
npm test
npm run build
npm run dev
```

Konfigurasi frontend lewat `.env` (lihat `frontend/.env.example`): `VITE_API_URL`, `VITE_GOOGLE_CLIENT_ID`.
Konfigurasi backend lewat Script Properties: `CLIENT_ID`.

Tanpa rahasia di repo. Semua email aktif di sheet `Master Users` setara (tanpa role/admin).
Detail deploy dan langkah manual: `docs/DEPLOY.md`.
