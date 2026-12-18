package handlers

import (
	"context"
	"fmt"
	"math"
	"strings"
	"time"

	"github.com/gofiber/fiber/v2"

	"gobackend/internal/database"
	"gobackend/internal/hub"
	"gobackend/internal/models"
	"gobackend/internal/utils"
)

func resolveDefaultKmiScore(pType string, tingkat string, s models.KmiSettings) float64 {
	t := strings.ToLower(strings.TrimSpace(tingkat))
	if pType == "PRESTASI" {
		switch t {
		case "berat":
			return s.PrestasiBerat
		case "sedang":
			return s.PrestasiSedang
		default:
			return s.PrestasiRingan
		}
	}
	switch t {
	case "berat":
		return s.PelanggaranBerat
	case "sedang":
		return s.PelanggaranSedang
	default:
		return s.PelanggaranRingan
	}
}

func GetKmiPenilaian(c *fiber.Ctx) error {
	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	sql := `
		SELECT
			id, santri_id, santri_name, COALESCE(santri_class, ''), COALESCE(gender, 'Putra'),
			COALESCE(petugas_id, ''), COALESCE(petugas_name, ''), type, category,
			indicator_text, tingkat, score, date, COALESCE(jp_range, ''),
			COALESCE(location, ''), COALESCE(notes, ''), COALESCE(proof_url, ''),
			COALESCE(proof_file_name, ''),
			to_char(created_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD HH24:MI')
		FROM kmi_penilaian
		WHERE 1=1
	`
	var args []interface{}

	actorGender := ResolveKmiActorGender(ctx, pool, c)
	genderFilter := strings.TrimSpace(c.Query("gender"))
	if actorGender != "" {
		genderFilter = actorGender
	}
	if genderFilter != "" && genderFilter != "ALL" {
		args = append(args, genderFilter)
		sql += fmt.Sprintf(" AND gender = $%d", len(args))
	}
	if pType := strings.TrimSpace(c.Query("type")); pType != "" && pType != "ALL" {
		args = append(args, pType)
		sql += fmt.Sprintf(" AND type = $%d", len(args))
	}
	if sid := strings.TrimSpace(c.Query("santriId")); sid != "" {
		args = append(args, sid)
		sql += fmt.Sprintf(" AND santri_id = $%d", len(args))
	}
	if isOrtu, ortuSID, uname := ParseOrtuKmiFilter(c); isOrtu {
		args = append(args, ortuSID, uname)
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

	list := make([]models.KmiPenilaianRecord, 0)
	for rows.Next() {
		var r models.KmiPenilaianRecord
		if err := rows.Scan(
			&r.ID, &r.SantriID, &r.SantriName, &r.SantriClass, &r.Gender,
			&r.PetugasID, &r.PetugasName, &r.Type, &r.Category, &r.IndicatorText,
			&r.Tingkat, &r.Score, &r.Date, &r.JpRange, &r.Location,
			&r.Notes, &r.ProofURL, &r.ProofFileName, &r.CreatedAt,
		); err == nil {
			list = append(list, r)
		}
	}

	return c.JSON(fiber.Map{
		"success":      true,
		"kmiPenilaian": list,
	})
}

func CreateKmiPenilaian(h *hub.Hub) fiber.Handler {
	return func(c *fiber.Ctx) error {
		pool := database.GetPool()
		if pool == nil {
			return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
		}

		var body models.KmiPenilaianRecord
		if err := c.BodyParser(&body); err != nil || body.SantriID == "" {
			return utils.SendError(c, fiber.StatusBadRequest, "Data penilaian KMI tidak valid")
		}

		pType := strings.ToUpper(strings.TrimSpace(body.Type))
		if pType != "PRESTASI" && pType != "PELANGGARAN" {
			return utils.SendError(c, fiber.StatusBadRequest, "Jenis penilaian KMI harus PRESTASI atau PELANGGARAN")
		}
		if strings.TrimSpace(body.IndicatorText) == "" {
			return utils.SendError(c, fiber.StatusBadRequest, "Indikator penilaian KMI wajib diisi")
		}

		tgl := strings.TrimSpace(body.Date)
		if tgl == "" {
			tgl = utils.NowWIB().Format("2006-01-02")
		}
		tingkat := strings.TrimSpace(body.Tingkat)
		if tingkat == "" {
			tingkat = "Ringan"
		}

		ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
		defer cancel()

		actorGender := ResolveKmiActorGender(ctx, pool, c)
		holidays := LoadKmiHolidays(ctx, pool)
		settings := LoadKmiSettings(ctx, pool)

		score := body.Score
		if score == 0 {
			score = resolveDefaultKmiScore(pType, tingkat, settings)
		}
		if pType == "PELANGGARAN" && score > 0 {
			score = -score
		}
		if pType == "PRESTASI" && score < 0 {
			score = math.Abs(score)
		}
		score = math.Round(score*1000) / 1000

		tx, err := pool.Begin(ctx)
		if err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, "Gagal memulai transaksi")
		}
		defer tx.Rollback(ctx)

		var sName, sClass, sGender string
		if err := tx.QueryRow(ctx, "SELECT name, class, gender FROM santri WHERE id = $1 FOR UPDATE", body.SantriID).Scan(&sName, &sClass, &sGender); err != nil {
			return utils.SendError(c, fiber.StatusNotFound, "Santri tidak ditemukan")
		}
		if actorGender != "" && !strings.EqualFold(actorGender, sGender) {
			return utils.SendError(c, fiber.StatusForbidden, "Akses ditolak untuk unit "+sGender)
		}

		id := fmt.Sprintf("kmip-%d-%s", time.Now().UnixNano(), body.SantriID)
		category := strings.TrimSpace(body.Category)
		if category == "" {
			category = "Akademik KMI"
		}

		rec := models.KmiPenilaianRecord{
			ID:            id,
			SantriID:      body.SantriID,
			SantriName:    sName,
			SantriClass:   sClass,
			Gender:        sGender,
			PetugasID:     body.PetugasID,
			PetugasName:   body.PetugasName,
			Type:          pType,
			Category:      category,
			IndicatorText: strings.TrimSpace(body.IndicatorText),
			Tingkat:       tingkat,
			Score:         score,
			Date:          tgl,
			JpRange:       strings.TrimSpace(body.JpRange),
			Location:      strings.TrimSpace(body.Location),
			Notes:         strings.TrimSpace(body.Notes),
			ProofURL:      strings.TrimSpace(body.ProofURL),
			ProofFileName: strings.TrimSpace(body.ProofFileName),
		}

		if _, err := tx.Exec(ctx, `
			INSERT INTO kmi_penilaian (
				id, santri_id, santri_name, santri_class, gender,
				petugas_id, petugas_name, type, category, indicator_text,
				tingkat, score, date, jp_range, location, notes,
				proof_url, proof_file_name, created_at
			) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,NOW())
		`, rec.ID, rec.SantriID, rec.SantriName, rec.SantriClass, rec.Gender,
			rec.PetugasID, rec.PetugasName, rec.Type, rec.Category, rec.IndicatorText,
			rec.Tingkat, rec.Score, rec.Date, rec.JpRange, rec.Location, rec.Notes,
			rec.ProofURL, rec.ProofFileName); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}

		if err := RecalcKmiSantriInTx(ctx, tx, rec.SantriID, rec.Score, settings, holidays); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}

		if err := tx.Commit(ctx); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, "Gagal menyimpan penilaian KMI")
		}

		BroadcastKmiEvent(h, "kmi:penilaian", "create", map[string]interface{}{
			"id":       rec.ID,
			"santriId": rec.SantriID,
			"type":     rec.Type,
		})

		return utils.SendSuccess(c, rec, "Catatan akademik KMI berhasil disimpan")
	}
}

func DeleteKmiPenilaian(h *hub.Hub) fiber.Handler {
	return func(c *fiber.Ctx) error {
		pool := database.GetPool()
		if pool == nil {
			return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
		}
		id := strings.TrimSpace(c.Query("id"))
		if id == "" {
			return utils.SendError(c, fiber.StatusBadRequest, "Parameter id dibutuhkan")
		}

		ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
		defer cancel()

		actorGender := ResolveKmiActorGender(ctx, pool, c)
		holidays := LoadKmiHolidays(ctx, pool)
		settings := LoadKmiSettings(ctx, pool)

		tx, err := pool.Begin(ctx)
		if err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, "Gagal memulai transaksi")
		}
		defer tx.Rollback(ctx)

		var santriID, gender string
		var oldScore float64
		err = tx.QueryRow(ctx, `
			SELECT santri_id, COALESCE(gender, 'Putra'), COALESCE(score, 0)
			FROM kmi_penilaian WHERE id = $1 FOR UPDATE
		`, id).Scan(&santriID, &gender, &oldScore)
		if err != nil {
			return utils.SendError(c, fiber.StatusNotFound, "Catatan penilaian KMI tidak ditemukan")
		}
		if actorGender != "" && !strings.EqualFold(actorGender, gender) {
			return utils.SendError(c, fiber.StatusForbidden, "Akses ditolak untuk unit "+gender)
		}

		if _, err := tx.Exec(ctx, "DELETE FROM kmi_penilaian WHERE id = $1", id); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}

		if err := RecalcKmiSantriInTx(ctx, tx, santriID, -oldScore, settings, holidays); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}

		if err := tx.Commit(ctx); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, "Gagal menghapus penilaian KMI")
		}

		BroadcastKmiEvent(h, "kmi:penilaian", "delete", map[string]interface{}{"id": id})
		return utils.SendSuccess(c, nil, "Catatan penilaian KMI dihapus")
	}
}
