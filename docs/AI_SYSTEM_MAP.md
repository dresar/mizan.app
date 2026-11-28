# MIZAN — AI System & Architecture Map

> **Tujuan Dokumen Ini:** Memberikan peta lengkap arsitektur, seluruh rute halaman, endpoint API, tabel database, aturan peran (RBAC), dan panduan debugging cepat agar AI atau developer baru dapat langsung memahami sistem tanpa perlu memindai seluruh codebase.

---

## 1. Ringkasan Arsitektur

```mermaid
flowchart LR
  User["Browser / PWA / Mobile"] -->|"HTTPS / WSS"| Fiber["Go Fiber v2 (gobackend/cmd/server/main.go)"]
  Fiber -->|"Static Export (gobackend/web/)"| Next["Next.js 16.4.3 App Router (app/)"]
  Fiber -->|"REST /api/* & WS /ws"| Handlers["Handlers (gobackend/internal/handlers/)"]
  Handlers -->|"pgx/v5 Pool"| PG["PostgreSQL (schema.sql)"]
  Handlers -->|"Broadcast"| Hub["WebSocket Hub (internal/hub/)"]
```

- **Frontend:** Next.js 16.4.3 (`output: "export"`), React 19, TypeScript 5, Tailwind CSS v4 (`@tailwindcss/turbopack` di `next.config.ts`).
- **Backend:** Go Fiber v2 (`gobackend/cmd/server/main.go`) melayani static export `gobackend/web/`, REST API `/api/*`, dan WebSocket `/ws`.
- **Database:** PostgreSQL (`gobackend/internal/database/schema.sql`, otomatis di-embed & dijalankan saat `InitDB`).
- **State & Auth Frontend:** `lib/mizan-context.tsx` (global state, fetch `/api/data` + monitoring endpoints, WebSocket listener) + `components/RoleShell.tsx` (route guard & layout).

---

## 2. Peran Pengguna (Roles) & Isolasi Data

| Role | Deskripsi | Home Route | Isolasi Gender |
| :--- | :--- | :--- | :--- |
| `SUPER_ADMIN` | Administrator Pondok (akses penuh) | `/admin/dashboard` | Semua (Putra & Putri) |
| `PENGASUHAN` | Guru BK / Pengasuhan Santri | `/bk/dashboard` | Ketat (`Putra` atau `Putri`) |
| `GURU` | Pembina / Wali Kelas | `/guru/dashboard` | Ketat (`Putra` atau `Putri`) |
| `KMI` | Guru / Bagian KMI (Akademik/Sekolah) | `/kmi/dashboard` | Ketat (`Putra` atau `Putri`) |
| `SATPAM` | Petugas Gerbang (Scan QR Perizinan) | `/satpam` | Semua |
| `ORTU` | Wali Santri | `/ortu/dashboard` | Hanya santri terkait (`santri_id`) |

> **Penting (`RoleShell.tsx`):** Saat menambah halaman di bawah `/bk/*` yang boleh diakses `SUPER_ADMIN` atau `GURU`, wajib daftarkan pengecualiannya di `components/RoleShell.tsx` (seperti `/bk/keaktifan` dan `/bk/nilai-materi`), jika tidak `SUPER_ADMIN` akan otomatis di-redirect ke `/admin/dashboard`.

---

## 3. Peta Rute Frontend (`app/**/page.tsx`)

### A. Publik & Umum
- `/login` — Login standar + Quick Login (`lib/quick-accounts.ts`)
- `/share/[id]` — Kartu/laporan publik via link share
- `/santri/profil` — Profil santri

### B. Super Admin (`/admin/*`)
- `/admin/dashboard` — Ringkasan eksekutif pondok
- `/admin/santri`, `/admin/santri/tambah`, `/admin/santri/edit`, `/admin/santri/impor` — Manajemen & impor massal santri (**Excel `.xlsx/.xls` & `.json` saja, tanpa CSV**)
- `/admin/kelas`, `/admin/kelas/[id]` — Manajemen kelas & daftar santri per kelas
- `/admin/wali-kelas`, `/admin/wali-kelas/detail`, `/admin/wali-kelas/tugaskan` — Penugasan wali & pendamping
- `/admin/absensi`, `/admin/absensi/log`, `/admin/absensi/rekap`, `/admin/absensi/sesi/[id]` — Monitoring & ekspor/impor absensi sholat (`.xlsx`)
- `/admin/rapor`, `/admin/rapor/[id]` — Pratinjau & unduh Rapor PDF per santri / massal sekelas
- `/admin/kesehatan`, `/admin/perizinan`, `/admin/tahfidz` — Rekap pengasuhan
- `/admin/users`, `/admin/users/tambah`, `/admin/users/edit` — Kelola akun pengguna
- `/admin/kategori-pelanggaran`, `/admin/kategori-pelanggaran/[id]`, `.../kategori`, `.../unsur`, `.../indikator` — Master Hasanah & Sayyi'ah
- `/admin/kmi-kategori` — Master kategori penilaian KMI
- `/admin/pengaturan-nilai` — Konfigurasi bobot skor, semester aktif, pejabat tanda tangan rapor
- `/admin/keaktifan-guru` — Monitoring keaktifan input pembina
- `/admin/notifikasi`, `/admin/notifikasi/tambah`, `/admin/notifikasi/edit` — Pusat notifikasi
- `/admin/feedback` — Masukan & analisis bug (AI-assisted)
- `/admin/logs` — Log aktivitas real-time
- `/admin/dokumentasi` — Dokumentasi sistem
- `/admin/profil` — Profil admin

### C. Pengasuhan / Guru BK (`/bk/*`)
- `/bk`, `/bk/dashboard` — Beranda pengasuhan
- `/bk/nilai-materi` — **Input Nilai Materi Rapor** (`Ibadah`, `Bahasa`, `Pidato`, `Kepramukaan`) & **Kustomisasi Sub Materi** (diakses `PENGASUHAN` & `SUPER_ADMIN`)
- `/bk/penilaian` — Input penilaian Hasanah & Sayyi'ah
- `/bk/absen` — Presensi sholat 7 waktu
- `/bk/tahfidz`, `/bk/tahfidz/tambah` — Setoran & capaian tahfidz
- `/bk/keaktifan`, `/bk/keaktifan/tambah` — Keaktifan & ekstrakurikuler (diakses `PENGASUHAN`, `SUPER_ADMIN`, `GURU`)
- `/bk/kesehatan`, `/bk/kesehatan/catat` — Poskestren / rekam medis
- `/bk/perizinan` — Approval izin, mudif, kunci izin massal/per-santri
- `/bk/santri`, `/bk/santri/[id]`, `/bk/santri/edit` — Data & rapor santri
- `/bk/history` — Riwayat penilaian & presensi
- `/bk/profil` — Profil BK

### D. Pembina / Guru (`/guru/*`)
- `/guru/dashboard`, `/guru/santri`, `/guru/santri/[id]`, `/guru/santri/edit`, `/guru/input-penilaian`, `/guru/riwayat`, `/guru/absen`, `/guru/profil`

### E. Bagian KMI (`/kmi/*`)
- `/kmi/dashboard`, `/kmi/absen`, `/kmi/izin`, `/kmi/kategori`, `/kmi/penilaian`, `/kmi/rekap`, `/kmi/santri`, `/kmi/santri/detail`, `/kmi/profil`

### F. Satpam & Orang Tua (`/satpam`, `/ortu/*`)
- `/satpam` — Scanner QR keluar/kembali gerbang
- `/ortu`, `/ortu/dashboard`, `/ortu/tahfidz`, `/ortu/perizinan`, `/ortu/masukan`, `/ortu/akun`

---

## 4. Peta Backend Go (`gobackend/`)

### Struktur Direktori
- `gobackend/cmd/server/main.go` — Entry point, Fiber setup, CORS, static serving, semua route registration (`/api/*`, `/ws`, `/health`).
- `gobackend/config/config.go` — Load `.env` / `.env.local`, port (`PORT` / `GO_PORT`, default `3000`), `DATABASE_URL`, `STATIC_WEB_DIR`.
- `gobackend/internal/database/` — `postgres.go` (connection pool `pgx/v5` + auto-run `schema.sql`), `schema.sql`.
- `gobackend/internal/middleware/` — `AuthRequired`, `OptionalAuth`, `RequireRoles`.
- `gobackend/internal/hub/` — WebSocket hub untuk real-time broadcast.
- `gobackend/internal/models/` — Struct model: `absensi.go`, `feedback.go`, `kmi.go`, `monitoring.go`, `nilai_materi.go`, `notification.go`, `penilaian.go`, `santri.go`, `user.go`.
- `gobackend/internal/handlers/` — Handler per domain:
  - Auth & Users: `auth_handler.go`, `users_handler.go`
  - Core Santri & Kelas: `data_handler.go`, `santri_handler.go`, `classes_handler.go`, `categories_handler.go`
  - Penilaian & Absensi: `penilaian_handler.go`, `absensi_handler.go`
  - Pengasuhan & Rapor: `monitoring_handler.go` (Tahfidz, Kesehatan, Perizinan, Sambangan, Catatan Musyrif, Keaktifan), `nilai_materi_handler.go` (Config & Nilai Materi Rapor)
  - KMI: `kmi_absensi_handler.go`, `kmi_categories_handler.go`, `kmi_izin_handler.go`, `kmi_penilaian_handler.go`, `kmi_helpers.go`
  - Utilitas: `settings_handler.go`, `share_handler.go`, `notification_handler.go`, `feedback_handler.go`, `logs_handler.go`, `backup_handler.go`, `avatar_handler.go`

### Endpoint API Utama (`/api/*`)
- **Auth:** `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `POST /auth/update-password`, `POST /auth/forgot-password`
- **Core:** `GET /data`, `PATCH /data`, `GET/POST/PATCH/PUT/DELETE /santri`, `GET/POST/PATCH/PUT/DELETE /classes`, `GET/POST /categories`, `GET/POST/PUT/DELETE /absensi`, `GET/POST/PUT/PATCH/DELETE /penilaian`, `GET/POST/PUT /settings`
- **Monitoring & Nilai Materi:**
  - `GET/POST/DELETE /monitoring/tahfidz`
  - `GET/POST/DELETE /monitoring/kesehatan`
  - `GET/POST/PUT/DELETE /monitoring/perizinan`, `PATCH .../approve`, `PUT .../settings`, `PUT .../santri-lock`, `POST .../verify`
  - `GET/POST/DELETE /monitoring/sambangan`, `PATCH .../approve`
  - `GET/POST /monitoring/catatan-musyrif`
  - `GET/POST/DELETE /monitoring/keaktifan`
  - `GET/PUT /monitoring/nilai-materi/config`
  - `GET /monitoring/nilai-materi`, `POST /monitoring/nilai-materi/batch`, `DELETE /monitoring/nilai-materi`
- **Upload & Share:** `POST /upload-avatar`, `POST /upload-proof`, `GET/POST /share`, `GET /admin/backup`

---

## 5. Peta Database PostgreSQL (`gobackend/internal/database/schema.sql`)

- **Core & Auth:** `users`, `user_sessions`, `santri`, `classes`, `app_settings`
- **Adab & Sholat:** `absensi`, `penilaian`, `categories`, `unsurs`, `indicators`, `guru_monitoring`
- **Pengasuhan & Rapor:** `tahfidz_records`, `kesehatan_records`, `perizinan_records`, `sambangan_records`, `catatan_musyrif`, `keaktifan_records`, `nilai_materi_records`
- **KMI:** `kmi_absensi`, `kmi_izin_sekolah`, `kmi_holidays`, `kmi_categories`, `kmi_penilaian`
- **Keuangan (Legacy):** `transaksi_keuangan`, `tagihan_spp`
- **Sistem:** `feedbacks`, `public_shares`, `notifications`, `audit_logs`, `system_backups`

---

## 6. Modul Kunci Frontend (`lib/` & `components/`)

- `lib/mizan-context.tsx` — Context pusat; semua fetch awal & mutasi state ada di sini.
- `lib/pdf-generator.ts` — Generator PDF Rapor (Halaman 1: Profil, Skor, Catatan Akhlak, Keaktifan, TTD; Halaman 2 otomatis jika ada data: Lampiran Nilai Materi Kepesantrenan). Menggunakan `showPdfOverlay()` sebagai fallback jika `window.open()` terblokir popup blocker.
- `lib/mock-data.ts` — Seluruh TypeScript interface data Mizan.
- `lib/kmi-api.ts`, `lib/kmi-types.ts`, `lib/kmi-utils.ts`, `lib/kmi-export.ts` — Helper khusus modul KMI.
- `components/Sidebar.tsx` — Definisi menu navigasi per role.
- `components/RoleShell.tsx` — Route guard per role & shell layout.

---

## 7. Standar & Panduan Debugging Cepat

1. **Aturan Kode (`AGENTS.md`):**
   - **Zero Comments (`NOKOMEN`):** Jangan tulis komentar `//` atau `/* */` di `.go`, `.ts`, `.tsx` (kecuali `//go:embed`).
   - **Excel Only (Tanpa CSV):** Semua fitur impor & ekspor data wajib menggunakan format Excel (`.xlsx` / `.xls` via `xlsx`), **dilarang** menggunakan CSV.
2. **Perintah Build:**
   - **Next.js (Windows PowerShell):**
     `$env:NEXT_CPU_COUNT="1"; $env:NODE_OPTIONS="--max-old-space-size=768"; npx.cmd next build --webpack`
     Lalu salin `out\*` ke `gobackend\web\`.
   - **Go Backend:**
     `cd gobackend && go vet ./... && go build -o mizan-server.exe ./cmd/server`
3. **Checklist Cepat Jika Ada Masalah:**
   - *Halaman `/bk/*` mental balik ke `/admin/dashboard`?* → Cek `components/RoleShell.tsx` bagian `pathname.startsWith("/bk")`.
   - *Tombol `Lihat PDF` tidak membuka tab baru?* → Pastikan `showPdfOverlay()` di `lib/pdf-generator.ts` terpasang sebagai fallback `window.open`.
   - *Data baru tidak muncul setelah mutasi?* → Pastikan `refreshData()` dipanggil di `lib/mizan-context.tsx` dan channel WebSocket di-handle.
   - *Kolom/tabel baru error di DB?* → Cek `gobackend/internal/database/schema.sql` (karena di-embed ke binary Go, wajib `go build` ulang setelah edit `schema.sql`).
