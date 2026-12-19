---
name: mizan
description: >-
  Panduan lengkap arsitektur, alur bisnis, role, database, API, MCP server
  (tools/resources/prompts), Supermemory/OpenCode plugin, aturan penilaian,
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
  - Menu & Rute: Dashboard, Data Santri, Data Kelas (`1A–6A` Putra, `1B–6B` Putri), Wali & Pembina, Data Absensi (`/admin/absensi/sesi/[id]`), Rapor Santri, Rekap Kesehatan, Rekap Perizinan, Rekap Tahfidz, Keaktifan Santri, Nilai Materi Rapor (`/bk/nilai-materi`), Manajemen Akun (`/admin/users` – semua peran termasuk Guru & Wali Santri/ORTU, tautan santri, filter peran, akun nonaktif), Master Kategori, Pengaturan Nilai, Pusat Notifikasi, Feedback & Bug (`/admin/feedback` + `/admin/feedback/detail`), Log Real-Time (`/admin/logs`), Dokumentasi (`/admin/dokumentasi`), Profil Admin.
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

## 5. MCP Server & Tool Reference
- **Implementasi**: `gobackend/internal/mcp/` (`server.go`, `tools_santri.go`, `tools_records.go`, `tools_sql.go`, `types.go`); entry standalone `gobackend/cmd/mcp/main.go`.
- **Mode Akses**:
  1. **Embedded di server utama** (`gobackend/cmd/server/main.go`): `ALL /mcp*` Streamable HTTP. Wajib `Authorization: Bearer <MCP_API_KEY>` atau cookie/session `SUPER_ADMIN` (`mizan_session`). Nilai `MCP_API_KEY` dibaca dari env `.env` (jangan hardcode di repo); bila env kosong → `401 Akses MCP dinonaktifkan`. Endpoint lokal: `http://127.0.0.1:3000/mcp`.
  2. **Standalone** (`go run ./cmd/mcp` dari `gobackend`, atau binary `gobackend/mizan-mcp.exe`): default stdio (`--stdio`), HTTP opsional `--http :8081` → `http://127.0.0.1:8081/mcp` dan `/health`. Mode ini tidak memeriksa auth dan membaca `DATABASE_URL` dari `.env` lewat `config.LoadConfig()`.
- **Konfigurasi OpenCode**: `opencode.jsonc` proyek sudah mendaftarkan server `mizan` (stdio lokal):
  ```json
  {
    "mcp": {
      "servers": {
        "mizan": {
          "type": "local",
          "command": ["go", "run", "./cmd/mcp", "--stdio"],
          "cwd": "gobackend",
          "timeout": { "startup": 60000 }
        }
      }
    }
  }
  ```
  Alternatif remote HTTP (jika `mizan-server` sudah berjalan):
  ```json
  {
    "mcp": {
      "servers": {
        "mizan-http": {
          "type": "remote",
          "url": "http://127.0.0.1:3000/mcp",
          "oauth": false,
          "headers": { "Authorization": "Bearer {env:MCP_API_KEY}" }
        }
      }
    }
  }
  ```
  OpenCode V1 memakai bentuk `"mcp": { "mizan-http": { ... } }`; V2 menerima bentuk V1 tersebut sebagai kompatibilitas. Di OpenCode, nama tool menjadi `<server>_<tool>` (mis. `mizan_mizan_health`); di Command Code/klien lain memakai nama asli.
- **Tools**:
  | Tool | Input (JSON) | Fungsi & Catatan |
  | :--- | :--- | :--- |
  | `mizan_health` | `{}` | Status engine, uptime, clients WS, allocMb/sysMb, goroutines, `dbStatus` (`connected` / `ping_failed:...`). Panggil dulu untuk memastikan DB siap. |
  | `mizan_list_santri` | `class?`, `gender?` (`Putra`/`Putri`), `query?` (nama/NIS, ILIKE), `limit?` (default 50, max 200) | Daftar `Santri`: skor saat ini, status, total hadir/alpa, wali, field KMI. |
  | `mizan_get_santri_detail` | `santri_id` (ID `santri-221488` atau NIS) | Profil lengkap + `violations` (non-HASANAH), `achievements` (HASANAH), `recentAbsensi` (20 terakhir). |
  | `mizan_list_classes` | `{}` | Kelas + gender, wali kelas, `studentCount`, `avgScore`. |
  | `mizan_list_absensi` | `date?` (`YYYY-MM-DD`), `class?`, `waktu_sholat?` (`Subuh`/`Dhuha`/`Dzuhur`/`Ashar`/`Maghrib`/`Isya`/`Tahajjud`), `limit?` (default 50, max 500) | Daftar absensi sholat. |
  | `mizan_record_absensi` | `santri_id`, `date`, `waktu_sholat`, `status` (`Hadir`/`Sakit`/`Izin`/`Alpa`), `guru_name?`, `notes?` | Upsert per `(santri_id, date, waktu_sholat)`; bobot dinamis dari `app_settings`; update `current_score`, `total_hadir`, `total_alpa`; broadcast WS `absensi:sholat`. **Wajib konfirmasi user.** |
  | `mizan_list_penilaian` | `santri_id?`, `type?` (`HASANAH`/`SAYYIAH`), `category_name?`, `limit?` (default 50, max 500) | Daftar penilaian sikap. |
  | `mizan_record_penilaian` | `santri_id`, `type`, `category_name`, `indicator_text`, `score`, `unsur_name?`, `notes?`, `guru_name?` | Insert penilaian; SAYYIAH dipaksa negatif bila input positif; update skor; broadcast WS `penilaian:sikap`. **Wajib konfirmasi user.** |
  | `mizan_list_feedback` | `type?` (`BUG`/`SARAN`), `status?` (`Baru`/`Ditinjau`/`Diproses`/`Selesai`/`Ditolak`), `limit?` (default 50, max 200) | Laporan feedback/bug. |
  | `mizan_broadcast_message` | `channel` (`absensi`/`penilaian`/`feedback`/`system`), `action`, `message` | Broadcast event WS ke klien aktif; hasil berisi jumlah `clients`. **Wajib konfirmasi user.** |
  | `mizan_sql_read` | `query` (SELECT) | Query ad-hoc read-only; menolak non-SELECT, `;`, komentar (`--`, `/*`, `*/`), dan token terlarang (`INSERT`, `UPDATE`, `DELETE`, `DROP`, `ALTER`, `TRUNCATE`, `CREATE`, `GRANT`, `REVOKE`, `EXEC`, `INTO`, `COPY`, `VACUUM`, `ANALYZE`, `PG_SLEEP`, `PASSWORD`, `SET_CONFIG`, dll); maksimal 200 baris. Utamakan tool khusus; jangan pernah meminta kolom password. |
- **Resources**: `mizan://health`, `mizan://classes`, `mizan://stats/summary` (`totalSantri`, `totalHadirToday`, `pendingFeedbacks`).
- **Prompts**: `santri-evaluation` (`santri_id`), `attendance-digest` (`date?`), `bug-investigation` (`type?`).
- **Aturan Pemakaian**:
  - Mulai dari `mizan_health`; tarik data dengan filter spesifik (`class`, `gender`, `query`, `limit`) daripada memanggil semua data.
  - Semua `mizan_record_*` dan `mizan_broadcast_message` adalah mutasi: minta konfirmasi eksplisit, sebutkan santri + tanggal + status, dan perkirakan perubahan skor. Verifikasi identitas santri sebelum menulis.
  - Skor & status mengikuti `app_settings` (default di Bagian 3), presisi 3 desimal; jangan hitung status manual jika tool backend sudah mengembalikan `newScore`/skor.
  - Jangan menulis secret (API key/token), isi `.env`, atau PII (telepon wali, data kesehatan) ke output publik, log, maupun memory.
  - Jika DB/status kesehatan menunjukkan masalah, laporkan error asli dan jangan mengulang mutasi tanpa cek.

## 6. Supermemory (Memori Persisten) & OpenCode Plugin
- **Referensi API v5**: baca `.agents/skills/supermemory/SKILL.md` untuk SDK/REST v5 (namespace, search, typed filter, profile, dreaming). Untuk operasional coding-agent di OpenCode digunakan plugin `opencode-supermemory`.
- **Instalasi & Autentikasi (OpenCode)**:
  - Non-interaktif: `npx -y opencode-supermemory@latest install --no-tui` (atau `bunx opencode-supermemory@latest install --no-tui` bila `bun` terpasang). Installer mendaftarkan plugin di `~/.config/opencode/opencode.jsonc`, mengaktifkan footer TUI V1, dan membuat command `/supermemory-index`, `/supermemory-init`, `/supermemory-login`, `/supermemory-logout`, `/supermemory-status`.
  - Login browser (OAuth): `bunx opencode-supermemory@latest login` — callback di `127.0.0.1:19880`, kredensial disimpan di `~/.supermemory-opencode/credentials.json`. Cek koneksi: `... status`; logout: `... logout`.
  - Headless / API key: isi `~/.config/opencode/supermemory.json` atau `supermemory.jsonc` dengan `{ "apiKey": "sm_...", "apiVersion": "v5" }`, atau set env `SUPERMEMORY_API_KEY` (prioritas di atas OAuth). Jangan menaruh API key di repo atau file skill.
  - Plugin JSON minimal: `"plugin": ["opencode-supermemory@latest"]`, `"plugins": ["opencode-supermemory"]`, `"permission": { "supermemory_recall": "allow" }`.
- **Tool `supermemory`**: mode `add` (`content`, `type?`, `scope?`), `search` (`query`, `scope?`), `profile` (`query?`), `list` (`scope?`, `limit?`), `forget` (`memoryId`, `scope?`), `help`. Scope: `project` (default) dan `user`. Type: `project-config`, `architecture`, `error-solution`, `preference`, `learned-pattern`, `conversation`.
- **Alur Memory Mizan**:
  - Sebelum tugas besar: cari memory relevan (arsitektur, keputusan, error yang pernah muncul) lalu baca skill ini / `docs/AI_SYSTEM_MAP.md`.
  - Setelah menemukan insight: simpan knowledge yang berguna lintas sesi — constraint build VPS, aturan role & skor, pola debugging, konvensi kode (NOKOMEN, YAGNI, Excel-only, WIB), keputusan desain beserta alasannya. Satu insight satu memory, scope `project` untuk knowledge repo dan `user` untuk preferensi personal.
  - Jangan simpan API key/token, isi `.env`, atau data pribadi santri/wali/kesehatan ke Supermemory. Untuk konten sensitif bungkus dengan `<private>...</private>`.
  - Setelah perubahan besar selesai, tawarkan menyimpan ringkasan keputusan + lokasi file; bila perlu jalankan `/supermemory-index` untuk indexing codebase.
- **Kredensial**: `MCP_API_KEY` Mizan ada di `.env` (gitignored) dan direferensikan sebagai `{env:MCP_API_KEY}` pada config OpenCode. Kunci Supermemory hanya disimpan di config user atau environment variable.

## 7. Resep Cepat MCP
- **Audit santri**: `mizan_health` → `mizan_list_santri {query|class|gender}` → `mizan_get_santri_detail {santri_id}` → rangkum skor/status, pelanggaran, prestasi, dan 20 absensi terakhir + rekomendasi pembinaan.
- **Cek kehadiran harian**: `mizan_list_absensi {date, class, waktu_sholat}` → rekap hadir/izin/sakit/alpa per waktu; mutasi hanya setelah persetujuan.
- **Triase feedback**: `mizan_list_feedback {type:"BUG", status:"Baru"}` → analisis `pageUrl`/deskripsi → telusuri kode terkait; gunakan prompt `bug-investigation`.
- **Penutup tugas**: tawarkan `supermemory` add (`architecture`/`error-solution`/`learned-pattern`) agar keputusan tetap teringat di sesi berikutnya.
