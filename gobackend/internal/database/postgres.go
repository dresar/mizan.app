package database

import (
	"context"
	_ "embed"
	"fmt"
	"sync"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

//go:embed schema.sql
var schemaSQL string

var (
	globalPool  *pgxpool.Pool
	dbMu        sync.Mutex
	savedDBURL  string
	lastRetryAt time.Time
)

func connectPool(databaseURL string, timeout time.Duration) (*pgxpool.Pool, error) {
	if databaseURL == "" {
		return nil, fmt.Errorf("DATABASE_URL kosong")
	}

	config, err := pgxpool.ParseConfig(databaseURL)
	if err != nil {
		return nil, err
	}

	config.MaxConns = 10
	config.MinConns = 2
	config.MaxConnIdleTime = 30 * time.Second
	config.MaxConnLifetime = 1 * time.Hour

	ctx, cancel := context.WithTimeout(context.Background(), timeout)
	defer cancel()

	pool, err := pgxpool.NewWithConfig(ctx, config)
	if err != nil {
		return nil, err
	}

	if err := pool.Ping(ctx); err != nil {
		pool.Close()
		return nil, err
	}

	_ = ensureTables(ctx, pool)
	return pool, nil
}

func InitDB(databaseURL string) (*pgxpool.Pool, error) {
	dbMu.Lock()
	savedDBURL = databaseURL
	lastRetryAt = time.Now()
	dbMu.Unlock()

	pool, err := connectPool(databaseURL, 15*time.Second)
	if err != nil {
		return nil, err
	}

	dbMu.Lock()
	globalPool = pool
	dbMu.Unlock()

	return pool, nil
}

func GetPool() *pgxpool.Pool {
	dbMu.Lock()
	defer dbMu.Unlock()

	if globalPool != nil {
		return globalPool
	}
	if savedDBURL == "" || time.Since(lastRetryAt) < 5*time.Second {
		return nil
	}
	lastRetryAt = time.Now()
	pool, err := connectPool(savedDBURL, 5*time.Second)
	if err != nil {
		return nil
	}
	globalPool = pool
	return globalPool
}

func ensureTables(_ context.Context, pool *pgxpool.Pool) error {
	migCtx, cancel := context.WithTimeout(context.Background(), 60*time.Second)
	defer cancel()

	if schemaSQL != "" {
		if _, err := pool.Exec(migCtx, schemaSQL); err != nil {
			return err
		}
	}

	queries := []string{
		`ALTER TABLE public_shares ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;`,
		`UPDATE public_shares SET expires_at = NOW() + INTERVAL '30 days' WHERE expires_at IS NULL;`,
		`ALTER TABLE santri ADD COLUMN IF NOT EXISTS musyrif_id VARCHAR(64) DEFAULT '';`,
		`ALTER TABLE santri ADD COLUMN IF NOT EXISTS musyrif_name VARCHAR(128) DEFAULT '';`,
		`ALTER TABLE santri ADD COLUMN IF NOT EXISTS musyrif_phone VARCHAR(32) DEFAULT '';`,
		`ALTER TABLE santri ADD COLUMN IF NOT EXISTS riwayat_alergi TEXT DEFAULT '';`,
		`ALTER TABLE santri ADD COLUMN IF NOT EXISTS riwayat_penyakit TEXT DEFAULT '';`,
		`ALTER TABLE santri ADD COLUMN IF NOT EXISTS daily_pocket_limit NUMERIC(12,2) DEFAULT 25000;`,
		`ALTER TABLE santri ADD COLUMN IF NOT EXISTS pocket_balance NUMERIC(12,2) DEFAULT 0;`,
		`ALTER TABLE santri ADD COLUMN IF NOT EXISTS current_health_status VARCHAR(32) DEFAULT 'Sehat';`,
		`ALTER TABLE santri ADD COLUMN IF NOT EXISTS izin_locked_until VARCHAR(64) DEFAULT '';`,
		`ALTER TABLE santri ADD COLUMN IF NOT EXISTS izin_lock_reason TEXT DEFAULT '';`,
		`ALTER TABLE santri ADD COLUMN IF NOT EXISTS izin_locked_by VARCHAR(128) DEFAULT '';`,
		`ALTER TABLE santri ADD COLUMN IF NOT EXISTS kmi_score NUMERIC(7,3) DEFAULT 70.000;`,
		`ALTER TABLE santri ADD COLUMN IF NOT EXISTS kmi_status VARCHAR(32) DEFAULT 'Aman';`,
		`ALTER TABLE santri ADD COLUMN IF NOT EXISTS kmi_hadir_jp INTEGER DEFAULT 0;`,
		`ALTER TABLE santri ADD COLUMN IF NOT EXISTS kmi_izin_jp INTEGER DEFAULT 0;`,
		`ALTER TABLE santri ADD COLUMN IF NOT EXISTS kmi_sakit_jp INTEGER DEFAULT 0;`,
		`ALTER TABLE santri ADD COLUMN IF NOT EXISTS kmi_alpa_jp INTEGER DEFAULT 0;`,
		`ALTER TABLE santri ADD COLUMN IF NOT EXISTS kmi_wajib_jp INTEGER DEFAULT 0;`,
		`ALTER TABLE santri ALTER COLUMN kmi_score SET DEFAULT 70.000;`,
		`UPDATE santri SET kmi_score = 70.000 WHERE kmi_score IS NULL;`,
		`UPDATE santri SET kmi_status = 'Aman' WHERE kmi_status IS NULL OR kmi_status = '';`,
		`ALTER TABLE classes ADD COLUMN IF NOT EXISTS pendamping_wali VARCHAR(128) DEFAULT '';`,
		`ALTER TABLE classes ADD COLUMN IF NOT EXISTS pendamping_id VARCHAR(64) DEFAULT '';`,
		`ALTER TABLE classes ADD COLUMN IF NOT EXISTS asisten_wali JSONB DEFAULT '[]'::jsonb;`,
		`ALTER TABLE users ADD COLUMN IF NOT EXISTS santri_id VARCHAR(64) DEFAULT '';`,
		`ALTER TABLE users ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();`,
		`ALTER TABLE santri ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();`,
		`ALTER TABLE santri ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();`,
		`ALTER TABLE santri ADD COLUMN IF NOT EXISTS avatar_url TEXT DEFAULT '';`,
		`ALTER TABLE penilaian ADD COLUMN IF NOT EXISTS proof_url TEXT DEFAULT '';`,
		`ALTER TABLE penilaian ADD COLUMN IF NOT EXISTS category VARCHAR(64) DEFAULT '';`,
		`ALTER TABLE penilaian ADD COLUMN IF NOT EXISTS tingkat VARCHAR(32) DEFAULT 'Sedang';`,
		`ALTER TABLE penilaian ADD COLUMN IF NOT EXISTS notes TEXT DEFAULT '';`,
		`ALTER TABLE penilaian ADD COLUMN IF NOT EXISTS date_key VARCHAR(32) DEFAULT 'today';`,
		`ALTER TABLE penilaian ADD COLUMN IF NOT EXISTS incident_date VARCHAR(32) DEFAULT '';`,
		`ALTER TABLE penilaian ADD COLUMN IF NOT EXISTS incident_time VARCHAR(32) DEFAULT '';`,
		`ALTER TABLE penilaian ADD COLUMN IF NOT EXISTS location VARCHAR(128) DEFAULT '';`,
		`ALTER TABLE penilaian ADD COLUMN IF NOT EXISTS witness_name VARCHAR(128) DEFAULT '';`,
		`ALTER TABLE penilaian ADD COLUMN IF NOT EXISTS due_process_status VARCHAR(32) DEFAULT 'DISAHKAN';`,
		`ALTER TABLE penilaian ADD COLUMN IF NOT EXISTS sanggahan_reason TEXT;`,
		`ALTER TABLE penilaian ADD COLUMN IF NOT EXISTS sanggahan_at TIMESTAMPTZ;`,
		`ALTER TABLE penilaian ADD COLUMN IF NOT EXISTS sanggahan_decision VARCHAR(32);`,
		`ALTER TABLE penilaian ADD COLUMN IF NOT EXISTS sanggahan_decision_by VARCHAR(128);`,
		`ALTER TABLE penilaian ADD COLUMN IF NOT EXISTS sanggahan_notes TEXT;`,
		`ALTER TABLE santri ALTER COLUMN total_hadir SET DEFAULT 0;`,
		`ALTER TABLE notifications ADD COLUMN IF NOT EXISTS target_user_id VARCHAR(64) DEFAULT '';`,
		`CREATE INDEX IF NOT EXISTS idx_notifications_target_user ON notifications (target_user_id);`,
		`DELETE FROM notifications WHERE COALESCE(target_user_id, '') = '' AND title = 'Pengingat Aktivitas 24 Jam';`,
		`CREATE TABLE IF NOT EXISTS keaktifan_records (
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
		);`,
	}

	batch := &pgx.Batch{}
	for _, q := range queries {
		batch.Queue(q)
	}
	br := pool.SendBatch(migCtx, batch)
	for range queries {
		_, _ = br.Exec()
	}
	_ = br.Close()
	if _, err := pool.Exec(migCtx, `ALTER TABLE notifications ADD COLUMN IF NOT EXISTS target_user_id VARCHAR(64) DEFAULT '';`); err == nil {
		_, _ = pool.Exec(migCtx, `CREATE INDEX IF NOT EXISTS idx_notifications_target_user ON notifications (target_user_id);`)
		_, _ = pool.Exec(migCtx, `DELETE FROM notifications WHERE COALESCE(target_user_id, '') = '' AND title = 'Pengingat Aktivitas 24 Jam';`)
	}
	seedKmiDefaults(migCtx, pool)
	return nil
}

func seedKmiDefaults(ctx context.Context, pool *pgxpool.Pool) {
	_, _ = pool.Exec(ctx, `
		INSERT INTO users (id, username, password, name, role, role_title, avatar_initials, gender, assigned_class, is_active)
		VALUES
			('user-kmi-putra', 'kmi_putra', 'RDS123', 'Ust. Bagian KMI Putra', 'KMI', 'Bagian Kurikulum KMI Putra', 'KP', 'Putra', '', true),
			('user-kmi-putri', 'kmi_putri', 'RDS123', 'Usth. Bagian KMI Putri', 'KMI', 'Bagian Kurikulum KMI Putri', 'KI', 'Putri', '', true)
		ON CONFLICT (id) DO UPDATE SET
			role = EXCLUDED.role,
			role_title = EXCLUDED.role_title,
			gender = EXCLUDED.gender,
			is_active = true
	`)

	_, _ = pool.Exec(ctx, `
		UPDATE users SET
			role = 'KMI',
			role_title = CASE
				WHEN gender = 'Putri' THEN 'Bagian Kurikulum KMI Putri'
				ELSE 'Bagian Kurikulum KMI Putra'
			END,
			is_active = true
		WHERE id IN ('user-kmi-putra', 'user-kmi-putri')
	`)

	_, _ = pool.Exec(ctx, `
		INSERT INTO kmi_mapel (id, code, name, kelompok, tingkat, gender, is_active)
		VALUES
			('kmi-mapel-1', 'FIQIH', 'Fiqih', 'Kitab', 'Semua', 'Semua', true),
			('kmi-mapel-2', 'NAHWU', 'Nahwu', 'Kitab', 'Semua', 'Semua', true),
			('kmi-mapel-3', 'SHARAF', 'Sharaf', 'Kitab', 'Semua', 'Semua', true),
			('kmi-mapel-4', 'B-ARAB', 'Bahasa Arab', 'Agama', 'Semua', 'Semua', true),
			('kmi-mapel-5', 'B-INGGRIS', 'Bahasa Inggris', 'Umum', 'Semua', 'Semua', true),
			('kmi-mapel-6', 'MATH', 'Matematika', 'Umum', 'Semua', 'Semua', true),
			('kmi-mapel-7', 'IPA', 'Ilmu Pengetahuan Alam', 'Umum', 'Semua', 'Semua', true),
			('kmi-mapel-8', 'TAFSIR', 'Tafsir & Hadits', 'Kitab', 'Semua', 'Semua', true)
		ON CONFLICT DO NOTHING
	`)

	var jadwalCount int
	if err := pool.QueryRow(ctx, `SELECT COUNT(*) FROM kmi_jadwal`).Scan(&jadwalCount); err == nil && jadwalCount == 0 {
		_, _ = pool.Exec(ctx, `
			WITH mapel AS (
				SELECT id, name, ROW_NUMBER() OVER (ORDER BY code) - 1 AS idx, COUNT(*) OVER () AS total
				FROM kmi_mapel
				WHERE is_active = true
			)
			INSERT INTO kmi_jadwal (
				id, day_of_week, jp_slot, class, gender, mapel_id, mapel_name,
				guru_id, guru_name, academic_year, semester, is_active
			)
			SELECT
				'kmi-jad-' || c.name || '-' || d.dow || '-' || s.slot,
				d.dow,
				s.slot,
				c.name,
				COALESCE(c.gender, 'Putra'),
				m.id,
				m.name,
				'',
				'',
				COALESCE((SELECT value->>'kmiAcademicYear' FROM app_settings WHERE key = 'general'), ''),
				COALESCE((SELECT value->>'activeSemester' FROM app_settings WHERE key = 'general'), ''),
				true
			FROM classes c
			JOIN (VALUES (1),(2),(3),(4),(6)) AS d(dow) ON true
			JOIN (VALUES (1),(2),(3),(4),(5),(6)) AS s(slot) ON (d.dow <> 4 OR s.slot <= 4)
			JOIN mapel m ON m.total > 0 AND m.idx = (d.dow * 6 + s.slot - 1) % m.total
			ON CONFLICT DO NOTHING
		`)
	}

	var catCount int
	if err := pool.QueryRow(ctx, `SELECT COUNT(*) FROM kmi_categories`).Scan(&catCount); err == nil && catCount == 0 {
		_, _ = pool.Exec(ctx, `
			INSERT INTO kmi_categories (id, type, category, indicator_text, tingkat, default_score)
			VALUES
				('kmi-cat-1', 'PRESTASI', 'Capaian Evaluasi & Ujian', 'Nilai Tinggi Evaluasi Harian / Ujian Tengah Semester', 'Berat', 0.250),
				('kmi-cat-2', 'PRESTASI', 'Ketuntasan Target Kurikulum', 'Khatam Hafalan Nadhom / Setoran Muthala''ah', 'Sedang', 0.100),
				('kmi-cat-3', 'PRESTASI', 'Keaktifan & Kontribusi Akademik', 'Aktif Diskusi & Praktik Kelas', 'Ringan', 0.050),
				('kmi-cat-4', 'PRESTASI', 'Prestasi Kompetisi Akademik', 'Juara Olimpiade / Lomba Cerdas Cermat / Pidato', 'Berat', 0.250),
				('kmi-cat-5', 'PELANGGARAN', 'Disiplin Kelas', 'Terlambat Masuk Kelas (> 5 Menit)', 'Ringan', -0.050),
				('kmi-cat-6', 'PELANGGARAN', 'Perlengkapan Belajar', 'Tidak Membawa Kitab / Modul Pelajaran', 'Ringan', -0.050),
				('kmi-cat-7', 'PELANGGARAN', 'Fokus Belajar', 'Mengantuk / Tidak Fokus Saat KBM', 'Ringan', -0.050),
				('kmi-cat-8', 'PELANGGARAN', 'Tugas Akademik', 'Tidak Mengerjakan Tugas / PR Akademik', 'Sedang', -0.100),
				('kmi-cat-9', 'PELANGGARAN', 'Ketertiban Kelas', 'Gaduh dan Mengganggu Konsentrasi Kelas', 'Sedang', -0.100),
				('kmi-cat-10', 'PELANGGARAN', 'Seragam Sekolah', 'Tidak Menggunakan Atribut Seragam Sesuai Ketentuan KBM', 'Sedang', -0.100),
				('kmi-cat-11', 'PELANGGARAN', 'Kehadiran KBM', 'Membolos Pada Jam Pelajaran Berlangsung', 'Berat', -0.250),
				('kmi-cat-12', 'PELANGGARAN', 'Integritas Akademik', 'Menyontek / Ketidakjujuran Akademik Saat Evaluasi', 'Berat', -0.250),
				('kmi-cat-13', 'PELANGGARAN', 'Adab Kepada Guru', 'Membantah / Bersikap Tidak Sopan Kepada Guru Saat KBM', 'Berat', -0.250)
			ON CONFLICT (id) DO NOTHING
		`)
	}
}
