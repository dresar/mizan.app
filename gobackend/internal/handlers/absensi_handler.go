package handlers

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"strings"
	"time"

	"github.com/gofiber/fiber/v2"
	"github.com/jackc/pgx/v5"

	"gobackend/internal/database"
	"gobackend/internal/hub"
	"gobackend/internal/models"
	"gobackend/internal/utils"
)

func clampScoreWithMax(v float64, maxScore float64) float64 {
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

func clampAbsensiScore(v float64) float64 {
	return clampScoreWithMax(v, 100)
}

func absensiStatusFlags(status string) (int, int) {
	switch status {
	case "Hadir":
		return 1, 0
	case "Alpa":
		return 0, 1
	default:
		return 0, 0
	}
}

func loadAbsensiScoreByStatus(ctx context.Context, tx pgx.Tx, status string) float64 {
	scores := map[string]float64{
		"Hadir": 0.05,
		"Izin":  0,
		"Sakit": 0,
		"Alpa":  -0.05,
	}
	var rawSettings []byte
	if err := tx.QueryRow(ctx, "SELECT value FROM app_settings WHERE key = 'general' LIMIT 1").Scan(&rawSettings); err == nil {
		var sm map[string]interface{}
		if json.Unmarshal(rawSettings, &sm) == nil {
			if v, ok := sm["absenHadirScore"].(float64); ok {
				scores["Hadir"] = v
			}
			if v, ok := sm["absenIzinScore"].(float64); ok {
				scores["Izin"] = v
			}
			if v, ok := sm["absenSakitScore"].(float64); ok {
				scores["Sakit"] = v
			}
			if v, ok := sm["absenAlpaScore"].(float64); ok {
				scores["Alpa"] = v
			}
		}
	}
	return scores[status]
}

func applySantriAbsensiDeltaInTx(ctx context.Context, tx pgx.Tx, santriID string, scoreDelta float64, hadirDelta int, alpaDelta int) error {
	var curScore float64
	if err := tx.QueryRow(ctx, "SELECT current_score FROM santri WHERE id = $1 FOR UPDATE", santriID).Scan(&curScore); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil
		}
		return err
	}
	newScore := clampAbsensiScore(curScore + scoreDelta)
	_, err := tx.Exec(ctx, `
		UPDATE santri SET
			current_score = $1,
			total_hadir = GREATEST(0, COALESCE(total_hadir, 0) + $2),
			total_alpa = GREATEST(0, COALESCE(total_alpa, 0) + $3)
		WHERE id = $4
	`, newScore, hadirDelta, alpaDelta, santriID)
	return err
}

func deleteAbsensiInTx(ctx context.Context, tx pgx.Tx, id string) error {
	var santriID, status string
	var impact float64
	err := tx.QueryRow(ctx, "SELECT santri_id, status, COALESCE(score_impact, 0) FROM absensi WHERE id = $1 FOR UPDATE", id).
		Scan(&santriID, &status, &impact)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil
		}
		return err
	}
	hadirFlag, alpaFlag := absensiStatusFlags(status)
	if err := applySantriAbsensiDeltaInTx(ctx, tx, santriID, -impact, -hadirFlag, -alpaFlag); err != nil {
		return err
	}
	_, err = tx.Exec(ctx, "DELETE FROM absensi WHERE id = $1", id)
	return err
}

func GetAbsensi(c *fiber.Ctx) error {
	date := c.Query("date")
	class := c.Query("class")
	waktu := c.Query("waktuSholat")

	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	sql := `
		SELECT 
			id, santri_id, santri_name, santri_class, gender, guru_id,
			guru_name, COALESCE(waktu_sholat, 'Subuh'), date, status, score_impact,
			notes, to_char(created_at AT TIME ZONE 'Asia/Jakarta', 'HH24:MI WIB')
		FROM absensi
		WHERE 1=1
	`
	var args []interface{}

	if date != "" {
		args = append(args, date)
		sql += fmt.Sprintf(" AND date = $%d", len(args))
	}
	if class != "" && class != "ALL" {
		args = append(args, class)
		sql += fmt.Sprintf(" AND santri_class = $%d", len(args))
	}
	if waktu != "" && waktu != "ALL" {
		args = append(args, waktu)
		sql += fmt.Sprintf(" AND waktu_sholat = $%d", len(args))
	}

	roleVal := c.Locals("role")
	role, _ := roleVal.(models.Role)
	if role == models.RoleOrtu {
		userIDVal := c.Locals("user_id")
		userID, _ := userIDVal.(string)
		username, _ := c.Locals("username").(string)
		santriID := strings.TrimPrefix(userID, "ortu-")
		args = append(args, santriID, username)
		sIdx := len(args) - 1
		uIdx := len(args)
		sql += fmt.Sprintf(" AND (santri_id = $%d OR santri_id IN (SELECT id FROM santri WHERE id = $%d OR LOWER(nis) = LOWER($%d)))", sIdx, sIdx, uIdx)
	}

	sql += " ORDER BY created_at DESC LIMIT 2000"

	rows, err := pool.Query(ctx, sql, args...)
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}
	defer rows.Close()

	list := make([]models.AbsensiRecord, 0)
	for rows.Next() {
		var a models.AbsensiRecord
		if err := rows.Scan(
			&a.ID, &a.SantriID, &a.SantriName, &a.SantriClass, &a.Gender,
			&a.GuruID, &a.GuruName, &a.WaktuSholat, &a.Date, &a.Status,
			&a.ScoreImpact, &a.Notes, &a.CreatedAt,
		); err == nil {
			list = append(list, a)
		}
	}

	return c.JSON(fiber.Map{
		"success": true,
		"absensi": list,
	})
}

func CreateAbsensi(h *hub.Hub) fiber.Handler {
	return func(c *fiber.Ctx) error {
		pool := database.GetPool()
		if pool == nil {
			return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
		}

		var payload models.BatchAbsensiPayload
		if err := c.BodyParser(&payload); err != nil {
			return utils.SendError(c, fiber.StatusBadRequest, "Payload absensi tidak valid")
		}

		if len(payload.Records) == 0 {
			return utils.SendError(c, fiber.StatusBadRequest, "Daftar santri absensi kosong")
		}

		ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
		defer cancel()

		tx, err := pool.Begin(ctx)
		if err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, "Gagal memulai transaksi database")
		}
		defer tx.Rollback(ctx)

		savedCount := 0
		nowStr := utils.NowWIB().Format("15:04 WIB")

		for _, rec := range payload.Records {
			var santriName, dbClass, dbGender string
			var curScore float64
			errSantri := tx.QueryRow(ctx, "SELECT name, class, gender, current_score FROM santri WHERE id = $1 FOR UPDATE", rec.SantriID).Scan(&santriName, &dbClass, &dbGender, &curScore)
			if santriName == "" {
				santriName = rec.SantriName
			}
			if santriName == "" {
				santriName = "Santri"
			}
			sClass := payload.Class
			if sClass == "" {
				sClass = rec.SantriClass
			}
			if sClass == "" {
				sClass = dbClass
			}
			sGender := payload.Gender
			if sGender == "" {
				sGender = rec.Gender
			}
			if sGender == "" {
				sGender = dbGender
			}
			gID := payload.GuruID
			if gID == "" {
				gID = rec.GuruID
			}
			gName := payload.GuruName
			if gName == "" {
				gName = rec.GuruName
			}
			waktu := payload.WaktuSholat
			if waktu == "" {
				waktu = rec.WaktuSholat
			}
			if waktu == "" {
				waktu = "Subuh"
			}
			tgl := payload.Date
			if tgl == "" {
				tgl = rec.Date
			}
			if tgl == "" {
				tgl = utils.NowWIB().Format("2006-01-02")
			}

			var existingID, existingStatus string
			var existingImpact float64
			errExist := tx.QueryRow(ctx, `
				SELECT id, status, COALESCE(score_impact, 0)
				FROM absensi
				WHERE santri_id = $1 AND date = $2 AND waktu_sholat = $3
				ORDER BY created_at DESC LIMIT 1 FOR UPDATE
			`, rec.SantriID, tgl, waktu).Scan(&existingID, &existingStatus, &existingImpact)

			var opErr error
			scoreDelta := rec.ScoreImpact
			newHadir, newAlpa := absensiStatusFlags(rec.Status)
			hadirDelta, alpaDelta := newHadir, newAlpa

			if errExist == nil && existingID != "" {
				oldHadir, oldAlpa := absensiStatusFlags(existingStatus)
				scoreDelta = rec.ScoreImpact - existingImpact
				hadirDelta = newHadir - oldHadir
				alpaDelta = newAlpa - oldAlpa
				_, opErr = tx.Exec(ctx, `
					UPDATE absensi SET
						guru_id = $1, guru_name = $2, status = $3, score_impact = $4, notes = $5
					WHERE id = $6
				`, gID, gName, rec.Status, rec.ScoreImpact, rec.Notes, existingID)
			} else {
				id := fmt.Sprintf("abs-%d-%s", time.Now().UnixNano(), rec.SantriID)
				_, opErr = tx.Exec(ctx, `
					INSERT INTO absensi (
						id, santri_id, santri_name, santri_class, gender,
						guru_id, guru_name, waktu_sholat, date, status,
						score_impact, notes, created_at
					) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,NOW())
					ON CONFLICT (id) DO NOTHING
				`, id, rec.SantriID, santriName, sClass, sGender,
					gID, gName, waktu, tgl,
					rec.Status, rec.ScoreImpact, rec.Notes)
			}

			if opErr == nil {
				savedCount++
				if errSantri == nil {
					newScore := clampAbsensiScore(curScore + scoreDelta)
					_, _ = tx.Exec(ctx, `
						UPDATE santri SET
							current_score = $1,
							total_hadir = GREATEST(0, COALESCE(total_hadir, 0) + $2),
							total_alpa = GREATEST(0, COALESCE(total_alpa, 0) + $3)
						WHERE id = $4
					`, newScore, hadirDelta, alpaDelta, rec.SantriID)
				}
			}
		}

		if err := tx.Commit(ctx); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, "Gagal menyimpan absensi")
		}

		wsEvent := map[string]interface{}{
			"channel":   "absensi:sholat",
			"action":    "batch_create",
			"count":     savedCount,
			"class":     payload.Class,
			"waktu":     payload.WaktuSholat,
			"date":      payload.Date,
			"time":      nowStr,
			"timestamp": time.Now().Format(time.RFC3339),
		}
		if eventBytes, err := json.Marshal(wsEvent); err == nil {
			h.BroadcastMessage(eventBytes)
		}

		return utils.SendSuccess(c, fiber.Map{"count": savedCount}, "Absensi berhasil disimpan")
	}
}

func UpdateAbsensi(h *hub.Hub) fiber.Handler {
	return func(c *fiber.Ctx) error {
		var req struct {
			ID     string  `json:"id"`
			Status string  `json:"status"`
			Notes  *string `json:"notes"`
		}
		if err := c.BodyParser(&req); err != nil || req.ID == "" {
			return utils.SendError(c, fiber.StatusBadRequest, "ID absensi dibutuhkan")
		}

		pool := database.GetPool()
		if pool == nil {
			return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
		}

		ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()

		tx, err := pool.Begin(ctx)
		if err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, "Gagal memulai transaksi")
		}
		defer tx.Rollback(ctx)

		var santriID, oldStatus string
		var oldImpact float64
		err = tx.QueryRow(ctx, "SELECT santri_id, status, COALESCE(score_impact, 0) FROM absensi WHERE id = $1 FOR UPDATE", req.ID).
			Scan(&santriID, &oldStatus, &oldImpact)
		if err != nil {
			if errors.Is(err, pgx.ErrNoRows) {
				return utils.SendError(c, fiber.StatusNotFound, "Catatan absensi tidak ditemukan")
			}
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}

		newImpact := loadAbsensiScoreByStatus(ctx, tx, req.Status)
		_, err = tx.Exec(ctx, `
			UPDATE absensi SET
				status = $1,
				score_impact = $2,
				notes = COALESCE($3, notes)
			WHERE id = $4
		`, req.Status, newImpact, req.Notes, req.ID)
		if err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}

		oldHadir, oldAlpa := absensiStatusFlags(oldStatus)
		newHadir, newAlpa := absensiStatusFlags(req.Status)
		if err := applySantriAbsensiDeltaInTx(ctx, tx, santriID, newImpact-oldImpact, newHadir-oldHadir, newAlpa-oldAlpa); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}

		if err := tx.Commit(ctx); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, "Gagal memperbarui absensi")
		}

		wsEvent := map[string]interface{}{
			"channel":   "absensi:sholat",
			"action":    "update",
			"id":        req.ID,
			"status":    req.Status,
			"timestamp": time.Now().Format(time.RFC3339),
		}
		if eventBytes, err := json.Marshal(wsEvent); err == nil {
			h.BroadcastMessage(eventBytes)
		}

		return utils.SendSuccess(c, nil, "Absensi berhasil diperbarui")
	}
}

func DeleteAbsensi(c *fiber.Ctx) error {
	id := c.Query("id")
	idsStr := c.Query("ids")

	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	if idsStr != "" {
		tx, err := pool.Begin(ctx)
		if err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, "Gagal memulai transaksi")
		}
		defer tx.Rollback(ctx)

		ids := strings.Split(idsStr, ",")
		for _, singleID := range ids {
			trimmed := strings.TrimSpace(singleID)
			if trimmed != "" {
				if err := deleteAbsensiInTx(ctx, tx, trimmed); err != nil {
					return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
				}
			}
		}
		if err := tx.Commit(ctx); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, "Gagal menghapus absensi terpilih")
		}
		return utils.SendSuccess(c, nil, "Catatan absensi terpilih berhasil dihapus")
	}

	if id == "" {
		return utils.SendError(c, fiber.StatusBadRequest, "ID absensi dibutuhkan")
	}

	tx, err := pool.Begin(ctx)
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, "Gagal memulai transaksi")
	}
	defer tx.Rollback(ctx)

	if err := deleteAbsensiInTx(ctx, tx, id); err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}
	if err := tx.Commit(ctx); err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, "Gagal menghapus catatan absensi")
	}

	return utils.SendSuccess(c, nil, "Catatan absensi berhasil dihapus")
}
