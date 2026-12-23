# MIZAN — AI System & Architecture Map

> **Tujuan Dokumen Ini:** Peta arsitektur aktual, rute halaman, endpoint Go Fiber API, tabel PostgreSQL, aturan peran (RBAC 6 role termasuk KMI), dan checklist debugging cepat MIZAN sesuai kondisi nyata codebase.

---

## 1. Ringkasan Arsitektur

```mermaid
flowchart LR
  User["Browser / PWA / Mobile"] -->|"HTTPS / WSS"| Fiber["Go Fiber v2 (gobackend/cmd/server/main.go)"]
  Fiber -->|"Static Export (gobackend/web/)"| Next["Next.js 16.4.3 App Router (app/)"]
  Fiber -->|"REST /api/* & WS /ws"| Handlers["Handlers (gobackend/internal/handlers/)"]
  Fiber -->|"MCP /mcp*"| MCP["MCP Server (internal/mcp/)"]
  Handlers -->|"pgx/v5 Pool"| PG["PostgreSQL (schema.sql)"]
  Handlers -->|"Broadcast Log / Event"| Hub["WebSocket Hub (internal/hub/)"]
```

- **Frontend:** Next.js 16.4.3 (`output: "export"`), React 19, TypeScript 5, Tailwind CSS v4 (loader `@tailwindcss/turbopack` terkonfigurasi di `next.config.ts` untuk Turbopack & Webpack).
- **Backend:** Go Fiber v2 (`gobackend/cmd/server/main.go`) melayani static export `gobackend/web/` (beserta dynamic rewrite `detail.html`), REST API `/api/*`, WebSocket `/ws`, dan MCP handler `/mcp*`. Binary MCP mandiri juga tersedia di `gobackend/cmd/mcp`.
- **Database:** PostgreSQL (`gobackend/internal/database/schema.sql`, di-embed dan dijalankan otomatis saat `InitDB`; tabel legacy terpisah di `migrations_legacy.sql`).
- **State & Sinkronisasi Frontend:** `lib/mizan-context.tsx` melakukan sinkronisasi data melalui **polling setiap 30 detik** ke `/api/data`, `/api/categories`, `/api/feedback`, `/api/notifications`, `/api/monitoring/*` (serta `/api/rekap/summary` di halaman rekap). WebSocket `/ws` digunakan langsung pada halaman `/admin/logs` dan endpoint server broadcast.
- **Route Guard & Layout:** `components/RoleShell.tsx` menangani autentikasi client dan proteksi role per prefix rute.

---

## 2. Peran Pengguna (6 Role Aktif) & Isolasi Data

| Role | Deskripsi | Home Route | Isolasi Gender / Cakupan |
| :--- | :--- | :--- | :--- |
| `SUPER_ADMIN` | Pimpinan / Admin Pondok | `/admin/dashboard` | Semua (`Putra` & `Putri`) |
| `PENGASUHAN` | Guru BK / Pengasuhan Santri | `/bk/dashboard` | Ketat (`Putra` atau `Putri`) |
| `GURU` | Dewan Guru / Pembina / Pengampu KMI | `/guru/dashboard` | Ketat (`Putra` atau `Putri`) |
| `KMI` | Bagian Kurikulum Kulliyyatul Mu'allimin Al-Islamiyyah | `/kmi/dashboard` | Ketat (`Putra` atau `Putri`) |
| `SATPAM` | Petugas Pos Gerbang | `/satpam` | Verifikasi QR Perizinan |
| `ORTU` | Wali Santri (via Stambuk/NIS) | `/ortu/dashboard` | Hanya santri terkait (`santri_id`) |

> **Penting (`RoleShell.tsx`):** `SUPER_ADMIN` diizinkan mengakses rute admin maupun pengecualian `/bk/nilai-materi`, `/bk/keaktifan*`, serta `/guru/santri/[id]`. `GURU` dapat mengakses `/bk/keaktifan*`, dan `/guru/absen` me-redirect ke `/bk/absen` bagi role berizin.

---

## 3. Peta Rute Frontend (`app/**/page.tsx`)

### A. Publik & Utilitas
- `/`, `/login` — Login standar + panel Quick Login mode development (`lib/quick-accounts.ts`)
- `/share/[id]` — Kartu statistik publik via link share
- `/santri/profil` — Profil santri
- `/sinkronisasi` — Pusat Mode Offline & Antrean Sinkronisasi PWA (semua role, IndexedDB queue + cache offline + ekspor `.xlsx`)

### B. Super Admin (`/admin/*`)
- `/admin/dashboard` — Ringkasan eksekutif pondok & preview keaktifan pembina
- `/admin/analitik` — Analitik Tren & Early Warning System (EWS) lintas unit Putra & Putri (14/30/60/90 hari + ekspor `.xlsx`)
- `/admin/santri`, `/admin/santri/tambah`, `/admin/santri/edit`, `/admin/santri/impor` — Manajemen & impor massal santri (**Excel `.xlsx/.xls` & `.json`, tanpa CSV**)
- `/admin/kelas`, `/admin/kelas/[id]` — Manajemen kelas (`1A–6A` Putra, `1B–6B` Putri) & daftar santri per kelas
- `/admin/wali-kelas`, `/admin/wali-kelas/detail`, `/admin/wali-kelas/tugaskan` — Penugasan wali & pembina
- `/admin/absensi`, `/admin/absensi/log`, `/admin/absensi/rekap`, `/admin/absensi/sesi/[id]` — Monitoring, upload foto sesi (`proof_url`), rekap bulanan server-side, & ekspor/impor `.xlsx`
- `/admin/rapor`, `/admin/rapor/[id]` — Pratinjau & unduh Rapor PDF per santri / massal
- `/admin/kesehatan`, `/admin/perizinan`, `/admin/tahfidz` — Rekap pengasuhan
- `/admin/users`, `/admin/users/tambah`, `/admin/users/edit` — Kelola akun 6 role
- `/admin/kategori-pelanggaran`, `/admin/kategori-pelanggaran/[id]`, `.../kategori`, `.../unsur`, `.../indikator` — Master Hasanah & Sayyi'ah
- `/admin/pengaturan-nilai` — Konfigurasi bobot skor (`0,050`/`0,100`/dll.), semester aktif, batas jam input/sanggahan, & TTD rapor Putra/Putri
- `/admin/keaktifan-guru` — Monitoring keaktifan input pembina
- `/admin/notifikasi`, `/admin/notifikasi/tambah`, `/admin/notifikasi/edit` — Pusat notifikasi
- `/admin/feedback`, `/admin/feedback/detail` — Masukan & detail bug report (AI Code Inspector + ubah status di halaman khusus)
- `/admin/logs` — Terminal log aktivitas real-time (`/ws`)
- `/admin/dokumentasi` — Dokumentasi sistem
- `/admin/profil` — Profil & ganti sandi admin

### C. Pengasuhan / Guru BK (`/bk/*`)
- `/bk`, `/bk/dashboard` — Beranda pengasuhan
- `/bk/analitik` — Analitik Tren & Early Warning System (EWS) khusus unit gender pengasuhan
- `/bk/nilai-materi` — Input Nilai Materi Rapor (`Ibadah`, `Bahasa`, `Pidato`, `Kepramukaan`) & kustomisasi sub materi (diakses `PENGASUHAN` & `SUPER_ADMIN`)
- `/bk/penilaian` — Input penilaian Hasanah & Sayyi'ah
- `/bk/absen` — Presensi sholat 7 waktu (`Subuh`..`Tahajjud`) + foto sesi (`/api/upload-proof`)
- `/bk/tahfidz`, `/bk/tahfidz/tambah` — Setoran & capaian tahfidz
- `/bk/keaktifan`, `/bk/keaktifan/tambah` — Keaktifan & ekstrakurikuler (diakses `PENGASUHAN`, `SUPER_ADMIN`, `GURU`)
- `/bk/kesehatan`, `/bk/kesehatan/catat` — Poskestren / rekam medis
- `/bk/perizinan` — Persetujuan izin, mudif/sambangan, kunci izin massal/per-santri
- `/bk/santri`, `/bk/santri/[id]`, `/bk/santri/edit` — Data & detail rapor santri
- `/bk/history` — Riwayat penilaian & presensi
- `/bk/profil` — Profil BK

### D. Pembina / Guru (`/guru/*`)
- `/guru/dashboard`, `/guru/analitik`, `/guru/santri`, `/guru/santri/[id]`, `/guru/santri/edit`, `/guru/input-penilaian`, `/guru/riwayat`, `/guru/absen` (redirect `/bk/absen`), `/guru/profil`

### E. KMI — Modul Kurikulum & KBM (`/kmi/*`)
- `/kmi/dashboard` — Ringkasan akademik, kehadiran, peringatan ujian & pembinaan
- `/kmi/analitik` — Analitik Tren & Early Warning System (EWS) KMI lintas unit Putra & Putri
- `/kmi/kurikulum` — Master mata pelajaran (kitab/agama/umum), jadwal KBM per hari/JP/kelas & guru pengampu
- `/kmi/absen` — Absensi sesi KBM per mapel (Hadir/Terlambat/Izin/Sakit/Alpa), jurnal materi & matriks
- `/kmi/penilaian` — Prestasi akademik & pelanggaran KBM terhubung mapel, tindak lanjut edukatif
- `/kmi/izin` — Persetujuan izin sekolah KMI mandiri
- `/kmi/santri`, `/kmi/santri/detail` — Data akademik & detail per mata pelajaran
- `/kmi/rekap` — Rekap kelayakan ujian per mapel, ekspor Excel/PDF
- `/kmi/kategori` — Kategori prestasi/pelanggaran KBM & kalender libur
- `/kmi/profil` — Profil bagian kurikulum

### F. Satpam & Orang Tua (`/satpam`, `/ortu/*`)
- `/satpam` — Scanner QR keluar/kembali gerbang
- `/ortu`, `/ortu/dashboard`, `/ortu/pelanggaran` (detail pelanggaran & pengajuan sanggahan wali santri), `/ortu/tahfidz`, `/ortu/perizinan`, `/ortu/masukan`, `/ortu/akun`

---

## 4. Peta Backend Go (`gobackend/`)

### Struktur Direktori
- `gobackend/cmd/server/main.go` — Fiber setup, CORS, static serving `gobackend/web/` (`detail.html` rewrite untuk route dinamis), `/api/*`, `/ws`, `/mcp*`, `/health`.
- `gobackend/cmd/mcp/main.go` — Entry point server MCP standalone.
- `gobackend/config/config.go` — Konfigurasi environment (`.env` / `.env.local`, `PORT`/`GO_PORT`, `DATABASE_URL`, `STATIC_WEB_DIR`, `SESSION_SECRET`).
- `gobackend/internal/database/` — `postgres.go` (`pgx/v5` pool + auto-exec `schema.sql`), `schema.sql` (single source of truth), `migrations_legacy.sql` (5 tabel arsip).
- `gobackend/internal/middleware/` — `AuthRequired`, `OptionalAuth`, `RequireRoles`, security headers, rate limit.
- `gobackend/internal/hub/` — WebSocket hub (`hub.go`, per-client `writePump` goroutine + buffered send).
- `gobackend/internal/mcp/` — `server.go`, `tools_santri.go`, `tools_records.go`, `tools_sql.go` (memakai bobot dinamis `app_settings` dan upsert absensi/penilaian konsisten).
- `gobackend/internal/models/` — `absensi.go`, `analytics.go`, `feedback.go`, `monitoring.go`, `nilai_materi.go`, `notification.go`, `penilaian.go`, `santri.go`, `user.go`.
- `gobackend/internal/utils/` — `response.go`, `score.go` (perhitungan status disiplin & pembulatan skor).
- `gobackend/internal/handlers/` — `analytics_handler.go`, `auth_handler.go`, `avatar_handler.go`, `backup_handler.go`, `categories_handler.go`, `classes_handler.go`, `data_handler.go`, `feedback_handler.go`, `logs_handler.go`, `monitoring_handler.go`, `nilai_materi_handler.go`, `notification_handler.go`, `penilaian_handler.go`, `absensi_handler.go`, `santri_handler.go`, `settings_handler.go`, `share_handler.go`, `users_handler.go`, `gender_scope.go`, `kmi_kurikulum_handler.go`, `kmi_absensi_handler.go`, `kmi_izin_handler.go`, `kmi_penilaian_handler.go`, `kmi_categories_handler.go`, `kmi_helpers.go`.

### Endpoint API Utama (`/api/*`)
- **Auth & Ortu:** `POST /auth/login`, `POST/GET /auth/logout`, `GET /auth/me`, `POST /auth/update-password`, `POST /auth/forgot-password`, `PATCH /ortu/profile`
- **Core, Rekap & Analitik:** `GET/PATCH /data`, `GET /rekap/summary`, `GET /analytics/ews` (`days`, `gender`, `class`), `GET/POST/PATCH/PUT/DELETE /users`, `GET/POST/PATCH/PUT/DELETE /santri`, `GET/POST/PATCH/PUT/DELETE /classes`, `GET/POST /categories` (+ `/categories/unsur`, `/categories/indicator`), `GET/POST/PUT/DELETE /absensi`, `GET/POST/PUT/PATCH/DELETE /penilaian`, `GET/POST/PUT /settings`
- **Monitoring & Nilai Materi:** `/monitoring/tahfidz`, `/monitoring/kesehatan`, `/monitoring/perizinan` (+ `/approve`, `/settings`, `/santri-lock`, `/verify`), `/monitoring/sambangan` (+ `/approve`), `/monitoring/catatan-musyrif`, `/monitoring/keaktifan`, `/monitoring/nilai-materi/config`, `/monitoring/nilai-materi` (+ `/batch`)
- **Upload, Logs, Feedback & Share:** `POST /upload-avatar`, `POST /upload-proof`, `GET/POST /share`, `GET/POST/PATCH/DELETE /feedback` (+ `POST /feedback/analyze`), `GET/POST/PATCH/DELETE /notifications`, `GET/POST/DELETE /logs` (+ `/logs/stats`), `GET /admin/backup`, `POST /broadcast`
- **KMI Kurikulum & KBM:** `GET/POST/PUT/DELETE /kmi/mapel`, `GET/POST/PUT/DELETE /kmi/jadwal`, `GET /kmi/jurnal`, `GET/POST/PUT/DELETE /kmi/absensi`, `GET/POST/PATCH/DELETE /kmi/izin`, `GET/POST/DELETE /kmi/penilaian`, `GET/POST/PUT/DELETE /kmi/categories`, `GET/POST/DELETE /kmi/holidays`

---

## 5. Peta Database PostgreSQL (`gobackend/internal/database/schema.sql`)

- **Core & Auth:** `users`, `santri`, `classes`, `app_settings`
- **Adab & Sholat:** `absensi` (`score_impact NUMERIC(6,3)`, `proof_url TEXT`, unique `(santri_id, date, waktu_sholat)`), `penilaian`, `categories`, `unsurs`, `indicators` (`default_score NUMERIC(6,3)`), `guru_monitoring`
- **Pengasuhan & Rapor:** `tahfidz_records`, `kesehatan_records`, `perizinan_records`, `sambangan_records`, `catatan_musyrif`, `keaktifan_records`, `nilai_materi_records` (unique `(santri_id, semester, materi, sub_materi)`)
- **Kurikulum KMI:** `kmi_mapel`, `kmi_jadwal`, `kmi_jurnal`, `kmi_absensi` (status Hadir/Terlambat/Izin/Sakit/Alpa + mapel/jadwal/semester), `kmi_izin_sekolah`, `kmi_penilaian` (mapel, tindak lanjut, semester), `kmi_categories`, `kmi_holidays`
- **Sistem:** `feedbacks`, `public_shares`, `notifications`
- **Legacy (`migrations_legacy.sql`):** `transaksi_keuangan`, `tagihan_spp`, `audit_logs`, `system_backups`, `user_sessions` (disimpan terpisah dan tidak dimuat ke runtime utama).

---

## 6. Modul Kunci Frontend (`lib/` & `components/`)

- `lib/mizan-context.tsx` — Context global (auth, polling 30s, IndexedDB offline snapshot & antrean sinkronisasi PWA, mutasi state + `getAuthHeaders()`).
- `lib/offline-queue.ts` & `public/sw.js` — Engine Mode Offline IndexedDB (`mizan_offline_db`), Background Sync, cross-tab `BroadcastChannel`, warm-caching rute, dan ekspor cadangan `.xlsx`.
- `lib/analytics-types.ts`, `lib/analytics-export.ts` & `components/AnalyticsEwsView.tsx` — Modul Analitik Tren & Early Warning System (EWS) interaktif, fallback kalkulasi lokal saat offline, dan ekspor laporan 5-sheet `.xlsx`.
- `lib/date-utils.ts` — Helper tanggal & waktu lokal WIB (`getWIBDate()`, `getWIBTime()`, `parseWIBTimestamp()`, `isVideoProof()`).
- `lib/mock-data.ts` — Tipe data TypeScript & konfigurasi default (`DEFAULT_SETTINGS`, `DEFAULT_NILAI_MATERI_CONFIG`, `INITIAL_CATEGORIES`, `formatScore()`).
- `lib/quick-accounts.ts` — Daftar akun quick login mode development.
- `lib/pdf-generator.ts` — Generator Rapor PDF (Halaman 1 akhlak & keaktifan + Halaman 2 Nilai Materi; fallback preview `showPdfOverlay()`).
- `lib/use-ortu-santri.ts` — Hook pemilihan santri wali santri.
- `components/SantriDetailClient.tsx` — Komponen terpadu detail rapor santri untuk `/bk/santri/[id]` & `/guru/santri/[id]`.
- `components/Sidebar.tsx`, `components/RoleShell.tsx`, `components/NotificationDrawer.tsx`, `components/FeedbackModal.tsx`, `components/ShareModal.tsx`.

---

## 7. Standar Kode & Panduan Build

1. **Standar Wajib:**
   - **Zero Comments (`NOKOMEN`)** pada `.go`, `.ts`, `.tsx` (kecuali directive Go wajib seperti `//go:embed`).
   - **Modal vs Page (`.agents/skills/modals/SKILL.md`):** Modal dibatasi konfirmasi singkat atau form <= 4 input; tampilan detail/tabel/analitik memakai halaman (`page.tsx`), seperti `/ortu/pelanggaran` dan `/admin/feedback/detail`.
   - **Excel Only:** Impor & ekspor memakai `.xlsx/.xls` (`xlsx`), bukan CSV (JSON tetap didukung untuk impor santri).
   - **Tanggal & Skor:** Wajib `getWIBDate()` (hindari `toISOString().split("T")[0]`), presisi skor 3 desimal Indonesia, kelas `1A–6A` (Putra) & `1B–6B` (Putri).
2. **Perintah Build (Linux VPS 4GB RAM):**
   - Frontend:
     `NEXT_CPU_COUNT=1 NODE_OPTIONS="--max-old-space-size=768" npx next build --webpack`
     lalu salin hasil export ke Go static dir:
     `find gobackend/web -name "*.fiber.gz" -delete && rm -rf gobackend/web/_next && cp -r out/* gobackend/web/`
   - Backend:
     `cd gobackend && go vet ./... && go test ./... && go build -o mizan-server ./cmd/server`
3. **Checklist Cepat Debugging:**
   - *Halaman `/bk/*` redirect balik ke `/admin/dashboard`?* → Cek allowlist di `components/RoleShell.tsx`.
   - *Kolom/tabel baru error saat runtime?* → Edit `gobackend/internal/database/schema.sql` dan compile ulang `mizan-server` (karena `schema.sql` di-embed).
   - *Route dinamis `[id]` 404 saat di-refresh?* → Pastikan prefix path ter-rewrite ke `detail.html` di `gobackend/cmd/server/main.go`.
