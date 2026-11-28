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

func defaultNilaiMateriConfig() []models.NilaiMateriConfigItem {
	return []models.NilaiMateriConfigItem{
		{
			ID:        "ibadah",
			Name:      "Ibadah",
			SubMateri: []string{"Ibadah Amaliyah", "Ibadah Qouliyah", "Doa-doa", "Juz Amma"},
		},
		{
			ID:        "bahasa",
			Name:      "Bahasa",
			SubMateri: []string{"Bahasa Arab Percakapan", "Bahasa Arab Tulis", "Bahasa Inggris Percakapan", "Bahasa Inggris Tulis"},
		},
		{
			ID:        "pidato",
			Name:      "Pidato",
			SubMateri: []string{"Pidato Bahasa Arab", "Pidato Bahasa Inggris", "Pidato Bahasa Indonesia"},
		},
		{
			ID:        "kepramukaan",
			Name:      "Kepramukaan",
			SubMateri: []string{"Praktek Kepramukaan", "Ujian Tulis Kepramukaan"},
		},
	}
}

func computeNilaiPredikat(nilai float64) string {
	if nilai >= 90 {
		return "Mumtaz"
	}
	if nilai >= 80 {
		return "Jayyid Jiddan"
	}
	if nilai >= 70 {
		return "Jayyid"
	}
	if nilai >= 60 {
		return "Maqbul"
	}
	return "Perlu Binaan"
}

func GetNilaiMateriConfig(c *fiber.Ctx) error {
	pool := database.GetPool()
	if pool == nil {
		return c.JSON(fiber.Map{
			"success": true,
			"config":  defaultNilaiMateriConfig(),
		})
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	var raw []byte
	err := pool.QueryRow(ctx, "SELECT value FROM app_settings WHERE key = 'nilai_materi_master' LIMIT 1").Scan(&raw)
	if err != nil || len(raw) == 0 {
		return c.JSON(fiber.Map{
			"success": true,
			"config":  defaultNilaiMateriConfig(),
		})
	}

	var items []models.NilaiMateriConfigItem
	if err := json.Unmarshal(raw, &items); err != nil || len(items) == 0 {
		return c.JSON(fiber.Map{
			"success": true,
			"config":  defaultNilaiMateriConfig(),
		})
	}

	return c.JSON(fiber.Map{
		"success": true,
		"config":  items,
	})
}

func UpdateNilaiMateriConfig(h *hub.Hub) fiber.Handler {
	return func(c *fiber.Ctx) error {
		var body struct {
			Config []models.NilaiMateriConfigItem `json:"config"`
		}
		if err := c.BodyParser(&body); err != nil {
			return utils.SendError(c, fiber.StatusBadRequest, "Payload konfigurasi materi tidak valid")
		}

		cleaned := make([]models.NilaiMateriConfigItem, 0, len(body.Config))
		for idx, item := range body.Config {
			name := strings.TrimSpace(item.Name)
			if name == "" {
				continue
			}
			id := strings.TrimSpace(item.ID)
			if id == "" {
				id = fmt.Sprintf("materi-%d-%d", time.Now().Unix(), idx)
			}
			subs := make([]string, 0, len(item.SubMateri))
			for _, sub := range item.SubMateri {
				s := strings.TrimSpace(sub)
				if s != "" {
					subs = append(subs, s)
				}
			}
			cleaned = append(cleaned, models.NilaiMateriConfigItem{
				ID:        id,
				Name:      name,
				SubMateri: subs,
			})
		}

		if len(cleaned) == 0 {
			return utils.SendError(c, fiber.StatusBadRequest, "Minimal harus ada satu materi")
		}

		pool := database.GetPool()
		if pool == nil {
			return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
		}

		bytesData, err := json.Marshal(cleaned)
		if err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, "Gagal encode JSON")
		}

		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()

		_, err = pool.Exec(ctx, `
			INSERT INTO app_settings (key, value)
			VALUES ('nilai_materi_master', $1)
			ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value
		`, bytesData)
		if err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}

		if h != nil {
			payload, _ := json.Marshal(fiber.Map{
				"channel":   "nilai_materi",
				"action":    "config_updated",
				"data":      cleaned,
				"timestamp": time.Now().Format(time.RFC3339),
			})
			h.BroadcastMessage(payload)
		}

		return utils.SendSuccess(c, cleaned, "Struktur materi dan sub materi berhasil disimpan")
	}
}

func GetNilaiMateri(c *fiber.Ctx) error {
	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}

	santriID := strings.TrimSpace(c.Query("santriId"))
	semester := strings.TrimSpace(c.Query("semester"))

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	query := `
		SELECT id, santri_id, santri_name, santri_class, gender, semester,
			materi, sub_materi, COALESCE(nilai, 0), COALESCE(predikat, ''),
			COALESCE(catatan, ''), COALESCE(guru_id, ''), COALESCE(guru_name, ''),
			COALESCE(TO_CHAR(updated_at, 'YYYY-MM-DD HH24:MI'), ''),
			COALESCE(TO_CHAR(created_at, 'YYYY-MM-DD HH24:MI'), '')
		FROM nilai_materi_records
		WHERE 1=1
	`
	args := []interface{}{}
	argIdx := 1
	if santriID != "" {
		query += fmt.Sprintf(" AND santri_id = $%d", argIdx)
		args = append(args, santriID)
		argIdx++
	}
	if semester != "" {
		query += fmt.Sprintf(" AND semester = $%d", argIdx)
		args = append(args, semester)
		argIdx++
	}
	if role, ok := c.Locals("role").(models.Role); ok && role == models.RoleOrtu {
		userID, _ := c.Locals("user_id").(string)
		username, _ := c.Locals("username").(string)
		santriIDFromUser := strings.TrimPrefix(userID, "ortu-")
		query += fmt.Sprintf(" AND (santri_id = $%d OR santri_id IN (SELECT id FROM santri WHERE id = $%d OR LOWER(nis) = LOWER($%d)))", argIdx, argIdx, argIdx+1)
		args = append(args, santriIDFromUser, username)
		argIdx += 2
	}
	query += " ORDER BY updated_at DESC, materi ASC, sub_materi ASC"

	rows, err := pool.Query(ctx, query, args...)
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}
	defer rows.Close()

	list := make([]models.NilaiMateriRecord, 0)
	for rows.Next() {
		var r models.NilaiMateriRecord
		if err := rows.Scan(
			&r.ID, &r.SantriID, &r.SantriName, &r.SantriClass, &r.Gender, &r.Semester,
			&r.Materi, &r.SubMateri, &r.Nilai, &r.Predikat, &r.Catatan, &r.GuruID, &r.GuruName,
			&r.UpdatedAt, &r.CreatedAt,
		); err == nil {
			list = append(list, r)
		}
	}

	return c.JSON(fiber.Map{
		"success":     true,
		"nilaiMateri": list,
	})
}

func SaveNilaiMateriBatch(h *hub.Hub) fiber.Handler {
	return func(c *fiber.Ctx) error {
		var body struct {
			SantriID    string `json:"santriId"`
			SantriName  string `json:"santriName"`
			SantriClass string `json:"santriClass"`
			Gender      string `json:"gender"`
			Semester    string `json:"semester"`
			GuruID      string `json:"guruId"`
			GuruName    string `json:"guruName"`
			Items       []struct {
				Materi    string  `json:"materi"`
				SubMateri string  `json:"subMateri"`
				Nilai     float64 `json:"nilai"`
				Catatan   string  `json:"catatan"`
			} `json:"items"`
		}
		if err := c.BodyParser(&body); err != nil {
			return utils.SendError(c, fiber.StatusBadRequest, "Payload nilai materi tidak valid")
		}
		if strings.TrimSpace(body.SantriID) == "" || len(body.Items) == 0 {
			return utils.SendError(c, fiber.StatusBadRequest, "Santri dan daftar nilai materi wajib diisi")
		}

		pool := database.GetPool()
		if pool == nil {
			return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
		}

		ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()

		saved := make([]models.NilaiMateriRecord, 0, len(body.Items))
		for idx, item := range body.Items {
			materi := strings.TrimSpace(item.Materi)
			subMateri := strings.TrimSpace(item.SubMateri)
			if materi == "" || subMateri == "" {
				continue
			}
			nilai := item.Nilai
			if nilai < 0 {
				nilai = 0
			}
			if nilai > 100 {
				nilai = 100
			}
			predikat := computeNilaiPredikat(nilai)

			var existingID string
			err := pool.QueryRow(ctx, `
				SELECT id FROM nilai_materi_records
				WHERE santri_id = $1 AND semester = $2 AND materi = $3 AND sub_materi = $4
				LIMIT 1
			`, body.SantriID, body.Semester, materi, subMateri).Scan(&existingID)

			if err == nil && existingID != "" {
				_, err = pool.Exec(ctx, `
					UPDATE nilai_materi_records
					SET nilai = $1, predikat = $2, catatan = $3, guru_id = $4, guru_name = $5,
						santri_name = $6, santri_class = $7, gender = $8, updated_at = NOW()
					WHERE id = $9
				`, nilai, predikat, item.Catatan, body.GuruID, body.GuruName,
					body.SantriName, body.SantriClass, body.Gender, existingID)
				if err != nil {
					return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
				}
				saved = append(saved, models.NilaiMateriRecord{
					ID:          existingID,
					SantriID:    body.SantriID,
					SantriName:  body.SantriName,
					SantriClass: body.SantriClass,
					Gender:      body.Gender,
					Semester:    body.Semester,
					Materi:      materi,
					SubMateri:   subMateri,
					Nilai:       nilai,
					Predikat:    predikat,
					Catatan:     item.Catatan,
					GuruID:      body.GuruID,
					GuruName:    body.GuruName,
				})
			} else {
				newID := fmt.Sprintf("nm-%d-%d", time.Now().UnixNano(), idx)
				_, err = pool.Exec(ctx, `
					INSERT INTO nilai_materi_records (
						id, santri_id, santri_name, santri_class, gender, semester,
						materi, sub_materi, nilai, predikat, catatan, guru_id, guru_name
					) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
				`, newID, body.SantriID, body.SantriName, body.SantriClass, body.Gender, body.Semester,
					materi, subMateri, nilai, predikat, item.Catatan, body.GuruID, body.GuruName)
				if err != nil {
					return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
				}
				saved = append(saved, models.NilaiMateriRecord{
					ID:          newID,
					SantriID:    body.SantriID,
					SantriName:  body.SantriName,
					SantriClass: body.SantriClass,
					Gender:      body.Gender,
					Semester:    body.Semester,
					Materi:      materi,
					SubMateri:   subMateri,
					Nilai:       nilai,
					Predikat:    predikat,
					Catatan:     item.Catatan,
					GuruID:      body.GuruID,
					GuruName:    body.GuruName,
				})
			}
		}

		if h != nil {
			payload, _ := json.Marshal(fiber.Map{
				"channel":   "nilai_materi",
				"action":    "saved",
				"data":      saved,
				"timestamp": time.Now().Format(time.RFC3339),
			})
			h.BroadcastMessage(payload)
		}

		return utils.SendSuccess(c, saved, "Nilai materi santri berhasil disimpan")
	}
}

func DeleteNilaiMateri(c *fiber.Ctx) error {
	id := strings.TrimSpace(c.Query("id"))
	if id == "" {
		return utils.SendError(c, fiber.StatusBadRequest, "ID nilai materi dibutuhkan")
	}

	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	_, err := pool.Exec(ctx, "DELETE FROM nilai_materi_records WHERE id = $1", id)
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}

	return utils.SendSuccess(c, nil, "Nilai materi berhasil dihapus")
}
