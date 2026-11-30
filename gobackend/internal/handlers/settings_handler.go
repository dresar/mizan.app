package handlers

import (
	"context"
	"encoding/json"
	"time"

	"github.com/gofiber/fiber/v2"

	"gobackend/internal/database"
	"gobackend/internal/utils"
)

func settingFloat(m map[string]interface{}, key string, fallback float64) float64 {
	if m == nil {
		return fallback
	}
	if v, ok := m[key].(float64); ok {
		return v
	}
	return fallback
}

func GetSettings(c *fiber.Ctx) error {
	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	var raw []byte
	err := pool.QueryRow(ctx, "SELECT value FROM app_settings WHERE key = 'general' LIMIT 1").Scan(&raw)
	if err != nil {
		return c.JSON(fiber.Map{"success": true, "settings": fiber.Map{}})
	}

	var parsed map[string]interface{}
	_ = json.Unmarshal(raw, &parsed)

	return c.JSON(fiber.Map{
		"success":  true,
		"settings": parsed,
	})
}

func UpdateSettings(c *fiber.Ctx) error {
	var body map[string]interface{}
	if err := c.BodyParser(&body); err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, "Payload pengaturan tidak valid")
	}

	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	settingsPayload := body
	if nested, ok := body["settings"].(map[string]interface{}); ok {
		settingsPayload = nested
	}

	bytesData, err := json.Marshal(settingsPayload)
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, "Gagal encode JSON")
	}

	_, err = pool.Exec(ctx, `
		INSERT INTO app_settings (key, value)
		VALUES ('general', $1)
		ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value
	`, bytesData)

	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}

	if applySantri, ok := body["applyToSantri"].(bool); ok && applySantri {
		baseVal := settingFloat(settingsPayload, "defaultBaseScore", 70.0)
		if baseVal <= 0 {
			baseVal = 70.0
		}
		maxScore := utils.MaxScoreFromSettings(settingsPayload)
		minBaik := settingFloat(settingsPayload, "minScoreBaik", baseVal)
		minPerhatian := settingFloat(settingsPayload, "minScorePerhatian", 50.0)
		if _, err := pool.Exec(ctx, `
			WITH calc AS (
				SELECT
					s.id,
					LEAST($2::numeric, GREATEST(0, ROUND((
						$1::numeric
						+ COALESCE((SELECT SUM(p.score_delta) FROM penilaian p WHERE p.santri_id = s.id AND COALESCE(p.due_process_status, '') != 'DIBATALKAN'), 0)
						+ COALESCE((SELECT SUM(a.score_impact) FROM absensi a WHERE a.santri_id = s.id), 0)
					)::numeric, 3))) AS new_score
				FROM santri s
			)
			UPDATE santri s
			SET
				base_score = $1,
				current_score = calc.new_score,
				status = CASE
					WHEN calc.new_score < $3::numeric THEN 'Bahaya'
					WHEN calc.new_score < $4::numeric THEN 'Peringatan'
					ELSE 'Baik'
				END,
				updated_at = NOW()
			FROM calc
			WHERE s.id = calc.id
		`, baseVal, maxScore, minPerhatian, minBaik); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}
	}

	if applyIndicators, ok := body["applyToIndicators"].(bool); ok && applyIndicators {
		penRingan := settingFloat(settingsPayload, "penaltyRingan", -0.05)
		penSedang := settingFloat(settingsPayload, "penaltySedang", -0.10)
		penBerat := settingFloat(settingsPayload, "penaltyBerat", -0.25)
		bonRingan := settingFloat(settingsPayload, "bonusRingan", 0.05)
		bonSedang := settingFloat(settingsPayload, "bonusSedang", 0.10)
		bonBesar := settingFloat(settingsPayload, "bonusBesar", 0.234)
		if _, err := pool.Exec(ctx, `
			UPDATE indicators
			SET default_score = CASE
				WHEN UPPER(type) = 'SAYYIAH' AND LOWER(tingkat) = 'ringan' THEN $1::numeric
				WHEN UPPER(type) = 'SAYYIAH' AND LOWER(tingkat) = 'sedang' THEN $2::numeric
				WHEN UPPER(type) = 'SAYYIAH' AND (LOWER(tingkat) = 'berat' OR LOWER(tingkat) = 'besar') THEN $3::numeric
				WHEN UPPER(type) = 'HASANAH' AND LOWER(tingkat) = 'ringan' THEN $4::numeric
				WHEN UPPER(type) = 'HASANAH' AND LOWER(tingkat) = 'sedang' THEN $5::numeric
				WHEN UPPER(type) = 'HASANAH' AND (LOWER(tingkat) = 'berat' OR LOWER(tingkat) = 'besar') THEN $6::numeric
				ELSE default_score
			END
		`, penRingan, penSedang, penBerat, bonRingan, bonSedang, bonBesar); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}
	}

	return utils.SendSuccess(c, settingsPayload, "Pengaturan berhasil disimpan")
}
