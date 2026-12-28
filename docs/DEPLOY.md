# Deploy & Operasional — Budidaya Terpadu v2

Arsitektur: frontend React (GitHub Pages) → API JSON Apps Script (`/exec`) → Spreadsheet.
Frontend **tidak pernah** mengakses Spreadsheet langsung. Semua request API membawa ID token Google di body.

- Repo: `isitaman/gh1-budidaya` (`https://github.com/isitaman/gh1-budidaya.git`)
- Script Apps Script: `1T80UNcfseAZl_x8zoYZrLRpjKKwXTtqkusJWtiUJ4qNvmk-anixOXSmV`
- Spreadsheet: `1BPawon7QpQA9XJUieWZtaz3Yb_opnsvZz__3goiTWZo`
- Deployment API saat ini: `AKfycby2I3jKp53mxpu5MF7SkF3GoF42jofDfHeaxBayq_TK4Ca-0v_2A3tnmOgGFHohnsQ` (@5, sesi permanen)
  (URL `/exec`: `https://script.google.com/macros/s/AKfycby2I3jKp53mxpu5MF7SkF3GoF42jofDfHeaxBayq_TK4Ca-0v_2A3tnmOgGFHohnsQ/exec`)

## Sesi login

Login Google cukup sekali per perangkat. Action `login` memverifikasi ID token Google + whitelist `Master Users`, lalu server menerbitkan token sesi HMAC tanpa kedaluwarsa (secret otomatis dibuat di Script Property `SESSION_SECRET`). Frontend menyimpannya di `localStorage` (`bt_sesi`), sehingga refresh/tutup browser tidak meminta login ulang. Mencabut akses: kosongkan/nonaktifkan kolom `Aktif` user di `Master Users` (berlaku pada request berikutnya) atau minta user klik Keluar di perangkatnya.

## 1. Google Cloud — OAuth Web Client ID

1. Buka Google Cloud Console → APIs & Services → Credentials → **Create Credentials → OAuth client ID**.
2. Application type: **Web application**. Name: `Budidaya Terpadu Web`.
3. Authorized JavaScript origins:
   - `https://isitaman.github.io` (origin saja, tanpa path `/gh1-budidaya/`)
   - `http://localhost:5173` (untuk pengembangan lokal)
4. Authorized redirect URIs: tidak diperlukan untuk Google Identity Services (GIS) tombol popup.
5. Simpan **Client ID** (berakhiran `.apps.googleusercontent.com`). Tidak ada client secret yang dibutuhkan.

## 2. Backend Apps Script

1. Set Script Property `CLIENT_ID` di project Apps Script:
   - Editor Apps Script → Project Settings → Script Properties → Add:
     `CLIENT_ID` = Client ID dari langkah 1.
   - CLI: `clasp run` tidak dipakai; cukup lewat editor atau `clasp` + `PropertiesService`.
2. Isi sheet **Master Users** pada Spreadsheet (header baris 1: `Email | Nama | Aktif`):
   - Satu baris per karyawan yang boleh login.
   - Kolom `Aktif` bernilai `Aktif` (atau `true`/`ya`) untuk mengizinkan; kosong/nonaktif ditolak `AKSES_DITOLAK`.
   - Semua email aktif setara (tanpa role/admin).
   - Bila sheet `Master Users` belum ada, jalankan fungsi `setupSpreadsheet()` sekali dari editor Apps Script (tidak menghapus isi sheet yang sudah ada).
3. Deploy backend:
   ```powershell
   cd budidaya-terpadu/backend
   clasp push -f
   ```
   Lalu buat/deploy ulang Web App:
   - Editor Apps Script → Deploy → Manage deployments → Edit (ikon pensil) → New version → Deploy.
   - Atau CLI: `clasp create-deployment -d "v2 API"`.
   - Setting manifest: **Execute as: Me (USER_DEPLOYING)**, **Who has access: Anyone (ANYONE_ANONYMOUS)**.
   - **Setiap backend berubah**: `clasp push -f` lalu **deploy versi baru**; URL `/exec` yang sama hanya memakai kode baru setelah versi baru dideploy.
   - Pastikan `CLIENT_ID` sudah ter-set sebelum pengguna login (server memverifikasi `aud` token = `CLIENT_ID`).

## 3. Frontend GitHub Pages

1. Buat repo GitHub `isitaman/gh1-budidaya` (public atau private; **tanpa rahasia** — Client ID bukan rahasia, token tidak disimpan di repo).
2. Push repo lokal:
   ```powershell
   cd budidaya-terpadu
   git remote add origin https://github.com/isitaman/gh1-budidaya.git
   git push -u origin main
   ```
3. Set GitHub Actions Variables (Settings → Secrets and variables → Actions → Variables):
   - `VITE_API_URL` = `https://script.google.com/macros/s/AKfycby2I3jKp53mxpu5MF7SkF3GoF42jofDfHeaxBayq_TK4Ca-0v_2A3tnmOgGFHohnsQ/exec`
   - `VITE_GOOGLE_CLIENT_ID` = Client ID dari langkah 1
4. Aktifkan GitHub Pages: Settings → Pages → Build and deployment → Source: **GitHub Actions**.
5. Workflow `.github/workflows/ci-pages.yml` otomatis menjalankan `npm ci && npm test && npm run build` lalu deploy `frontend/dist` pada push ke `main`.
6. URL aplikasi: `https://isitaman.github.io/gh1-budidaya/`.

### Pengembangan lokal

```powershell
cd budidaya-terpadu/frontend
Copy-Item .env.example .env
# isi VITE_GOOGLE_CLIENT_ID di .env
npm install
npm run dev      # http://localhost:5173/gh1-budidaya/
npm test
npm run build
```

Tambahkan `http://localhost:5173` ke Authorized JavaScript origins OAuth client agar login lokal bekerja.

## 4. Smoke Test Manual

Jalankan setelah deploy, dengan akun Google yang terdaftar di sheet `Master Users`:

1. **Login whitelist ditolak**: login dengan akun Google yang tidak ada di `Master Users` → muncul pesan `AKSES_DITOLAK`, tidak bisa masuk.
2. **Login whitelist diterima**: login dengan email aktif → halaman Monitoring Stok terbuka, nama/email tampil di sidebar.
3. **Master Data**: tambah Fase/Media/Pot/Wadah; ubah rename Fase/Media/Pot; coba hapus data yang masih dirujuk → server menolak dengan pesan validasi; hapus wadah → baris hilang.
4. **Distribusi + stok minus + surat jalan PDF**: pilih penerima tetap + wadah, tambah item melebihi stok → `STOK_KURANG` → modal konfirmasi → lanjutkan → tersimpan dengan stok minus; riwayat menampilkan referensi; Surat Jalan HTML tampil, Unduh PDF menghasilkan file `.pdf`.
5. **Penerimaan parsial**: pilih nota distribusi, ubah qty validasi lebih kecil dari qty distribusi → simpan; nota hilang dari daftar; coba qty > qtyDist → diblokir klien.
6. **Perpindahan**: asal = tujuan ditolak; pindah antar wadah tersimpan; edit batch; hapus item; tombol Stok Wadah Asal menampilkan sisa wadah asal.
7. **Splitting / Keiki**: jenis Keiki, qtyAkhir kosong = 0; simpan batch; edit batch; hapus batch.
8. **Stok Keluar Lain**: simpan item; edit qty/catatan di halaman riwayat > 1; hapus baris; uji error `DATA_BERUBAH` (ubah baris dari sesi lain lalu simpan) → muncul `Data sudah berubah, muat ulang` dan tabel di-refetch.
9. **Opname**: tambah baris, pilih kode+wadah → stok sistem muncul; isi fisik → selisih live (negatif merah); simpan massal; edit modal stok sistem read-only; hapus baris.
10. **Stok Minus**: daftar minus tampil; Buat Penyesuaian (kode+wadah terkunci); jumlah 0 diblokir; simpan; Setujui penyesuaian pending → confirm → stok minus berkurang; edit/hapus.
11. **Riwayat Kode**: kode asing ditolak; kode valid menampilkan total, badge per wadah, tabel mutasi; filter wadah; Refresh memuat ulang; sisa wadah negatif merah.
12. **Refresh Monitoring**: tombol Refresh Stok memanggil `updateRingkasanStok` lalu memuat ulang `getStokData`.
13. **Token kedaluwarsa**: biarkan lebih dari ~1 jam atau hapus/palsukan token di sessionStorage lalu aksi apa pun → kembali ke halaman login dengan pesan sesi berakhir; data sensitif tidak tertinggal di layar.

## 5. Uji otomatis

```powershell
# Backend
node backend/test/test-stok.js
node backend/test/test-api-core.js
node backend/test/test-auth-core.js
node backend/test/test-registry.js

# Frontend
cd frontend
npm test
npm run build
```

Aturan keamanan yang dijaga: hanya `frontend/src/api/client.ts` yang memanggil `fetch`; `dangerouslySetInnerHTML` hanya di `components/Sprite.tsx` (aset statis lokal); tidak ada `google.script.run`/Mantine/Tailwind CDN/Play CDN.
