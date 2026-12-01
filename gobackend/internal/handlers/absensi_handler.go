package handlers

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strconv"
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
	return utils.ClampScore(v, maxScore)
}

func clampAbsensiScore(v float64) float64 {
	return utils.ClampScore(v, 100)
}

func absensiStatusFlags(status string) (int, int) {
	return utils.AbsensiStatusFlags(status)
}

func loadAbsensiScoreByStatus(ctx context.Context, tx pgx.Tx, status string) float64 {
	sm := utils.LoadGeneralSettings(ctx, tx)
	return utils.AbsensiScoreFromSettings(sm, status)
}

func applySantriAbsensiDeltaInTx(ctx context.Context, tx pgx.Tx, santriID string, scoreDelta float64, hadirDelta int, alpaDelta int) error {
	var curScore, baseScore float64
	if err := tx.QueryRow(ctx, "SELECT current_score, base_score FROM santri WHERE id = $1 FOR UPDATE", santriID).Scan(&curScore, &baseScore); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil
		}
		return err
	}
	sm := loadSettingsMap(ctx, tx)
	maxScore := maxScoreFromMap(sm)
	newScore := clampScoreWithMax(curScore+scoreDelta, maxScore)
	newStatus := computeSantriStatus(sm, newScore, baseScore)
	_, err := tx.Exec(ctx, `
		UPDATE santri SET
			current_score = $1,
			total_hadir = GREATEST(0, COALESCE(total_hadir, 0) + $2),
			total_alpa = GREATEST(0, COALESCE(total_alpa, 0) + $3),
			status = $4,
			updated_at = NOW()
		WHERE id = $5
	`, newScore, hadirDelta, alpaDelta, newStatus, santriID)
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
	month := c.Query("month")
	class := c.Query("class")
	waktu := c.Query("waktuSholat")
	guruID := c.Query("guruId")
	limit, _ := strconv.Atoi(c.Query("limit", "5000"))
	if limit <= 0 || limit > 50000 {
		limit = 5000
	}
	offset, _ := strconv.Atoi(c.Query("offset", "0"))
	if offset < 0 {
		offset = 0
	}

	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()

	where := " WHERE 1=1"
	var args []interface{}

	if date != "" {
		args = append(args, date)
		where += fmt.Sprintf(" AND date = $%d", len(args))
	}
	if month != "" {
		args = append(args, month+"%")
		where += fmt.Sprintf(" AND date LIKE $%d", len(args))
	}
	if class != "" && class != "ALL" {
		args = append(args, class)
		where += fmt.Sprintf(" AND santri_class = $%d", len(args))
	}
	if waktu != "" && waktu != "ALL" {
		args = append(args, waktu)
		where += fmt.Sprintf(" AND waktu_sholat = $%d", len(args))
	}
	if guruID != "" {
		args = append(args, guruID)
		where += fmt.Sprintf(" AND guru_id = $%d", len(args))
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
		where += fmt.Sprintf(" AND (santri_id = $%d OR santri_id IN (SELECT id FROM santri WHERE id = $%d OR LOWER(nis) = LOWER($%d)))", sIdx, sIdx, uIdx)
	}

	var total int
	_ = pool.QueryRow(ctx, "SELECT COUNT(*)::int FROM absensi"+where, args...).Scan(&total)

	args = append(args, limit, offset)
	sql := `
		SELECT 
			id, santri_id, santri_name, santri_class, gender, guru_id,
			guru_name, COALESCE(waktu_sholat, 'Subuh'), date, status, score_impact,
			notes, COALESCE(proof_url, ''), to_char(created_at AT TIME ZONE 'Asia/Jakarta', 'HH24:MI WIB')
		FROM absensi
	` + where + fmt.Sprintf(" ORDER BY created_at DESC LIMIT $%d OFFSET $%d", len(args)-1, len(args))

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
			&a.ScoreImpact, &a.Notes, &a.ProofURL, &a.CreatedAt,
		); err == nil {
			list = append(list, a)
		}
	}

	return c.JSON(fiber.Map{
		"success": true,
		"absensi": list,
		"total":   total,
		"limit":   limit,
		"offset":  offset,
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
		sm := loadSettingsMap(ctx, tx)
		maxScore := maxScoreFromMap(sm)
		bonusHadir := settingFloatAny(sm, []string{"absenHadirScore", "bonusHadir"}, 0.05)
		penaltyAlpa := settingFloatAny(sm, []string{"absenAlpaScore", "penaltyAlpa"}, -0.05)
		syncGuruID := payload.GuruID
		syncGuruName := payload.GuruName

		for _, rec := range payload.Records {
			if syncGuruID == "" && rec.GuruID != "" {
				syncGuruID = rec.GuruID
			}
			if syncGuruName == "" && rec.GuruName != "" {
				syncGuruName = rec.GuruName
			}
			var santriName, dbClass, dbGender string
			var curScore, baseScore float64
			errSantri := tx.QueryRow(ctx, "SELECT name, class, gender, current_score, base_score FROM santri WHERE id = $1 FOR UPDATE", rec.SantriID).Scan(&santriName, &dbClass, &dbGender, &curScore, &baseScore)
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

			impact := rec.ScoreImpact
			if impact == 0 {
				trimmedStatus := strings.TrimSpace(rec.Status)
				if strings.EqualFold(trimmedStatus, "Hadir") {
					impact = bonusHadir
				} else if strings.EqualFold(trimmedStatus, "Alpa") {
					impact = penaltyAlpa
				}
			}

			var existingID, existingStatus string
			var existingImpact float64
			errExist := tx.QueryRow(ctx, `
				SELECT id, status, COALESCE(score_impact, 0)
				FROM absensi
				WHERE santri_id = $1 AND date = $2 AND waktu_sholat = $3
				ORDER BY created_at DESC LIMIT 1 FOR UPDATE
			`, rec.SantriID, tgl, waktu).Scan(&existingID, &existingStatus, &existingImpact)

			scoreDelta := impact
			newHadir, newAlpa := absensiStatusFlags(rec.Status)
			hadirDelta, alpaDelta := newHadir, newAlpa

			if errExist == nil && existingID != "" {
				oldHadir, oldAlpa := absensiStatusFlags(existingStatus)
				scoreDelta = impact - existingImpact
				hadirDelta = newHadir - oldHadir
				alpaDelta = newAlpa - oldAlpa
			}

			id := existingID
			if id == "" {
				id = fmt.Sprintf("abs-%d-%s", time.Now().UnixNano(), rec.SantriID)
			}
			proofURL := strings.TrimSpace(payload.ProofURL)
			if proofURL == "" {
				proofURL = strings.TrimSpace(rec.ProofURL)
			}

			_, opErr := tx.Exec(ctx, `
				INSERT INTO absensi (
					id, santri_id, santri_name, santri_class, gender,
					guru_id, guru_name, waktu_sholat, date, status,
					score_impact, notes, proof_url, created_at
				) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,NOW())
				ON CONFLICT (santri_id, date, waktu_sholat) DO UPDATE SET
					santri_name = EXCLUDED.santri_name,
					santri_class = EXCLUDED.santri_class,
					gender = EXCLUDED.gender,
					guru_id = EXCLUDED.guru_id,
					guru_name = EXCLUDED.guru_name,
					status = EXCLUDED.status,
					score_impact = EXCLUDED.score_impact,
					notes = EXCLUDED.notes,
					proof_url = COALESCE(NULLIF(EXCLUDED.proof_url, ''), absensi.proof_url)
			`, id, rec.SantriID, santriName, sClass, sGender,
				gID, gName, waktu, tgl,
				rec.Status, impact, rec.Notes, proofURL)

			if opErr == nil {
				savedCount++
				if errSantri == nil {
					newScore := clampScoreWithMax(curScore+scoreDelta, maxScore)
					newStatus := computeSantriStatus(sm, newScore, baseScore)
					_, _ = tx.Exec(ctx, `
						UPDATE santri SET
							current_score = $1,
							total_hadir = GREATEST(0, COALESCE(total_hadir, 0) + $2),
							total_alpa = GREATEST(0, COALESCE(total_alpa, 0) + $3),
							status = $4,
							updated_at = NOW()
						WHERE id = $5
					`, newScore, hadirDelta, alpaDelta, newStatus, rec.SantriID)
				}
			}
		}

		if savedCount > 0 {
			utils.SyncGuruMonitoring(ctx, tx, syncGuruID, syncGuruName)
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
			ID          string  `json:"id"`
			Status      string  `json:"status"`
			Notes       *string `json:"notes"`
			ProofURL    *string `json:"proofUrl"`
			Date        string  `json:"date"`
			WaktuSholat string  `json:"waktuSholat"`
			Gender      string  `json:"gender"`
		}
		if err := c.BodyParser(&req); err != nil {
			return utils.SendError(c, fiber.StatusBadRequest, "Payload pembaruan absensi tidak valid")
		}

		if req.ID == "" {
			if req.Date == "" || req.WaktuSholat == "" || req.ProofURL == nil {
				return utils.SendError(c, fiber.StatusBadRequest, "ID absensi dibutuhkan")
			}
			pool := database.GetPool()
			if pool == nil {
				return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
			}
			ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
			defer cancel()
			_, err := pool.Exec(ctx, `
				UPDATE absensi SET proof_url = $1
				WHERE date = $2 AND waktu_sholat = $3 AND ($4 = '' OR gender = $4)
			`, strings.TrimSpace(*req.ProofURL), req.Date, req.WaktuSholat, req.Gender)
			if err != nil {
				return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
			}
			return utils.SendSuccess(c, fiber.Map{"proofUrl": strings.TrimSpace(*req.ProofURL)}, "Foto bukti sesi absensi disimpan")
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
				notes = COALESCE($3, notes),
				proof_url = COALESCE(NULLIF($4, ''), proof_url)
			WHERE id = $5
		`, req.Status, newImpact, req.Notes, func() string {
			if req.ProofURL != nil {
				return strings.TrimSpace(*req.ProofURL)
			}
			return ""
		}(), req.ID)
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
