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

func GetKmiMapel(c *fiber.Ctx) error {
	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 8*time.Second)
	defer cancel()

	actorGender := ResolveStaffGender(ctx, pool, c)
	role, _ := c.Locals("role").(models.Role)

	sql := `
		SELECT id, code, name, COALESCE(kelompok, 'Kitab'), COALESCE(tingkat, 'Semua'),
			COALESCE(gender, 'Semua'), COALESCE(is_active, true),
			COALESCE(to_char(created_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD HH24:MI'), '')
		FROM kmi_mapel
		WHERE 1=1
	`
	var args []interface{}
	if actorGender != "" {
		args = append(args, actorGender)
		sql += fmt.Sprintf(" AND (gender = 'Semua' OR gender = $%d)", len(args))
	} else if role == models.RoleOrtu {
		sql += " AND is_active = true"
	}
	if q := strings.TrimSpace(c.Query("gender")); q != "" && q != "ALL" && actorGender == "" {
		args = append(args, q)
		sql += fmt.Sprintf(" AND (gender = 'Semua' OR gender = $%d)", len(args))
	}
	if k := strings.TrimSpace(c.Query("kelompok")); k != "" && k != "ALL" {
		args = append(args, k)
		sql += fmt.Sprintf(" AND kelompok = $%d", len(args))
	}
	sql += " ORDER BY code ASC"

	rows, err := pool.Query(ctx, sql, args...)
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}
	defer rows.Close()

	list := make([]models.KmiMapelRecord, 0)
	for rows.Next() {
		var m models.KmiMapelRecord
		if err := rows.Scan(&m.ID, &m.Code, &m.Name, &m.Kelompok, &m.Tingkat, &m.Gender, &m.IsActive, &m.CreatedAt); err == nil {
			list = append(list, m)
		}
	}
	return c.JSON(fiber.Map{"success": true, "kmiMapel": list})
}

func CreateKmiMapel(h *hub.Hub) fiber.Handler {
	return func(c *fiber.Ctx) error {
		pool := database.GetPool()
		if pool == nil {
			return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
		}
		var body models.KmiMapelRecord
		if err := c.BodyParser(&body); err != nil {
			return utils.SendError(c, fiber.StatusBadRequest, "Payload mapel KMI tidak valid")
		}
		code := strings.ToUpper(strings.TrimSpace(body.Code))
		name := strings.TrimSpace(body.Name)
		if code == "" || name == "" {
			return utils.SendError(c, fiber.StatusBadRequest, "Kode dan nama mapel wajib diisi")
		}
		kelompok := strings.TrimSpace(body.Kelompok)
		if kelompok == "" {
			kelompok = "Kitab"
		}
		tingkat := strings.TrimSpace(body.Tingkat)
		if tingkat == "" {
			tingkat = "Semua"
		}
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		role, _ := c.Locals("role").(models.Role)
		actorGender := ""
		if role == models.RoleKMI {
			actorGender = ResolveStaffGender(ctx, pool, c)
		}
		gender := strings.TrimSpace(body.Gender)
		if actorGender != "" {
			gender = actorGender
		} else if gender == "" {
			gender = "Semua"
		}
		id := fmt.Sprintf("kmi-mapel-%d", time.Now().UnixNano())
		if _, err := pool.Exec(ctx, `
			INSERT INTO kmi_mapel (id, code, name, kelompok, tingkat, gender, is_active, created_at, updated_at)
			VALUES ($1,$2,$3,$4,$5,$6,$7,NOW(),NOW())
		`, id, code, name, kelompok, tingkat, gender, body.IsActive); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}
		BroadcastKmiEvent(h, "kmi:mapel", "create", map[string]interface{}{"id": id})
		body.ID = id
		body.Code = code
		body.Name = name
		body.Kelompok = kelompok
		body.Tingkat = tingkat
		body.Gender = gender
		return utils.SendSuccess(c, body, "Mapel KMI ditambahkan")
	}
}

func UpdateKmiMapel(h *hub.Hub) fiber.Handler {
	return func(c *fiber.Ctx) error {
		pool := database.GetPool()
		if pool == nil {
			return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
		}
		var body models.KmiMapelRecord
		if err := c.BodyParser(&body); err != nil || strings.TrimSpace(body.ID) == "" {
			return utils.SendError(c, fiber.StatusBadRequest, "ID mapel KMI dibutuhkan")
		}
		code := strings.ToUpper(strings.TrimSpace(body.Code))
		name := strings.TrimSpace(body.Name)
		if code == "" || name == "" {
			return utils.SendError(c, fiber.StatusBadRequest, "Kode dan nama mapel wajib diisi")
		}
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		var oldGender string
		if err := pool.QueryRow(ctx, "SELECT COALESCE(gender, 'Semua') FROM kmi_mapel WHERE id = $1", body.ID).Scan(&oldGender); err != nil {
			return utils.SendError(c, fiber.StatusNotFound, "Mapel KMI tidak ditemukan")
		}
		role, _ := c.Locals("role").(models.Role)
		actorGender := ""
		if role == models.RoleKMI {
			actorGender = ResolveStaffGender(ctx, pool, c)
		}
		if actorGender != "" && oldGender != "Semua" && !strings.EqualFold(oldGender, actorGender) {
			return utils.SendError(c, fiber.StatusForbidden, "Akses ditolak untuk mapel unit "+oldGender)
		}
		gender := strings.TrimSpace(body.Gender)
		if actorGender != "" {
			gender = actorGender
		} else if gender == "" {
			gender = oldGender
		}
		kelompok := strings.TrimSpace(body.Kelompok)
		if kelompok == "" {
			kelompok = "Kitab"
		}
		tingkat := strings.TrimSpace(body.Tingkat)
		if tingkat == "" {
			tingkat = "Semua"
		}
		if _, err := pool.Exec(ctx, `
			UPDATE kmi_mapel SET
				code = $1, name = $2, kelompok = $3, tingkat = $4, gender = $5, is_active = $6, updated_at = NOW()
			WHERE id = $7
		`, code, name, kelompok, tingkat, gender, body.IsActive, body.ID); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}
		if _, err := pool.Exec(ctx, "UPDATE kmi_jadwal SET mapel_name = $1, updated_at = NOW() WHERE mapel_id = $2", name, body.ID); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}
		BroadcastKmiEvent(h, "kmi:mapel", "update", map[string]interface{}{"id": body.ID})
		body.Code = code
		body.Name = name
		body.Kelompok = kelompok
		body.Tingkat = tingkat
		body.Gender = gender
		return utils.SendSuccess(c, body, "Mapel KMI diperbarui")
	}
}

func DeleteKmiMapel(h *hub.Hub) fiber.Handler {
	return func(c *fiber.Ctx) error {
		pool := database.GetPool()
		if pool == nil {
			return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
		}
		id := strings.TrimSpace(c.Query("id"))
		if id == "" {
			return utils.SendError(c, fiber.StatusBadRequest, "Parameter id dibutuhkan")
		}
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		var oldGender string
		if err := pool.QueryRow(ctx, "SELECT COALESCE(gender, 'Semua') FROM kmi_mapel WHERE id = $1", id).Scan(&oldGender); err != nil {
			return utils.SendError(c, fiber.StatusNotFound, "Mapel KMI tidak ditemukan")
		}
		role, _ := c.Locals("role").(models.Role)
		if role == models.RoleKMI {
			if actorGender := ResolveStaffGender(ctx, pool, c); actorGender != "" && oldGender != "Semua" && !strings.EqualFold(oldGender, actorGender) {
				return utils.SendError(c, fiber.StatusForbidden, "Akses ditolak untuk mapel unit "+oldGender)
			}
		}
		var used int
		_ = pool.QueryRow(ctx, "SELECT COUNT(*)::int FROM kmi_jadwal WHERE mapel_id = $1", id).Scan(&used)
		if used > 0 {
			return utils.SendError(c, fiber.StatusBadRequest, "Mapel masih digunakan pada jadwal KBM")
		}
		if _, err := pool.Exec(ctx, "DELETE FROM kmi_mapel WHERE id = $1", id); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}
		BroadcastKmiEvent(h, "kmi:mapel", "delete", map[string]interface{}{"id": id})
		return utils.SendSuccess(c, nil, "Mapel KMI dihapus")
	}
}

func GetKmiJadwal(c *fiber.Ctx) error {
	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 8*time.Second)
	defer cancel()

	actorGender := ResolveStaffGender(ctx, pool, c)
	sql := `
		SELECT id, day_of_week, jp_slot, class, COALESCE(gender, 'Putra'),
			COALESCE(mapel_id, ''), COALESCE(mapel_name, ''),
			COALESCE(guru_id, ''), COALESCE(guru_name, ''),
			COALESCE(academic_year, ''), COALESCE(semester, ''),
			COALESCE(is_active, true),
			COALESCE(to_char(created_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD HH24:MI'), '')
		FROM kmi_jadwal
		WHERE 1=1
	`
	var args []interface{}
	if actorGender != "" {
		args = append(args, actorGender)
		sql += fmt.Sprintf(" AND (gender = 'Semua' OR gender = $%d)", len(args))
	} else if g := strings.TrimSpace(c.Query("gender")); g != "" && g != "ALL" {
		args = append(args, g)
		sql += fmt.Sprintf(" AND (gender = 'Semua' OR gender = $%d)", len(args))
	}
	if cls := strings.TrimSpace(c.Query("class")); cls != "" && cls != "ALL" {
		args = append(args, cls)
		sql += fmt.Sprintf(" AND class = $%d", len(args))
	}
	if mid := strings.TrimSpace(c.Query("mapelId")); mid != "" {
		args = append(args, mid)
		sql += fmt.Sprintf(" AND mapel_id = $%d", len(args))
	}
	if gid := strings.TrimSpace(c.Query("guruId")); gid != "" {
		args = append(args, gid)
		sql += fmt.Sprintf(" AND guru_id = $%d", len(args))
	}
	sql += " ORDER BY day_of_week ASC, jp_slot ASC, class ASC"

	rows, err := pool.Query(ctx, sql, args...)
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}
	defer rows.Close()

	list := make([]models.KmiJadwalRecord, 0)
	for rows.Next() {
		var r models.KmiJadwalRecord
		if err := rows.Scan(
			&r.ID, &r.DayOfWeek, &r.JpSlot, &r.Class, &r.Gender,
			&r.MapelID, &r.MapelName, &r.GuruID, &r.GuruName,
			&r.AcademicYear, &r.Semester, &r.IsActive, &r.CreatedAt,
		); err == nil {
			list = append(list, r)
		}
	}
	return c.JSON(fiber.Map{"success": true, "kmiJadwal": list})
}

func CreateKmiJadwal(h *hub.Hub) fiber.Handler {
	return func(c *fiber.Ctx) error {
		pool := database.GetPool()
		if pool == nil {
			return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
		}
		var body models.KmiJadwalRecord
		if err := c.BodyParser(&body); err != nil {
			return utils.SendError(c, fiber.StatusBadRequest, "Payload jadwal KMI tidak valid")
		}
		cls := strings.TrimSpace(body.Class)
		if cls == "" || body.DayOfWeek < 0 || body.DayOfWeek > 6 || body.JpSlot <= 0 || strings.TrimSpace(body.MapelID) == "" {
			return utils.SendError(c, fiber.StatusBadRequest, "Hari, JP, kelas, dan mapel wajib diisi dengan benar")
		}
		ctx, cancel := context.WithTimeout(context.Background(), 8*time.Second)
		defer cancel()

		actorGender := ""
		if role, _ := c.Locals("role").(models.Role); role == models.RoleKMI {
			actorGender = ResolveStaffGender(ctx, pool, c)
		}
		var classGender string
		_ = pool.QueryRow(ctx, "SELECT COALESCE(gender, 'Putra') FROM classes WHERE name = $1 LIMIT 1", cls).Scan(&classGender)
		gender := strings.TrimSpace(body.Gender)
		if classGender != "" {
			gender = classGender
		}
		if actorGender != "" && gender != "" && !strings.EqualFold(actorGender, gender) {
			return utils.SendError(c, fiber.StatusForbidden, "Akses ditolak: kelas berada di luar unit gender Anda")
		}
		if gender == "" {
			gender = "Putra"
		}
		var mapelName string
		if err := pool.QueryRow(ctx, "SELECT name FROM kmi_mapel WHERE id = $1", strings.TrimSpace(body.MapelID)).Scan(&mapelName); err != nil {
			return utils.SendError(c, fiber.StatusBadRequest, "Mapel KMI tidak ditemukan")
		}
		settings := LoadKmiSettings(ctx, pool)
		semester := strings.TrimSpace(body.Semester)
		if semester == "" {
			semester = settings.ActiveSemester
		}
		year := strings.TrimSpace(body.AcademicYear)
		if year == "" {
			year = settings.AcademicYear
		}
		id := fmt.Sprintf("kmi-jad-%d", time.Now().UnixNano())
		if _, err := pool.Exec(ctx, `
			INSERT INTO kmi_jadwal (
				id, day_of_week, jp_slot, class, gender, mapel_id, mapel_name,
				guru_id, guru_name, academic_year, semester, is_active, created_at, updated_at
			) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,NOW(),NOW())
		`, id, body.DayOfWeek, body.JpSlot, cls, gender, body.MapelID, mapelName,
			strings.TrimSpace(body.GuruID), strings.TrimSpace(body.GuruName), year, semester, body.IsActive); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}
		BroadcastKmiEvent(h, "kmi:jadwal", "create", map[string]interface{}{"id": id})
		body.ID = id
		body.Class = cls
		body.Gender = gender
		body.MapelName = mapelName
		body.Semester = semester
		body.AcademicYear = year
		return utils.SendSuccess(c, body, "Jadwal KMI ditambahkan")
	}
}

func UpdateKmiJadwal(h *hub.Hub) fiber.Handler {
	return func(c *fiber.Ctx) error {
		pool := database.GetPool()
		if pool == nil {
			return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
		}
		var body models.KmiJadwalRecord
		if err := c.BodyParser(&body); err != nil || strings.TrimSpace(body.ID) == "" {
			return utils.SendError(c, fiber.StatusBadRequest, "ID jadwal KMI dibutuhkan")
		}
		cls := strings.TrimSpace(body.Class)
		if cls == "" || body.DayOfWeek < 0 || body.DayOfWeek > 6 || body.JpSlot <= 0 || strings.TrimSpace(body.MapelID) == "" {
			return utils.SendError(c, fiber.StatusBadRequest, "Hari, JP, kelas, dan mapel wajib diisi dengan benar")
		}
		ctx, cancel := context.WithTimeout(context.Background(), 8*time.Second)
		defer cancel()

		var oldGender string
		if err := pool.QueryRow(ctx, "SELECT COALESCE(gender, 'Putra') FROM kmi_jadwal WHERE id = $1", body.ID).Scan(&oldGender); err != nil {
			return utils.SendError(c, fiber.StatusNotFound, "Jadwal KMI tidak ditemukan")
		}
		actorGender := ""
		if role, _ := c.Locals("role").(models.Role); role == models.RoleKMI {
			actorGender = ResolveStaffGender(ctx, pool, c)
		}
		if actorGender != "" && oldGender != "Semua" && !strings.EqualFold(actorGender, oldGender) {
			return utils.SendError(c, fiber.StatusForbidden, "Akses ditolak untuk jadwal unit "+oldGender)
		}
		var classGender string
		_ = pool.QueryRow(ctx, "SELECT COALESCE(gender, 'Putra') FROM classes WHERE name = $1 LIMIT 1", cls).Scan(&classGender)
		gender := oldGender
		if classGender != "" {
			gender = classGender
		} else if strings.TrimSpace(body.Gender) != "" {
			gender = strings.TrimSpace(body.Gender)
		}
		if actorGender != "" && !strings.EqualFold(actorGender, gender) {
			return utils.SendError(c, fiber.StatusForbidden, "Akses ditolak: kelas berada di luar unit gender Anda")
		}
		var mapelName string
		if err := pool.QueryRow(ctx, "SELECT name FROM kmi_mapel WHERE id = $1", strings.TrimSpace(body.MapelID)).Scan(&mapelName); err != nil {
			return utils.SendError(c, fiber.StatusBadRequest, "Mapel KMI tidak ditemukan")
		}
		settings := LoadKmiSettings(ctx, pool)
		semester := strings.TrimSpace(body.Semester)
		if semester == "" {
			semester = settings.ActiveSemester
		}
		year := strings.TrimSpace(body.AcademicYear)
		if year == "" {
			year = settings.AcademicYear
		}
		if _, err := pool.Exec(ctx, `
			UPDATE kmi_jadwal SET
				day_of_week = $1, jp_slot = $2, class = $3, gender = $4,
				mapel_id = $5, mapel_name = $6, guru_id = $7, guru_name = $8,
				academic_year = $9, semester = $10, is_active = $11, updated_at = NOW()
			WHERE id = $12
		`, body.DayOfWeek, body.JpSlot, cls, gender, body.MapelID, mapelName,
			strings.TrimSpace(body.GuruID), strings.TrimSpace(body.GuruName), year, semester, body.IsActive, body.ID); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}
		BroadcastKmiEvent(h, "kmi:jadwal", "update", map[string]interface{}{"id": body.ID})
		body.Class = cls
		body.Gender = gender
		body.MapelName = mapelName
		body.Semester = semester
		body.AcademicYear = year
		return utils.SendSuccess(c, body, "Jadwal KMI diperbarui")
	}
}

func DeleteKmiJadwal(h *hub.Hub) fiber.Handler {
	return func(c *fiber.Ctx) error {
		pool := database.GetPool()
		if pool == nil {
			return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
		}
		id := strings.TrimSpace(c.Query("id"))
		if id == "" {
			return utils.SendError(c, fiber.StatusBadRequest, "Parameter id dibutuhkan")
		}
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		var gender string
		if err := pool.QueryRow(ctx, "SELECT COALESCE(gender, 'Putra') FROM kmi_jadwal WHERE id = $1", id).Scan(&gender); err != nil {
			return utils.SendError(c, fiber.StatusNotFound, "Jadwal KMI tidak ditemukan")
		}
		if role, _ := c.Locals("role").(models.Role); role == models.RoleKMI {
			if actorGender := ResolveStaffGender(ctx, pool, c); actorGender != "" && !strings.EqualFold(actorGender, gender) {
				return utils.SendError(c, fiber.StatusForbidden, "Akses ditolak untuk jadwal unit "+gender)
			}
		}
		if _, err := pool.Exec(ctx, "DELETE FROM kmi_jadwal WHERE id = $1", id); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}
		BroadcastKmiEvent(h, "kmi:jadwal", "delete", map[string]interface{}{"id": id})
		return utils.SendSuccess(c, nil, "Jadwal KMI dihapus")
	}
}

func GetKmiJurnal(c *fiber.Ctx) error {
	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 8*time.Second)
	defer cancel()

	sql := `
		SELECT id, date, class, COALESCE(gender, 'Putra'), jp_slot,
			COALESCE(mapel_id, ''), COALESCE(mapel_name, ''), COALESCE(materi, ''),
			COALESCE(guru_id, ''), COALESCE(guru_name, ''),
			COALESCE(semester, ''), COALESCE(academic_year, ''),
			COALESCE(updated_by, ''),
			COALESCE(to_char(updated_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD HH24:MI'), '')
		FROM kmi_jurnal
		WHERE 1=1
	`
	var args []interface{}
	if actorGender := ResolveStaffGender(ctx, pool, c); actorGender != "" {
		args = append(args, actorGender)
		sql += fmt.Sprintf(" AND (gender = 'Semua' OR gender = $%d)", len(args))
	}
	if isOrtu, ortuSID, uname := ParseOrtuKmiFilter(c); isOrtu {
		args = append(args, ortuSID, uname)
		sIdx := len(args) - 1
		uIdx := len(args)
		sql += fmt.Sprintf(" AND class IN (SELECT class FROM santri WHERE id = $%d OR LOWER(nis) = LOWER($%d))", sIdx, uIdx)
	}
	if d := strings.TrimSpace(c.Query("date")); d != "" {
		args = append(args, d)
		sql += fmt.Sprintf(" AND date = $%d", len(args))
	}
	if cls := strings.TrimSpace(c.Query("class")); cls != "" && cls != "ALL" {
		args = append(args, cls)
		sql += fmt.Sprintf(" AND class = $%d", len(args))
	}
	sql += " ORDER BY date DESC, class ASC, jp_slot ASC LIMIT 3000"

	rows, err := pool.Query(ctx, sql, args...)
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}
	defer rows.Close()

	list := make([]models.KmiJurnalRecord, 0)
	for rows.Next() {
		var r models.KmiJurnalRecord
		if err := rows.Scan(
			&r.ID, &r.Date, &r.Class, &r.Gender, &r.JpSlot,
			&r.MapelID, &r.MapelName, &r.Materi, &r.GuruID, &r.GuruName,
			&r.Semester, &r.AcademicYear, &r.UpdatedBy, &r.UpdatedAt,
		); err == nil {
			list = append(list, r)
		}
	}
	return c.JSON(fiber.Map{"success": true, "kmiJurnal": list})
}
