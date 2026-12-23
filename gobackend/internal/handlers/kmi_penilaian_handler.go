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
			indicator_text, tingkat, score, date,
			COALESCE(mapel_id, ''), COALESCE(mapel_name, ''), COALESCE(jp_range, ''),
			COALESCE(location, ''), COALESCE(follow_up, ''), COALESCE(notes, ''),
			COALESCE(proof_url, ''), COALESCE(proof_file_name, ''),
			COALESCE(semester, ''), COALESCE(academic_year, ''), COALESCE(updated_by, ''),
			COALESCE(to_char(updated_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD HH24:MI'), ''),
			to_char(created_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD HH24:MI')
		FROM kmi_penilaian
		WHERE 1=1
	`
	var args []interface{}

	actorGender := ResolveStaffGender(ctx, pool, c)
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
	if mid := strings.TrimSpace(c.Query("mapelId")); mid != "" {
		args = append(args, mid)
		sql += fmt.Sprintf(" AND mapel_id = $%d", len(args))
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
			&r.Tingkat, &r.Score, &r.Date,
			&r.MapelID, &r.MapelName, &r.JpRange,
			&r.Location, &r.FollowUp, &r.Notes,
			&r.ProofURL, &r.ProofFileName,
			&r.Semester, &r.AcademicYear, &r.UpdatedBy,
			&r.UpdatedAt, &r.CreatedAt,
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

		actorGender := ResolveStaffGender(ctx, pool, c)
		userID, userName, _, role := ResolveActorIdentity(ctx, pool, c)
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

		mapelID := strings.TrimSpace(body.MapelID)
		mapelName := strings.TrimSpace(body.MapelName)
		if mapelID != "" {
			if err := tx.QueryRow(ctx, "SELECT name FROM kmi_mapel WHERE id = $1", mapelID).Scan(&mapelName); err != nil {
				return utils.SendError(c, fiber.StatusBadRequest, "Mapel KMI tidak ditemukan")
			}
			if role == models.RoleGuru {
				var taught int
				_ = tx.QueryRow(ctx, `
					SELECT COUNT(*)::int FROM kmi_jadwal
					WHERE mapel_id = $1 AND (class = $2 OR class = '')
						AND (COALESCE(guru_id, '') = '' OR guru_id = $3 OR LOWER(COALESCE(guru_name, '')) = LOWER($4))
				`, mapelID, sClass, userID, userName).Scan(&taught)
				if taught == 0 {
					return utils.SendError(c, fiber.StatusForbidden, "Akses ditolak: Anda tidak mengampu mapel ini pada kelas santri")
				}
			}
		} else if role == models.RoleGuru && strings.EqualFold(actorGender, sGender) {
			mapelID = ""
		}

		semester := strings.TrimSpace(body.Semester)
		if semester == "" {
			semester = settings.ActiveSemester
		}
		year := strings.TrimSpace(body.AcademicYear)
		if year == "" {
			year = settings.AcademicYear
		}
		updatedBy := userName
		if updatedBy == "" {
			updatedBy = body.PetugasName
		}

		id := strings.TrimSpace(body.ID)
		if id == "" {
			id = fmt.Sprintf("kmip-%d-%s", time.Now().UnixNano(), body.SantriID)
		}
		var alreadyExists bool
		if err := tx.QueryRow(ctx, "SELECT EXISTS(SELECT 1 FROM kmi_penilaian WHERE id = $1)", id).Scan(&alreadyExists); err == nil && alreadyExists {
			body.ID = id
			body.SantriName = sName
			body.SantriClass = sClass
			body.Gender = sGender
			return utils.SendSuccess(c, body, "Penilaian KMI sudah tersinkronisasi")
		}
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
			MapelID:       mapelID,
			MapelName:     mapelName,
			JpRange:       strings.TrimSpace(body.JpRange),
			Location:      strings.TrimSpace(body.Location),
			FollowUp:      strings.TrimSpace(body.FollowUp),
			Notes:         strings.TrimSpace(body.Notes),
			ProofURL:      strings.TrimSpace(body.ProofURL),
			ProofFileName: strings.TrimSpace(body.ProofFileName),
			Semester:      semester,
			AcademicYear:  year,
			UpdatedBy:     updatedBy,
		}

		if _, err := tx.Exec(ctx, `
			INSERT INTO kmi_penilaian (
				id, santri_id, santri_name, santri_class, gender,
				petugas_id, petugas_name, type, category, indicator_text,
				tingkat, score, date, mapel_id, mapel_name, jp_range, location,
				follow_up, notes, proof_url, proof_file_name,
				semester, academic_year, updated_by, updated_at, created_at
			) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,NOW(),NOW())
		`, rec.ID, rec.SantriID, rec.SantriName, rec.SantriClass, rec.Gender,
			rec.PetugasID, rec.PetugasName, rec.Type, rec.Category, rec.IndicatorText,
			rec.Tingkat, rec.Score, rec.Date, rec.MapelID, rec.MapelName, rec.JpRange, rec.Location,
			rec.FollowUp, rec.Notes, rec.ProofURL, rec.ProofFileName,
			rec.Semester, rec.AcademicYear, rec.UpdatedBy); err != nil {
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

		actorGender := ResolveStaffGender(ctx, pool, c)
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
