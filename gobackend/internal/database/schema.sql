CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(64) PRIMARY KEY,
    username VARCHAR(64) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    name VARCHAR(128) NOT NULL,
    role VARCHAR(32) NOT NULL,
    role_title VARCHAR(128) NOT NULL DEFAULT '',
    avatar_initials VARCHAR(8) NOT NULL DEFAULT '',
    avatar_url TEXT,
    gender VARCHAR(16) DEFAULT 'Putra',
    assigned_class VARCHAR(32) DEFAULT '',
    is_active BOOLEAN DEFAULT true,
    santri_id VARCHAR(64) DEFAULT '',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS santri (
    id VARCHAR(64) PRIMARY KEY,
    nis VARCHAR(32) NOT NULL UNIQUE,
    name VARCHAR(128) NOT NULL,
    gender VARCHAR(16) NOT NULL,
    class VARCHAR(32) NOT NULL,
    asrama VARCHAR(64),
    kamar VARCHAR(32),
    base_score NUMERIC(7,3) DEFAULT 70.000,
    current_score NUMERIC(7,3) DEFAULT 70.000,
    status VARCHAR(32) DEFAULT 'Baik',
    avatar VARCHAR(255) NOT NULL,
    avatar_url TEXT DEFAULT '',
    wali_name VARCHAR(128),
    wali_phone VARCHAR(32),
    total_hadir INTEGER DEFAULT 0,
    total_alpa INTEGER DEFAULT 0,
    musyrif_id VARCHAR(64) DEFAULT '',
    musyrif_name VARCHAR(128) DEFAULT '',
    musyrif_phone VARCHAR(32) DEFAULT '',
    riwayat_alergi TEXT DEFAULT '',
    riwayat_penyakit TEXT DEFAULT '',
    current_health_status VARCHAR(32) DEFAULT 'Sehat',
    izin_locked_until VARCHAR(64) DEFAULT '',
    izin_lock_reason TEXT DEFAULT '',
    izin_locked_by VARCHAR(128) DEFAULT '',
    kmi_score NUMERIC(7,3) DEFAULT 70.000,
    kmi_status VARCHAR(32) DEFAULT 'Aman',
    kmi_hadir_jp INTEGER DEFAULT 0,
    kmi_izin_jp INTEGER DEFAULT 0,
    kmi_sakit_jp INTEGER DEFAULT 0,
    kmi_alpa_jp INTEGER DEFAULT 0,
    kmi_wajib_jp INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS classes (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(64) NOT NULL UNIQUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    gender VARCHAR(16) DEFAULT 'Putra',
    wali_kelas VARCHAR(128),
    guru_id VARCHAR(64),
    pendamping_wali VARCHAR(128) DEFAULT '',
    pendamping_id VARCHAR(64) DEFAULT '',
    asisten_wali JSONB DEFAULT '[]'::jsonb
);

CREATE TABLE IF NOT EXISTS absensi (
    id VARCHAR(64) PRIMARY KEY,
    santri_id VARCHAR(64) NOT NULL,
    santri_name VARCHAR(128) NOT NULL,
    santri_class VARCHAR(32) NOT NULL,
    gender VARCHAR(16) NOT NULL,
    guru_id VARCHAR(64) NOT NULL,
    guru_name VARCHAR(128) NOT NULL,
    date VARCHAR(32) NOT NULL,
    status VARCHAR(32) NOT NULL,
    score_impact NUMERIC(8,3) NOT NULL DEFAULT 0.000,
    notes TEXT,
    proof_url TEXT DEFAULT '',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    waktu_sholat VARCHAR(32) NOT NULL DEFAULT 'Subuh'
);

CREATE TABLE IF NOT EXISTS penilaian (
    id VARCHAR(64) PRIMARY KEY,
    santri_id VARCHAR(64) NOT NULL,
    santri_name VARCHAR(128) NOT NULL,
    santri_class VARCHAR(32) NOT NULL,
    santri_asrama VARCHAR(64) NOT NULL,
    guru_id VARCHAR(64) NOT NULL,
    guru_name VARCHAR(128) NOT NULL,
    type VARCHAR(32) NOT NULL,
    category VARCHAR(64) NOT NULL DEFAULT '',
    unsur_name VARCHAR(128) NOT NULL,
    indicator_text TEXT NOT NULL,
    tingkat VARCHAR(32) DEFAULT 'Sedang',
    score NUMERIC(7,3) NOT NULL,
    notes TEXT DEFAULT '',
    proof_file_name VARCHAR(255),
    proof_file_size INTEGER,
    proof_url TEXT DEFAULT '',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    date_key VARCHAR(32) DEFAULT 'today',
    incident_date VARCHAR(32),
    incident_time VARCHAR(32),
    location VARCHAR(128),
    witness_name VARCHAR(128),
    due_process_status VARCHAR(32) DEFAULT 'DISAHKAN',
    sanggahan_reason TEXT,
    sanggahan_at TIMESTAMPTZ,
    sanggahan_decision VARCHAR(32),
    sanggahan_decision_by VARCHAR(128),
    sanggahan_notes TEXT
);

CREATE TABLE IF NOT EXISTS app_settings (
    key VARCHAR(64) PRIMARY KEY,
    value JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS categories (
    id VARCHAR(64) PRIMARY KEY,
    code VARCHAR(32) NOT NULL UNIQUE,
    name VARCHAR(128) NOT NULL
);

CREATE TABLE IF NOT EXISTS unsurs (
    id VARCHAR(64) PRIMARY KEY,
    category_name VARCHAR(128) NOT NULL,
    name VARCHAR(128) NOT NULL,
    type VARCHAR(32) DEFAULT 'HASANAH'
);

CREATE TABLE IF NOT EXISTS indicators (
    id VARCHAR(64) PRIMARY KEY,
    unsur_id VARCHAR(64) NOT NULL,
    text TEXT NOT NULL,
    type VARCHAR(32) NOT NULL,
    default_score NUMERIC(6,3) NOT NULL,
    tingkat VARCHAR(32) DEFAULT 'Sedang'
);

CREATE TABLE IF NOT EXISTS guru_monitoring (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(128) NOT NULL,
    asrama VARCHAR(64),
    last_login VARCHAR(64) NOT NULL,
    report_count_today INTEGER DEFAULT 0,
    status VARCHAR(32) DEFAULT 'Belum Lapor',
    gender VARCHAR(16) DEFAULT 'Putra',
    assigned_class VARCHAR(32) DEFAULT '1A'
);

CREATE TABLE IF NOT EXISTS feedbacks (
    id VARCHAR(64) PRIMARY KEY,
    type VARCHAR(16) NOT NULL,
    category VARCHAR(64) NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    page_url VARCHAR(255),
    user_id VARCHAR(64),
    user_name VARCHAR(128),
    user_role VARCHAR(32),
    ai_analysis JSONB,
    custom_prompt TEXT,
    status VARCHAR(32) DEFAULT 'Baru',
    admin_notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public_shares (
    id VARCHAR(64) PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    type VARCHAR(32) NOT NULL,
    period VARCHAR(64) NOT NULL,
    scope VARCHAR(64) NOT NULL DEFAULT 'ALL',
    data JSONB NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    expires_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS notifications (
    id VARCHAR(64) PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    time VARCHAR(64),
    category VARCHAR(64) NOT NULL,
    type VARCHAR(32) NOT NULL,
    link VARCHAR(255),
    is_active BOOLEAN DEFAULT true,
    target_role VARCHAR(32) DEFAULT 'ALL',
    target_user_id VARCHAR(64) DEFAULT '',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tahfidz_records (
    id VARCHAR(64) PRIMARY KEY,
    santri_id VARCHAR(64) NOT NULL,
    santri_name VARCHAR(128) NOT NULL,
    gender VARCHAR(16) NOT NULL,
    surah_name VARCHAR(64) NOT NULL,
    ayat_start INTEGER NOT NULL,
    ayat_end INTEGER NOT NULL,
    halaman NUMERIC(4,1) DEFAULT 1.0,
    juz INTEGER NOT NULL,
    predikat VARCHAR(32) NOT NULL,
    target_juz INTEGER DEFAULT 3,
    realisasi_juz NUMERIC(5,2) DEFAULT 0,
    catatan_ustadz TEXT,
    ustadz_id VARCHAR(64),
    ustadz_name VARCHAR(128),
    date VARCHAR(32) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS kesehatan_records (
    id VARCHAR(64) PRIMARY KEY,
    santri_id VARCHAR(64) NOT NULL,
    santri_name VARCHAR(128) NOT NULL,
    gender VARCHAR(16) NOT NULL,
    tanggal VARCHAR(32) NOT NULL,
    keluhan TEXT NOT NULL,
    diagnosa TEXT NOT NULL,
    tindakan_obat TEXT NOT NULL,
    status_rawat VARCHAR(32) DEFAULT 'Rawat Jalan',
    petugas_nama VARCHAR(128) NOT NULL,
    catatan TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS perizinan_records (
    id VARCHAR(64) PRIMARY KEY,
    santri_id VARCHAR(64) NOT NULL,
    santri_name VARCHAR(128) NOT NULL,
    santri_class VARCHAR(32) NOT NULL,
    gender VARCHAR(16) NOT NULL,
    jenis_izin VARCHAR(64) NOT NULL,
    alasan TEXT NOT NULL,
    tgl_keluar VARCHAR(32) NOT NULL,
    tgl_kembali VARCHAR(32) NOT NULL,
    status VARCHAR(32) DEFAULT 'MENUNGGU',
    diajukan_oleh VARCHAR(128) NOT NULL,
    disetujui_oleh VARCHAR(128),
    qr_code_token VARCHAR(64) UNIQUE,
    bukti_surat_url TEXT,
    waktu_keluar_riil TIMESTAMPTZ,
    waktu_kembali_riil TIMESTAMPTZ,
    petugas_gerbang VARCHAR(128),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sambangan_records (
    id VARCHAR(64) PRIMARY KEY,
    santri_id VARCHAR(64) NOT NULL,
    santri_name VARCHAR(128) NOT NULL,
    gender VARCHAR(16) NOT NULL,
    wali_name VARCHAR(128) NOT NULL,
    tanggal_sambang VARCHAR(32) NOT NULL,
    sesi_waktu VARCHAR(32) NOT NULL,
    jumlah_pengunjung INTEGER DEFAULT 2,
    status VARCHAR(32) DEFAULT 'TERKONFIRMASI',
    catatan TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS catatan_musyrif (
    id VARCHAR(64) PRIMARY KEY,
    santri_id VARCHAR(64) NOT NULL,
    santri_name VARCHAR(128) NOT NULL,
    gender VARCHAR(16) NOT NULL,
    musyrif_id VARCHAR(64) NOT NULL,
    musyrif_name VARCHAR(128) NOT NULL,
    periode VARCHAR(32) NOT NULL,
    adab_sosial_skor VARCHAR(16) DEFAULT 'Baik',
    kemandirian_skor VARCHAR(16) DEFAULT 'Baik',
    kebersihan_kamar_skor VARCHAR(16) DEFAULT 'Baik',
    catatan_perkembangan TEXT NOT NULL,
    rekomendasi_untuk_wali TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS keaktifan_records (
    id VARCHAR(64) PRIMARY KEY,
    santri_id VARCHAR(64) NOT NULL,
    santri_name VARCHAR(128) NOT NULL,
    santri_class VARCHAR(32) NOT NULL DEFAULT '',
    gender VARCHAR(16) NOT NULL DEFAULT 'Putra',
    nama_kegiatan VARCHAR(255) NOT NULL,
    kategori VARCHAR(64) NOT NULL DEFAULT 'Ekstrakurikuler',
    peran VARCHAR(64) NOT NULL DEFAULT 'Peserta',
    tingkat VARCHAR(64) NOT NULL DEFAULT 'Pondok',
    tanggal VARCHAR(32) NOT NULL,
    poin_apresiasi NUMERIC(6,3) DEFAULT 0,
    catatan TEXT DEFAULT '',
    pembina_id VARCHAR(64) DEFAULT '',
    pembina_name VARCHAR(128) DEFAULT '',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS nilai_materi_records (
    id VARCHAR(64) PRIMARY KEY,
    santri_id VARCHAR(64) NOT NULL,
    santri_name VARCHAR(128) NOT NULL,
    santri_class VARCHAR(32) NOT NULL DEFAULT '',
    gender VARCHAR(16) NOT NULL DEFAULT 'Putra',
    semester VARCHAR(64) NOT NULL DEFAULT '',
    materi VARCHAR(64) NOT NULL,
    sub_materi VARCHAR(128) NOT NULL,
    nilai NUMERIC(5,2) NOT NULL DEFAULT 0,
    predikat VARCHAR(32) DEFAULT '',
    catatan TEXT DEFAULT '',
    guru_id VARCHAR(64) DEFAULT '',
    guru_name VARCHAR(128) DEFAULT '',
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE users ADD COLUMN IF NOT EXISTS santri_id VARCHAR(64) DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE santri ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE santri ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE santri ADD COLUMN IF NOT EXISTS avatar_url TEXT DEFAULT '';
ALTER TABLE santri ADD COLUMN IF NOT EXISTS musyrif_id VARCHAR(64) DEFAULT '';
ALTER TABLE santri ADD COLUMN IF NOT EXISTS musyrif_name VARCHAR(128) DEFAULT '';
ALTER TABLE santri ADD COLUMN IF NOT EXISTS musyrif_phone VARCHAR(32) DEFAULT '';
ALTER TABLE santri ADD COLUMN IF NOT EXISTS riwayat_alergi TEXT DEFAULT '';
ALTER TABLE santri ADD COLUMN IF NOT EXISTS riwayat_penyakit TEXT DEFAULT '';
ALTER TABLE santri ADD COLUMN IF NOT EXISTS current_health_status VARCHAR(32) DEFAULT 'Sehat';
ALTER TABLE santri ADD COLUMN IF NOT EXISTS izin_locked_until VARCHAR(64) DEFAULT '';
ALTER TABLE santri ADD COLUMN IF NOT EXISTS izin_lock_reason TEXT DEFAULT '';
ALTER TABLE santri ADD COLUMN IF NOT EXISTS izin_locked_by VARCHAR(128) DEFAULT '';
ALTER TABLE santri ALTER COLUMN total_hadir SET DEFAULT 0;

CREATE TABLE IF NOT EXISTS kmi_absensi (
    id VARCHAR(64) PRIMARY KEY,
    santri_id VARCHAR(64) NOT NULL,
    santri_name VARCHAR(128) NOT NULL,
    santri_class VARCHAR(32) NOT NULL DEFAULT '',
    gender VARCHAR(16) NOT NULL DEFAULT 'Putra',
    petugas_id VARCHAR(64) NOT NULL DEFAULT '',
    petugas_name VARCHAR(128) NOT NULL DEFAULT '',
    date VARCHAR(16) NOT NULL,
    jp_slot INTEGER NOT NULL,
    mapel_id VARCHAR(64) DEFAULT '',
    mapel_name VARCHAR(128) DEFAULT '',
    jadwal_id VARCHAR(64) DEFAULT '',
    semester VARCHAR(64) DEFAULT '',
    academic_year VARCHAR(32) DEFAULT '',
    status VARCHAR(16) NOT NULL,
    score_impact NUMERIC(6,3) NOT NULL DEFAULT 0,
    izin_id VARCHAR(64) DEFAULT '',
    notes TEXT DEFAULT '',
    updated_by VARCHAR(128) DEFAULT '',
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (santri_id, date, jp_slot)
);

CREATE TABLE IF NOT EXISTS kmi_mapel (
    id VARCHAR(64) PRIMARY KEY,
    code VARCHAR(32) NOT NULL UNIQUE,
    name VARCHAR(128) NOT NULL,
    kelompok VARCHAR(32) NOT NULL DEFAULT 'Kitab',
    tingkat VARCHAR(32) NOT NULL DEFAULT 'Semua',
    gender VARCHAR(16) NOT NULL DEFAULT 'Semua',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS kmi_jadwal (
    id VARCHAR(64) PRIMARY KEY,
    day_of_week INTEGER NOT NULL,
    jp_slot INTEGER NOT NULL,
    class VARCHAR(32) NOT NULL,
    gender VARCHAR(16) NOT NULL DEFAULT 'Putra',
    mapel_id VARCHAR(64) NOT NULL DEFAULT '',
    mapel_name VARCHAR(128) NOT NULL DEFAULT '',
    guru_id VARCHAR(64) DEFAULT '',
    guru_name VARCHAR(128) DEFAULT '',
    academic_year VARCHAR(32) DEFAULT '',
    semester VARCHAR(64) DEFAULT '',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (day_of_week, jp_slot, class, semester, academic_year)
);

CREATE TABLE IF NOT EXISTS kmi_jurnal (
    id VARCHAR(64) PRIMARY KEY,
    date VARCHAR(16) NOT NULL,
    class VARCHAR(32) NOT NULL DEFAULT '',
    gender VARCHAR(16) NOT NULL DEFAULT 'Putra',
    jp_slot INTEGER NOT NULL,
    mapel_id VARCHAR(64) DEFAULT '',
    mapel_name VARCHAR(128) DEFAULT '',
    materi TEXT DEFAULT '',
    guru_id VARCHAR(64) DEFAULT '',
    guru_name VARCHAR(128) DEFAULT '',
    semester VARCHAR(64) DEFAULT '',
    academic_year VARCHAR(32) DEFAULT '',
    updated_by VARCHAR(128) DEFAULT '',
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (date, class, jp_slot)
);

ALTER TABLE kmi_absensi ADD COLUMN IF NOT EXISTS mapel_id VARCHAR(64) DEFAULT '';
ALTER TABLE kmi_absensi ADD COLUMN IF NOT EXISTS mapel_name VARCHAR(128) DEFAULT '';
ALTER TABLE kmi_absensi ADD COLUMN IF NOT EXISTS jadwal_id VARCHAR(64) DEFAULT '';
ALTER TABLE kmi_absensi ADD COLUMN IF NOT EXISTS semester VARCHAR(64) DEFAULT '';
ALTER TABLE kmi_absensi ADD COLUMN IF NOT EXISTS academic_year VARCHAR(32) DEFAULT '';
ALTER TABLE kmi_absensi ADD COLUMN IF NOT EXISTS updated_by VARCHAR(128) DEFAULT '';
ALTER TABLE kmi_absensi ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

CREATE TABLE IF NOT EXISTS kmi_izin_sekolah (
    id VARCHAR(64) PRIMARY KEY,
    santri_id VARCHAR(64) NOT NULL,
    santri_name VARCHAR(128) NOT NULL,
    santri_class VARCHAR(32) NOT NULL DEFAULT '',
    gender VARCHAR(16) NOT NULL DEFAULT 'Putra',
    date VARCHAR(16) NOT NULL,
    mode VARCHAR(16) NOT NULL DEFAULT 'harian',
    jp_start INTEGER NOT NULL DEFAULT 1,
    jp_end INTEGER NOT NULL DEFAULT 6,
    status VARCHAR(16) NOT NULL,
    approval_status VARCHAR(24) NOT NULL DEFAULT 'DISETUJUI',
    alasan TEXT NOT NULL DEFAULT '',
    ref_pengasuhan VARCHAR(128) DEFAULT '',
    petugas_id VARCHAR(64) NOT NULL DEFAULT '',
    petugas_name VARCHAR(128) NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS kmi_holidays (
    id VARCHAR(64) PRIMARY KEY,
    date VARCHAR(16) NOT NULL,
    keterangan TEXT NOT NULL,
    scope VARCHAR(16) NOT NULL DEFAULT 'Semua',
    created_by VARCHAR(128) DEFAULT '',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (date, scope)
);

CREATE TABLE IF NOT EXISTS kmi_categories (
    id VARCHAR(64) PRIMARY KEY,
    type VARCHAR(24) NOT NULL,
    category VARCHAR(64) NOT NULL,
    indicator_text TEXT NOT NULL,
    tingkat VARCHAR(16) NOT NULL,
    default_score NUMERIC(6,3) NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS kmi_penilaian (
    id VARCHAR(64) PRIMARY KEY,
    santri_id VARCHAR(64) NOT NULL,
    santri_name VARCHAR(128) NOT NULL,
    santri_class VARCHAR(32) NOT NULL DEFAULT '',
    gender VARCHAR(16) NOT NULL DEFAULT 'Putra',
    petugas_id VARCHAR(64) NOT NULL DEFAULT '',
    petugas_name VARCHAR(128) NOT NULL DEFAULT '',
    type VARCHAR(24) NOT NULL,
    category VARCHAR(64) NOT NULL,
    indicator_text TEXT NOT NULL,
    tingkat VARCHAR(16) NOT NULL DEFAULT 'Ringan',
    score NUMERIC(6,3) NOT NULL DEFAULT 0,
    date VARCHAR(16) NOT NULL,
    mapel_id VARCHAR(64) DEFAULT '',
    mapel_name VARCHAR(128) DEFAULT '',
    jp_range VARCHAR(32) DEFAULT '',
    location VARCHAR(128) DEFAULT '',
    follow_up TEXT DEFAULT '',
    notes TEXT DEFAULT '',
    proof_url TEXT DEFAULT '',
    proof_file_name VARCHAR(255) DEFAULT '',
    semester VARCHAR(64) DEFAULT '',
    academic_year VARCHAR(32) DEFAULT '',
    updated_by VARCHAR(128) DEFAULT '',
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE kmi_penilaian ADD COLUMN IF NOT EXISTS mapel_id VARCHAR(64) DEFAULT '';
ALTER TABLE kmi_penilaian ADD COLUMN IF NOT EXISTS mapel_name VARCHAR(128) DEFAULT '';
ALTER TABLE kmi_penilaian ADD COLUMN IF NOT EXISTS follow_up TEXT DEFAULT '';
ALTER TABLE kmi_penilaian ADD COLUMN IF NOT EXISTS semester VARCHAR(64) DEFAULT '';
ALTER TABLE kmi_penilaian ADD COLUMN IF NOT EXISTS academic_year VARCHAR(32) DEFAULT '';
ALTER TABLE kmi_penilaian ADD COLUMN IF NOT EXISTS updated_by VARCHAR(128) DEFAULT '';
ALTER TABLE kmi_penilaian ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_kmi_absensi_date ON kmi_absensi(date);
CREATE INDEX IF NOT EXISTS idx_kmi_absensi_santri_date ON kmi_absensi(santri_id, date);
CREATE INDEX IF NOT EXISTS idx_kmi_absensi_mapel ON kmi_absensi(mapel_id);
CREATE INDEX IF NOT EXISTS idx_kmi_jadwal_day_class ON kmi_jadwal(day_of_week, class, jp_slot);
CREATE INDEX IF NOT EXISTS idx_kmi_mapel_code ON kmi_mapel(code);
CREATE INDEX IF NOT EXISTS idx_kmi_jurnal_date_class ON kmi_jurnal(date, class, jp_slot);
CREATE INDEX IF NOT EXISTS idx_kmi_izin_date ON kmi_izin_sekolah(date);
CREATE INDEX IF NOT EXISTS idx_kmi_izin_santri ON kmi_izin_sekolah(santri_id);
CREATE INDEX IF NOT EXISTS idx_kmi_penilaian_santri ON kmi_penilaian(santri_id);
CREATE INDEX IF NOT EXISTS idx_kmi_penilaian_date ON kmi_penilaian(date);
CREATE INDEX IF NOT EXISTS idx_kmi_penilaian_mapel ON kmi_penilaian(mapel_id);
CREATE INDEX IF NOT EXISTS idx_kmi_holidays_date ON kmi_holidays(date);
ALTER TABLE classes ADD COLUMN IF NOT EXISTS pendamping_wali VARCHAR(128) DEFAULT '';
ALTER TABLE classes ADD COLUMN IF NOT EXISTS pendamping_id VARCHAR(64) DEFAULT '';
ALTER TABLE classes ADD COLUMN IF NOT EXISTS asisten_wali JSONB DEFAULT '[]'::jsonb;
ALTER TABLE penilaian ADD COLUMN IF NOT EXISTS proof_url TEXT DEFAULT '';
ALTER TABLE absensi ADD COLUMN IF NOT EXISTS proof_url TEXT DEFAULT '';
ALTER TABLE public_shares ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;
ALTER TABLE absensi ALTER COLUMN score_impact TYPE NUMERIC(8,3);
ALTER TABLE absensi ALTER COLUMN score_impact SET DEFAULT 0.000;
ALTER TABLE indicators ALTER COLUMN default_score TYPE NUMERIC(6,3);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'uq_absensi_santri_date_waktu'
    ) THEN
        UPDATE absensi SET waktu_sholat = 'Subuh' WHERE waktu_sholat IS NULL;
        DELETE FROM absensi a
        USING (
            SELECT id,
                   ROW_NUMBER() OVER (
                       PARTITION BY santri_id, date, waktu_sholat
                       ORDER BY created_at DESC, id DESC
                   ) AS rn
            FROM absensi
        ) d
        WHERE a.id = d.id AND d.rn > 1;
        ALTER TABLE absensi ADD CONSTRAINT uq_absensi_santri_date_waktu UNIQUE (santri_id, date, waktu_sholat);
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'uq_nilai_materi_santri_semester_sub'
    ) THEN
        DELETE FROM nilai_materi_records n
        USING (
            SELECT id,
                   ROW_NUMBER() OVER (
                       PARTITION BY santri_id, semester, materi, sub_materi
                       ORDER BY updated_at DESC, created_at DESC, id DESC
                   ) AS rn
            FROM nilai_materi_records
        ) d
        WHERE n.id = d.id AND d.rn > 1;
        ALTER TABLE nilai_materi_records ADD CONSTRAINT uq_nilai_materi_santri_semester_sub UNIQUE (santri_id, semester, materi, sub_materi);
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_users_username ON users (username);
CREATE INDEX IF NOT EXISTS idx_users_role ON users (role);
CREATE INDEX IF NOT EXISTS idx_users_santri_id ON users (santri_id);
CREATE INDEX IF NOT EXISTS idx_santri_nis ON santri (nis);
CREATE INDEX IF NOT EXISTS idx_santri_class ON santri (class);
CREATE INDEX IF NOT EXISTS idx_santri_gender ON santri (gender);
CREATE INDEX IF NOT EXISTS idx_classes_name ON classes (name);
CREATE INDEX IF NOT EXISTS idx_classes_gender ON classes (gender);
CREATE INDEX IF NOT EXISTS idx_absensi_santri_id ON absensi (santri_id);
CREATE INDEX IF NOT EXISTS idx_absensi_date ON absensi (date);
CREATE INDEX IF NOT EXISTS idx_absensi_class ON absensi (santri_class);
CREATE INDEX IF NOT EXISTS idx_absensi_waktu_sholat ON absensi (waktu_sholat);
CREATE INDEX IF NOT EXISTS idx_absensi_santri_date_waktu ON absensi (santri_id, date, waktu_sholat);
CREATE INDEX IF NOT EXISTS idx_penilaian_santri_id ON penilaian (santri_id);
CREATE INDEX IF NOT EXISTS idx_penilaian_guru_id ON penilaian (guru_id);
CREATE INDEX IF NOT EXISTS idx_penilaian_date_key ON penilaian (date_key);
CREATE INDEX IF NOT EXISTS idx_penilaian_type ON penilaian (type);
CREATE INDEX IF NOT EXISTS idx_unsurs_category_name ON unsurs (category_name);
CREATE INDEX IF NOT EXISTS idx_indicators_unsur_id ON indicators (unsur_id);
CREATE INDEX IF NOT EXISTS idx_feedbacks_status ON feedbacks (status);
CREATE INDEX IF NOT EXISTS idx_feedbacks_user_id ON feedbacks (user_id);
CREATE INDEX IF NOT EXISTS idx_public_shares_expires_at ON public_shares (expires_at);
CREATE INDEX IF NOT EXISTS idx_notifications_target_role ON notifications (target_role);
CREATE INDEX IF NOT EXISTS idx_notifications_target_user ON notifications (target_user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_is_active ON notifications (is_active);
CREATE INDEX IF NOT EXISTS idx_tahfidz_santri_id ON tahfidz_records (santri_id);
CREATE INDEX IF NOT EXISTS idx_kesehatan_santri_id ON kesehatan_records (santri_id);
CREATE INDEX IF NOT EXISTS idx_perizinan_santri_id ON perizinan_records (santri_id);
CREATE INDEX IF NOT EXISTS idx_perizinan_status ON perizinan_records (status);
CREATE INDEX IF NOT EXISTS idx_perizinan_qr_token ON perizinan_records (qr_code_token);
CREATE INDEX IF NOT EXISTS idx_sambangan_santri_id ON sambangan_records (santri_id);
CREATE INDEX IF NOT EXISTS idx_catatan_musyrif_santri_id ON catatan_musyrif (santri_id);
CREATE INDEX IF NOT EXISTS idx_nilai_materi_santri_id ON nilai_materi_records (santri_id);
