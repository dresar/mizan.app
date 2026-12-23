package handlers

import (
	"context"
	"fmt"
	"strings"
	"time"

	"github.com/gofiber/fiber/v2"

	"gobackend/internal/database"
	"gobackend/internal/hub"
	"gobackend/internal/models"
	"gobackend/internal/utils"
)

func GetKmiAbsensi(c *fiber.Ctx) error {
	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	sql := `
		SELECT
			id, santri_id, santri_name, COALESCE(santri_class, ''), COALESCE(gender, 'Putra'),
			COALESCE(petugas_id, ''), COALESCE(petugas_name, ''), date, jp_slot,
			COALESCE(mapel_id, ''), COALESCE(mapel_name, ''), COALESCE(jadwal_id, ''),
			COALESCE(semester, ''), COALESCE(academic_year, ''),
			status, COALESCE(score_impact, 0), COALESCE(izin_id, ''), COALESCE(notes, ''),
			COALESCE(updated_by, ''), COALESCE(to_char(updated_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD HH24:MI'), ''),
			to_char(created_at AT TIME ZONE 'Asia/Jakarta', 'HH24:MI WIB')
		FROM kmi_absensi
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
	if cls := strings.TrimSpace(c.Query("class")); cls != "" && cls != "ALL" {
		args = append(args, cls)
		sql += fmt.Sprintf(" AND santri_class = $%d", len(args))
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

	sql += " ORDER BY date DESC, jp_slot ASC, santri_name ASC LIMIT 5000"

	rows, err := pool.Query(ctx, sql, args...)
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}
	defer rows.Close()

	list := make([]models.KmiAbsensiRecord, 0)
	for rows.Next() {
		var r models.KmiAbsensiRecord
		if err := rows.Scan(
			&r.ID, &r.SantriID, &r.SantriName, &r.SantriClass, &r.Gender,
			&r.PetugasID, &r.PetugasName, &r.Date, &r.JpSlot,
			&r.MapelID, &r.MapelName, &r.JadwalID,
			&r.Semester, &r.AcademicYear,
			&r.Status, &r.ScoreImpact, &r.IzinID, &r.Notes,
			&r.UpdatedBy, &r.UpdatedAt, &r.CreatedAt,
		); err == nil {
			list = append(list, r)
		}
	}

	return c.JSON(fiber.Map{
		"success":    true,
		"kmiAbsensi": list,
	})
}

func CreateKmiAbsensi(h *hub.Hub) fiber.Handler {
	return func(c *fiber.Ctx) error {
		pool := database.GetPool()
		if pool == nil {
			return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
		}

		var payload models.BatchKmiAbsensiPayload
		if err := c.BodyParser(&payload); err != nil || len(payload.Records) == 0 {
			return utils.SendError(c, fiber.StatusBadRequest, "Daftar absensi KMI tidak valid")
		}

		tgl := strings.TrimSpace(payload.Date)
		if tgl == "" {
			tgl = utils.NowWIB().Format("2006-01-02")
		}

		ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
		defer cancel()

		actorGender := ResolveStaffGender(ctx, pool, c)
		userID, userName, username, role := ResolveActorIdentity(ctx, pool, c)
		holidays := LoadKmiHolidays(ctx, pool)
		settings := LoadKmiSettings(ctx, pool)
		jadwal := FilterKmiJadwalForSettings(LoadKmiJadwal(ctx, pool), settings)

		tx, err := pool.Begin(ctx)
		if err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, "Gagal memulai transaksi")
		}
		defer tx.Rollback(ctx)

		touchedSantri := make(map[string]float64)
		savedCount := 0
		sessionMapelID := strings.TrimSpace(payload.MapelID)
		sessionMapelName := strings.TrimSpace(payload.MapelName)
		sessionJadwalID := strings.TrimSpace(payload.JadwalID)

		for _, rec := range payload.Records {
			if rec.SantriID == "" {
				continue
			}
			slot := rec.JpSlot
			if slot <= 0 {
				slot = payload.JpSlot
			}
			if slot <= 0 {
				return utils.SendError(c, fiber.StatusBadRequest, "Jam pelajaran (JP) wajib diisi")
			}
			status := strings.TrimSpace(rec.Status)
			if status != "Hadir" && status != "Terlambat" && status != "Izin" && status != "Sakit" && status != "Alpa" {
				return utils.SendError(c, fiber.StatusBadRequest, "Status absen KMI harus Hadir, Terlambat, Izin, Sakit, atau Alpa")
			}

			var sName, sClass, sGender string
			if err := tx.QueryRow(ctx, "SELECT name, class, gender FROM santri WHERE id = $1 FOR UPDATE", rec.SantriID).Scan(&sName, &sClass, &sGender); err != nil {
				return utils.SendError(c, fiber.StatusNotFound, "Santri tidak ditemukan: "+rec.SantriID)
			}
			if actorGender != "" && !strings.EqualFold(actorGender, sGender) {
				return utils.SendError(c, fiber.StatusForbidden, "Akses ditolak: akun hanya dapat mengelola unit "+actorGender)
			}
			if IsKmiHoliday(tgl, sGender, holidays) {
				return utils.SendError(c, fiber.StatusForbidden, "Tanggal "+tgl+" merupakan hari libur KMI")
			}

			sesi, ok := KmiSessionForSlot(tgl, sClass, sGender, slot, holidays, jadwal)
			if !ok {
				return utils.SendError(c, fiber.StatusBadRequest, fmt.Sprintf("Tidak ada jadwal KBM untuk kelas %s pada JP %d tanggal %s", sClass, slot, tgl))
			}
			if !KmiGuruCanAccessJadwal(c, sesi, userID, userName, username) {
				return utils.SendError(c, fiber.StatusForbidden, "Akses ditolak: jadwal KBM ini diampu guru lain")
			}

			mapelID := sesi.MapelID
			mapelName := sesi.MapelName
			jadwalID := sesi.ID
			semester := strings.TrimSpace(payload.Semester)
			if semester == "" {
				semester = sesi.Semester
			}
			if semester == "" {
				semester = settings.ActiveSemester
			}
			year := strings.TrimSpace(payload.AcademicYear)
			if year == "" {
				year = sesi.AcademicYear
			}
			if year == "" {
				year = settings.AcademicYear
			}
			updatedBy := userName
			if updatedBy == "" {
				updatedBy = payload.PetugasName
			}

			newImpact := KmiAbsensiScoreForStatus(status, settings)

			var existID string
			var existImpact float64
			errExist := tx.QueryRow(ctx, `
				SELECT id, COALESCE(score_impact, 0)
				FROM kmi_absensi
				WHERE santri_id = $1 AND date = $2 AND jp_slot = $3
				LIMIT 1 FOR UPDATE
			`, rec.SantriID, tgl, slot).Scan(&existID, &existImpact)

			scoreDelta := newImpact
			if errExist == nil && existID != "" {
				scoreDelta = newImpact - existImpact
				_, err = tx.Exec(ctx, `
					UPDATE kmi_absensi SET
						petugas_id = $1, petugas_name = $2, status = $3,
						score_impact = $4, notes = $5,
						mapel_id = $6, mapel_name = $7, jadwal_id = $8,
						semester = $9, academic_year = $10,
						updated_by = $11, updated_at = NOW()
					WHERE id = $12
				`, payload.PetugasID, payload.PetugasName, status, newImpact, rec.Notes,
					mapelID, mapelName, jadwalID, semester, year, updatedBy, existID)
			} else {
				id := fmt.Sprintf("kmia-%d-%s-%d", time.Now().UnixNano(), rec.SantriID, slot)
				_, err = tx.Exec(ctx, `
					INSERT INTO kmi_absensi (
						id, santri_id, santri_name, santri_class, gender,
						petugas_id, petugas_name, date, jp_slot,
						mapel_id, mapel_name, jadwal_id, semester, academic_year,
						status, score_impact, notes, updated_by, updated_at, created_at
					) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,NOW(),NOW())
				`, id, rec.SantriID, sName, sClass, sGender, payload.PetugasID, payload.PetugasName, tgl, slot,
					mapelID, mapelName, jadwalID, semester, year, status, newImpact, rec.Notes, updatedBy)
			}
			if err != nil {
				return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
			}
			if slot == payload.JpSlot {
				sessionMapelID = mapelID
				sessionMapelName = mapelName
				sessionJadwalID = jadwalID
			}

			touchedSantri[rec.SantriID] += scoreDelta
			savedCount++
		}

		if savedCount > 0 && strings.TrimSpace(payload.Class) != "" && payload.JpSlot > 0 {
			sessionGender := strings.TrimSpace(payload.Gender)
			if sessionGender == "" {
				sessionGender = actorGender
			}
			sesi, ok := KmiSessionForSlot(tgl, payload.Class, sessionGender, payload.JpSlot, holidays, jadwal)
			if ok {
				if sessionMapelID == "" {
					sessionMapelID = sesi.MapelID
					sessionMapelName = sesi.MapelName
					sessionJadwalID = sesi.ID
				}
				semester := strings.TrimSpace(payload.Semester)
				if semester == "" {
					semester = sesi.Semester
				}
				if semester == "" {
					semester = settings.ActiveSemester
				}
				year := strings.TrimSpace(payload.AcademicYear)
				if year == "" {
					year = sesi.AcademicYear
				}
				if year == "" {
					year = settings.AcademicYear
				}
				guruID := userID
				guruName := userName
				if role == models.RoleKMI || role == models.RoleSuperAdmin {
					if sesi.GuruID != "" || sesi.GuruName != "" {
						guruID = sesi.GuruID
						guruName = sesi.GuruName
					}
				}
				jurnalID := fmt.Sprintf("kmi-jur-%s-%s-%d", tgl, strings.ReplaceAll(payload.Class, " ", "_"), payload.JpSlot)
				if _, err := tx.Exec(ctx, `
					INSERT INTO kmi_jurnal (
						id, date, class, gender, jp_slot, mapel_id, mapel_name, materi,
						guru_id, guru_name, semester, academic_year, updated_by, updated_at, created_at
					) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,NOW(),NOW())
					ON CONFLICT (date, class, jp_slot) DO UPDATE SET
						mapel_id = EXCLUDED.mapel_id, mapel_name = EXCLUDED.mapel_name,
						materi = EXCLUDED.materi, guru_id = EXCLUDED.guru_id, guru_name = EXCLUDED.guru_name,
						semester = EXCLUDED.semester, academic_year = EXCLUDED.academic_year,
						updated_by = EXCLUDED.updated_by, updated_at = NOW()
				`, jurnalID, tgl, payload.Class, sessionGender, payload.JpSlot,
					sessionMapelID, sessionMapelName, strings.TrimSpace(payload.Materi),
					guruID, guruName, semester, year, userName); err != nil {
					return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
				}
			}
		}

		for sid, delta := range touchedSantri {
			if err := RecalcKmiSantriInTx(ctx, tx, sid, delta, settings, holidays); err != nil {
				return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
			}
		}

		if err := tx.Commit(ctx); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, "Gagal menyimpan absensi KMI")
		}

		BroadcastKmiEvent(h, "kmi:absensi", "batch_upsert", map[string]interface{}{
			"date":     tgl,
			"class":    payload.Class,
			"count":    savedCount,
			"jpSlot":   payload.JpSlot,
			"mapelId":  sessionMapelID,
			"jadwalId": sessionJadwalID,
		})

		return utils.SendSuccess(c, fiber.Map{
			"savedCount": savedCount,
			"date":       tgl,
			"mapelId":    sessionMapelID,
			"mapelName":  sessionMapelName,
		}, fmt.Sprintf("Berhasil menyimpan %d data absensi KMI", savedCount))
	}
}

func UpdateKmiAbsensi(h *hub.Hub) fiber.Handler {
	return func(c *fiber.Ctx) error {
		pool := database.GetPool()
		if pool == nil {
			return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
		}

		var body struct {
			ID     string `json:"id"`
			Status string `json:"status"`
			Notes  string `json:"notes"`
		}
		if err := c.BodyParser(&body); err != nil || body.ID == "" {
			return utils.SendError(c, fiber.StatusBadRequest, "ID absensi KMI dibutuhkan")
		}
		if body.Status != "Hadir" && body.Status != "Terlambat" && body.Status != "Izin" && body.Status != "Sakit" && body.Status != "Alpa" {
			return utils.SendError(c, fiber.StatusBadRequest, "Status absensi KMI tidak valid")
		}

		ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()

		actorGender := ResolveStaffGender(ctx, pool, c)
		userID, userName, username, role := ResolveActorIdentity(ctx, pool, c)
		holidays := LoadKmiHolidays(ctx, pool)
		settings := LoadKmiSettings(ctx, pool)
		jadwal := FilterKmiJadwalForSettings(LoadKmiJadwal(ctx, pool), settings)

		tx, err := pool.Begin(ctx)
		if err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, "Gagal memulai transaksi")
		}
		defer tx.Rollback(ctx)

		var santriID, gender, tgl, cls string
		var slot int
		var oldImpact float64
		err = tx.QueryRow(ctx, `
			SELECT santri_id, COALESCE(gender, 'Putra'), COALESCE(date, ''), COALESCE(santri_class, ''), jp_slot, COALESCE(score_impact, 0)
			FROM kmi_absensi WHERE id = $1 FOR UPDATE
		`, body.ID).Scan(&santriID, &gender, &tgl, &cls, &slot, &oldImpact)
		if err != nil {
			return utils.SendError(c, fiber.StatusNotFound, "Data absensi KMI tidak ditemukan")
		}
		if actorGender != "" && !strings.EqualFold(actorGender, gender) {
			return utils.SendError(c, fiber.StatusForbidden, "Akses ditolak untuk unit "+gender)
		}
		if tgl != "" && IsKmiHoliday(tgl, gender, holidays) {
			return utils.SendError(c, fiber.StatusForbidden, "Tanggal "+tgl+" merupakan hari libur KMI")
		}
		if role == models.RoleGuru && tgl != "" {
			sesi, ok := KmiSessionForSlot(tgl, cls, gender, slot, holidays, jadwal)
			if !ok || !KmiGuruCanAccessJadwal(c, sesi, userID, userName, username) {
				return utils.SendError(c, fiber.StatusForbidden, "Akses ditolak: jadwal KBM ini diampu guru lain")
			}
		}

		newImpact := KmiAbsensiScoreForStatus(body.Status, settings)
		delta := newImpact - oldImpact

		if _, err := tx.Exec(ctx, `
			UPDATE kmi_absensi SET status = $1, score_impact = $2, notes = $3, updated_by = $4, updated_at = NOW() WHERE id = $5
		`, body.Status, newImpact, body.Notes, userName, body.ID); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}

		if err := RecalcKmiSantriInTx(ctx, tx, santriID, delta, settings, holidays); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}

		if err := tx.Commit(ctx); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, "Gagal memperbarui absensi KMI")
		}

		BroadcastKmiEvent(h, "kmi:absensi", "update", map[string]interface{}{"id": body.ID})
		return utils.SendSuccess(c, fiber.Map{"id": body.ID}, "Absensi KMI diperbarui")
	}
}

func DeleteKmiAbsensi(h *hub.Hub) fiber.Handler {
	return func(c *fiber.Ctx) error {
		pool := database.GetPool()
		if pool == nil {
			return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
		}
		id := strings.TrimSpace(c.Query("id"))
		if id == "" {
			return utils.SendError(c, fiber.StatusBadRequest, "Parameter id dibutuhkan")
		}

		ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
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
		var oldImpact float64
		err = tx.QueryRow(ctx, `
			SELECT santri_id, COALESCE(gender, 'Putra'), COALESCE(score_impact, 0)
			FROM kmi_absensi WHERE id = $1 FOR UPDATE
		`, id).Scan(&santriID, &gender, &oldImpact)
		if err != nil {
			return utils.SendError(c, fiber.StatusNotFound, "Data absensi KMI tidak ditemukan")
		}
		if actorGender != "" && !strings.EqualFold(actorGender, gender) {
			return utils.SendError(c, fiber.StatusForbidden, "Akses ditolak untuk unit "+gender)
		}

		if _, err := tx.Exec(ctx, "DELETE FROM kmi_absensi WHERE id = $1", id); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}

		if err := RecalcKmiSantriInTx(ctx, tx, santriID, -oldImpact, settings, holidays); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}

		if err := tx.Commit(ctx); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, "Gagal menghapus absensi KMI")
		}

		BroadcastKmiEvent(h, "kmi:absensi", "delete", map[string]interface{}{"id": id})
		return utils.SendSuccess(c, nil, "Absensi KMI dihapus")
	}
}
