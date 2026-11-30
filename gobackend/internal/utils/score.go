package utils

import (
	"context"
	"encoding/json"
	"math"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

type DBQuerier interface {
	Exec(ctx context.Context, sql string, arguments ...any) (pgconn.CommandTag, error)
	QueryRow(ctx context.Context, sql string, args ...any) pgx.Row
}

func ClampScore(v float64, maxScore float64) float64 {
	if maxScore <= 0 {
		maxScore = 100
	}
	if v < 0 {
		return 0
	}
	if v > maxScore {
		return maxScore
	}
	return math.Round(v*1000) / 1000
}

func AbsensiStatusFlags(status string) (int, int) {
	switch strings.ToLower(strings.TrimSpace(status)) {
	case "hadir":
		return 1, 0
	case "alpa":
		return 0, 1
	default:
		return 0, 0
	}
}

func LoadGeneralSettings(ctx context.Context, q DBQuerier) map[string]interface{} {
	var raw []byte
	if err := q.QueryRow(ctx, "SELECT value FROM app_settings WHERE key = 'general' LIMIT 1").Scan(&raw); err != nil {
		return nil
	}
	var sm map[string]interface{}
	if json.Unmarshal(raw, &sm) != nil {
		return nil
	}
	return sm
}

func MaxScoreFromSettings(sm map[string]interface{}) float64 {
	if sm != nil {
		if v, ok := sm["maxScore"].(float64); ok && v > 0 {
			return v
		}
	}
	return 100.0
}

func AbsensiScoreFromSettings(sm map[string]interface{}, status string) float64 {
	scores := map[string]float64{
		"hadir": 0.05,
		"izin":  0,
		"sakit": 0,
		"alpa":  -0.05,
	}
	if sm != nil {
		if v, ok := sm["absenHadirScore"].(float64); ok {
			scores["hadir"] = v
		}
		if v, ok := sm["absenIzinScore"].(float64); ok {
			scores["izin"] = v
		}
		if v, ok := sm["absenSakitScore"].(float64); ok {
			scores["sakit"] = v
		}
		if v, ok := sm["absenAlpaScore"].(float64); ok {
			scores["alpa"] = v
		}
	}
	return scores[strings.ToLower(strings.TrimSpace(status))]
}

func SyncGuruMonitoring(ctx context.Context, q DBQuerier, guruID string, guruName string) {
	gID := strings.TrimSpace(guruID)
	gName := strings.TrimSpace(guruName)
	if gID == "" && gName == "" {
		return
	}

	var resolvedID, resolvedName, gender, assignedClass string
	err := q.QueryRow(ctx, `
		SELECT id, name, COALESCE(gender, 'Putra'), COALESCE(assigned_class, '1A')
		FROM users
		WHERE id = $1 OR LOWER(name) = LOWER($2)
		LIMIT 1
	`, gID, gName).Scan(&resolvedID, &resolvedName, &gender, &assignedClass)
	if err != nil {
		if gID == "" || gID == "mcp-agent" {
			return
		}
		resolvedID = gID
		resolvedName = gName
		if resolvedName == "" {
			resolvedName = gID
		}
		gender = "Putra"
		assignedClass = "1A"
	}

	today := FormatWIBDate(NowWIB())
	var todayCount int
	_ = q.QueryRow(ctx, `
		SELECT
			(SELECT COUNT(*)::int FROM absensi WHERE date = $1 AND (guru_id = $2 OR LOWER(guru_name) = LOWER($3))) +
			(SELECT COUNT(*)::int FROM penilaian WHERE date_key = $1 AND (guru_id = $2 OR LOWER(guru_name) = LOWER($3)))
	`, today, resolvedID, resolvedName).Scan(&todayCount)
	if todayCount < 1 {
		todayCount = 1
	}

	nowLabel := "Hari ini, " + FormatWIBTime(NowWIB())
	tag, errUpd := q.Exec(ctx, `
		UPDATE guru_monitoring
		SET report_count_today = $1, status = 'Sudah Lapor', last_login = $2
		WHERE id = $3 OR id = $4 OR LOWER(name) = LOWER($5)
	`, todayCount, nowLabel, resolvedID, "guru-"+resolvedID, resolvedName)

	if errUpd != nil || tag.RowsAffected() == 0 {
		asrama := "Asrama Salman Al-Farisi"
		if gender == "Putri" {
			asrama = "Asrama Khadijah"
		}
		_, _ = q.Exec(ctx, `
			INSERT INTO guru_monitoring (id, name, asrama, last_login, report_count_today, status, gender, assigned_class)
			VALUES ($1, $2, $3, $4, $5, 'Sudah Lapor', $6, $7)
			ON CONFLICT (id) DO UPDATE SET
				report_count_today = EXCLUDED.report_count_today,
				status = 'Sudah Lapor',
				last_login = EXCLUDED.last_login
		`, resolvedID, resolvedName, asrama, nowLabel, todayCount, gender, assignedClass)
	}
}
