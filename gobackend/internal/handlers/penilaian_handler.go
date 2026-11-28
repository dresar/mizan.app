package handlers

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"
	"time"

	"github.com/gofiber/fiber/v2"

	"gobackend/internal/database"
	"gobackend/internal/hub"
	"gobackend/internal/models"
	"gobackend/internal/utils"
)

func GetPenilaian(c *fiber.Ctx) error {
	santriID := c.Query("santriId")

	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	sql := `
		SELECT 
			id, santri_id, santri_name, santri_class, guru_id,
			guru_name, type, COALESCE(category, ''), unsur_name, indicator_text,
			tingkat, score, notes, proof_file_name, proof_file_size,
			COALESCE(proof_url, ''), COALESCE(incident_date, ''), COALESCE(incident_time, ''),
			COALESCE(location, ''), COALESCE(witness_name, ''), COALESCE(due_process_status, 'DISAHKAN'),
			to_char(created_at, 'YYYY-MM-DD HH24:MI:SS'), date_key,
			sanggahan_reason, to_char(sanggahan_at, 'YYYY-MM-DD HH24:MI:SS'), sanggahan_decision
		FROM penilaian
		WHERE 1=1
	`
	var args []interface{}
	if santriID != "" {
		args = append(args, santriID)
		sql += fmt.Sprintf(" AND santri_id = $%d", len(args))
	}

	roleVal := c.Locals("role")
	role, _ := roleVal.(models.Role)
	if role == models.RoleOrtu {
		userIDVal := c.Locals("user_id")
		userID, _ := userIDVal.(string)
		santriIDFromUser := strings.TrimPrefix(userID, "ortu-")
		args = append(args, santriIDFromUser)
		sql += fmt.Sprintf(" AND (santri_id = $%d OR santri_id IN (SELECT id FROM santri WHERE id = $%d))", len(args), len(args))
	}
	sql += " ORDER BY created_at DESC LIMIT 300"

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
			&p.CreatedAt, &p.DateKey, &p.SanggahanText, &p.SanggahanAt, &p.SanggahanState,
		); err == nil {
			list = append(list, p)
		}
	}

	return c.JSON(fiber.Map{
		"success":   true,
		"penilaian": list,
	})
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

		var santriName, santriClass, gender string
		var currentScore float64
		err := pool.QueryRow(ctx, "SELECT name, class, gender, current_score FROM santri WHERE id = $1", p.SantriID).
			Scan(&santriName, &santriClass, &gender, &currentScore)
		if err == nil {
			p.SantriName = santriName
			p.SantriClass = santriClass
			p.Gender = gender
		}

		newScore := currentScore + p.Score
		if newScore < 0 {
			newScore = 0
		} else if newScore > 100 {
			newScore = 100
		}

		_, err = pool.Exec(ctx, `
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

		_, _ = pool.Exec(ctx, "UPDATE santri SET current_score = $1 WHERE id = $2", newScore, p.SantriID)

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
		ids := strings.Split(idsStr, ",")
		for _, singleID := range ids {
			trimmed := strings.TrimSpace(singleID)
			if trimmed != "" {
				_, _ = pool.Exec(ctx, "DELETE FROM penilaian WHERE id = $1", trimmed)
			}
		}
		return utils.SendSuccess(c, nil, "Penilaian terpilih berhasil dihapus")
	}

	if id == "" {
		return utils.SendError(c, fiber.StatusBadRequest, "ID penilaian dibutuhkan")
	}

	_, err := pool.Exec(ctx, "DELETE FROM penilaian WHERE id = $1", id)
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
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

		if req.Action == "sanggah" {
			res, err := pool.Exec(ctx, `
				UPDATE penilaian SET
					due_process_status = 'SANGGAHAN',
					sanggahan_reason = $1,
					sanggahan_at = NOW()
				WHERE id = $2
			`, req.Reason, req.ID)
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
			role, _ := c.Locals("role").(models.Role)
			if role != models.RoleSuperAdmin && role != models.RolePengasuhan {
				return utils.SendError(c, fiber.StatusForbidden, "Akses ditolak: Hanya pengasuhan atau admin yang dapat memproses sanggahan")
			}

			var santriID string
			var score float64
			err := pool.QueryRow(ctx, "SELECT santri_id, score FROM penilaian WHERE id = $1", req.ID).Scan(&santriID, &score)
			if err != nil {
				return utils.SendError(c, fiber.StatusNotFound, "Penilaian tidak ditemukan")
			}

			dueStatus := "DISAHKAN"
			if strings.EqualFold(req.Decision, "TERIMA") {
				dueStatus = "DIBATALKAN"
				_, _ = pool.Exec(ctx, "UPDATE santri SET current_score = LEAST(100, GREATEST(0, current_score - $1)) WHERE id = $2", score, santriID)
			}

			_, err = pool.Exec(ctx, `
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
