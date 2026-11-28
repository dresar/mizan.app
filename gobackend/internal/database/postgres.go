package database

import (
	"context"
	_ "embed"
	"fmt"
	"sync"
	"time"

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

func ensureTables(ctx context.Context, pool *pgxpool.Pool) error {
	if schemaSQL != "" {
		_, _ = pool.Exec(ctx, schemaSQL)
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
		`ALTER TABLE classes ADD COLUMN IF NOT EXISTS pendamping_wali VARCHAR(128) DEFAULT '';`,
		`ALTER TABLE classes ADD COLUMN IF NOT EXISTS pendamping_id VARCHAR(64) DEFAULT '';`,
		`ALTER TABLE classes ADD COLUMN IF NOT EXISTS asisten_wali JSONB DEFAULT '[]'::jsonb;`,
		`ALTER TABLE users ADD COLUMN IF NOT EXISTS santri_id VARCHAR(64) DEFAULT '';`,
		`ALTER TABLE users ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();`,
		`ALTER TABLE santri ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();`,
		`ALTER TABLE santri ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();`,
		`ALTER TABLE santri ADD COLUMN IF NOT EXISTS avatar_url TEXT DEFAULT '';`,
		`ALTER TABLE penilaian ADD COLUMN IF NOT EXISTS proof_url TEXT DEFAULT '';`,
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

	for _, q := range queries {
		_, _ = pool.Exec(ctx, q)
	}
	return nil
}
