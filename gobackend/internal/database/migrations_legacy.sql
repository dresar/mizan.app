CREATE TABLE IF NOT EXISTS transaksi_keuangan (
    id VARCHAR(64) PRIMARY KEY,
    santri_id VARCHAR(64) NOT NULL,
    santri_name VARCHAR(128) NOT NULL,
    gender VARCHAR(16) NOT NULL,
    kategori VARCHAR(32) NOT NULL,
    jenis VARCHAR(16) NOT NULL,
    nominal NUMERIC(12,2) NOT NULL,
    saldo_terakhir NUMERIC(12,2) NOT NULL DEFAULT 0,
    deskripsi TEXT NOT NULL,
    metode_pembayaran VARCHAR(32) DEFAULT 'CASH',
    referensi_kode VARCHAR(64),
    petugas_id VARCHAR(64),
    petugas_nama VARCHAR(128),
    tanggal VARCHAR(32) NOT NULL,
    status VARCHAR(32) DEFAULT 'BERHASIL',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tagihan_spp (
    id VARCHAR(64) PRIMARY KEY,
    santri_id VARCHAR(64) NOT NULL,
    santri_name VARCHAR(128) NOT NULL,
    gender VARCHAR(16) NOT NULL,
    bulan VARCHAR(32) NOT NULL,
    tahun INTEGER NOT NULL,
    nominal NUMERIC(12,2) NOT NULL,
    status VARCHAR(32) DEFAULT 'BELUM_LUNAS',
    jatuh_tempo VARCHAR(32) NOT NULL,
    tgl_bayar VARCHAR(32),
    kuitansi_nomor VARCHAR(64),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64),
    user_name VARCHAR(128),
    user_role VARCHAR(32),
    action VARCHAR(64) NOT NULL,
    entity_type VARCHAR(64) NOT NULL,
    entity_id VARCHAR(64),
    details JSONB DEFAULT '{}'::jsonb,
    ip_address VARCHAR(64),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS system_backups (
    id VARCHAR(64) PRIMARY KEY,
    filename VARCHAR(255) NOT NULL,
    file_size BIGINT NOT NULL DEFAULT 0,
    backup_type VARCHAR(32) DEFAULT 'MANUAL',
    status VARCHAR(32) DEFAULT 'COMPLETED',
    created_by VARCHAR(128),
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_sessions (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL,
    token_hash VARCHAR(128) NOT NULL UNIQUE,
    user_agent TEXT,
    ip_address VARCHAR(64),
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE santri ADD COLUMN IF NOT EXISTS daily_pocket_limit NUMERIC(12,2) DEFAULT 25000;
ALTER TABLE santri ADD COLUMN IF NOT EXISTS pocket_balance NUMERIC(12,2) DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_transaksi_santri_id ON transaksi_keuangan (santri_id);
CREATE INDEX IF NOT EXISTS idx_transaksi_tanggal ON transaksi_keuangan (tanggal);
CREATE INDEX IF NOT EXISTS idx_tagihan_spp_santri_id ON tagihan_spp (santri_id);
CREATE INDEX IF NOT EXISTS idx_tagihan_spp_status ON tagihan_spp (status);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON audit_logs (user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs (action);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs (created_at);
CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON user_sessions (user_id);
CREATE INDEX IF NOT EXISTS idx_user_sessions_expires_at ON user_sessions (expires_at);
