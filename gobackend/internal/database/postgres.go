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
	seedKmiDefaults(migCtx, pool)
	return nil
}

func seedKmiDefaults(ctx context.Context, pool *pgxpool.Pool) {
	_, _ = pool.Exec(ctx, `
		INSERT INTO users (id, username, password, name, role, role_title, avatar_initials, gender, assigned_class, is_active)
		VALUES
			('user-kmi-putra', 'kmi_putra', 'RDS123', 'Ust. Bagian KMI Putra', 'KMI', 'Bagian Kurikulum KMI Putra', 'KP', 'Putra', '', true),
			('user-kmi-putri', 'kmi_putri', 'RDS123', 'Usth. Bagian KMI Putri', 'KMI', 'Bagian Kurikulum KMI Putri', 'KI', 'Putri', '', true)
		ON CONFLICT DO NOTHING
	`)

	var catCount int
	if err := pool.QueryRow(ctx, `SELECT COUNT(*) FROM kmi_categories`).Scan(&catCount); err == nil && catCount == 0 {
		_, _ = pool.Exec(ctx, `
			INSERT INTO kmi_categories (id, type, category, indicator_text, tingkat, default_score)
			VALUES
				('kmi-cat-1', 'PRESTASI', 'Prestasi Akademik', 'Juara 1-3 Peringkat Kelas KMI', 'Berat', 0.250),
				('kmi-cat-2', 'PRESTASI', 'Tahfidz & Bahasa', 'Khatam Target Hafalan / Mufradat Mingguan', 'Sedang', 0.100),
				('kmi-cat-3', 'PRESTASI', 'Aktivitas Kelas', 'Aktif Mutholaah & Bertanya di Kelas', 'Ringan', 0.050),
				('kmi-cat-4', 'PRESTASI', 'Karya & Lomba', 'Juara Lomba Akademik / Pidato Bahasa', 'Berat', 0.250),
				('kmi-cat-5', 'PELANGGARAN', 'Disiplin Kelas', 'Terlambat Masuk Kelas Tanpa Keterangan', 'Ringan', -0.050),
				('kmi-cat-6', 'PELANGGARAN', 'Tugas & Belajar', 'Tidak Mengerjakan PR / Mutholaah', 'Ringan', -0.050),
				('kmi-cat-7', 'PELANGGARAN', 'Bahasa & Adab', 'Berbicara Bahasa Daerah Saat Jam Sekolah', 'Sedang', -0.100),
				('kmi-cat-8', 'PELANGGARAN', 'Disiplin Sekolah', 'Meninggalkan Kelas Tanpa Izin Guru / KMI', 'Sedang', -0.100),
				('kmi-cat-9', 'PELANGGARAN', 'Integritas Ujian', 'Menyontek / Pelanggaran Tata Tertib Ujian KMI', 'Berat', -0.250),
				('kmi-cat-10', 'PELANGGARAN', 'Seragam & Buku', 'Tidak Membawa Kitab Pelajaran / Seragam Tidak Lengkap', 'Ringan', -0.050)
			ON CONFLICT (id) DO NOTHING
		`)
	}
}
