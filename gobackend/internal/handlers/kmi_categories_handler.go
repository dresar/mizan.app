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

func GetKmiCategories(c *fiber.Ctx) error {
	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 8*time.Second)
	defer cancel()

	rows, err := pool.Query(ctx, `
		SELECT id, type, category, indicator_text, tingkat, default_score,
			to_char(created_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD HH24:MI')
		FROM kmi_categories
		ORDER BY type ASC, category ASC, indicator_text ASC
	`)
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}
	defer rows.Close()

	list := make([]models.KmiCategoryRecord, 0)
	for rows.Next() {
		var r models.KmiCategoryRecord
		if err := rows.Scan(&r.ID, &r.Type, &r.Category, &r.IndicatorText, &r.Tingkat, &r.DefaultScore, &r.CreatedAt); err == nil {
			list = append(list, r)
		}
	}

	return c.JSON(fiber.Map{
		"success":       true,
		"kmiCategories": list,
	})
}

func CreateKmiCategory(h *hub.Hub) fiber.Handler {
	return func(c *fiber.Ctx) error {
		pool := database.GetPool()
		if pool == nil {
			return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
		}

		var body models.KmiCategoryRecord
		if err := c.BodyParser(&body); err != nil {
			return utils.SendError(c, fiber.StatusBadRequest, "Payload kategori KMI tidak valid")
		}
		pType := strings.ToUpper(strings.TrimSpace(body.Type))
		if pType != "PRESTASI" && pType != "PELANGGARAN" {
			return utils.SendError(c, fiber.StatusBadRequest, "Jenis harus PRESTASI atau PELANGGARAN")
		}
		if strings.TrimSpace(body.Category) == "" || strings.TrimSpace(body.IndicatorText) == "" {
			return utils.SendError(c, fiber.StatusBadRequest, "Nama kategori dan indikator wajib diisi")
		}
		tingkat := strings.TrimSpace(body.Tingkat)
		if tingkat == "" {
			tingkat = "Ringan"
		}
		score := body.DefaultScore
		if pType == "PELANGGARAN" && score > 0 {
			score = -score
		}
		if pType == "PRESTASI" && score < 0 {
			score = -score
		}

		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()

		id := fmt.Sprintf("kmi-cat-%d", time.Now().UnixNano())
		if _, err := pool.Exec(ctx, `
			INSERT INTO kmi_categories (id, type, category, indicator_text, tingkat, default_score, created_at)
			VALUES ($1,$2,$3,$4,$5,$6,NOW())
		`, id, pType, strings.TrimSpace(body.Category), strings.TrimSpace(body.IndicatorText), tingkat, score); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}

		BroadcastKmiEvent(h, "kmi:categories", "create", map[string]interface{}{"id": id})
		body.ID = id
		body.Type = pType
		body.Tingkat = tingkat
		body.DefaultScore = score
		return utils.SendSuccess(c, body, "Kategori KMI ditambahkan")
	}
}

func UpdateKmiCategory(h *hub.Hub) fiber.Handler {
	return func(c *fiber.Ctx) error {
		pool := database.GetPool()
		if pool == nil {
			return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
		}

		var body models.KmiCategoryRecord
		if err := c.BodyParser(&body); err != nil || body.ID == "" {
			return utils.SendError(c, fiber.StatusBadRequest, "ID kategori KMI dibutuhkan")
		}
		pType := strings.ToUpper(strings.TrimSpace(body.Type))
		if pType != "PRESTASI" && pType != "PELANGGARAN" {
			return utils.SendError(c, fiber.StatusBadRequest, "Jenis harus PRESTASI atau PELANGGARAN")
		}
		score := body.DefaultScore
		if pType == "PELANGGARAN" && score > 0 {
			score = -score
		}
		if pType == "PRESTASI" && score < 0 {
			score = -score
		}

		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()

		if _, err := pool.Exec(ctx, `
			UPDATE kmi_categories SET
				type = $1, category = $2, indicator_text = $3,
				tingkat = $4, default_score = $5
			WHERE id = $6
		`, pType, strings.TrimSpace(body.Category), strings.TrimSpace(body.IndicatorText), body.Tingkat, score, body.ID); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}

		BroadcastKmiEvent(h, "kmi:categories", "update", map[string]interface{}{"id": body.ID})
		return utils.SendSuccess(c, body, "Kategori KMI diperbarui")
	}
}

func DeleteKmiCategory(h *hub.Hub) fiber.Handler {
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

		if _, err := pool.Exec(ctx, "DELETE FROM kmi_categories WHERE id = $1", id); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}

		BroadcastKmiEvent(h, "kmi:categories", "delete", map[string]interface{}{"id": id})
		return utils.SendSuccess(c, nil, "Kategori KMI dihapus")
	}
}

func GetKmiHolidays(c *fiber.Ctx) error {
	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	list := LoadKmiHolidays(ctx, pool)
	return c.JSON(fiber.Map{
		"success":     true,
		"kmiHolidays": list,
	})
}

func recalcSantriForHolidayDateInTx(ctx context.Context, tx pgx.Tx, dateStr string, settings models.KmiSettings, holidays []models.KmiHolidayRecord) error {
	rows, err := tx.Query(ctx, "SELECT DISTINCT santri_id FROM kmi_absensi WHERE date = $1", dateStr)
	if err != nil {
		return err
	}
	var ids []string
	for rows.Next() {
		var sid string
		if err := rows.Scan(&sid); err == nil {
			ids = append(ids, sid)
		}
	}
	rows.Close()

	for _, sid := range ids {
		if err := RecalcKmiSantriInTx(ctx, tx, sid, 0, settings, holidays); err != nil {
			return err
		}
	}
	return nil
}

func CreateKmiHoliday(h *hub.Hub) fiber.Handler {
	return func(c *fiber.Ctx) error {
		pool := database.GetPool()
		if pool == nil {
			return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
		}

		var body models.KmiHolidayRecord
		if err := c.BodyParser(&body); err != nil {
			return utils.SendError(c, fiber.StatusBadRequest, "Payload hari libur KMI tidak valid")
		}
		tgl := strings.TrimSpace(body.Date)
		ket := strings.TrimSpace(body.Keterangan)
		if tgl == "" || ket == "" {
			return utils.SendError(c, fiber.StatusBadRequest, "Tanggal dan keterangan libur wajib diisi")
		}

		ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()

		actorGender := ResolveKmiActorGender(ctx, pool, c)
		scope := strings.TrimSpace(body.Scope)
		if actorGender != "" {
			scope = actorGender
		} else if scope == "" {
			scope = "Semua"
		}
		createdBy, _ := c.Locals("username").(string)
		if body.CreatedBy != "" {
			createdBy = body.CreatedBy
		}

		settings := LoadKmiSettings(ctx, pool)
		tx, err := pool.Begin(ctx)
		if err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, "Gagal memulai transaksi")
		}
		defer tx.Rollback(ctx)

		id := fmt.Sprintf("kmih-%d", time.Now().UnixNano())
		if _, err := tx.Exec(ctx, `
			INSERT INTO kmi_holidays (id, date, keterangan, scope, created_by, created_at)
			VALUES ($1,$2,$3,$4,$5,NOW())
			ON CONFLICT (date, scope) DO UPDATE SET keterangan = EXCLUDED.keterangan
		`, id, tgl, ket, scope, createdBy); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}

		holidays := LoadKmiHolidays(ctx, tx)
		if err := recalcSantriForHolidayDateInTx(ctx, tx, tgl, settings, holidays); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}

		if err := tx.Commit(ctx); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, "Gagal menyimpan hari libur KMI")
		}

		BroadcastKmiEvent(h, "kmi:holiday", "upsert", map[string]interface{}{"date": tgl, "scope": scope})
		return utils.SendSuccess(c, fiber.Map{
			"id": id, "date": tgl, "keterangan": ket, "scope": scope, "createdBy": createdBy,
		}, "Hari libur KMI disimpan")
	}
}

func DeleteKmiHoliday(h *hub.Hub) fiber.Handler {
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

		actorGender := ResolveKmiActorGender(ctx, pool, c)
		settings := LoadKmiSettings(ctx, pool)

		tx, err := pool.Begin(ctx)
		if err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, "Gagal memulai transaksi")
		}
		defer tx.Rollback(ctx)

		var tgl, scope string
		if err := tx.QueryRow(ctx, "SELECT date, COALESCE(scope, 'Semua') FROM kmi_holidays WHERE id = $1 FOR UPDATE", id).Scan(&tgl, &scope); err != nil {
			return utils.SendError(c, fiber.StatusNotFound, "Hari libur KMI tidak ditemukan")
		}
		if actorGender != "" && !strings.EqualFold(actorGender, scope) {
			return utils.SendError(c, fiber.StatusForbidden, "Akses ditolak untuk libur unit "+scope)
		}

		if _, err := tx.Exec(ctx, "DELETE FROM kmi_holidays WHERE id = $1", id); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}

		holidays := LoadKmiHolidays(ctx, tx)
		if err := recalcSantriForHolidayDateInTx(ctx, tx, tgl, settings, holidays); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}

		if err := tx.Commit(ctx); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, "Gagal menghapus hari libur KMI")
		}

		BroadcastKmiEvent(h, "kmi:holiday", "delete", map[string]interface{}{"id": id})
		return utils.SendSuccess(c, nil, "Hari libur KMI dihapus")
	}
}
