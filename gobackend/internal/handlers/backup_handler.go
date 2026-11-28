package handlers

import (
	"context"
	"time"

	"github.com/gofiber/fiber/v2"

	"gobackend/internal/database"
	"gobackend/internal/utils"
)

func ExportBackup(c *fiber.Ctx) error {
	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}

	scope := c.Query("scope", "all")
	download := c.Query("download") == "1"

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	result := fiber.Map{}

	if scope == "all" || scope == "santri" {
		santriRows, _ := pool.Query(ctx, "SELECT id, nis, name, gender, class, COALESCE(asrama, ''), COALESCE(kamar, ''), base_score, current_score, status, avatar FROM santri")
		santriList := make([]map[string]interface{}, 0)
		if santriRows != nil {
			defer santriRows.Close()
			for santriRows.Next() {
				var id, nis, name, gender, class, asrama, kamar, status, avatar string
				var baseScore, currentScore float64
				if err := santriRows.Scan(&id, &nis, &name, &gender, &class, &asrama, &kamar, &baseScore, &currentScore, &status, &avatar); err == nil {
					santriList = append(santriList, map[string]interface{}{
						"id": id, "nis": nis, "name": name, "gender": gender, "class": class,
						"asrama": asrama, "kamar": kamar, "baseScore": baseScore, "currentScore": currentScore,
						"status": status, "avatar": avatar,
					})
				}
			}
		}
		result["santri"] = santriList
	}

	if scope == "all" || scope == "absensi" {
		absRows, _ := pool.Query(ctx, "SELECT id, santri_id, guru_name, COALESCE(waktu_sholat, 'Subuh'), date, status, score_impact FROM absensi LIMIT 2000")
		absList := make([]map[string]interface{}, 0)
		if absRows != nil {
			defer absRows.Close()
			for absRows.Next() {
				var id, santriID, guruName, waktu, date, status string
				var score float64
				if err := absRows.Scan(&id, &santriID, &guruName, &waktu, &date, &status, &score); err == nil {
					absList = append(absList, map[string]interface{}{
						"id": id, "santriId": santriID, "guruName": guruName, "waktuSholat": waktu,
						"date": date, "status": status, "scoreImpact": score,
					})
				}
			}
		}
		result["absensi"] = absList
	}

	if scope == "all" || scope == "penilaian" {
		penRows, _ := pool.Query(ctx, "SELECT id, santri_id, santri_name, santri_class, guru_name, type, COALESCE(category, ''), unsur_name, indicator_text, tingkat, score, date_key FROM penilaian ORDER BY created_at DESC LIMIT 2000")
		penList := make([]map[string]interface{}, 0)
		if penRows != nil {
			defer penRows.Close()
			for penRows.Next() {
				var id, santriID, santriName, santriClass, guruName, pType, cat, unsur, ind, tingkat, dateKey string
				var score float64
				if err := penRows.Scan(&id, &santriID, &santriName, &santriClass, &guruName, &pType, &cat, &unsur, &ind, &tingkat, &score, &dateKey); err == nil {
					penList = append(penList, map[string]interface{}{
						"id": id, "santriId": santriID, "santriName": santriName, "santriClass": santriClass,
						"guruName": guruName, "type": pType, "category": cat, "unsurName": unsur,
						"indicatorText": ind, "tingkat": tingkat, "score": score, "dateKey": dateKey,
					})
				}
			}
		}
		result["penilaian"] = penList
	}

	if download {
		filename := "mizan-backup-" + scope + "-" + utils.NowWIB().Format("20060102-150405") + ".json"
		c.Set("Content-Disposition", `attachment; filename="`+filename+`"`)
	}

	return c.JSON(fiber.Map{
		"success":   true,
		"scope":     scope,
		"timestamp": utils.FormatWIBDateTime(utils.NowWIB()),
		"data":      result,
	})
}
