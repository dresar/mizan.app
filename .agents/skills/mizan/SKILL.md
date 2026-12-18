---
name: mizan
description: >-
  Panduan lengkap arsitektur, alur bisnis, role, database, API, aturan penilaian,
  perizinan, rapor PDF, dan standar build/deploy Sistem MIZAN Pesantren Modern
  Raudhatussalam Mahato.
---

# MIZAN — Sistem Penilaian Sikap, Absensi Sholat & Pengasuhan Santri

Pesantren Modern Raudhatussalam Mahato (Gambangan, Mahato, Tambusai Utara, Rokan Hulu, Riau).

## 1. Arsitektur & Build
- **Frontend**: Next.js 16.4.3 (App Router, React 19, TypeScript 5, Tailwind CSS v4) dengan `output: "export"` di `out/`, disalin ke `gobackend/web/`.
- **Backend**: Go Fiber v2 (`gobackend/cmd/server/main.go`) + PostgreSQL (`pgx/v5`), REST `/api/*`, WebSocket Hub (`/ws` & `/api/broadcast`), MCP `/mcp*` (`gobackend/internal/mcp/` & `gobackend/cmd/mcp`), single binary `gobackend/mizan-server`.
- **Sinkronisasi State**: `lib/mizan-context.tsx` melakukan polling otomatis 30 detik (`/api/data`, `/api/categories`, `/api/feedback`, `/api/notifications`, `/api/monitoring/*`); WebSocket `/ws` terpasang aktif di `/admin/logs` dan broadcast server.
- **Konfigurasi Tailwind (`next.config.ts`)**: Loader `@tailwindcss/turbopack` terpasang pada `turbopack.rules` DAN `webpack(config)` sehingga `next build` maupun `next build --webpack` sama-sama mengkompilasi CSS penuh.
- **Perintah Build & Deploy (VPS 4GB RAM)**:
  - Frontend: `NEXT_CPU_COUNT=1 NODE_OPTIONS="--max-old-space-size=768" npx next build --webpack` lalu `find gobackend/web -name "*.fiber.gz" -delete && rm -rf gobackend/web/_next && cp -r out/* gobackend/web/`.
  - Backend: `cd gobackend && go vet ./... && go test ./... && go build -o mizan-server ./cmd/server`

## 2. 5 Role Aktif & Rute Utama
- **`SUPER_ADMIN`** (`admin` / `password123`) → `/admin/dashboard`
  - Menu & Rute: Dashboard, Data Santri, Data Kelas (`1A–6A` Putra, `1B–6B` Putri), Wali & Pembina, Data Absensi (`/admin/absensi/sesi/[id]`), Rapor Santri, Rekap Kesehatan, Rekap Perizinan, Rekap Tahfidz, Keaktifan Santri, Nilai Materi Rapor (`/bk/nilai-materi`), Kelola Pengguna, Master Kategori, Pengaturan Nilai, Pusat Notifikasi, Feedback & Bug (`/admin/feedback` + `/admin/feedback/detail`), Log Real-Time (`/admin/logs`), Dokumentasi (`/admin/dokumentasi`), Profil Admin.
- **`PENGASUHAN`** (`doli` Putra / `sindih` Putri, `RDS123`) → `/bk/dashboard`
  - Menu: Beranda, Poskestren (`/bk/kesehatan`), Perizinan & Mudif (`/bk/perizinan`), Tahfidz (`/bk/tahfidz`), Keaktifan (`/bk/keaktifan`), Nilai Materi Rapor (`/bk/nilai-materi`), Penilaian (`/bk/penilaian`), Data Santri (`/bk/santri` & `/bk/santri/[id]`), Absen Sholat (`/bk/absen`), Riwayat (`/bk/history`), Profil.
- **`GURU`** (`agung` Putra / `annurul` Putri, `RDS123`) → `/guru/dashboard`
  - Menu: Beranda, Daftar Santri (`/guru/santri` & `/guru/santri/[id]`), Input Penilaian (`/guru/input-penilaian`), Keaktifan (`/bk/keaktifan`), Riwayat Penilaian (`/guru/riwayat`), Profil (`/guru/absen` diarahkan ke `/bk/absen`).
- **`SATPAM`** (`satpam` / `password123`) → `/satpam` (Scan QR Keluar & Kembali Gerbang).
- **`KMI`** (`kmi_putra` / `kmi_putri`, `RDS123`) → `/kmi/dashboard` (Bagian Kurikulum Kulliyyatul Mu'allimin/mu'allimat Al-Islamiyyah; isolasi gender ketat; master mapel/jadwal, absensi KBM per mapel + Terlambat + jurnal, prestasi & pelanggaran KBM, rekap kelayakan ujian). `GURU` pengampu & `PENGASUHAN` (wali kelas/musyrif akademik) dapat mengakses monitoring/input KMI terbatas sesuai gender.
- **`ORTU`** (`ortu` atau No. Stambuk/NIS santri, `RDS1234` / `password123`) → `/ortu/dashboard`, `/ortu/pelanggaran` (detail pelanggaran & sanggahan), `/ortu/tahfidz`, `/ortu/perizinan`, `/ortu/masukan`, `/ortu/akun`.
- **Isolasi Gender Ketat**: Akun `PENGASUHAN` dan `GURU` Putra hanya mengakses santri Putra; akun Putri hanya santriwati Putri (divalidasi di frontend dan Go API).
- **Peta Sistem Lengkap**: Lihat `docs/AI_SYSTEM_MAP.md` untuk daftar lengkap rute, endpoint API, 20 tabel DB aktif (`schema.sql`), dan checklist debugging.

## 3. Aturan Bisnis Inti
- **Skor Akhlak (Presisi 3 Desimal Indonesia, mis. `70,000`)**:
  - Skor Awal Default: `70,000`, Maksimal: `100,000`.
  - Penilaian `HASANAH` (+): Ringan `+0,050`, Sedang `+0,100`, Besar `+0,234`.
  - Penilaian `SAYYIAH` (-): Ringan `-0,050`, Sedang `-0,100`, Berat `-0,250`.
  - Absensi Sholat 7 Waktu (`Subuh`, `Dhuha`, `Dzuhur`, `Ashar`, `Maghrib`, `Isya`, `Tahajjud`): `score_impact NUMERIC(6,3)`, Hadir `+0,050`, Izin `0,000`, Sakit `0,000`, Alpa `-0,050`.
  - **Status Santri Otomatis** (`gobackend/internal/utils/score.go` & frontend):
    - `>= 70,000`: Aman
    - `50,000–69,999`: Peringatan Lisan
    - `36,000–49,999`: SP 1
    - `21,000–35,999`: SP 2
    - `6,000–20,999`: SP 3
    - `<= 5,999`: Pengembalian
- **Due Process & Sanggahan**: Batas input pembina default `48` jam, masa sanggahan `24` jam. Hanya `SUPER_ADMIN` atau `PENGASUHAN` yang memproses sanggahan (`TERIMA` / `TOLAK`).
- **Perizinan, Mudif & Kunci Izin**:
  - Mendukung pengajuan + lampiran (`/api/upload-proof`).
  - **Kunci Massal** & **Kunci Per Santri** (`izinFrequentLimit` default `3`x, auto-unlock saat waktu berakhir).
  - **Scan QR Satpam**: `POST /api/monitoring/perizinan/verify` (`KELUAR`: `DISETUJUI` → `BERJALAN`; `KEMBALI`: `BERJALAN` → `SELESAI`).
- **Rapor Mental PDF & Nilai Materi**:
  - Tombol **Lihat PDF** (tab baru / `#mizan-pdf-preview-overlay`) & **Unduh**.
  - Nilai Materi (`/bk/nilai-materi`) otomatis dilampirkan sebagai halaman tambahan pada Rapor PDF.
- **Modul Kurikulum & KBM KMI (v2.0)**:
  - Master `kmi_mapel` (kitab/agama/umum), `kmi_jadwal` (hari, JP, kelas, mapel, guru pengampu), `kmi_jurnal` (materi KBM per sesi).
  - Absensi sesi KBM per mapel: status `Hadir`, `Terlambat`, `Izin`, `Sakit`, `Alpa`; persentase per mapel = `(Total Sesi Hadir / Total Sesi Terlaksana) × 100%`; ambang batas dari pengaturan (`kmiSafeAttendancePct` default 80 untuk Aman, `kmiMinAttendancePct` default 75 untuk Kritis).
  - Prestasi akademik & pelanggaran KBM terhubung mapel, semester/tahun ajaran aktif (`activeSemester`, `kmiAcademicYear`), tindak lanjut edukatif, dan audit `updated_by/updated_at`.
  - Dashboard wali santri menampilkan kartu kehadiran per mata pelajaran secara permanen di beranda + log prestasi/pelanggaran KBM.
  - Rekap kelayakan ujian per mapel + ekspor Excel (rekap, per mapel, absensi, penilaian, jurnal) & PDF.
- **Data Santri & Absensi (Excel Only)**: Impor dan ekspor wajib format Excel (`.xlsx` / `.xls`) via `xlsx` (tanpa CSV); JSON tetap didukung untuk impor santri.
- **Konvensi Waktu & UI**: Gunakan `getWIBDate()` (`lib/date-utils.ts`) untuk tanggal lokal WIB; modal maksimal 4 input / konfirmasi singkat (detail/tabel memakai halaman `page.tsx`).

## 4. Standar Kode MIZAN
- **Zero Comments (`NOKOMEN`)**: Dilarang menulis komentar (`//` atau `/* */`) di file `.go`, `.ts`, `.tsx` (kecuali directive wajib Go seperti `//go:embed`).
- **Ponytail YAGNI**: Kode seminimal mungkin, library standar lebih diutamakan.
- **Auth Dev Mode**: Pertahankan `lib/quick-accounts.ts`, panel Quick Login di `app/login/page.tsx`, serta kredensial development selama mode dev.
