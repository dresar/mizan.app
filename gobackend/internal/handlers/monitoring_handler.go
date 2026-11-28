package handlers

import (
	"context"
	"crypto/rand"
	"encoding/hex"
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

func randomToken(prefix string) string {
	b := make([]byte, 4)
	_, _ = rand.Read(b)
	return fmt.Sprintf("%s-%d-%s", prefix, time.Now().Unix(), hex.EncodeToString(b))
}

func parseIzinLockTime(val string) (time.Time, bool) {
	trimmed := strings.TrimSpace(val)
	if trimmed == "" {
		return time.Time{}, false
	}
	wib := time.FixedZone("WIB", 7*3600)
	layouts := []string{
		"2006-01-02T15:04",
		"2006-01-02 15:04",
		"2006-01-02T15:04:05",
		"2006-01-02 15:04:05",
	}
	for _, layout := range layouts {
		if t, err := time.ParseInLocation(layout, trimmed, wib); err == nil {
			return t, true
		}
	}
	if t, err := time.ParseInLocation("2006-01-02", trimmed, wib); err == nil {
		return t, true
	}
	if t, err := time.Parse(time.RFC3339, trimmed); err == nil {
		return t.In(wib), true
	}
	return time.Time{}, false
}

func formatIzinLockWIB(t time.Time) string {
	return t.Format("02-01-2006 15:04") + " WIB"
}

func GetTahfidz(c *fiber.Ctx) error {
	santriID := c.Query("santriId")
	gender := c.Query("gender")

	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	sql := `
		SELECT 
			id, santri_id, santri_name, gender, surah_name,
			ayat_start, ayat_end, halaman, juz, predikat,
			target_juz, realisasi_juz, COALESCE(catatan_ustadz, ''),
			COALESCE(ustadz_id, ''), COALESCE(ustadz_name, ''),
			date, to_char(created_at, 'YYYY-MM-DD HH24:MI')
		FROM tahfidz_records
		WHERE 1=1
	`
	var args []interface{}

	if santriID != "" {
		args = append(args, santriID)
		sql += fmt.Sprintf(" AND santri_id = $%d", len(args))
	}
	if gender != "" && gender != "ALL" {
		args = append(args, gender)
		sql += fmt.Sprintf(" AND gender = $%d", len(args))
	}

	roleVal := c.Locals("role")
	role, _ := roleVal.(models.Role)
	if role == models.RoleOrtu {
		userIDVal := c.Locals("user_id")
		userID, _ := userIDVal.(string)
		childID := strings.TrimPrefix(userID, "ortu-")
		args = append(args, childID)
		sql += fmt.Sprintf(" AND (santri_id = $%d OR santri_id IN (SELECT id FROM santri WHERE id = $%d OR LOWER(nis) = LOWER($%d)))", len(args), len(args), len(args))
	}

	sql += " ORDER BY created_at DESC LIMIT 500"

	rows, err := pool.Query(ctx, sql, args...)
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}
	defer rows.Close()

	var list []models.TahfidzRecord
	for rows.Next() {
		var t models.TahfidzRecord
		if err := rows.Scan(
			&t.ID, &t.SantriID, &t.SantriName, &t.Gender, &t.SurahName,
			&t.AyatStart, &t.AyatEnd, &t.Halaman, &t.Juz, &t.Predikat,
			&t.TargetJuz, &t.RealisasiJuz, &t.CatatanUstadz,
			&t.UstadzID, &t.UstadzName, &t.Date, &t.CreatedAt,
		); err == nil {
			list = append(list, t)
		}
	}

	return c.JSON(fiber.Map{
		"success": true,
		"tahfidz": list,
	})
}

func CreateTahfidz(h *hub.Hub) fiber.Handler {
	return func(c *fiber.Ctx) error {
		var t models.TahfidzRecord
		if err := c.BodyParser(&t); err != nil {
			return utils.SendError(c, fiber.StatusBadRequest, "Payload tahfidz tidak valid")
		}

		if t.SantriID == "" || t.SurahName == "" {
			return utils.SendError(c, fiber.StatusBadRequest, "Data santri dan surat wajib diisi")
		}

		pool := database.GetPool()
		if pool == nil {
			return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
		}

		if t.ID == "" {
			t.ID = randomToken("thf")
		}
		if t.Date == "" {
			t.Date = time.Now().Format("2006-01-02")
		}

		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()

		_, err := pool.Exec(ctx, `
			INSERT INTO tahfidz_records (
				id, santri_id, santri_name, gender, surah_name,
				ayat_start, ayat_end, halaman, juz, predikat,
				target_juz, realisasi_juz, catatan_ustadz,
				ustadz_id, ustadz_name, date
			) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
		`, t.ID, t.SantriID, t.SantriName, t.Gender, t.SurahName,
			t.AyatStart, t.AyatEnd, t.Halaman, t.Juz, t.Predikat,
			t.TargetJuz, t.RealisasiJuz, t.CatatanUstadz,
			t.UstadzID, t.UstadzName, t.Date)
		if err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}

		if h != nil {
			payload, _ := json.Marshal(fiber.Map{
				"channel": "tahfidz",
				"action":  "created",
				"data":    t,
			})
			h.BroadcastMessage(payload)
		}

		return utils.SendSuccess(c, t, "Setoran tahfidz berhasil dicatat")
	}
}

func DeleteTahfidz(c *fiber.Ctx) error {
	id := c.Query("id")
	idsStr := c.Query("ids")
	var req struct {
		IDs []string `json:"ids"`
	}
	_ = c.BodyParser(&req)

	var targetIDs []string
	if len(req.IDs) > 0 {
		targetIDs = req.IDs
	} else if idsStr != "" {
		for _, part := range strings.Split(idsStr, ",") {
			trimmed := strings.TrimSpace(part)
			if trimmed != "" {
				targetIDs = append(targetIDs, trimmed)
			}
		}
	} else if id != "" {
		targetIDs = []string{id}
	}

	if len(targetIDs) == 0 {
		return utils.SendError(c, fiber.StatusBadRequest, "ID Tahfidz dibutuhkan")
	}

	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	if len(targetIDs) == 1 {
		_, err := pool.Exec(ctx, "DELETE FROM tahfidz_records WHERE id = $1", targetIDs[0])
		if err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}
	} else {
		_, err := pool.Exec(ctx, "DELETE FROM tahfidz_records WHERE id = ANY($1)", targetIDs)
		if err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}
	}

	return utils.SendSuccess(c, nil, "Catatan tahfidz berhasil dihapus")
}

func GetKesehatan(c *fiber.Ctx) error {
	santriID := c.Query("santriId")
	gender := c.Query("gender")

	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	sql := `
		SELECT 
			id, santri_id, santri_name, gender, tanggal,
			keluhan, diagnosa, tindakan_obat, status_rawat,
			petugas_nama, COALESCE(catatan, ''), to_char(created_at, 'YYYY-MM-DD HH24:MI')
		FROM kesehatan_records
		WHERE 1=1
	`
	var args []interface{}

	if santriID != "" {
		args = append(args, santriID)
		sql += fmt.Sprintf(" AND santri_id = $%d", len(args))
	}
	if gender != "" && gender != "ALL" {
		args = append(args, gender)
		sql += fmt.Sprintf(" AND gender = $%d", len(args))
	}

	roleVal := c.Locals("role")
	role, _ := roleVal.(models.Role)
	if role == models.RoleOrtu {
		userIDVal := c.Locals("user_id")
		userID, _ := userIDVal.(string)
		childID := strings.TrimPrefix(userID, "ortu-")
		args = append(args, childID)
		sql += fmt.Sprintf(" AND (santri_id = $%d OR santri_id IN (SELECT id FROM santri WHERE id = $%d OR LOWER(nis) = LOWER($%d)))", len(args), len(args), len(args))
	}

	sql += " ORDER BY created_at DESC LIMIT 500"

	rows, err := pool.Query(ctx, sql, args...)
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}
	defer rows.Close()

	var list []models.KesehatanRecord
	for rows.Next() {
		var k models.KesehatanRecord
		if err := rows.Scan(
			&k.ID, &k.SantriID, &k.SantriName, &k.Gender, &k.Tanggal,
			&k.Keluhan, &k.Diagnosa, &k.TindakanObat, &k.StatusRawat,
			&k.PetugasNama, &k.Catatan, &k.CreatedAt,
		); err == nil {
			list = append(list, k)
		}
	}

	return c.JSON(fiber.Map{
		"success":   true,
		"kesehatan": list,
	})
}

func CreateKesehatan(h *hub.Hub) fiber.Handler {
	return func(c *fiber.Ctx) error {
		var k models.KesehatanRecord
		if err := c.BodyParser(&k); err != nil {
			return utils.SendError(c, fiber.StatusBadRequest, "Payload kesehatan tidak valid")
		}

		if k.SantriID == "" || k.Keluhan == "" {
			return utils.SendError(c, fiber.StatusBadRequest, "Data santri dan keluhan wajib diisi")
		}

		pool := database.GetPool()
		if pool == nil {
			return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
		}

		if k.ID == "" {
			k.ID = randomToken("med")
		}
		if k.Tanggal == "" {
			k.Tanggal = time.Now().Format("2006-01-02")
		}
		if k.StatusRawat == "" {
			k.StatusRawat = "Rawat Jalan"
		}

		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()

		_, err := pool.Exec(ctx, `
			INSERT INTO kesehatan_records (
				id, santri_id, santri_name, gender, tanggal,
				keluhan, diagnosa, tindakan_obat, status_rawat,
				petugas_nama, catatan
			) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
		`, k.ID, k.SantriID, k.SantriName, k.Gender, k.Tanggal,
			k.Keluhan, k.Diagnosa, k.TindakanObat, k.StatusRawat,
			k.PetugasNama, k.Catatan)
		if err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}

		_, _ = pool.Exec(ctx, `
			UPDATE santri SET current_health_status = $1 WHERE id = $2
		`, k.StatusRawat, k.SantriID)

		if h != nil {
			payload, _ := json.Marshal(fiber.Map{
				"channel": "kesehatan",
				"action":  "created",
				"data":    k,
			})
			h.BroadcastMessage(payload)
		}

		return utils.SendSuccess(c, k, "Catatan poskestren berhasil disimpan")
	}
}

func DeleteKesehatan(c *fiber.Ctx) error {
	id := c.Query("id")
	if id == "" {
		return utils.SendError(c, fiber.StatusBadRequest, "ID Rekam Medis dibutuhkan")
	}

	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	_, err := pool.Exec(ctx, "DELETE FROM kesehatan_records WHERE id = $1", id)
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}

	return utils.SendSuccess(c, nil, "Catatan poskestren berhasil dihapus")
}

func GetPerizinan(c *fiber.Ctx) error {
	santriID := c.Query("santriId")
	status := c.Query("status")
	token := c.Query("token")

	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	sql := `
		SELECT 
			id, santri_id, santri_name, santri_class, gender,
			jenis_izin, alasan, tgl_keluar, tgl_kembali, status,
			diajukan_oleh, COALESCE(disetujui_oleh, ''), qr_code_token,
			COALESCE(bukti_surat_url, ''),
			to_char(waktu_keluar_riil, 'YYYY-MM-DD HH24:MI'),
			to_char(waktu_kembali_riil, 'YYYY-MM-DD HH24:MI'),
			COALESCE(petugas_gerbang, ''),
			to_char(created_at, 'YYYY-MM-DD HH24:MI')
		FROM perizinan_records
		WHERE 1=1
	`
	var args []interface{}

	if token != "" {
		args = append(args, token)
		sql += fmt.Sprintf(" AND qr_code_token = $%d", len(args))
	}
	if santriID != "" {
		args = append(args, santriID)
		sql += fmt.Sprintf(" AND santri_id = $%d", len(args))
	}
	if status != "" && status != "ALL" {
		args = append(args, status)
		sql += fmt.Sprintf(" AND status = $%d", len(args))
	}

	roleVal := c.Locals("role")
	role, _ := roleVal.(models.Role)
	if role == models.RoleOrtu {
		userIDVal := c.Locals("user_id")
		userID, _ := userIDVal.(string)
		childID := strings.TrimPrefix(userID, "ortu-")
		args = append(args, childID)
		sql += fmt.Sprintf(" AND (santri_id = $%d OR santri_id IN (SELECT id FROM santri WHERE id = $%d OR LOWER(nis) = LOWER($%d)))", len(args), len(args), len(args))
	}

	sql += " ORDER BY created_at DESC LIMIT 500"

	rows, err := pool.Query(ctx, sql, args...)
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}
	defer rows.Close()

	var list []models.PerizinanRecord
	for rows.Next() {
		var p models.PerizinanRecord
		var wKeluar, wKembali *string
		if err := rows.Scan(
			&p.ID, &p.SantriID, &p.SantriName, &p.SantriClass, &p.Gender,
			&p.JenisIzin, &p.Alasan, &p.TglKeluar, &p.TglKembali, &p.Status,
			&p.DiajukanOleh, &p.DisetujuiOleh, &p.QRCodeToken,
			&p.BuktiSuratURL, &wKeluar, &wKembali,
			&p.PetugasGerbang, &p.CreatedAt,
		); err == nil {
			p.WaktuKeluarRiil = wKeluar
			p.WaktuKembaliRiil = wKembali
			list = append(list, p)
		}
	}

	return c.JSON(fiber.Map{
		"success":   true,
		"perizinan": list,
	})
}

func CreatePerizinan(h *hub.Hub) fiber.Handler {
	return func(c *fiber.Ctx) error {
		var req struct {
			models.PerizinanRecord
			BypassLock bool `json:"bypassLock"`
		}
		if err := c.BodyParser(&req); err != nil {
			return utils.SendError(c, fiber.StatusBadRequest, "Payload perizinan tidak valid")
		}
		p := req.PerizinanRecord

		if p.SantriID == "" || p.JenisIzin == "" || p.TglKeluar == "" {
			return utils.SendError(c, fiber.StatusBadRequest, "Data santri, jenis izin, dan tanggal wajib diisi")
		}
		if strings.TrimSpace(p.TglKembali) != "" {
			tKeluar, ok1 := parseIzinLockTime(p.TglKeluar)
			tKembali, ok2 := parseIzinLockTime(p.TglKembali)
			if ok1 && ok2 && tKembali.Before(tKeluar) {
				return utils.SendError(c, fiber.StatusBadRequest, "Tanggal kembali tidak boleh lebih awal dari tanggal keluar")
			}
		}

		pool := database.GetPool()
		if pool == nil {
			return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
		}

		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()

		roleVal := c.Locals("role")
		role, _ := roleVal.(models.Role)
		if role == models.RoleOrtu {
			userID, _ := c.Locals("user_id").(string)
			username, _ := c.Locals("username").(string)
			if !ortuOwnsSantri(ctx, userID, username, p.SantriID) {
				return utils.SendError(c, fiber.StatusForbidden, "Akses ditolak: Santri tidak terdaftar pada akun wali ini")
			}
		}

		var santriGender, santriLockedUntil, santriLockReason string
		errSantri := pool.QueryRow(ctx, `
			SELECT COALESCE(gender, ''), COALESCE(izin_locked_until, ''), COALESCE(izin_lock_reason, '')
			FROM santri WHERE id = $1 LIMIT 1
		`, p.SantriID).Scan(&santriGender, &santriLockedUntil, &santriLockReason)
		if errSantri == nil && p.Gender == "" {
			p.Gender = santriGender
		}
		targetGender := p.Gender
		if targetGender == "" {
			targetGender = santriGender
		}

		if role == models.RoleOrtu || !req.BypassLock {
			nowWIB := utils.NowWIB()
			frequentLimit := 3
			var rawSettings []byte
			if errSet := pool.QueryRow(ctx, "SELECT value FROM app_settings WHERE key = 'general' LIMIT 1").Scan(&rawSettings); errSet == nil {
				var settingsMap map[string]interface{}
				if errJSON := json.Unmarshal(rawSettings, &settingsMap); errJSON == nil {
					if fl, ok := settingsMap["izinFrequentLimit"].(float64); ok && fl > 0 {
						frequentLimit = int(fl)
					}
					active, _ := settingsMap["izinGlobalLockActive"].(bool)
					untilStr, _ := settingsMap["izinGlobalLockUntil"].(string)
					reasonStr, _ := settingsMap["izinGlobalLockReason"].(string)
					scopeStr, _ := settingsMap["izinGlobalLockScope"].(string)
					if active {
						if untilTime, ok := parseIzinLockTime(untilStr); ok && nowWIB.Before(untilTime) {
							if scopeStr == "" || scopeStr == "Semua" || strings.EqualFold(scopeStr, targetGender) {
								msg := fmt.Sprintf("Perizinan santri sedang dikunci sementara hingga %s", formatIzinLockWIB(untilTime))
								if strings.TrimSpace(reasonStr) != "" {
									msg = fmt.Sprintf("Perizinan dikunci (%s) hingga %s", strings.TrimSpace(reasonStr), formatIzinLockWIB(untilTime))
								}
								return utils.SendError(c, fiber.StatusForbidden, msg)
							}
						}
					}
				}
			}

			if santriLockedUntil != "" {
				if lockedUntilTime, ok := parseIzinLockTime(santriLockedUntil); ok && nowWIB.Before(lockedUntilTime) {
					msg := fmt.Sprintf("Izin santri dikunci oleh Pengasuhan/BK hingga %s", formatIzinLockWIB(lockedUntilTime))
					if strings.TrimSpace(santriLockReason) != "" {
						msg += fmt.Sprintf(" (%s)", strings.TrimSpace(santriLockReason))
					}
					return utils.SendError(c, fiber.StatusForbidden, msg)
				}
			}

			if frequentLimit > 0 {
				var izinCount int
				errCount := pool.QueryRow(ctx, `
					SELECT COUNT(*)
					FROM perizinan_records
					WHERE santri_id = $1
						AND status <> 'DITOLAK'
						AND (
							status IN ('MENUNGGU', 'DISETUJUI', 'BERJALAN')
							OR created_at >= (date_trunc('month', NOW() AT TIME ZONE 'Asia/Jakarta') AT TIME ZONE 'Asia/Jakarta')
						)
				`, p.SantriID).Scan(&izinCount)
				if errCount == nil && izinCount >= frequentLimit {
					return utils.SendError(c, fiber.StatusForbidden, fmt.Sprintf("Santri telah mencapai batas kuota pengajuan izin bulan ini (%d kali)", frequentLimit))
				}
			}
		}

		if p.ID == "" {
			p.ID = randomToken("izn")
		}
		if p.QRCodeToken == "" {
			p.QRCodeToken = randomToken("QR")
		}

		if role == models.RoleOrtu {
			p.Status = "MENUNGGU"
		} else if p.Status == "" {
			p.Status = "DISETUJUI"
			usernameVal := c.Locals("username")
			p.DisetujuiOleh, _ = usernameVal.(string)
		}

		_, err := pool.Exec(ctx, `
			INSERT INTO perizinan_records (
				id, santri_id, santri_name, santri_class, gender,
				jenis_izin, alasan, tgl_keluar, tgl_kembali, status,
				diajukan_oleh, disetujui_oleh, qr_code_token, bukti_surat_url
			) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
		`, p.ID, p.SantriID, p.SantriName, p.SantriClass, p.Gender,
			p.JenisIzin, p.Alasan, p.TglKeluar, p.TglKembali, p.Status,
			p.DiajukanOleh, p.DisetujuiOleh, p.QRCodeToken, p.BuktiSuratURL)
		if err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}

		if h != nil {
			payload, _ := json.Marshal(fiber.Map{
				"channel": "perizinan",
				"action":  "created",
				"data":    p,
			})
			h.BroadcastMessage(payload)
		}

		return utils.SendSuccess(c, p, "Permohonan izin berhasil diajukan")
	}
}

func ApprovePerizinan(h *hub.Hub) fiber.Handler {
	return func(c *fiber.Ctx) error {
		type Req struct {
			ID     string `json:"id"`
			Status string `json:"status"`
		}
		var r Req
		if err := c.BodyParser(&r); err != nil || r.ID == "" {
			return utils.SendError(c, fiber.StatusBadRequest, "ID perizinan dibutuhkan")
		}

		pool := database.GetPool()
		if pool == nil {
			return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
		}

		usernameVal := c.Locals("username")
		approvedBy, _ := usernameVal.(string)
		if r.Status == "" {
			r.Status = "DISETUJUI"
		}

		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()

		_, err := pool.Exec(ctx, `
			UPDATE perizinan_records SET
				status = $1,
				disetujui_oleh = $2
			WHERE id = $3
		`, r.Status, approvedBy, r.ID)
		if err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}

		if h != nil {
			payload, _ := json.Marshal(fiber.Map{
				"channel": "perizinan",
				"action":  "status_updated",
				"data":    fiber.Map{"id": r.ID, "status": r.Status, "approvedBy": approvedBy},
			})
			h.BroadcastMessage(payload)
		}

		return utils.SendSuccess(c, nil, "Status perizinan berhasil diperbarui")
	}
}

func VerifyPerizinanQR(h *hub.Hub) fiber.Handler {
	return func(c *fiber.Ctx) error {
		var req models.VerifyPassRequest
		if err := c.BodyParser(&req); err != nil || req.Token == "" {
			return utils.SendError(c, fiber.StatusBadRequest, "Token QR Code dibutuhkan")
		}

		pool := database.GetPool()
		if pool == nil {
			return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
		}

		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()

		var p models.PerizinanRecord
		var wKeluar, wKembali *string
		err := pool.QueryRow(ctx, `
			SELECT 
				id, santri_id, santri_name, santri_class, gender,
				jenis_izin, alasan, tgl_keluar, tgl_kembali, status,
				diajukan_oleh, COALESCE(disetujui_oleh, ''), qr_code_token,
				COALESCE(bukti_surat_url, ''),
				to_char(waktu_keluar_riil, 'YYYY-MM-DD HH24:MI'),
				to_char(waktu_kembali_riil, 'YYYY-MM-DD HH24:MI'),
				COALESCE(petugas_gerbang, ''),
				to_char(created_at, 'YYYY-MM-DD HH24:MI')
			FROM perizinan_records
			WHERE qr_code_token = $1
		`, req.Token).Scan(
			&p.ID, &p.SantriID, &p.SantriName, &p.SantriClass, &p.Gender,
			&p.JenisIzin, &p.Alasan, &p.TglKeluar, &p.TglKembali, &p.Status,
			&p.DiajukanOleh, &p.DisetujuiOleh, &p.QRCodeToken,
			&p.BuktiSuratURL, &wKeluar, &wKembali,
			&p.PetugasGerbang, &p.CreatedAt,
		)
		if err != nil {
			return utils.SendError(c, fiber.StatusNotFound, "Kartu izin tidak ditemukan atau QR Code tidak valid")
		}
		p.WaktuKeluarRiil = wKeluar
		p.WaktuKembaliRiil = wKembali

		usernameVal := c.Locals("username")
		officerName, _ := usernameVal.(string)

		if req.Action == "KELUAR" {
			if strings.ToUpper(p.Status) != "DISETUJUI" {
				return utils.SendError(c, fiber.StatusBadRequest, fmt.Sprintf("Izin belum disetujui (Status: %s)", p.Status))
			}
			nowStr := time.Now().Format("2006-01-02 15:04")
			_, _ = pool.Exec(ctx, `
				UPDATE perizinan_records SET
					waktu_keluar_riil = NOW(),
					status = 'BERJALAN',
					petugas_gerbang = $1
				WHERE id = $2
			`, officerName, p.ID)
			p.Status = "BERJALAN"
			p.WaktuKeluarRiil = &nowStr
			p.PetugasGerbang = officerName
		} else if req.Action == "KEMBALI" {
			nowStr := time.Now().Format("2006-01-02 15:04")
			_, _ = pool.Exec(ctx, `
				UPDATE perizinan_records SET
					waktu_kembali_riil = NOW(),
					status = 'SELESAI',
					petugas_gerbang = $1
				WHERE id = $2
			`, officerName, p.ID)
			p.Status = "SELESAI"
			p.WaktuKembaliRiil = &nowStr
			p.PetugasGerbang = officerName
		}

		if h != nil {
			payload, _ := json.Marshal(fiber.Map{
				"channel": "perizinan",
				"action":  "gate_verified",
				"data":    p,
			})
			h.BroadcastMessage(payload)
		}

		return utils.SendSuccess(c, p, "Verifikasi izin gerbang berhasil")
	}
}

func GetSambangan(c *fiber.Ctx) error {
	santriID := c.Query("santriId")

	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	sql := `
		SELECT 
			id, santri_id, santri_name, gender, wali_name,
			tanggal_sambang, sesi_waktu, jumlah_pengunjung, status,
			COALESCE(catatan, ''), to_char(created_at, 'YYYY-MM-DD HH24:MI')
		FROM sambangan_records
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
		childID := strings.TrimPrefix(userID, "ortu-")
		args = append(args, childID)
		sql += fmt.Sprintf(" AND (santri_id = $%d OR santri_id IN (SELECT id FROM santri WHERE id = $%d OR LOWER(nis) = LOWER($%d)))", len(args), len(args), len(args))
	}

	sql += " ORDER BY tanggal_sambang ASC, created_at DESC LIMIT 500"

	rows, err := pool.Query(ctx, sql, args...)
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}
	defer rows.Close()

	var list []models.SambanganRecord
	for rows.Next() {
		var s models.SambanganRecord
		if err := rows.Scan(
			&s.ID, &s.SantriID, &s.SantriName, &s.Gender, &s.WaliName,
			&s.TanggalSambang, &s.SesiWaktu, &s.JumlahPengunjung, &s.Status,
			&s.Catatan, &s.CreatedAt,
		); err == nil {
			list = append(list, s)
		}
	}

	return c.JSON(fiber.Map{
		"success":   true,
		"sambangan": list,
	})
}

func ortuOwnsSantri(ctx context.Context, userID, username, santriID string) bool {
	pool := database.GetPool()
	if pool == nil || santriID == "" {
		return false
	}
	childID := strings.TrimPrefix(userID, "ortu-")
	var owns bool
	_ = pool.QueryRow(ctx, `
		SELECT EXISTS(
			SELECT 1 FROM santri
			WHERE id = $1 AND (id = $2 OR LOWER(nis) = LOWER($3))
		)
	`, santriID, childID, username).Scan(&owns)
	return owns
}

func isValidSambanganStatus(status string) bool {
	switch status {
	case "TERKONFIRMASI", "DITOLAK", "BATAL", "SELESAI":
		return true
	default:
		return false
	}
}

func validateSambanganDate(tanggal string, nowWIB time.Time) error {
	wib := time.FixedZone("WIB", 7*3600)
	trimmed := strings.TrimSpace(tanggal)
	parsed, err := time.ParseInLocation("2006-01-02", trimmed, wib)
	if err != nil {
		return fmt.Errorf("Format tanggal mudif / kunjungan tidak valid (gunakan YYYY-MM-DD)")
	}
	todayStart := time.Date(nowWIB.Year(), nowWIB.Month(), nowWIB.Day(), 0, 0, 0, 0, wib)
	if parsed.Before(todayStart) {
		return fmt.Errorf("Tanggal mudif / kunjungan tidak boleh lebih awal dari hari ini")
	}
	return nil
}

func shouldCountPerizinanQuota(status string, createdAt time.Time, nowWIB time.Time) bool {
	if status == "DITOLAK" {
		return false
	}
	if status == "MENUNGGU" || status == "DISETUJUI" || status == "BERJALAN" {
		return true
	}
	wib := time.FixedZone("WIB", 7*3600)
	createdWIB := createdAt.In(wib)
	return createdWIB.Year() == nowWIB.Year() && createdWIB.Month() == nowWIB.Month()
}

func CreateSambangan(h *hub.Hub) fiber.Handler {
	return func(c *fiber.Ctx) error {
		var s models.SambanganRecord
		if err := c.BodyParser(&s); err != nil {
			return utils.SendError(c, fiber.StatusBadRequest, "Payload sambangan tidak valid")
		}

		if s.SantriID == "" || s.TanggalSambang == "" || s.SesiWaktu == "" {
			return utils.SendError(c, fiber.StatusBadRequest, "Data santri, tanggal, dan sesi wajib diisi")
		}
		if err := validateSambanganDate(s.TanggalSambang, utils.NowWIB()); err != nil {
			return utils.SendError(c, fiber.StatusBadRequest, err.Error())
		}

		pool := database.GetPool()
		if pool == nil {
			return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
		}

		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()

		role, _ := c.Locals("role").(models.Role)
		if role == models.RoleOrtu {
			userID, _ := c.Locals("user_id").(string)
			username, _ := c.Locals("username").(string)
			if !ortuOwnsSantri(ctx, userID, username, s.SantriID) {
				return utils.SendError(c, fiber.StatusForbidden, "Akses ditolak: Santri tidak terdaftar pada akun wali ini")
			}
			s.Status = "MENUNGGU"
		} else if s.Status == "" {
			s.Status = "TERKONFIRMASI"
		}

		if s.ID == "" {
			s.ID = randomToken("smb")
		}
		if s.JumlahPengunjung <= 0 {
			s.JumlahPengunjung = 2
		}

		_, err := pool.Exec(ctx, `
			INSERT INTO sambangan_records (
				id, santri_id, santri_name, gender, wali_name,
				tanggal_sambang, sesi_waktu, jumlah_pengunjung, status, catatan
			) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
		`, s.ID, s.SantriID, s.SantriName, s.Gender, s.WaliName,
			s.TanggalSambang, s.SesiWaktu, s.JumlahPengunjung, s.Status, s.Catatan)
		if err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}

		if h != nil {
			payload, _ := json.Marshal(fiber.Map{
				"channel": "sambangan",
				"action":  "created",
				"data":    s,
			})
			h.BroadcastMessage(payload)
		}

		return utils.SendSuccess(c, s, "Jadwal mudif / kunjungan berhasil disimpan")
	}
}

func ApproveSambangan(h *hub.Hub) fiber.Handler {
	return func(c *fiber.Ctx) error {
		var req struct {
			ID     string `json:"id"`
			Status string `json:"status"`
		}
		if err := c.BodyParser(&req); err != nil || req.ID == "" {
			return utils.SendError(c, fiber.StatusBadRequest, "ID jadwal mudif / kunjungan dibutuhkan")
		}
		if !isValidSambanganStatus(req.Status) {
			return utils.SendError(c, fiber.StatusBadRequest, "Status mudif / kunjungan tidak valid")
		}

		pool := database.GetPool()
		if pool == nil {
			return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
		}

		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()

		res, err := pool.Exec(ctx, "UPDATE sambangan_records SET status = $1 WHERE id = $2", req.Status, req.ID)
		if err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}
		if res.RowsAffected() == 0 {
			return utils.SendError(c, fiber.StatusNotFound, "Jadwal mudif / kunjungan tidak ditemukan")
		}

		if h != nil {
			payload, _ := json.Marshal(fiber.Map{
				"channel": "sambangan",
				"action":  "status_updated",
				"data":    fiber.Map{"id": req.ID, "status": req.Status},
			})
			h.BroadcastMessage(payload)
		}

		return utils.SendSuccess(c, fiber.Map{"id": req.ID, "status": req.Status}, "Status jadwal mudif / kunjungan berhasil diperbarui")
	}
}

func GetCatatanMusyrif(c *fiber.Ctx) error {
	santriID := c.Query("santriId")

	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	sql := `
		SELECT 
			id, santri_id, santri_name, gender, musyrif_id,
			musyrif_name, periode, adab_sosial_skor, kemandirian_skor,
			kebersihan_kamar_skor, catatan_perkembangan,
			COALESCE(rekomendasi_untuk_wali, ''),
			to_char(created_at, 'YYYY-MM-DD HH24:MI')
		FROM catatan_musyrif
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
		childID := strings.TrimPrefix(userID, "ortu-")
		args = append(args, childID)
		sql += fmt.Sprintf(" AND (santri_id = $%d OR santri_id IN (SELECT id FROM santri WHERE id = $%d OR LOWER(nis) = LOWER($%d)))", len(args), len(args), len(args))
	}

	sql += " ORDER BY created_at DESC LIMIT 200"

	rows, err := pool.Query(ctx, sql, args...)
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}
	defer rows.Close()

	var list []models.CatatanMusyrif
	for rows.Next() {
		var m models.CatatanMusyrif
		if err := rows.Scan(
			&m.ID, &m.SantriID, &m.SantriName, &m.Gender, &m.MusyrifID,
			&m.MusyrifName, &m.Periode, &m.AdabSosialSkor, &m.KemandirianSkor,
			&m.KebersihanKamarSkor, &m.CatatanPerkembangan,
			&m.RekomendasiUntukWali, &m.CreatedAt,
		); err == nil {
			list = append(list, m)
		}
	}

	return c.JSON(fiber.Map{
		"success":        true,
		"catatanMusyrif": list,
	})
}

func CreateCatatanMusyrif(h *hub.Hub) fiber.Handler {
	return func(c *fiber.Ctx) error {
		var m models.CatatanMusyrif
		if err := c.BodyParser(&m); err != nil {
			return utils.SendError(c, fiber.StatusBadRequest, "Payload catatan musyrif tidak valid")
		}

		if m.SantriID == "" || m.CatatanPerkembangan == "" {
			return utils.SendError(c, fiber.StatusBadRequest, "Data santri dan catatan perkembangan wajib diisi")
		}

		pool := database.GetPool()
		if pool == nil {
			return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
		}

		if m.ID == "" {
			m.ID = randomToken("not")
		}

		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()

		_, err := pool.Exec(ctx, `
			INSERT INTO catatan_musyrif (
				id, santri_id, santri_name, gender, musyrif_id,
				musyrif_name, periode, adab_sosial_skor, kemandirian_skor,
				kebersihan_kamar_skor, catatan_perkembangan, rekomendasi_untuk_wali
			) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
		`, m.ID, m.SantriID, m.SantriName, m.Gender, m.MusyrifID,
			m.MusyrifName, m.Periode, m.AdabSosialSkor, m.KemandirianSkor,
			m.KebersihanKamarSkor, m.CatatanPerkembangan, m.RekomendasiUntukWali)
		if err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}

		if h != nil {
			payload, _ := json.Marshal(fiber.Map{
				"channel": "catatan_musyrif",
				"action":  "created",
				"data":    m,
			})
			h.BroadcastMessage(payload)
		}

		return utils.SendSuccess(c, m, "Catatan ulasan musyrif berhasil disimpan")
	}
}

func DeletePerizinan(c *fiber.Ctx) error {
	id := c.Query("id")
	if id == "" {
		return utils.SendError(c, fiber.StatusBadRequest, "ID perizinan dibutuhkan")
	}

	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	_, err := pool.Exec(ctx, "DELETE FROM perizinan_records WHERE id = $1", id)
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}

	return utils.SendSuccess(c, nil, "Data perizinan berhasil dihapus")
}

func UpdatePerizinan(h *hub.Hub) fiber.Handler {
	return func(c *fiber.Ctx) error {
		var req struct {
			ID            string `json:"id"`
			JenisIzin     string `json:"jenisIzin"`
			Alasan        string `json:"alasan"`
			TglKeluar     string `json:"tglKeluar"`
			TglKembali    string `json:"tglKembali"`
			Status        string `json:"status"`
			BuktiSuratURL string `json:"buktiSuratUrl"`
		}
		if err := c.BodyParser(&req); err != nil || req.ID == "" {
			return utils.SendError(c, fiber.StatusBadRequest, "Data perizinan tidak valid")
		}

		pool := database.GetPool()
		if pool == nil {
			return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
		}

		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()

		_, err := pool.Exec(ctx, `
			UPDATE perizinan_records SET
				jenis_izin = COALESCE(NULLIF($1, ''), jenis_izin),
				alasan = COALESCE(NULLIF($2, ''), alasan),
				tgl_keluar = COALESCE(NULLIF($3, ''), tgl_keluar),
				tgl_kembali = COALESCE(NULLIF($4, ''), tgl_kembali),
				status = COALESCE(NULLIF($5, ''), status),
				bukti_surat_url = COALESCE(NULLIF($6, ''), bukti_surat_url)
			WHERE id = $7
		`, req.JenisIzin, req.Alasan, req.TglKeluar, req.TglKembali, req.Status, req.BuktiSuratURL, req.ID)
		if err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}

		if h != nil {
			payload, _ := json.Marshal(fiber.Map{
				"channel": "monitoring",
				"action":  "perizinan_updated",
				"data":    req,
			})
			h.BroadcastMessage(payload)
		}

		return utils.SendSuccess(c, req, "Perizinan santri berhasil diperbarui")
	}
}

func DeleteSambangan(c *fiber.Ctx) error {
	id := c.Query("id")
	if id == "" {
		return utils.SendError(c, fiber.StatusBadRequest, "ID sambangan dibutuhkan")
	}

	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	_, err := pool.Exec(ctx, "DELETE FROM sambangan_records WHERE id = $1", id)
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}

	return utils.SendSuccess(c, nil, "Jadwal mudif / kunjungan berhasil dihapus")
}

func GetKeaktifan(c *fiber.Ctx) error {
	santriID := c.Query("santriId")
	gender := c.Query("gender")

	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	sql := `
		SELECT 
			id, santri_id, santri_name, COALESCE(santri_class, ''), COALESCE(gender, 'L'),
			nama_kegiatan, COALESCE(kategori, 'Ekstrakurikuler'), COALESCE(peran, 'Peserta'),
			COALESCE(tingkat, 'Pesantren'), COALESCE(tanggal, ''), COALESCE(poin_apresiasi, 0),
			COALESCE(catatan, ''), COALESCE(pembina_id, ''), COALESCE(pembina_name, ''),
			to_char(created_at, 'YYYY-MM-DD HH24:MI:SS')
		FROM keaktifan_records
		WHERE 1=1
	`
	var args []interface{}

	if santriID != "" {
		args = append(args, santriID)
		sql += fmt.Sprintf(" AND santri_id = $%d", len(args))
	}
	if gender != "" && gender != "ALL" {
		args = append(args, gender)
		sql += fmt.Sprintf(" AND gender = $%d", len(args))
	}

	roleVal := c.Locals("role")
	role, _ := roleVal.(models.Role)
	if role == models.RoleOrtu {
		userIDVal := c.Locals("user_id")
		userID, _ := userIDVal.(string)
		childID := strings.TrimPrefix(userID, "ortu-")
		args = append(args, childID)
		sql += fmt.Sprintf(" AND (santri_id = $%d OR santri_id IN (SELECT id FROM santri WHERE id = $%d OR LOWER(nis) = LOWER($%d)))", len(args), len(args), len(args))
	}

	sql += " ORDER BY created_at DESC LIMIT 500"

	rows, err := pool.Query(ctx, sql, args...)
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}
	defer rows.Close()

	list := make([]models.KeaktifanRecord, 0)
	for rows.Next() {
		var k models.KeaktifanRecord
		if err := rows.Scan(
			&k.ID, &k.SantriID, &k.SantriName, &k.SantriClass, &k.Gender,
			&k.NamaKegiatan, &k.Kategori, &k.Peran, &k.Tingkat,
			&k.Tanggal, &k.PoinApresiasi, &k.Catatan, &k.PembinaID,
			&k.PembinaName, &k.CreatedAt,
		); err == nil {
			list = append(list, k)
		}
	}

	return c.JSON(fiber.Map{
		"success":   true,
		"keaktifan": list,
	})
}

func CreateKeaktifan(h *hub.Hub) fiber.Handler {
	return func(c *fiber.Ctx) error {
		var k models.KeaktifanRecord
		if err := c.BodyParser(&k); err != nil {
			return utils.SendError(c, fiber.StatusBadRequest, "Payload keaktifan tidak valid")
		}
		if strings.TrimSpace(k.SantriID) == "" || strings.TrimSpace(k.NamaKegiatan) == "" {
			return utils.SendError(c, fiber.StatusBadRequest, "Santri dan nama kegiatan wajib diisi")
		}

		pool := database.GetPool()
		if pool == nil {
			return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
		}

		ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()

		var sName, sClass, sGender string
		if err := pool.QueryRow(ctx, "SELECT name, class, gender FROM santri WHERE id = $1", k.SantriID).Scan(&sName, &sClass, &sGender); err == nil {
			if k.SantriName == "" {
				k.SantriName = sName
			}
			if k.SantriClass == "" {
				k.SantriClass = sClass
			}
			if k.Gender == "" {
				k.Gender = sGender
			}
		}

		if k.ID == "" {
			k.ID = randomToken("kkt")
		}
		if k.Tanggal == "" {
			k.Tanggal = utils.NowWIB().Format("2006-01-02")
		}
		if k.Kategori == "" {
			k.Kategori = "Ekstrakurikuler"
		}
		if k.Peran == "" {
			k.Peran = "Peserta"
		}
		if k.Tingkat == "" {
			k.Tingkat = "Pesantren"
		}

		if uid, ok := c.Locals("user_id").(string); ok && k.PembinaID == "" {
			k.PembinaID = uid
		}
		if uname, ok := c.Locals("name").(string); ok && k.PembinaName == "" {
			k.PembinaName = uname
		}

		_, err := pool.Exec(ctx, `
			INSERT INTO keaktifan_records (
				id, santri_id, santri_name, santri_class, gender,
				nama_kegiatan, kategori, peran, tingkat, tanggal,
				poin_apresiasi, catatan, pembina_id, pembina_name, created_at
			) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,NOW())
		`, k.ID, k.SantriID, k.SantriName, k.SantriClass, k.Gender,
			k.NamaKegiatan, k.Kategori, k.Peran, k.Tingkat, k.Tanggal,
			k.PoinApresiasi, k.Catatan, k.PembinaID, k.PembinaName)
		if err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}

		k.CreatedAt = utils.FormatWIBDateTime(utils.NowWIB())
		if h != nil {
			payload, _ := json.Marshal(fiber.Map{
				"channel": "keaktifan",
				"action":  "create",
				"data":    k,
			})
			h.BroadcastMessage(payload)
		}

		return utils.SendSuccess(c, k, "Catatan keaktifan santri berhasil disimpan")
	}
}

func DeleteKeaktifan(c *fiber.Ctx) error {
	id := c.Query("id")
	if id == "" {
		return utils.SendError(c, fiber.StatusBadRequest, "ID keaktifan dibutuhkan")
	}

	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	_, err := pool.Exec(ctx, "DELETE FROM keaktifan_records WHERE id = $1", id)
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}

	return utils.SendSuccess(c, nil, "Data keaktifan berhasil dihapus")
}

func GetPerizinanSettings(c *fiber.Ctx) error {
	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	var raw []byte
	settingsMap := map[string]interface{}{}
	if err := pool.QueryRow(ctx, "SELECT value FROM app_settings WHERE key = 'general' LIMIT 1").Scan(&raw); err == nil {
		_ = json.Unmarshal(raw, &settingsMap)
	}

	active, _ := settingsMap["izinGlobalLockActive"].(bool)
	untilStr, _ := settingsMap["izinGlobalLockUntil"].(string)
	reasonStr, _ := settingsMap["izinGlobalLockReason"].(string)
	scopeStr, _ := settingsMap["izinGlobalLockScope"].(string)
	lockedByStr, _ := settingsMap["izinGlobalLockedBy"].(string)
	frequentLimit := 3.0
	if fl, ok := settingsMap["izinFrequentLimit"].(float64); ok && fl > 0 {
		frequentLimit = fl
	}
	if scopeStr == "" {
		scopeStr = "Semua"
	}

	return c.JSON(fiber.Map{
		"success": true,
		"settings": fiber.Map{
			"izinGlobalLockActive": active,
			"izinGlobalLockUntil":  untilStr,
			"izinGlobalLockReason": reasonStr,
			"izinGlobalLockScope":  scopeStr,
			"izinGlobalLockedBy":   lockedByStr,
			"izinFrequentLimit":    int(frequentLimit),
		},
	})
}

func UpdatePerizinanSettings(h *hub.Hub) fiber.Handler {
	return func(c *fiber.Ctx) error {
		var req struct {
			IzinGlobalLockActive bool   `json:"izinGlobalLockActive"`
			IzinGlobalLockUntil  string `json:"izinGlobalLockUntil"`
			IzinGlobalLockReason string `json:"izinGlobalLockReason"`
			IzinGlobalLockScope  string `json:"izinGlobalLockScope"`
			IzinFrequentLimit    int    `json:"izinFrequentLimit"`
		}
		if err := c.BodyParser(&req); err != nil {
			return utils.SendError(c, fiber.StatusBadRequest, "Payload pengaturan perizinan tidak valid")
		}

		pool := database.GetPool()
		if pool == nil {
			return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
		}

		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()

		settingsMap := map[string]interface{}{}
		var raw []byte
		if err := pool.QueryRow(ctx, "SELECT value FROM app_settings WHERE key = 'general' LIMIT 1").Scan(&raw); err == nil {
			_ = json.Unmarshal(raw, &settingsMap)
		}

		actorName := "Pengasuhan"
		if uid, ok := c.Locals("user_id").(string); ok && uid != "" {
			var dbName string
			if errName := pool.QueryRow(ctx, "SELECT name FROM users WHERE id = $1 LIMIT 1", uid).Scan(&dbName); errName == nil && dbName != "" {
				actorName = dbName
			} else if uname, okU := c.Locals("username").(string); okU && uname != "" {
				actorName = uname
			}
		}

		if req.IzinGlobalLockActive {
			if _, ok := parseIzinLockTime(req.IzinGlobalLockUntil); !ok {
				return utils.SendError(c, fiber.StatusBadRequest, "Tanggal & waktu buka otomatis wajib diisi dengan benar")
			}
		}

		scope := strings.TrimSpace(req.IzinGlobalLockScope)
		if scope == "" {
			scope = "Semua"
		}
		freqLimit := req.IzinFrequentLimit
		if freqLimit <= 0 {
			freqLimit = 3
		}

		settingsMap["izinGlobalLockActive"] = req.IzinGlobalLockActive
		settingsMap["izinGlobalLockUntil"] = strings.TrimSpace(req.IzinGlobalLockUntil)
		settingsMap["izinGlobalLockReason"] = strings.TrimSpace(req.IzinGlobalLockReason)
		settingsMap["izinGlobalLockScope"] = scope
		if req.IzinGlobalLockActive {
			settingsMap["izinGlobalLockedBy"] = actorName
		} else {
			settingsMap["izinGlobalLockedBy"] = ""
		}
		settingsMap["izinFrequentLimit"] = freqLimit

		bytesData, err := json.Marshal(settingsMap)
		if err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, "Gagal menyimpan pengaturan")
		}

		_, err = pool.Exec(ctx, `
			INSERT INTO app_settings (key, value)
			VALUES ('general', $1)
			ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value
		`, bytesData)
		if err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}

		if h != nil {
			payload, _ := json.Marshal(fiber.Map{
				"channel": "perizinan",
				"action":  "settings_updated",
				"data":    settingsMap,
			})
			h.BroadcastMessage(payload)
		}

		return utils.SendSuccess(c, fiber.Map{
			"izinGlobalLockActive": req.IzinGlobalLockActive,
			"izinGlobalLockUntil":  strings.TrimSpace(req.IzinGlobalLockUntil),
			"izinGlobalLockReason": strings.TrimSpace(req.IzinGlobalLockReason),
			"izinGlobalLockScope":  scope,
			"izinGlobalLockedBy":   settingsMap["izinGlobalLockedBy"],
			"izinFrequentLimit":    freqLimit,
		}, "Pengaturan pembatasan izin berhasil disimpan")
	}
}

func UpdateSantriIzinLock(h *hub.Hub) fiber.Handler {
	return func(c *fiber.Ctx) error {
		var req struct {
			SantriID        string `json:"santriId"`
			IzinLockedUntil string `json:"izinLockedUntil"`
			IzinLockReason  string `json:"izinLockReason"`
		}
		if err := c.BodyParser(&req); err != nil || strings.TrimSpace(req.SantriID) == "" {
			return utils.SendError(c, fiber.StatusBadRequest, "ID Santri wajib diisi")
		}

		pool := database.GetPool()
		if pool == nil {
			return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
		}

		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()

		lockedUntil := strings.TrimSpace(req.IzinLockedUntil)
		lockReason := strings.TrimSpace(req.IzinLockReason)
		lockedBy := ""

		if lockedUntil != "" {
			if _, ok := parseIzinLockTime(lockedUntil); !ok {
				return utils.SendError(c, fiber.StatusBadRequest, "Format tanggal buka kunci tidak valid")
			}
			lockedBy = "Pengasuhan"
			if uid, ok := c.Locals("user_id").(string); ok && uid != "" {
				var dbName string
				if errName := pool.QueryRow(ctx, "SELECT name FROM users WHERE id = $1 LIMIT 1", uid).Scan(&dbName); errName == nil && dbName != "" {
					lockedBy = dbName
				} else if uname, okU := c.Locals("username").(string); okU && uname != "" {
					lockedBy = uname
				}
			}
		} else {
			lockReason = ""
		}

		_, err := pool.Exec(ctx, `
			UPDATE santri SET
				izin_locked_until = $1,
				izin_lock_reason = $2,
				izin_locked_by = $3,
				updated_at = NOW()
			WHERE id = $4
		`, lockedUntil, lockReason, lockedBy, strings.TrimSpace(req.SantriID))
		if err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}

		if h != nil {
			payload, _ := json.Marshal(fiber.Map{
				"channel": "perizinan",
				"action":  "santri_lock_updated",
				"data": fiber.Map{
					"santriId":        req.SantriID,
					"izinLockedUntil": lockedUntil,
					"izinLockReason":  lockReason,
					"izinLockedBy":    lockedBy,
				},
			})
			h.BroadcastMessage(payload)
		}

		msg := "Kunci izin santri dibuka"
		if lockedUntil != "" {
			msg = "Izin santri berhasil dikunci"
		}
		return utils.SendSuccess(c, fiber.Map{
			"santriId":        req.SantriID,
			"izinLockedUntil": lockedUntil,
			"izinLockReason":  lockReason,
			"izinLockedBy":    lockedBy,
		}, msg)
	}
}
