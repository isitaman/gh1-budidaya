# CORS Spike — hasil

Tanggal: 2026-12-28

Deployment API (v2): `AKfycby2I3jKp53mxpu5MF7SkF3GoF42jofDfHeaxBayq_TK4Ca-0v_2A3tnmOgGFHohnsQ`
URL `/exec`: https://script.google.com/macros/s/AKfycby2I3jKp53mxpu5MF7SkF3GoF42jofDfHeaxBayq_TK4Ca-0v_2A3tnmOgGFHohnsQ/exec

Manifest: `executeAs: USER_DEPLOYING`, `access: ANYONE_ANONYMOUS`.

Hasil uji `POST` `Content-Type: text/plain;charset=utf-8` body `{"action":"ping","payload":{}}`:

- HTTP 200, `Content-Type: application/json; charset=utf-8`
- `Access-Control-Allow-Origin: *`
- Body: `{"ok":true,"data":{"pong":true,"time":...}}`

Kesimpulan: **LULUS** — browser dari origin GitHub Pages/localhost bisa membaca respons `fetch` POST sederhana tanpa preflight. Tidak perlu proxy.

Catatan uji browser manual: buka `docs/cors-spike.html` via `python -m http.server 8080` (atau langsung file), isi URL `/exec`, klik Kirim; pastikan area hasil menampilkan JSON `{"ok":true,...}` dan tidak ada error CORS di console.
