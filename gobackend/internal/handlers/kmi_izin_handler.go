package handlers

import (
	"context"
	"fmt"
	"strings"
	"time"

	"github.com/gofiber/fiber/v2"
	"github.com/jackc/pgx/v5"

	"gobackend/internal/database"
	"gobackend/internal/hub"
	"gobackend/internal/models"
	"gobackend/internal/utils"
)

func applyKmiIzinSlotsInTx(ctx context.Context, tx pgx.Tx, rec models.KmiIzinSekolahRecord, settings models.KmiSettings, holidays []models.KmiHolidayRecord) error {
	impact := KmiAbsensiScoreForStatus(rec.Status, settings)
	totalDelta := 0.0
	wd := ParseKmiWeekday(rec.Date)

	for slot := rec.JpStart; slot <= rec.JpEnd; slot++ {
		var mapelID, mapelName, jadwalID, semester, academicYear string
		if wd >= 0 {
			_ = tx.QueryRow(ctx, `
				SELECT COALESCE(id, ''), COALESCE(mapel_id, ''), COALESCE(mapel_name, ''),
					COALESCE(semester, ''), COALESCE(academic_year, '')
				FROM kmi_jadwal
				WHERE day_of_week = $1 AND jp_slot = $2 AND class = $3 AND COALESCE(is_active, true) = true
				LIMIT 1
			`, wd, slot, rec.SantriClass).Scan(&jadwalID, &mapelID, &mapelName, &semester, &academicYear)
		}
		var existID string
		var existImpact float64
		errExist := tx.QueryRow(ctx, `
			SELECT id, COALESCE(score_impact, 0)
			FROM kmi_absensi
			WHERE santri_id = $1 AND date = $2 AND jp_slot = $3
			LIMIT 1 FOR UPDATE
		`, rec.SantriID, rec.Date, slot).Scan(&existID, &existImpact)

		if errExist == nil && existID != "" {
			totalDelta += impact - existImpact
			if _, err := tx.Exec(ctx, `
				UPDATE kmi_absensi SET
					petugas_id = $1, petugas_name = $2, status = $3,
					score_impact = $4, izin_id = $5, notes = $6,
					mapel_id = COALESCE(NULLIF(mapel_id, ''), $7),
					mapel_name = COALESCE(NULLIF(mapel_name, ''), $8),
					jadwal_id = COALESCE(NULLIF(jadwal_id, ''), $9),
					semester = COALESCE(NULLIF(semester, ''), $10),
					academic_year = COALESCE(NULLIF(academic_year, ''), $11),
					updated_by = $2, updated_at = NOW()
				WHERE id = $12
			`, rec.PetugasID, rec.PetugasName, rec.Status, impact, rec.ID, rec.Alasan,
				mapelID, mapelName, jadwalID, semester, academicYear, existID); err != nil {
				return err
			}
		} else {
			absID := fmt.Sprintf("kmia-izin-%d-%s-%d", time.Now().UnixNano(), rec.SantriID, slot)
			totalDelta += impact
			if _, err := tx.Exec(ctx, `
				INSERT INTO kmi_absensi (
					id, santri_id, santri_name, santri_class, gender,
					petugas_id, petugas_name, date, jp_slot,
					mapel_id, mapel_name, jadwal_id, semester, academic_year,
					status, score_impact, izin_id, notes, updated_by, updated_at, created_at
				) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,NOW(),NOW())
			`, absID, rec.SantriID, rec.SantriName, rec.SantriClass, rec.Gender,
				rec.PetugasID, rec.PetugasName, rec.Date, slot,
				mapelID, mapelName, jadwalID, semester, academicYear,
				rec.Status, impact, rec.ID, rec.Alasan, rec.PetugasName); err != nil {
				return err
			}
		}
	}

	return RecalcKmiSantriInTx(ctx, tx, rec.SantriID, totalDelta, settings, holidays)
}

func rollbackKmiIzinSlotsInTx(ctx context.Context, tx pgx.Tx, izinID string, santriID string, settings models.KmiSettings, holidays []models.KmiHolidayRecord) error {
	rows, err := tx.Query(ctx, "SELECT COALESCE(score_impact, 0) FROM kmi_absensi WHERE izin_id = $1 FOR UPDATE", izinID)
	if err != nil {
		return err
	}
	revertDelta := 0.0
	hasLinked := false
	for rows.Next() {
		var imp float64
		if err := rows.Scan(&imp); err == nil {
			revertDelta -= imp
			hasLinked = true
		}
	}
	rows.Close()

	if !hasLinked {
		return nil
	}

	if _, err := tx.Exec(ctx, "DELETE FROM kmi_absensi WHERE izin_id = $1", izinID); err != nil {
		return err
	}

	return RecalcKmiSantriInTx(ctx, tx, santriID, revertDelta, settings, holidays)
}

func GetKmiIzin(c *fiber.Ctx) error {
	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	sql := `
		SELECT
			id, santri_id, santri_name, COALESCE(santri_class, ''), COALESCE(gender, 'Putra'),
			date, mode, jp_start, jp_end, status, approval_status,
			COALESCE(alasan, ''), COALESCE(ref_pengasuhan, ''),
			COALESCE(petugas_id, ''), COALESCE(petugas_name, ''),
			to_char(created_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD HH24:MI')
		FROM kmi_izin_sekolah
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
	if d := strings.TrimSpace(c.Query("date")); d != "" {
		args = append(args, d)
		sql += fmt.Sprintf(" AND date = $%d", len(args))
	}
	if sid := strings.TrimSpace(c.Query("santriId")); sid != "" {
		args = append(args, sid)
		sql += fmt.Sprintf(" AND santri_id = $%d", len(args))
	}
	if ap := strings.TrimSpace(c.Query("approvalStatus")); ap != "" && ap != "ALL" {
		args = append(args, ap)
		sql += fmt.Sprintf(" AND approval_status = $%d", len(args))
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

	list := make([]models.KmiIzinSekolahRecord, 0)
	for rows.Next() {
		var r models.KmiIzinSekolahRecord
		if err := rows.Scan(
			&r.ID, &r.SantriID, &r.SantriName, &r.SantriClass, &r.Gender,
			&r.Date, &r.Mode, &r.JpStart, &r.JpEnd, &r.Status, &r.ApprovalStatus,
			&r.Alasan, &r.RefPengasuhan, &r.PetugasID, &r.PetugasName, &r.CreatedAt,
		); err == nil {
			list = append(list, r)
		}
	}

	return c.JSON(fiber.Map{
		"success": true,
		"kmiIzin": list,
	})
}

func CreateKmiIzin(h *hub.Hub) fiber.Handler {
	return func(c *fiber.Ctx) error {
		pool := database.GetPool()
		if pool == nil {
			return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
		}

		var body models.KmiIzinSekolahRecord
		if err := c.BodyParser(&body); err != nil || body.SantriID == "" {
			return utils.SendError(c, fiber.StatusBadRequest, "Data izin KMI tidak valid")
		}

		tgl := strings.TrimSpace(body.Date)
		if tgl == "" {
			tgl = utils.NowWIB().Format("2006-01-02")
		}
		status := strings.TrimSpace(body.Status)
		if status != "Izin" && status != "Sakit" {
			return utils.SendError(c, fiber.StatusBadRequest, "Status izin KMI harus Izin atau Sakit")
		}
		mode := strings.TrimSpace(body.Mode)
		if mode != "jp" {
			mode = "harian"
		}
		approval := strings.TrimSpace(body.ApprovalStatus)
		if approval == "" {
			approval = "DISETUJUI"
		}
		if approval != "MENUNGGU" && approval != "DISETUJUI" && approval != "DITOLAK" {
			return utils.SendError(c, fiber.StatusBadRequest, "Status persetujuan izin KMI tidak valid")
		}

		ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
		defer cancel()

		actorGender := ResolveStaffGender(ctx, pool, c)
		holidays := LoadKmiHolidays(ctx, pool)
		settings := LoadKmiSettings(ctx, pool)
		jadwal := FilterKmiJadwalForSettings(LoadKmiJadwal(ctx, pool), settings)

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

		expectedJp := KmiMaxJpForDate(tgl, sClass, sGender, holidays, jadwal)
		if expectedJp == 0 {
			return utils.SendError(c, fiber.StatusBadRequest, "Tidak ada jadwal KBM untuk tanggal "+tgl)
		}

		jpStart, jpEnd := 1, expectedJp
		if mode == "jp" {
			jpStart = body.JpStart
			jpEnd = body.JpEnd
			if jpStart < 1 || jpEnd > expectedJp || jpStart > jpEnd {
				return utils.SendError(c, fiber.StatusBadRequest, fmt.Sprintf("Rentang JP harus antara 1 sampai %d", expectedJp))
			}
		}

		id := fmt.Sprintf("kmiz-%d-%s", time.Now().UnixNano(), body.SantriID)
		rec := models.KmiIzinSekolahRecord{
			ID:             id,
			SantriID:       body.SantriID,
			SantriName:     sName,
			SantriClass:    sClass,
			Gender:         sGender,
			Date:           tgl,
			Mode:           mode,
			JpStart:        jpStart,
			JpEnd:          jpEnd,
			Status:         status,
			ApprovalStatus: approval,
			Alasan:         strings.TrimSpace(body.Alasan),
			RefPengasuhan:  strings.TrimSpace(body.RefPengasuhan),
			PetugasID:      body.PetugasID,
			PetugasName:    body.PetugasName,
		}

		if _, err := tx.Exec(ctx, `
			INSERT INTO kmi_izin_sekolah (
				id, santri_id, santri_name, santri_class, gender,
				date, mode, jp_start, jp_end, status, approval_status,
				alasan, ref_pengasuhan, petugas_id, petugas_name, created_at
			) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,NOW())
		`, rec.ID, rec.SantriID, rec.SantriName, rec.SantriClass, rec.Gender,
			rec.Date, rec.Mode, rec.JpStart, rec.JpEnd, rec.Status, rec.ApprovalStatus,
			rec.Alasan, rec.RefPengasuhan, rec.PetugasID, rec.PetugasName); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}

		if rec.ApprovalStatus == "DISETUJUI" {
			if err := applyKmiIzinSlotsInTx(ctx, tx, rec, settings, holidays); err != nil {
				return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
			}
		}

		if err := tx.Commit(ctx); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, "Gagal menyimpan izin KMI")
		}

		BroadcastKmiEvent(h, "kmi:izin", "create", map[string]interface{}{
			"id":             rec.ID,
			"approvalStatus": rec.ApprovalStatus,
		})
		if rec.ApprovalStatus == "DISETUJUI" {
			BroadcastKmiEvent(h, "kmi:absensi", "izin_sync", map[string]interface{}{"date": rec.Date})
		}

		return utils.SendSuccess(c, rec, "Izin sekolah KMI berhasil dicatat")
	}
}

func ApproveKmiIzin(h *hub.Hub) fiber.Handler {
	return func(c *fiber.Ctx) error {
		pool := database.GetPool()
		if pool == nil {
			return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
		}

		var body struct {
			ID             string `json:"id"`
			ApprovalStatus string `json:"approvalStatus"`
		}
		if err := c.BodyParser(&body); err != nil || body.ID == "" {
			return utils.SendError(c, fiber.StatusBadRequest, "ID izin KMI dibutuhkan")
		}
		if body.ApprovalStatus != "DISETUJUI" && body.ApprovalStatus != "DITOLAK" {
			return utils.SendError(c, fiber.StatusBadRequest, "Status persetujuan harus DISETUJUI atau DITOLAK")
		}

		ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
		defer cancel()

		actorGender := ResolveStaffGender(ctx, pool, c)
		holidays := LoadKmiHolidays(ctx, pool)
		settings := LoadKmiSettings(ctx, pool)
		jadwal := FilterKmiJadwalForSettings(LoadKmiJadwal(ctx, pool), settings)

		tx, err := pool.Begin(ctx)
		if err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, "Gagal memulai transaksi")
		}
		defer tx.Rollback(ctx)

		var rec models.KmiIzinSekolahRecord
		err = tx.QueryRow(ctx, `
			SELECT id, santri_id, santri_name, COALESCE(santri_class, ''), COALESCE(gender, 'Putra'),
				date, mode, jp_start, jp_end, status, approval_status,
				COALESCE(alasan, ''), COALESCE(ref_pengasuhan, ''),
				COALESCE(petugas_id, ''), COALESCE(petugas_name, '')
			FROM kmi_izin_sekolah WHERE id = $1 FOR UPDATE
		`, body.ID).Scan(
			&rec.ID, &rec.SantriID, &rec.SantriName, &rec.SantriClass, &rec.Gender,
			&rec.Date, &rec.Mode, &rec.JpStart, &rec.JpEnd, &rec.Status, &rec.ApprovalStatus,
			&rec.Alasan, &rec.RefPengasuhan, &rec.PetugasID, &rec.PetugasName,
		)
		if err != nil {
			return utils.SendError(c, fiber.StatusNotFound, "Data izin KMI tidak ditemukan")
		}
		if actorGender != "" && !strings.EqualFold(actorGender, rec.Gender) {
			return utils.SendError(c, fiber.StatusForbidden, "Akses ditolak untuk unit "+rec.Gender)
		}

		if _, err := tx.Exec(ctx, "UPDATE kmi_izin_sekolah SET approval_status = $1 WHERE id = $2", body.ApprovalStatus, rec.ID); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}

		if body.ApprovalStatus == "DISETUJUI" {
			expectedJp := KmiMaxJpForDate(rec.Date, rec.SantriClass, rec.Gender, holidays, jadwal)
			if expectedJp == 0 {
				return utils.SendError(c, fiber.StatusBadRequest, "Tidak ada jadwal KBM untuk tanggal "+rec.Date)
			}
			if rec.JpEnd > expectedJp {
				rec.JpEnd = expectedJp
			}
			if err := applyKmiIzinSlotsInTx(ctx, tx, rec, settings, holidays); err != nil {
				return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
			}
		} else {
			if err := rollbackKmiIzinSlotsInTx(ctx, tx, rec.ID, rec.SantriID, settings, holidays); err != nil {
				return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
			}
		}

		if err := tx.Commit(ctx); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, "Gagal memperbarui status izin KMI")
		}

		BroadcastKmiEvent(h, "kmi:izin", "approve", map[string]interface{}{
			"id":             rec.ID,
			"approvalStatus": body.ApprovalStatus,
		})
		BroadcastKmiEvent(h, "kmi:absensi", "izin_sync", map[string]interface{}{"date": rec.Date})

		return utils.SendSuccess(c, fiber.Map{"id": rec.ID, "approvalStatus": body.ApprovalStatus}, "Status izin KMI diperbarui")
	}
}

func DeleteKmiIzin(h *hub.Hub) fiber.Handler {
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
		if err := tx.QueryRow(ctx, "SELECT santri_id, COALESCE(gender, 'Putra') FROM kmi_izin_sekolah WHERE id = $1 FOR UPDATE", id).Scan(&santriID, &gender); err != nil {
			return utils.SendError(c, fiber.StatusNotFound, "Data izin KMI tidak ditemukan")
		}
		if actorGender != "" && !strings.EqualFold(actorGender, gender) {
			return utils.SendError(c, fiber.StatusForbidden, "Akses ditolak untuk unit "+gender)
		}

		if err := rollbackKmiIzinSlotsInTx(ctx, tx, id, santriID, settings, holidays); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}

		if _, err := tx.Exec(ctx, "DELETE FROM kmi_izin_sekolah WHERE id = $1", id); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}

		if err := tx.Commit(ctx); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, "Gagal menghapus izin KMI")
		}

		BroadcastKmiEvent(h, "kmi:izin", "delete", map[string]interface{}{"id": id})
		BroadcastKmiEvent(h, "kmi:absensi", "izin_sync", nil)
		return utils.SendSuccess(c, nil, "Izin KMI dihapus")
	}
}
