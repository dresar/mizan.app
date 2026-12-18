# 🗺️ PROJECT_MAP: Mizan Apps

> **Protokol Hemat Token Aktif**: Peta navigasi ringkas `mizan.apps` (<150 baris). Baca sebelum memindai codebase.

---

## 1. 🏗️ Tech Stack & Arsitektur
- **Aplikasi**: Sistem Penilaian Sikap, Absensi Sholat 7 Waktu, Perizinan, & Pengasuhan Santri — Pesantren Modern Raudhatussalam Mahato.
- **Frontend**: Next.js 16.4.3 (App Router, React 19, TypeScript 5, Tailwind CSS v4) static export (`output: "export"`) ke `out/` lalu disalin ke `gobackend/web/`.
- **Backend**: Go Fiber v2 (`gobackend/cmd/server/main.go`) melayani static files `gobackend/web/`, REST API `/api/*`, WebSocket `/ws`, dan MCP endpoint `/mcp*` (`gobackend/internal/mcp/`, plus CLI `gobackend/cmd/mcp`).
- **Sinkronisasi**: `lib/mizan-context.tsx` polling otomatis tiap 30 detik (`/api/data`, `/api/categories`, `/api/feedback`, `/api/notifications`, `/api/monitoring/*`); `/ws` aktif di `/admin/logs` dan broadcast server.
- **Database**: PostgreSQL (`pgx/v5` di `gobackend/internal/database/`). DDL tunggal di `schema.sql` (20 tabel aktif: `users`, `santri`, `classes`, `absensi`, `penilaian`, `app_settings`, `categories`, `unsurs`, `indicators`, `guru_monitoring`, `feedbacks`, `public_shares`, `notifications`, `tahfidz_records`, `kesehatan_records`, `perizinan_records`, `sambangan_records`, `catatan_musyrif`, `keaktifan_records`, `nilai_materi_records`, plus modul KMI: `kmi_mapel`, `kmi_jadwal`, `kmi_jurnal`, `kmi_absensi`, `kmi_izin_sekolah`, `kmi_holidays`, `kmi_categories`, `kmi_penilaian`). Tabel legacy berada di `migrations_legacy.sql`.

---

## 2. 📁 Struktur Direktori & Rute Halaman
```text
mizan.apps/
├── app/                       # Halaman Next.js 16 (5 role aktif)
│   ├── admin/                 # SUPER_ADMIN (/admin/dashboard, feedback/detail, absensi/sesi/[id], rapor/[id], dll.)
│   ├── bk/                    # PENGASUHAN (/bk/dashboard, absen, penilaian, nilai-materi, santri/[id], dll.)
│   ├── kmi/                   # KMI (/kmi/dashboard, absen, izin, penilaian, santri, rekap, kategori, profil)
│   ├── guru/                  # GURU (/guru/dashboard, input-penilaian, riwayat, santri/[id], profil)
│   ├── ortu/                  # ORTU (/ortu/dashboard, pelanggaran, tahfidz, perizinan, masukan, akun)
│   ├── satpam/                # SATPAM (/satpam — scan QR gerbang keluar/kembali)
│   ├── santri/profil/         # Profil mandiri santri
│   └── share/[id]/            # Kartu statistik publik
├── gobackend/                 # Core Fullstack Go Server + MCP + web static export
│   ├── cmd/{server,mcp}/      # Entry HTTP+WS server & standalone MCP binary
│   ├── internal/handlers/     # REST handlers (auth, users, data, santri, absensi, penilaian, monitoring, nilai_materi, dll.)
│   ├── internal/{database,hub,mcp,middleware,models,utils}/
│   └── web/                   # Static build Next.js siap layani
├── components/                # UI reusable (RoleShell, SantriDetailClient, Sidebar, NotificationDrawer, dll.)
└── lib/                       # State & helper (mizan-context, mock-data, date-utils WIB, quick-accounts, pdf-generator)
```

---

## 3. 🌐 5 Role Aktif & Kredensial Dev
- **Entrypoint**: `/` & `/login` (panel Quick Login development `lib/quick-accounts.ts` dipertahankan).
- **`SUPER_ADMIN`** (`admin` / `password123`) → `/admin/dashboard` (juga bisa akses `/bk/nilai-materi`, `/bk/keaktifan*`, `/guru/santri/[id]`).
- **`PENGASUHAN`** (`doli` Putra / `sindih` Putri, `RDS123`) → `/bk/dashboard` (isolasi gender ketat).
- **`GURU`** (`agung` Putra / `annurul` Putri, `RDS123`) → `/guru/dashboard` (isolasi gender ketat; `/guru/absen` redirect `/bk/absen`).
- **`KMI`** (`kmi_putra` Putra / `kmi_putri` Putri, `RDS123`) → `/kmi/dashboard` (isolasi gender ketat; `SUPER_ADMIN` terpantau di `/admin/kmi-kategori`).
- **`SATPAM`** (`satpam` / `password123`) → `/satpam`.
- **`ORTU`** (`ortu` atau No. Stambuk/NIS santri, `RDS1234` / `password123`) → `/ortu/dashboard`.

---

## 4. 🛡️ Standar & Build
- **Konvensi**: NOKOMEN (nol komentar `.go/.ts/.tsx`), Ponytail YAGNI, Modal max 4 input (detail/tabel pakai `page.tsx`), Excel-only `.xlsx/.xls` (+ JSON fallback), tanggal WIB (`getWIBDate()`), skor 3 desimal Indonesia, kelas `1A–6A` (Putra) & `1B–6B` (Putri).
- **Build VPS (4GB RAM)**: `NEXT_CPU_COUNT=1 NODE_OPTIONS="--max-old-space-size=768" npx next build --webpack`, salin `out/*` ke `gobackend/web/`, lalu `cd gobackend && go vet ./... && go test ./... && go build -o mizan-server ./cmd/server`.
- **Detail Lengkap**: Lihat [docs/AI_SYSTEM_MAP.md](docs/AI_SYSTEM_MAP.md).
