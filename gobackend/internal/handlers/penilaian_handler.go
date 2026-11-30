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

func GetPenilaian(c *fiber.Ctx) error {
	santriID := c.Query("santriId")
	guruID := c.Query("guruId")
	defaultLimit := "2000"
	if santriID != "" {
		defaultLimit = "5000"
	}
	limit, _ := strconv.Atoi(c.Query("limit", defaultLimit))
	if limit <= 0 || limit > 20000 {
		limit = 2000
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
	if santriID != "" {
		args = append(args, santriID)
		where += fmt.Sprintf(" AND santri_id = $%d", len(args))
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
		santriIDFromUser := strings.TrimPrefix(userID, "ortu-")
		args = append(args, santriIDFromUser, username)
		pIdx := len(args) - 1
		uIdx := len(args)
		where += fmt.Sprintf(" AND (santri_id = $%d OR santri_id IN (SELECT id FROM santri WHERE id = $%d OR LOWER(nis) = LOWER($%d)))", pIdx, pIdx, uIdx)
	}

	var total int
	_ = pool.QueryRow(ctx, "SELECT COUNT(*)::int FROM penilaian"+where, args...).Scan(&total)

	args = append(args, limit, offset)
	sql := `
		SELECT 
			id, santri_id, santri_name, santri_class, guru_id,
			guru_name, type, COALESCE(category, ''), unsur_name, indicator_text,
			tingkat, score, notes, proof_file_name, proof_file_size,
			COALESCE(proof_url, ''), COALESCE(incident_date, ''), COALESCE(incident_time, ''),
			COALESCE(location, ''), COALESCE(witness_name, ''), COALESCE(due_process_status, 'DISAHKAN'),
			to_char(created_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD HH24:MI:SS'), date_key,
			sanggahan_reason, to_char(sanggahan_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD HH24:MI:SS'),
			sanggahan_decision, sanggahan_decision_by, sanggahan_notes
		FROM penilaian
	` + where + fmt.Sprintf(" ORDER BY created_at DESC LIMIT $%d OFFSET $%d", len(args)-1, len(args))

	rows, err := pool.Query(ctx, sql, args...)
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}
	defer rows.Close()

	list := make([]models.PenilaianRecord, 0)
	for rows.Next() {
		var p models.PenilaianRecord
		if err := rows.Scan(
			&p.ID, &p.SantriID, &p.SantriName, &p.SantriClass, &p.GuruID,
			&p.GuruName, &p.Type, &p.CategoryName, &p.UnsurName, &p.IndicatorText,
			&p.Tingkat, &p.Score, &p.Notes, &p.ProofFileName, &p.ProofFileSize,
			&p.ProofURL, &p.IncidentDate, &p.IncidentTime,
			&p.Location, &p.WitnessName, &p.DueProcess,
			&p.CreatedAt, &p.DateKey, &p.SanggahanReason, &p.SanggahanAt,
			&p.SanggahanDecision, &p.SanggahanDecisionBy, &p.SanggahanNotes,
		); err == nil {
			p.SanggahanText = p.SanggahanReason
			p.SanggahanState = p.SanggahanDecision
			list = append(list, p)
		}
	}

	return c.JSON(fiber.Map{
		"success":   true,
		"penilaian": list,
		"total":     total,
		"limit":     limit,
		"offset":    offset,
	})
}

func loadMaxScoreInTx(ctx context.Context, tx pgx.Tx) float64 {
	return utils.MaxScoreFromSettings(utils.LoadGeneralSettings(ctx, tx))
}

func CreatePenilaian(h *hub.Hub) fiber.Handler {
	return func(c *fiber.Ctx) error {
		var p models.PenilaianRecord
		if err := c.BodyParser(&p); err != nil {
			return utils.SendError(c, fiber.StatusBadRequest, "Payload penilaian tidak valid")
		}

		pool := database.GetPool()
		if pool == nil {
			return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
		}

		ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()

		if p.ID == "" {
			p.ID = fmt.Sprintf("pen-%d", time.Now().UnixNano())
		}
		if p.DateKey == "" {
			p.DateKey = utils.NowWIB().Format("2006-01-02")
		}

		tx, err := pool.Begin(ctx)
		if err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, "Gagal memulai transaksi database")
		}
		defer tx.Rollback(ctx)

		var santriName, santriClass, gender string
		var currentScore float64
		err = tx.QueryRow(ctx, "SELECT name, class, gender, current_score FROM santri WHERE id = $1 FOR UPDATE", p.SantriID).
			Scan(&santriName, &santriClass, &gender, &currentScore)
		if err != nil {
			if errors.Is(err, pgx.ErrNoRows) {
				return utils.SendError(c, fiber.StatusNotFound, "Santri tidak ditemukan")
			}
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}
		p.SantriName = santriName
		p.SantriClass = santriClass
		p.Gender = gender

		maxScore := loadMaxScoreInTx(ctx, tx)
		newScore := clampScoreWithMax(currentScore+p.Score, maxScore)

		_, err = tx.Exec(ctx, `
			INSERT INTO penilaian (
				id, santri_id, santri_name, santri_class, santri_asrama,
				guru_id, guru_name, type, category, unsur_name,
				indicator_text, tingkat, score, notes, proof_file_name,
				proof_file_size, proof_url, incident_date, incident_time,
				location, witness_name, created_at, date_key
			) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,NOW(),$22)
		`, p.ID, p.SantriID, p.SantriName, p.SantriClass, "Asrama Kampus Mahato",
			p.GuruID, p.GuruName, p.Type, p.CategoryName, p.UnsurName,
			p.IndicatorText, p.Tingkat, p.Score, p.Notes, p.ProofFileName,
			p.ProofFileSize, p.ProofURL, p.IncidentDate, p.IncidentTime,
			p.Location, p.WitnessName, p.DateKey)

		if err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}

		if _, err := tx.Exec(ctx, "UPDATE santri SET current_score = $1 WHERE id = $2", newScore, p.SantriID); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}

		utils.SyncGuruMonitoring(ctx, tx, p.GuruID, p.GuruName)

		if err := tx.Commit(ctx); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, "Gagal menyimpan penilaian")
		}

		wsEvent := map[string]interface{}{
			"channel":     "penilaian:sikap",
			"action":      "create",
			"santriId":    p.SantriID,
			"santriName":  p.SantriName,
			"scoreImpact": p.Score,
			"newScore":    newScore,
			"type":        p.Type,
			"timestamp":   time.Now().Format(time.RFC3339),
		}
		if eventBytes, err := json.Marshal(wsEvent); err == nil {
			h.BroadcastMessage(eventBytes)
		}

		p.CreatedAt = utils.FormatWIBDateTime(utils.NowWIB())
		return utils.SendSuccess(c, p, "Penilaian berhasil dicatat")
	}
}

func deletePenilaianInTx(ctx context.Context, tx pgx.Tx, id string) error {
	var santriID, dueStatus string
	var score float64
	err := tx.QueryRow(ctx, `
		SELECT santri_id, score, COALESCE(due_process_status, 'DISAHKAN')
		FROM penilaian WHERE id = $1 FOR UPDATE
	`, id).Scan(&santriID, &score, &dueStatus)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil
		}
		return err
	}
	if dueStatus != "DIBATALKAN" && score != 0 {
		if _, err := tx.Exec(ctx, "UPDATE santri SET current_score = LEAST(100, GREATEST(0, current_score - $1)) WHERE id = $2", score, santriID); err != nil {
			return err
		}
	}
	_, err = tx.Exec(ctx, "DELETE FROM penilaian WHERE id = $1", id)
	return err
}

func DeletePenilaian(c *fiber.Ctx) error {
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
				if err := deletePenilaianInTx(ctx, tx, trimmed); err != nil {
					return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
				}
			}
		}
		if err := tx.Commit(ctx); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, "Gagal menghapus penilaian terpilih")
		}
		return utils.SendSuccess(c, nil, "Penilaian terpilih berhasil dihapus")
	}

	if id == "" {
		return utils.SendError(c, fiber.StatusBadRequest, "ID penilaian dibutuhkan")
	}

	tx, err := pool.Begin(ctx)
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, "Gagal memulai transaksi")
	}
	defer tx.Rollback(ctx)

	if err := deletePenilaianInTx(ctx, tx, id); err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}
	if err := tx.Commit(ctx); err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, "Gagal menghapus penilaian")
	}

	return utils.SendSuccess(c, nil, "Penilaian berhasil dihapus")
}

func UpdatePenilaian(h *hub.Hub) fiber.Handler {
	return func(c *fiber.Ctx) error {
		var req struct {
			ID        string `json:"id"`
			Action    string `json:"action"`
			Reason    string `json:"reason"`
			Decision  string `json:"decision"`
			StaffName string `json:"staffName"`
			Notes     string `json:"notes"`
		}
		if err := c.BodyParser(&req); err != nil || req.ID == "" {
			return utils.SendError(c, fiber.StatusBadRequest, "ID penilaian dibutuhkan")
		}

		pool := database.GetPool()
		if pool == nil {
			return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
		}

		ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()

		role, _ := c.Locals("role").(models.Role)

		if req.Action == "sanggah" {
			if strings.TrimSpace(req.Reason) == "" {
				return utils.SendError(c, fiber.StatusBadRequest, "Alasan sanggahan wajib diisi")
			}

			var santriID, dueStatus, sanggahanDecision string
			var createdAt time.Time
			err := pool.QueryRow(ctx, `
				SELECT santri_id, COALESCE(due_process_status, 'DISAHKAN'), COALESCE(sanggahan_decision, ''), created_at
				FROM penilaian WHERE id = $1
			`, req.ID).Scan(&santriID, &dueStatus, &sanggahanDecision, &createdAt)
			if err != nil {
				return utils.SendError(c, fiber.StatusNotFound, "Penilaian tidak ditemukan")
			}

			if role == models.RoleOrtu {
				userID, _ := c.Locals("user_id").(string)
				username, _ := c.Locals("username").(string)
				if !ortuOwnsSantri(ctx, userID, username, santriID) {
					return utils.SendError(c, fiber.StatusForbidden, "Akses ditolak: Catatan bukan milik santri Anda")
				}
			}

			if dueStatus == "DIBATALKAN" || dueStatus == "SANGGAHAN" || sanggahanDecision != "" {
				return utils.SendError(c, fiber.StatusBadRequest, "Catatan ini sudah pernah disanggah atau diputuskan")
			}

			limitHours := 24.0
			var rawSettings []byte
			if errSet := pool.QueryRow(ctx, "SELECT value FROM app_settings WHERE key = 'general' LIMIT 1").Scan(&rawSettings); errSet == nil {
				var sm map[string]interface{}
				if json.Unmarshal(rawSettings, &sm) == nil {
					if v, ok := sm["sanggahanTimeLimitHours"].(float64); ok && v > 0 {
						limitHours = v
					}
				}
			}
			if time.Since(createdAt) > time.Duration(limitHours*float64(time.Hour)) {
				return utils.SendError(c, fiber.StatusForbidden, fmt.Sprintf("Batas waktu sanggahan %.0f jam telah berakhir", limitHours))
			}

			res, err := pool.Exec(ctx, `
				UPDATE penilaian SET
					due_process_status = 'SANGGAHAN',
					sanggahan_reason = $1,
					sanggahan_at = NOW()
				WHERE id = $2
			`, strings.TrimSpace(req.Reason), req.ID)
			if err != nil {
				return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
			}
			if res.RowsAffected() == 0 {
				return utils.SendError(c, fiber.StatusNotFound, "Penilaian tidak ditemukan")
			}
			if h != nil {
				if eventBytes, err := json.Marshal(fiber.Map{"channel": "penilaian:sikap", "action": "sanggah", "id": req.ID, "timestamp": time.Now().Format(time.RFC3339)}); err == nil {
					h.BroadcastMessage(eventBytes)
				}
			}
			return utils.SendSuccess(c, nil, "Sanggahan berhasil diajukan")
		}

		if req.Action == "resolve_sanggahan" {
			if role != models.RoleSuperAdmin && role != models.RolePengasuhan {
				return utils.SendError(c, fiber.StatusForbidden, "Akses ditolak: Hanya pengasuhan atau admin yang dapat memproses sanggahan")
			}

			tx, err := pool.Begin(ctx)
			if err != nil {
				return utils.SendError(c, fiber.StatusInternalServerError, "Gagal memulai transaksi")
			}
			defer tx.Rollback(ctx)

			var santriID, curDueStatus, curDecision string
			var score float64
			err = tx.QueryRow(ctx, `
				SELECT santri_id, score, COALESCE(due_process_status, 'DISAHKAN'), COALESCE(sanggahan_decision, '')
				FROM penilaian WHERE id = $1 FOR UPDATE
			`, req.ID).Scan(&santriID, &score, &curDueStatus, &curDecision)
			if err != nil {
				return utils.SendError(c, fiber.StatusNotFound, "Penilaian tidak ditemukan")
			}
			if curDueStatus == "DIBATALKAN" || curDecision != "" {
				return utils.SendError(c, fiber.StatusBadRequest, "Sanggahan pada catatan ini sudah pernah diputuskan")
			}

			dueStatus := "DISAHKAN"
			if strings.EqualFold(req.Decision, "TERIMA") {
				dueStatus = "DIBATALKAN"
				if _, err := tx.Exec(ctx, "UPDATE santri SET current_score = LEAST(100, GREATEST(0, current_score - $1)) WHERE id = $2", score, santriID); err != nil {
					return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
				}
			}

			_, err = tx.Exec(ctx, `
				UPDATE penilaian SET
					due_process_status = $1,
					sanggahan_decision = $2,
					sanggahan_decision_by = $3,
					sanggahan_notes = $4
				WHERE id = $5
			`, dueStatus, req.Decision, req.StaffName, req.Notes, req.ID)
			if err != nil {
				return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
			}
			if err := tx.Commit(ctx); err != nil {
				return utils.SendError(c, fiber.StatusInternalServerError, "Gagal memproses sanggahan")
			}
			if h != nil {
				if eventBytes, err := json.Marshal(fiber.Map{"channel": "penilaian:sikap", "action": "resolve_sanggahan", "id": req.ID, "decision": req.Decision, "timestamp": time.Now().Format(time.RFC3339)}); err == nil {
					h.BroadcastMessage(eventBytes)
				}
			}
			return utils.SendSuccess(c, nil, "Sanggahan berhasil diproses")
		}

		return utils.SendError(c, fiber.StatusBadRequest, "Aksi pembaruan penilaian tidak valid")
	}
}
