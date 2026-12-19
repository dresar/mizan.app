export type DocRoleFilter = "SEMUA" | "SUPER_ADMIN" | "PENGASUHAN" | "GURU" | "SATPAM" | "ORTU";

export interface DocWorkflowStep {
  title: string;
  actor: string;
  detail: string;
  route?: string;
  routeLabel?: string;
}

export interface DocWorkflow {
  id: string;
  title: string;
  category: string;
  summary: string;
  roles: DocRoleFilter[];
  keywords: string[];
  steps: DocWorkflowStep[];
}

export interface DocModuleGuide {
  id: string;
  name: string;
  route: string;
  role: DocRoleFilter;
  summary: string;
  functions: string[];
  tips: string;
  keywords: string[];
}

export interface DocFaqItem {
  id: string;
  question: string;
  category: "Umum & Akses" | "Penilaian & SP" | "Absensi Sholat" | "Perizinan & QR" | "Rapor PDF" | "Data & Pengaturan";
  answer: string;
  steps?: string[];
  relatedRoute?: string;
  relatedLabel?: string;
  keywords: string[];
}

export interface DocScoreRule {
  level: string;
  range: string;
  badgeClass: string;
  action: string;
  pic: string;
}

export interface DocRolePermission {
  role: string;
  code: string;
  loginSample: string;
  homeRoute: string;
  scope: string;
  capabilities: string[];
}

export const QUICK_QUESTIONS: string[] = [
  "Bagaimana alur perizinan sampai scan QR Satpam?",
  "Bagaimana cara mengunci izin santri saat ujian atau pelanggaran?",
  "Bagaimana rumus skor akhlak dan batas SP 1 sampai Pengembalian?",
  "Kenapa skor atau poin guru tidak bisa diinput?",
  "Bagaimana cara melihat & mengunduh Rapor Mental PDF?",
  "Bagaimana cara ganti logo aplikasi, semester aktif, & tanda tangan rapor?",
  "Bagaimana cara impor data santri dengan template Excel?",
  "Bagaimana aturan pemisahan data Putra & Putri?",
  "Bagaimana alur proses sanggahan nilai?",
  "Apa fungsi backup data dan log real-time?"
];

export const DOC_WORKFLOWS: DocWorkflow[] = [
  {
    id: "wf-penilaian",
    title: "Alur Penilaian Akhlak (Hasanah & Sayyi'ah) & Sanggahan",
    category: "Akhlak & Disiplin",
    summary: "Pencatatan poin kebaikan (+) dan pelanggaran (-) dengan kontrol batas waktu input, bukti lampiran, masa sanggah, dan pembaruan status SP otomatis.",
    roles: ["SUPER_ADMIN", "PENGASUHAN", "GURU", "ORTU"],
    keywords: ["hasanah", "sayyiah", "poin", "nilai", "pelanggaran", "prestasi", "sanggahan", "due process", "bukti", "48 jam", "24 jam"],
    steps: [
      {
        title: "1. Input Indikator oleh Pembina / Pengasuhan",
        actor: "Guru / Pengasuhan",
        detail: "Petugas memilih santri (sesuai gender binaan), menentukan kategori & indikator Hasanah (+) atau Sayyi'ah (-), mengisi catatan kejadian, waktu kejadian, serta unggah bukti foto/dokumen.",
        route: "/bk/penilaian",
        routeLabel: "Buka Penilaian BK"
      },
      {
        title: "2. Validasi Batas Waktu Input",
        actor: "Sistem Otomatis",
        detail: "Catatan mengikuti aturan batas waktu input (default 48 jam, diatur Admin). Skor langsung terkalkulasi dengan akurasi 3 desimal (misal 70,000 + 0,100 atau - 0,250).",
        route: "/admin/pengaturan-nilai",
        routeLabel: "Atur Batas Waktu"
      },
      {
        title: "3. Masa Sanggahan (Due Process)",
        actor: "Wali Santri / Terkait",
        detail: "Catatan yang berada dalam masa sanggah (default 24 jam) dapat diajukan keberatan (dueProcessStatus: SANGGAHAN) beserta alasan bukti sebelum disahkan permanen."
      },
      {
        title: "4. Keputusan Sanggahan & Pembaruan Status",
        actor: "Super Admin / Pengasuhan",
        detail: "Hanya Admin atau Pengasuhan yang berwenang memilih TERIMA (membatalkan potongan/catatan) atau TOLAK (mengesahkan poin). Status SP santri langsung menyesuaikan.",
        route: "/admin/kategori-pelanggaran",
        routeLabel: "Master Kategori"
      }
    ]
  },
  {
    id: "wf-perizinan",
    title: "Alur Perizinan Keluar, Mudif (Kunjungan), Kunci Izin & QR Pos Satpam",
    category: "Perizinan & Keamanan",
    summary: "Siklus izin santri dari pengajuan Orang Tua/BK, pembatasan kuota & kunci ujian/pelanggaran, persetujuan QR Code, hingga verifikasi keluar-masuk gerbang oleh Satpam.",
    roles: ["SUPER_ADMIN", "PENGASUHAN", "SATPAM", "ORTU"],
    keywords: ["izin", "perizinan", "mudif", "kunjungan", "sambang", "satpam", "qr", "gerbang", "kunci", "ujian", "semester", "dokter", "video", "foto"],
    steps: [
      {
        title: "1. Cek Status Kunci & Kuota Izin Santri",
        actor: "Sistem Perizinan",
        detail: "Sebelum pengajuan dibuat, sistem memeriksa apakah Kunci Massal (misal periode ujian untuk Semua/Putra/Putri) atau Kunci Per Santri aktif. Kunci otomatis terbuka saat melewati tanggal/jam batas.",
        route: "/bk/perizinan",
        routeLabel: "Pengaturan Kunci Izin"
      },
      {
        title: "2. Pengajuan Izin + Lampiran Surat/Foto/Video",
        actor: "Orang Tua / Pengasuhan",
        detail: "Pengajuan izin (Pulang, Keluar Sebentar, Sakit, Acara Pondok) maupun jadwal Mudif/Kunjungan Wali dikirim lengkap dengan alasan, jadwal keluar-kembali, serta multi-lampiran dokumen/surat dokter, foto, atau video via /api/upload-proof.",
        route: "/admin/perizinan",
        routeLabel: "Rekap Perizinan Admin"
      },
      {
        title: "3. Persetujuan & Penerbitan Token QR",
        actor: "Pengasuhan (BK) / Admin",
        detail: "BK meninjau alasan & lampiran, lalu menyetujui (DISETUJUI) atau menolak (DITOLAK). Izin yang disetujui otomatis menghasilkan qrCodeToken unik."
      },
      {
        title: "4. Verifikasi Gerbang Keluar & Kembali (Real-Time)",
        actor: "Satpam Gerbang",
        detail: "Di Pos Jaga Gerbang (/satpam), petugas memindai QR Code santri untuk aksi KELUAR (status BERJALAN + timestamp waktuKeluarRiil) dan memindai ulang saat santri kembali untuk aksi KEMBALI (status SELESAI + waktuKembaliRiil).",
        route: "/satpam",
        routeLabel: "Portal Pos Satpam"
      }
    ]
  },
  {
    id: "wf-absensi",
    title: "Alur Absensi Sholat Berjamaah 7 Waktu",
    category: "Ibadah & Presensi",
    summary: "Presensi harian santri pada 7 waktu sholat wajib & sunnah dengan dampak poin langsung dan rekapitulasi ke Rapor Mental.",
    roles: ["SUPER_ADMIN", "PENGASUHAN", "GURU"],
    keywords: ["absen", "absensi", "sholat", "subuh", "dhuha", "dzuhur", "ashar", "maghrib", "isya", "tahajjud", "hadir", "alpa"],
    steps: [
      {
        title: "1. Pemilihan Sesi & Gender",
        actor: "Pembina / Pengasuhan",
        detail: "Petugas membuka menu Absen Sholat sesuai waktu (Subuh, Dhuha, Dzuhur, Ashar, Maghrib, Isya, Tahajjud) dan kelompok binaan Putra/Putri.",
        route: "/admin/absensi",
        routeLabel: "Data Absensi Admin"
      },
      {
        title: "2. Pencatatan Status Kehadiran",
        actor: "Pembina / Pengasuhan",
        detail: "Setiap santri ditandai Hadir (+0,050), Izin (0,000), Sakit (0,000), atau Alpa (-0,050). Poin langsung ditambahkan ke total skor akhlak santri.",
        route: "/admin/absensi/rekap",
        routeLabel: "Rekap Absensi"
      },
      {
        title: "3. Monitoring & Sinkronisasi Rapor",
        actor: "Admin & Sistem",
        detail: "Rekap log per sesi tersimpan ke PostgreSQL, tampil di grafik Dashboard Admin, Portal Orang Tua, dan kolom total hadir/alpa Rapor Mental PDF.",
        route: "/admin/absensi/log",
        routeLabel: "Log Presensi"
      }
    ]
  },
  {
    id: "wf-rapor",
    title: "Alur Penyusunan, Pratinjau, & Cetak Rapor Mental PDF + Surat Peringatan",
    category: "Rapor & Dokumen Resmi",
    summary: "Penggabungan nilai akhlak, absensi sholat, dan keaktifan menjadi Rapor Mental PDF A4 resmi ber-Kop Surat Pondok serta Surat Peringatan SP 1–3.",
    roles: ["SUPER_ADMIN", "PENGASUHAN", "GURU", "ORTU"],
    keywords: ["rapor", "pdf", "lihat pdf", "unduh", "kop surat", "stambuk", "semester", "tanda tangan", "pengasuhan", "pimpinan", "sp 1", "sp 2", "sp 3", "foto"],
    steps: [
      {
        title: "1. Konfigurasi Global Semester & Pejabat Penandatangan",
        actor: "Super Admin",
        detail: "Admin menetapkan Semester Aktif global serta nama Ketua Pengasuhan Putra/Putri dan Pimpinan Ponpes Putra/Putri pada halaman Pengaturan Nilai agar tanda tangan rapor Putra dan Putri terpisah ketat.",
        route: "/admin/pengaturan-nilai",
        routeLabel: "Atur Semester & Pejabat"
      },
      {
        title: "2. Kompilasi Data Otomatis Rapor",
        actor: "Sistem PDF Generator",
        detail: "Rapor menampilkan Kop Surat logo Mizan, identitas ringkas (Stambuk, Semester Aktif, Asrama/Kamar), pas foto 3x4 (atau avatar default sesuai gender), skor awal vs skor akhir, rincian catatan akhlak tanpa kolom pencatat, dan keaktifan tanpa poin.",
        route: "/admin/rapor",
        routeLabel: "Menu Rapor Santri"
      },
      {
        title: "3. Dua Pilihan Akses: Lihat PDF & Unduh",
        actor: "Admin / BK / Guru / Wali",
        detail: "Pengguna dapat memilih 'Lihat PDF' untuk membuka tampilan PDF langsung di tab/halaman baru atau 'Unduh' untuk menyimpan file Rapor_Akhlak_<Nama>_<Stambuk>.pdf (termasuk cetak massal per kelas di Admin)."
      }
    ]
  },
  {
    id: "wf-master-data",
    title: "Alur Manajemen Data Santri (Excel), Kelas, Pengguna & Identitas Aplikasi",
    category: "Administrasi Sistem",
    summary: "Pengelolaan data induk santri menggunakan template Excel (.xlsx), pembagian kelas & wali kelas, akun pengguna, dan kustomisasi logo/ikon aplikasi.",
    roles: ["SUPER_ADMIN"],
    keywords: ["santri", "excel", "xlsx", "import", "template", "export", "backup", "kelas", "user", "pengguna", "logo", "ikon", "favicon"],
    steps: [
      {
        title: "1. Unduh Format Template Excel (.xlsx)",
        actor: "Super Admin",
        detail: "Buka Data Santri -> Tools -> Format Template Excel untuk mengunduh template_import_santri.xlsx berisi kolom nis, name, gender, class, wali_name, wali_phone, dan base_score.",
        route: "/admin/santri",
        routeLabel: "Kelola Data Santri"
      },
      {
        title: "2. Impor Massal & Manajemen Kelas",
        actor: "Super Admin",
        detail: "Unggah berkas Excel (.xlsx/.xls), CSV, atau JSON di modal Impor Berkas, periksa pratinjau baris valid, lalu jalankan impor batch ke database. Atur kelas & wali kelas pada menu Data Kelas & Wali/Pembina.",
        route: "/admin/kelas",
        routeLabel: "Manajemen Kelas"
      },
      {
        title: "3. Kustomisasi Logo, Favicon & Popup Pengumuman",
        actor: "Super Admin",
        detail: "Unggah logo baru pada Pengaturan Nilai -> Identitas Logo & Ikon Aplikasi. Perubahan langsung tersimpan dan memperbarui header, sidebar, layar login, serta ikon tab browser (favicon).",
        route: "/admin/pengaturan-nilai",
        routeLabel: "Pengaturan Nilai & Logo"
      }
    ]
  },
  {
    id: "wf-monitoring",
    title: "Alur Tahfidz, Poskestren Kesehatan, Keaktifan & Sinkronisasi Real-Time",
    category: "Pengasuhan Terpadu",
    summary: "Pencatatan perkembangan hafalan Al-Qur'an, rekam medis klinik pondok, keaktifan ekstrakurikuler, serta audit sistem secara real-time.",
    roles: ["SUPER_ADMIN", "PENGASUHAN", "GURU", "ORTU"],
    keywords: ["tahfidz", "hafalan", "quran", "kesehatan", "poskestren", "sakit", "keaktifan", "musyrif", "websocket", "realtime", "log", "feedback"],
    steps: [
      {
        title: "1. Input Modul Pengasuhan (Tahfidz, Kesehatan, Keaktifan)",
        actor: "Pengasuhan / Pembina",
        detail: "Catatan hafalan juz/surah/ayat, pemeriksaan kesehatan Poskestren, dan kegiatan ekstrakurikuler diinput melalui modul BK & langsung muncul di rekap Admin serta Portal Orang Tua.",
        route: "/admin/tahfidz",
        routeLabel: "Rekap Tahfidz"
      },
      {
        title: "2. Penyiaran WebSocket Real-Time (/ws)",
        actor: "Backend Go Fiber Hub",
        detail: "Setiap perubahan absensi, penilaian, perizinan, atau feedback disiarkan melalui WebSocket /ws agar halaman lain yang terbuka langsung menerima pembaruan data."
      },
      {
        title: "3. Audit Log Sistem & Tindak Lanjut Feedback",
        actor: "Super Admin",
        detail: "Admin memantau seluruh aktivitas HTTP/sistem pada Log Real-Time serta meninjau laporan bug atau saran pengguna pada Feedback & Bug.",
        route: "/admin/logs",
        routeLabel: "Buka Log Real-Time"
      }
    ]
  }
];

export const DOC_MODULES: DocModuleGuide[] = [
  {
    id: "mod-admin-dashboard",
    name: "Dashboard Admin",
    route: "/admin/dashboard",
    role: "SUPER_ADMIN",
    summary: "Pusat ringkasan eksekutif pondok: statistik jumlah santri putra/putri, tren skor akhlak, rasio kehadiran sholat, santri perlu pembinaan (SP), dan aktivitas terbaru.",
    functions: [
      "Ringkasan KPI total santri, pembina aktif, rata-rata skor, dan status SP.",
      "Pemantauan cepat santri berprestasi dan santri yang membutuhkan perhatian khusus.",
      "Pintasan ke modul rekapitulasi harian."
    ],
    tips: "Gunakan untuk evaluasi mingguan kondisi kedisiplinan Putra dan Putri secara menyeluruh.",
    keywords: ["dashboard", "beranda", "statistik", "kpi", "monitoring"]
  },
  {
    id: "mod-admin-santri",
    name: "Data Santri",
    route: "/admin/santri",
    role: "SUPER_ADMIN",
    summary: "Basis data induk santri putra & putri lengkap dengan filter gender/kelas, tampilan grid/tabel, foto profil, impor Excel, ekspor CSV, dan backup JSON.",
    functions: [
      "Filter cepat Semua / L (Putra) / P (Putri), pencarian nama/Stambuk (NIS), dan filter kelas.",
      "Menu Tools: Unduh Format Template Excel (.xlsx), Impor Berkas (.xlsx/.csv/.json), Ekspor Data, Cadangkan JSON, dan Manajemen Kelas.",
      "Tambah santri satuan, edit profil/asrama/wali, foto santri, serta hapus massal."
    ],
    tips: "Selalu gunakan Format Template Excel (.xlsx) dari tombol Tools agar kolom impor sesuai struktur sistem.",
    keywords: ["santri", "nis", "stambuk", "excel", "import", "export", "backup", "foto"]
  },
  {
    id: "mod-admin-kelas",
    name: "Data Kelas & Wali/Pembina",
    route: "/admin/kelas",
    role: "SUPER_ADMIN",
    summary: "Mengatur daftar kelas, melihat anggota santri per kelas, serta menugaskan wali kelas & pembina kamar/asrama.",
    functions: [
      "Tambah atau hapus kelas secara dinamis.",
      "Lihat daftar anggota dan rata-rata skor kelas.",
      "Tugaskan pembina pada menu Wali & Pembina (/admin/wali-kelas)."
    ],
    tips: "Pastikan gender pembina sesuai dengan kelas/asrama binaan Putra atau Putri.",
    keywords: ["kelas", "wali kelas", "pembina", "asrama", "kamar"]
  },
  {
    id: "mod-admin-absensi",
    name: "Data Absensi Sholat",
    route: "/admin/absensi",
    role: "SUPER_ADMIN",
    summary: "Rekapitulasi kehadiran 7 waktu sholat berjamaah santri dari seluruh kelas dan pembina.",
    functions: [
      "Rekap per waktu sholat (Subuh, Dhuha, Dzuhur, Ashar, Maghrib, Isya, Tahajjud).",
      "Log detail absensi per sesi (/admin/absensi/log) dan ringkasan persentase (/admin/absensi/rekap)."
    ],
    tips: "Cek log sesi bila ada perbedaan total Hadir/Alpa pada Rapor Mental santri.",
    keywords: ["absensi", "sholat", "rekap", "sesi", "alpa", "hadir"]
  },
  {
    id: "mod-admin-rapor",
    name: "Rapor Santri",
    route: "/admin/rapor",
    role: "SUPER_ADMIN",
    summary: "Pusat pratinjau dan pencetakan Rapor Mental santri per individu maupun cetak massal satu kelas sekaligus dalam format PDF.",
    functions: [
      "Tombol 'Lihat PDF' untuk membuka PDF di tab/halaman baru tanpa otomatis mengunduh.",
      "Tombol 'Unduh' untuk menyimpan PDF satuan atau bulk satu kelas.",
      "Menampilkan tanda tangan Ketua Pengasuhan & Pimpinan Ponpes sesuai gender santri."
    ],
    tips: "Periksa Semester Aktif dan nama Ketua Pengasuhan Putra/Putri di Pengaturan Nilai sebelum cetak massal.",
    keywords: ["rapor", "pdf", "cetak", "lihat", "unduh", "bulk", "tanda tangan"]
  },
  {
    id: "mod-admin-kesehatan-tahfidz",
    name: "Rekap Kesehatan, Perizinan, Tahfidz & Keaktifan",
    route: "/admin/perizinan",
    role: "SUPER_ADMIN",
    summary: "Modul pantau lintas unit untuk Poskestren Kesehatan (/admin/kesehatan), Perizinan & Mudif (/admin/perizinan), Tahfidz (/admin/tahfidz), dan Keaktifan (/bk/keaktifan).",
    functions: [
      "Audit seluruh riwayat izin keluar, kunjungan mudif, surat dokter, serta status scan gerbang Satpam.",
      "Pantau kondisi santri dirawat di Poskestren / rujuk RS.",
      "Pantau capaian juz hafalan Al-Qur'an dan kegiatan ekstrakurikuler santri."
    ],
    tips: "Gunakan filter status pada Perizinan untuk melihat santri yang berstatus BERJALAN atau TERLAMBAT kembali.",
    keywords: ["kesehatan", "poskestren", "perizinan", "mudif", "tahfidz", "keaktifan"]
  },
  {
    id: "mod-admin-pengaturan",
    name: "Pengaturan Nilai, Master Kategori & Identitas",
    route: "/admin/pengaturan-nilai",
    role: "SUPER_ADMIN",
    summary: "Pusat konfigurasi aturan sistem: logo & ikon aplikasi, semester aktif, pejabat penandatangan rapor, bobot skor, ambang batas SP, batas jam input/sanggahan, dan pengumuman popup.",
    functions: [
      "Unggah Logo Baru atau isi URL logo (otomatis memperbarui Header, Login, Sidebar, dan Favicon browser).",
      "Atur Semester Aktif & Ketua Pengasuhan / Pimpinan Ponpes terpisah untuk Putra dan Putri.",
      "Konfigurasi Skor Awal, Maksimal, Poin Hasanah/Sayyi'ah, Poin Absensi, Threshold SP 1–3 & Pengembalian, serta Popup Pengumuman.",
      "Kelola daftar unsur & indikator pelanggaran/prestasi di Master Kategori (/admin/kategori-pelanggaran)."
    ],
    tips: "Opsi 'Terapkan Skor Awal ke Semua Santri' bersifat mereset skor seluruh santri; gunakan dengan hati-hati hanya saat awal periode.",
    keywords: ["pengaturan", "nilai", "bobot", "sp", "logo", "favicon", "semester", "pejabat", "popup", "kategori"]
  },
  {
    id: "mod-admin-sistem",
    name: "Pengguna, Notifikasi, Feedback & Log Real-Time",
    route: "/admin/users",
    role: "SUPER_ADMIN",
    summary: "Pengelolaan akun seluruh role, siaran notifikasi resmi, analisis bug/masukan pengguna, dan audit log real-time backend.",
    functions: [
      "Manajemen Akun (/admin/users): tambah/edit/nonaktifkan akun semua peran (Super Admin, Pengasuhan BK, Guru/Pembina, Kurikulum KMI, Satpam, Wali Santri/ORTU), atur tautan santri wali, serta reset password.",
      "Pusat Notifikasi (/admin/notifikasi): kirim informasi/peringatan bertarget per role atau semua pengguna.",
      "Feedback & Bug (/admin/feedback) & Log Real-Time (/admin/logs): tindak lanjuti laporan kendala dan pantau log API server."
    ],
    tips: "Pastikan setiap akun BK dan Guru memiliki data Gender yang benar agar aturan isolasi Putra/Putri berjalan tepat.",
    keywords: ["users", "pengguna", "akun", "notifikasi", "feedback", "bug", "log", "audit"]
  },
  {
    id: "mod-bk-guru",
    name: "Portal Pengasuhan (BK) & Pembina (Guru)",
    route: "/bk/dashboard",
    role: "PENGASUHAN",
    summary: "Operasional harian pengasuhan santri di asrama dan kelas: input penilaian akhlak, absensi 7 waktu sholat, persetujuan & penguncian perizinan, tahfidz, keaktifan, serta Poskestren.",
    functions: [
      "Pengasuhan (/bk/*): kelola perizinan, atur Kunci Izin Massal (ujian) & Kunci Santri (pelanggar), proses sanggahan, catat Poskestren & Tahfidz.",
      "Pembina/Guru (/guru/*): input cepat penilaian Hasanah/Sayyi'ah, pantau riwayat penilaian, daftar santri kelas, & lihat/unduh rapor."
    ],
    tips: "Di tampilan HP, ketuk tombol menu garis tiga (hamburger) di kiri atas Header untuk membuka seluruh menu BK atau Pembina.",
    keywords: ["bk", "pengasuhan", "guru", "pembina", "kunci izin", "penilaian"]
  },
  {
    id: "mod-satpam-ortu",
    name: "Pos Gerbang Satpam & Portal Wali Santri",
    route: "/satpam",
    role: "SATPAM",
    summary: "Dua portal eksternal terintegrasi: pemindai QR keluar-masuk gerbang untuk Satpam dan pemantau perkembangan anak secara transparan untuk Wali Santri.",
    functions: [
      "Pos Satpam (/satpam): verifikasi token QR izin saat santri keluar gerbang dan kembali ke pondok secara real-time.",
      "Portal Ortu (/ortu/dashboard): pantau skor akhlak, log sholat, hafalan tahfidz, lihat/unduh Rapor PDF, ajukan izin/mudif dengan lampiran surat/foto/video, dan kirim masukan."
    ],
    tips: "Wali santri dapat login menggunakan No. Stambuk/NIS atau akun ORTU untuk memantau anak masing-masing.",
    keywords: ["satpam", "gerbang", "qr", "ortu", "wali santri", "portal"]
  }
];

export const DOC_SCORE_RULES: DocScoreRule[] = [
  {
    level: "Aman / Terpuji",
    range: ">= 70,000 (Skor Awal Default)",
    badgeClass: "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]",
    action: "Adab dan perilaku terjaga dengan baik; pertahankan dan tingkatkan prestasi.",
    pic: "Staf Pengasuhan"
  },
  {
    level: "Peringatan Lisan",
    range: "50,000 – 69,999",
    badgeClass: "bg-[#FEFCE8] text-[#854D0E] border-[#FDE047]",
    action: "Konseling ringan dan peneguran langsung oleh staf pengasuhan / pembina.",
    pic: "Pengasuhan Santri"
  },
  {
    level: "Surat Peringatan 1 (SP 1)",
    range: "36,000 – 49,999",
    badgeClass: "bg-[#FFF7ED] text-[#C2410C] border-[#FDBA74]",
    action: "Pemanggilan santri, penulisan surat pengakuan & perjanjian, wali santri diinformasikan via WA.",
    pic: "Pengasuhan Santri"
  },
  {
    level: "Surat Peringatan 2 (SP 2)",
    range: "21,000 – 35,999",
    badgeClass: "bg-[#FFF1F2] text-[#BE123C] border-[#FDA4AF]",
    action: "Pemanggilan orangtua/wali ke pesantren, hukuman khidmat/kebersihan khusus 3 hari.",
    pic: "Pengasuhan Santri"
  },
  {
    level: "Surat Peringatan 3 (SP 3)",
    range: "6,000 – 20,999",
    badgeClass: "bg-[#FEF2F2] text-[#991B1B] border-[#FCA5A5]",
    action: "Surat peringatan terakhir, sanksi botak (putra)/khimar (putri), hafalan Yasin, Al-Waqiah, Ar-Rahman, perjanjian bermaterai.",
    pic: "Pimpinan & Pengasuhan"
  },
  {
    level: "Pengembalian Santri",
    range: "<= 5,999 (Threshold <= 5,000)",
    badgeClass: "bg-[#450A0A]/10 text-[#7F1D1D] border-[#991B1B]/40",
    action: "Santri dikembalikan secara resmi kepada orangtua (dikeluarkan dari pesantren).",
    pic: "Pimpinan Pesantren"
  }
];

export const DOC_ROLE_MATRIX: DocRolePermission[] = [
  {
    role: "Super Admin",
    code: "SUPER_ADMIN",
    loginSample: "admin",
    homeRoute: "/admin/dashboard",
    scope: "Putra & Putri (Penuh Seluruh Pondok)",
    capabilities: [
      "Akses penuh seluruh data santri, kelas, pengguna, kategori poin, dan log sistem.",
      "Mengubah bobot poin, ambang batas SP, logo/ikon, semester aktif, dan pejabat tanda tangan rapor.",
      "Memproses sanggahan, cetak rapor massal kelas, hapus massal, backup JSON, dan kirim notifikasi global."
    ]
  },
  {
    role: "Pengasuhan (Guru BK)",
    code: "PENGASUHAN",
    loginSample: "doli (Putra) / sindih (Putri)",
    homeRoute: "/bk/dashboard",
    scope: "Terpisah Ketat Sesuai Gender Akun (Putra / Putri)",
    capabilities: [
      "Menyetujui/menolak perizinan & mudif, mengatur Kunci Izin Massal (ujian) dan Kunci Per Santri.",
      "Memproses (Terima/Tolak) pengajuan sanggahan penilaian akhlak.",
      "Mencatat Tahfidz, Poskestren Kesehatan, Keaktifan, Penilaian Sikap, Absen Sholat 7 Waktu, & Cetak Rapor/SP."
    ]
  },
  {
    role: "Guru / Pembina",
    code: "GURU",
    loginSample: "agung (Putra) / annurul (Putri)",
    homeRoute: "/guru/dashboard",
    scope: "Terpisah Ketat Sesuai Gender Akun (Putra / Putri)",
    capabilities: [
      "Input penilaian Hasanah & Sayyi'ah dan melihat riwayat pencatatan.",
      "Melihat profil santri binaan serta melihat/mengunduh Rapor Mental santri.",
      "Mencatat keaktifan ekstrakurikuler dan absensi sesuai penugasan."
    ]
  },
  {
    role: "Satpam Gerbang",
    code: "SATPAM",
    loginSample: "satpam",
    homeRoute: "/satpam",
    scope: "Pos Keamanan Gerbang (Putra & Putri)",
    capabilities: [
      "Memindai / memverifikasi QR Code izin santri saat keluar gerbang (KELUAR → BERJALAN).",
      "Memverifikasi kepulangan santri di gerbang (KEMBALI → SELESAI) lengkap dengan waktu riil dan nama petugas."
    ]
  },
  {
    role: "Orang Tua / Wali Santri",
    code: "ORTU",
    loginSample: "ortu atau No. Stambuk/NIS (mis. 221488)",
    homeRoute: "/ortu/dashboard",
    scope: "Data Anak / Santri Terkait (Read & Pengajuan)",
    capabilities: [
      "Memantau skor akhlak, riwayat catatan, absensi sholat 7 waktu, serta setoran tahfidz anak.",
      "Melihat langsung atau mengunduh Rapor Mental PDF anak.",
      "Mengajukan perizinan beserta bukti foto/video/dokumen, jadwal kunjungan (Mudif), dan mengirim masukan."
    ]
  }
];

export const DOC_FAQS: DocFaqItem[] = [
  {
    id: "faq-lock-massal",
    question: "Bagaimana cara mengunci semua perizinan saat musim ujian atau agenda wajib pondok?",
    category: "Perizinan & QR",
    answer: "Pengasuhan (BK) atau Admin dapat mengaktifkan Kunci Massal Izin yang otomatis memblokir pengajuan baru dan langsung terbuka kembali secara otomatis saat waktu berakhir terlewati.",
    steps: [
      "Buka menu Perizinan & Mudif di panel BK (/bk/perizinan) dan klik tombol pengaturan Pembatasan & Kunci Izin.",
      "Aktifkan Kunci Massal, pilih cakupan target (Semua Santri, Khusus Putra, atau Khusus Putri).",
      "Tentukan tanggal & jam berakhir kunci (misal akhir masa ujian) dan tulis alasan resmi agar terlihat oleh Wali Santri.",
      "Simpan pengaturan. Saat waktu kunci berakhir, sistem otomatis membuka kembali layanan izin tanpa perlu dibuka manual."
    ],
    relatedRoute: "/admin/perizinan",
    relatedLabel: "Buka Rekap Perizinan",
    keywords: ["kunci izin", "ujian", "massal", "global lock", "auto unlock", "otomatis"]
  },
  {
    id: "faq-lock-santri",
    question: "Bagaimana cara mengunci izin santri tertentu yang sering izin atau melanggar disiplin sampai semester depan?",
    category: "Perizinan & QR",
    answer: "Fitur Kunci Per Santri memungkinkan BK/Admin mengunci hak izin individu santri hingga tanggal target (misal awal semester berikutnya) dan menampilkan alasan serta peringatan bagi santri yang melampaui batas kuota sering izin.",
    steps: [
      "Buka menu Perizinan di BK (/bk/perizinan) lalu pilih panel pembatasan/kunci santri.",
      "Pilih santri yang bersangkutan (sistem juga menandai santri yang melebihi batas frekuensi izin, default 3x).",
      "Isi tanggal/jam buka otomatis (misal tanggal masuk semester berikutnya) dan alasan pelanggaran.",
      "Klik Kunci Izin Santri. Selama masa kunci aktif, pengajuan untuk santri tersebut ditolak oleh server maupun UI."
    ],
    relatedRoute: "/admin/perizinan",
    relatedLabel: "Lihat Data Perizinan",
    keywords: ["kunci santri", "sering izin", "kuota izin", "pelanggaran", "semester", "santri lock"]
  },
  {
    id: "faq-mudif-lampiran",
    question: "Apa itu istilah Mudif dan lampiran apa saja yang bisa diunggah saat izin?",
    category: "Perizinan & QR",
    answer: "Mudif adalah fitur jadwal kunjungan/sambangan wali santri ke pondok (menggantikan istilah 'sambang'). Untuk pengajuan izin, sistem mendukung multi-lampiran berkas seperti surat keterangan dokter/sekolah (PDF/DOC), foto bukti, maupun rekaman video singkat.",
    relatedRoute: "/admin/perizinan",
    relatedLabel: "Buka Perizinan & Mudif",
    keywords: ["mudif", "sambang", "kunjungan", "lampiran", "dokumen", "surat dokter", "foto", "video"]
  },
  {
    id: "faq-qr-satpam",
    question: "Bagaimana alur verifikasi QR Code izin di gerbang oleh Satpam?",
    category: "Perizinan & QR",
    answer: "Saat izin disetujui Pengasuhan, sistem membuat QR Token. Ketika santri hendak keluar gerbang, Satpam membuka Portal Pos Jaga (/satpam), memindai QR Code santri dan menekan konfirmasi KELUAR (status berubah DISETUJUI menjadi BERJALAN). Saat kembali, Satpam memindai ulang dan menekan KEMBALI (status menjadi SELESAI dengan waktu riil tercatat).",
    relatedRoute: "/satpam",
    relatedLabel: "Buka Portal Pos Satpam",
    keywords: ["qr", "scan", "satpam", "gerbang", "keluar", "kembali", "token"]
  },
  {
    id: "faq-skor-formula",
    question: "Bagaimana sistem menghitung perubahan skor akhlak santri setiap hari?",
    category: "Penilaian & SP",
    answer: "Setiap santri memulai dengan Skor Awal Baku (default 70,000, maks 100,000). Nilai bertambah dari catatan Hasanah (+) serta absensi sholat Hadir (+0,050), dan berkurang dari catatan Sayyi'ah (Ringan -0,050, Sedang -0,100, Berat -0,250) serta sholat Alpa (-0,050). Semua angka disimpan dalam format presisi 3 desimal.",
    relatedRoute: "/admin/pengaturan-nilai",
    relatedLabel: "Ubah Bobot Poin",
    keywords: ["rumus", "skor", "hitung", "desimal", "hasanah", "sayyiah", "bobot", "70"]
  },
  {
    id: "faq-sanggahan",
    question: "Siapa yang bisa mengajukan dan memproses sanggahan penilaian?",
    category: "Penilaian & SP",
    answer: "Catatan penilaian memiliki jendela batas waktu sanggahan (default 24 jam). Jika diajukan sanggahan, hanya role SUPER_ADMIN dan PENGASUHAN (BK) yang memiliki hak untuk memproses keputusan TERIMA (memulihkan poin & membatalkan catatan) atau TOLAK (mengesahkan catatan).",
    relatedRoute: "/admin/pengaturan-nilai",
    relatedLabel: "Atur Jam Sanggahan",
    keywords: ["sanggahan", "keberatan", "terima", "tolak", "due process", "24 jam"]
  },
  {
    id: "faq-rapor-pejabat",
    question: "Bagaimana memastikan nama Ketua Pengasuhan & Pimpinan di Rapor Putra tidak tertukar dengan Putri?",
    category: "Rapor PDF",
    answer: "Pada halaman Pengaturan Nilai, Admin mengisi dua pasang pejabat terpisah: Ketua Pengasuhan Putra & Pimpinan Ponpes Putra, serta Ketua Pengasuhan Putri & Pimpinan Ponpes Putri. Generator PDF Rapor otomatis memilih pejabat Putra untuk santri Laki-laki dan pejabat Putri untuk santriwati Perempuan.",
    steps: [
      "Buka Pengaturan Nilai (/admin/pengaturan-nilai).",
      "Gulir ke bagian Semester Aktif & Pejabat Penandatangan Rapor Mental.",
      "Isi Semester Aktif (berlaku global di seluruh aplikasi & PDF), lalu isi nama pejabat Putra dan Putri di kolom masing-masing.",
      "Klik Simpan Semua Pengaturan Nilai."
    ],
    relatedRoute: "/admin/pengaturan-nilai",
    relatedLabel: "Buka Pengaturan Rapor",
    keywords: ["pejabat", "ketua pengasuhan", "pimpinan", "putra", "putri", "tanda tangan", "rapor", "semester"]
  },
  {
    id: "faq-rapor-preview",
    question: "Apa perbedaan tombol 'Lihat PDF' dan 'Unduh' pada menu Rapor Santri?",
    category: "Rapor PDF",
    answer: "Tombol 'Lihat PDF' merender dokumen ke tab/halaman browser baru sehingga Admin/BK/Guru/Wali bisa langsung membaca tampilan A4 tanpa memenuhi penyimpanan perangkat. Tombol 'Unduh' langsung mengunduh berkas Rapor_Akhlak_<Nama>_<Stambuk>.pdf ke perangkat.",
    relatedRoute: "/admin/rapor",
    relatedLabel: "Buka Rapor Santri",
    keywords: ["lihat pdf", "unduh", "preview", "tab baru", "rapor"]
  },
  {
    id: "faq-rapor-foto",
    question: "Mengapa pas foto 3x4 santri di Rapor kadang menampilkan gambar default?",
    category: "Rapor PDF",
    answer: "Jika santri belum memiliki foto profil yang diunggah, Rapor Mental PDF secara otomatis menggunakan gambar avatar standar sesuai gender (ustadz untuk Putra, ustadzah berhijab untuk Putri) agar tata letak bingkai 3x4 tetap rapi dan siap dicetak.",
    relatedRoute: "/admin/santri",
    relatedLabel: "Kelola Foto Santri",
    keywords: ["foto", "3x4", "avatar", "default", "dummy", "rapor"]
  },
  {
    id: "faq-template-excel",
    question: "Bagaimana cara menambah banyak santri sekaligus dari file Excel?",
    category: "Data & Pengaturan",
    answer: "Gunakan menu Tools di Data Santri untuk mengunduh Format Template Excel (.xlsx), isi baris santri sesuai header kolom, lalu impor kembali menggunakan menu Import Berkas CSV/Excel.",
    steps: [
      "Buka Admin → Data Santri (/admin/santri).",
      "Klik tombol Tools → Format Template Excel untuk mendapatkan template_import_santri.xlsx.",
      "Isi data santri pada Excel dengan menjaga nama kolom: nis, name, gender (Putra/Putri), class, wali_name, wali_phone, base_score.",
      "Klik Tools → Import Berkas CSV/Excel, pilih file .xlsx Anda, cek Pratinjau Data Valid, lalu klik Proses Impor."
    ],
    relatedRoute: "/admin/santri",
    relatedLabel: "Buka Data Santri",
    keywords: ["excel", "xlsx", "template", "impor", "import", "massal", "santri"]
  },
  {
    id: "faq-ganti-logo",
    question: "Bagaimana cara mengganti Logo Identitas dan Ikon Aplikasi (Favicon)?",
    category: "Data & Pengaturan",
    answer: "Masuk ke Pengaturan Nilai → kartu Identitas Logo & Ikon Aplikasi. Anda bisa memilih file gambar PNG/JPG/WEBP baru langsung dari komputer atau memasukkan URL gambar. Sistem otomatis menyimpan dan memperbarui logo di Header, Sidebar, halaman Login, serta Favicon tab browser.",
    relatedRoute: "/admin/pengaturan-nilai",
    relatedLabel: "Ganti Logo Aplikasi",
    keywords: ["logo", "ikon", "favicon", "identitas", "upload", "gambar"]
  },
  {
    id: "faq-gender-isolation",
    question: "Mengapa akun Pengasuhan (BK) atau Guru Putra tidak bisa melihat atau menilai santriwati Putri?",
    category: "Umum & Akses",
    answer: "Mizan menerapkan isolasi gender ketat sesuai kaidah pengasuhan pesantren. Baik di antarmuka maupun validasi backend Go, akun Pengasuhan/Guru Putra hanya dapat mengakses & menilai santri Putra, sedangkan Pengasuhan/Guru Putri hanya untuk santriwati Putri. Hanya SUPER_ADMIN yang memantau keduanya.",
    relatedRoute: "/admin/users",
    relatedLabel: "Kelola Gender Akun",
    keywords: ["gender", "putra", "putri", "akses", "ditolak", "terpisah", "isolasi"]
  },
  {
    id: "faq-absen-sholat",
    question: "Berapa kali sholat yang dicatat per hari dan bagaimana dampaknya terhadap status aman santri?",
    category: "Absensi Sholat",
    answer: "Terdapat 7 waktu pencatatan: Subuh, Dhuha, Dzuhur, Ashar, Maghrib, Isya, dan Tahajjud. Nilai default Hadir adalah +0,050 poin dan Alpa adalah -0,050 poin. Total kehadiran dan jumlah alpa ditampilkan langsung di Ringkasan Portal Wali dan Rapor Mental PDF.",
    relatedRoute: "/admin/absensi",
    relatedLabel: "Buka Data Absensi",
    keywords: ["sholat", "7 waktu", "hadir", "alpa", "tahajjud", "dhuha"]
  },
  {
    id: "faq-backup-realtime",
    question: "Bagaimana cara mencadangkan (backup) data dan memantau aktivitas server secara langsung?",
    category: "Data & Pengaturan",
    answer: "Admin dapat mengekspor cadangan lengkap santri berformat JSON dari tombol Tools → Cadangkan Data (Backup) di /admin/santri maupun endpoint /api/admin/backup. Untuk memantau trafik API, error, dan aktivitas login/simpan secara real-time, gunakan menu Log Real-Time.",
    relatedRoute: "/admin/logs",
    relatedLabel: "Buka Log Real-Time",
    keywords: ["backup", "json", "cadangan", "log", "real-time", "websocket", "audit"]
  },
  {
    id: "faq-dark-watermark",
    question: "Bagaimana cara mengatur tampilan Tema Gelap/Terang dan posisi Watermark Logo?",
    category: "Umum & Akses",
    answer: "Setiap pengguna dapat mengganti tema (Terang, Gelap, atau Ikuti Device) lewat ikon matahari/bulan di Header kanan atas. Watermark logo pondok di latar belakang tampil otomatis responsif di semua halaman dengan ukuran penuh di desktop dan setengah ukuran transparan di layar mobile agar tetap nyaman dibaca.",
    keywords: ["tema", "dark mode", "gelap", "terang", "watermark", "background", "mobile"]
  }
];
