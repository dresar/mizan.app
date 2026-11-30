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
		if _, err := pool.Exec(ctx, schemaSQL); err != nil {
			return err
		}
	}
	return nil
}
