# SMART Teacher (AdmGuru) — Frontend GitHub + Backend Google Apps Script

Aplikasi Administrasi Guru (Kurikulum Merdeka) dengan arsitektur terpisah:
- **Frontend (Statis):** `index.html`, `style.css`, `script.js`, `config.js`, `gas-bridge.js` — di-host di **GitHub Pages**.
- **Backend & Database:** `Code.gs` — tetap berjalan di **Google Apps Script** dengan **Google Sheets** & **Google Drive**.

---

## Cara Deploy & Menghubungkan

### 1. Deploy Backend di Google Apps Script
1. Buka proyek Google Apps Script Anda yang terhubung ke Google Spreadsheet.
2. Pastikan file `Code.gs` di editor Google Apps Script sudah diperbarui dengan handler `doGet(e)` dan `doPost(e)`.
3. Pastikan `SPREADSHEET_URL` di baris atas `Code.gs` sudah mengarah ke Google Sheet Anda.
4. Klik **Deploy → New deployment** (atau **Manage deployments → Edit → New version** jika sudah pernah deploy):
   - **Select type:** `Web app`
   - **Execute as:** `Me` (email Anda)
   - **Who has access:** `Anyone` *(wajib "Anyone" agar GitHub Pages bisa mengakses API tanpa blokir CORS/login Google)*
5. Klik **Deploy**, lalu salin **Web app URL** (berakhiran `/exec`).

### 2. Hubungkan Frontend ke URL Google Apps Script
1. Buka file `config.js`.
2. Tempel URL Web App (`/exec`) tadi ke `GAS_API_URL`:
   ```javascript
   window.ADMGURU_CONFIG = {
       GAS_API_URL: 'https://script.google.com/macros/s/AKfycb.../exec'
   };
   ```
3. Commit dan push perubahan ke branch `main` di GitHub.

### 3. Aktifkan GitHub Pages
1. Buka repository GitHub Anda → **Settings → Pages**.
2. Pada **Source**, pilih **Deploy from a branch**.
3. Pilih branch `main` dan folder `/ (root)`, lalu klik **Save**.
4. Tunggu 1–2 menit hingga URL GitHub Pages aktif dan siap digunakan.

---

## Catatan Teknis
- `gas-bridge.js` menyediakan kompatibilitas `google.script.run` menggunakan `fetch()` (`POST` dengan `Content-Type: text/plain;charset=utf-8`) agar tidak memicu *CORS preflight* yang tidak didukung oleh Google Apps Script.
- Jika suatu saat Anda menguji `index.html` di dalam GAS secara langsung, `gas-bridge.js` otomatis tidak menimpa `google.script.run` bawaan GAS.
