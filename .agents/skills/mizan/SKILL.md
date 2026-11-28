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
- **Backend**: Go Fiber v2 (`gobackend/cmd/server/main.go`) + PostgreSQL Neon (`pgx/v5`), WebSocket Hub (`/ws` & `/api/broadcast`), single binary `gobackend/mizan-server.exe`.
- **Konfigurasi Tailwind (`next.config.ts`)**: Loader `@tailwindcss/turbopack` terpasang pada `turbopack.rules` DAN `webpack(config)` sehingga `next build` (Turbopack) maupun `next build --webpack` sama-sama mengkompilasi CSS penuh (~120 KB).
- **Perintah Build & Deploy**:
  - Frontend: `NEXT_CPU_COUNT=1 NODE_OPTIONS="--max-old-space-size=768" npx next build --webpack` lalu bersihkan `gobackend/web/_next` & `*.fiber.gz` dan salin `out/*` ke `gobackend/web/`.
  - Backend: `cd gobackend && go build -o mizan-server ./cmd/server`

## 2. Role & Rute Utama
- **`SUPER_ADMIN`** (`admin` / `password123`) → `/admin/dashboard`
  - Menu: Dashboard, Data Santri, Data Kelas, Wali & Pembina, Data Absensi, Rapor Santri, Rekap Kesehatan, Rekap Perizinan, Rekap Tahfidz, Keaktifan Santri, Nilai Materi Rapor (`/bk/nilai-materi`), Kelola Pengguna, Master Kategori, Master KMI (`/admin/kmi-kategori`), Pengaturan Nilai, Pusat Notifikasi, Feedback & Bug, Log Real-Time, Dokumentasi (`/admin/dokumentasi`), Profil Admin.
- **`PENGASUHAN`** (`doli` Putra / `sindih` Putri, `RDS123`) → `/bk/dashboard`
  - Menu: Beranda, Poskestren (`/bk/kesehatan`), Perizinan & Mudif (`/bk/perizinan`), Tahfidz (`/bk/tahfidz`), Keaktifan (`/bk/keaktifan`), Nilai Materi Rapor (`/bk/nilai-materi`), Penilaian (`/bk/penilaian`), Data Santri (`/bk/santri`), Absen Sholat (`/bk/absen`), Riwayat (`/bk/history`), Profil.
- **`GURU`** (`agung` Putra / `annurul` Putri, `RDS123`) → `/guru/dashboard`
  - Menu: Beranda, Daftar Santri, Input Penilaian, Keaktifan, Riwayat Penilaian, Profil.
- **`KMI`** → `/kmi/dashboard` (Absen, Izin, Kategori, Penilaian, Rekap, Santri, Profil).
- **`SATPAM`** (`satpam` / `password123`) → `/satpam` (Scan QR Keluar & Kembali Gerbang).
- **`ORTU`** (`ortu` atau No. Stambuk/NIS santri, `RDS1234` / `password123`) → `/ortu/dashboard`, `/ortu/tahfidz`, `/ortu/perizinan`, `/ortu/masukan`, `/ortu/akun`.
- **Isolasi Gender Ketat**: Akun `PENGASUHAN`, `GURU`, & `KMI` Putra hanya mengakses santri Putra; akun Putri hanya santriwati Putri (divalidasi di frontend dan Go API).
- **Peta Sistem Lengkap**: Lihat `docs/AI_SYSTEM_MAP.md` untuk daftar lengkap seluruh rute, API endpoint, tabel DB, dan checklist debugging.

## 3. Aturan Bisnis Inti
- **Skor Akhlak (Presisi 3 Desimal Indonesia, mis. `70,000`)**:
  - Skor Awal Default: `70,000`, Maksimal: `100,000`.
  - Penilaian `HASANAH` (+): Ringan `+0,050`, Sedang `+0,100`, Besar `+0,234`.
  - Penilaian `SAYYIAH` (-): Ringan `-0,050`, Sedang `-0,100`, Berat `-0,250`.
  - Absensi Sholat 7 Waktu (`Subuh`, `Dhuha`, `Dzuhur`, `Ashar`, `Maghrib`, `Isya`, `Tahajjud`): Hadir `+0,050`, Izin `0,000`, Sakit `0,000`, Alpa `-0,050`.
  - **Status Santri Otomatis** (bukan manual, dihitung oleh `getSantriDisciplineStatus`):
    - `>= 70,000`: Aman / Terpuji
    - `50,000–69,999`: Peringatan Lisan
    - `36,000–49,999`: SP 1
    - `21,000–35,999`: SP 2
    - `6,000–20,999`: SP 3
    - `<= 5,999`: Pengembalian
- **Due Process & Sanggahan**: Batas input pembina default `48` jam, masa sanggahan `24` jam. Hanya `SUPER_ADMIN` atau `PENGASUHAN` yang memproses sanggahan (`TERIMA` / `TOLAK`).
- **Perizinan, Mudif & Kunci Izin**:
  - Mendukung pengajuan + multi-lampiran (dokumen/surat dokter, foto, video via `/api/upload-proof`).
  - **Kunci Massal** (periode ujian, cakupan `Semua` / `Putra` / `Putri`) dan **Kunci Per Santri** (batas sering izin `izinFrequentLimit` default `3`x, auto-unlock saat waktu berakhir).
  - **Scan QR Satpam**: `POST /api/monitoring/perizinan/verify` (`KELUAR`: `DISETUJUI` → `BERJALAN`; `KEMBALI`: `BERJALAN` → `SELESAI`).
- **Rapor Mental PDF & Nilai Materi**:
  - 2 tombol: **Lihat PDF** (tab baru atau fallback in-app overlay `#mizan-pdf-preview-overlay`) & **Unduh** (`Rapor_Akhlak_<Nama>_<Stambuk>.pdf`).
  - Menggunakan **Stambuk**, **Semester Aktif** global (`activeSemester`), avatar default 3x4 sesuai gender, dan **tanda tangan Ketua Pengasuhan & Pimpinan Ponpes terpisah Putra vs Putri**.
  - **Nilai Materi Kepesantrenan** (`/bk/nilai-materi`): Guru BK & Super Admin dapat menginput nilai (`0–100`) & mengkustomisasi sub materi untuk **Ibadah**, **Bahasa**, **Pidato**, dan **Kepramukaan**, yang otomatis dilampirkan sebagai halaman tambahan pada Rapor PDF.
- **Data Santri & Absensi (Excel Only)**: Semua fitur impor dan ekspor data wajib menggunakan format **Excel (`.xlsx` / `.xls`)** via `xlsx` (tanpa CSV); cadangan JSON tetap didukung untuk impor santri.

## 4. Standar Kode MIZAN
- **Zero Comments (`NOKOMEN`)**: Dilarang menulis komentar (`//` atau `/* */`) di file `.go`, `.ts`, `.tsx` (kecuali directive wajib Go seperti `//go:embed`).
- **Ponytail YAGNI**: Kode seminimal mungkin, library standar lebih diutamakan.
