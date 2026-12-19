package handlers

import (
	"context"
	"encoding/json"
	"fmt"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/gofiber/fiber/v2"

	"gobackend/internal/database"
	"gobackend/internal/models"
	"gobackend/internal/utils"
)

func parsePositiveLimit(raw string, def int, maxVal int) int {
	n, err := strconv.Atoi(raw)
	if err != nil || n <= 0 {
		return def
	}
	if n > maxVal {
		return maxVal
	}
	return n
}

func GetData(c *fiber.Ctx) error {
	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}

	absLimit := parsePositiveLimit(c.Query("absensiLimit"), 5000, 50000)
	penLimit := parsePositiveLimit(c.Query("penilaianLimit"), 2000, 20000)

	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	defer cancel()

	roleVal := c.Locals("role")
	role, _ := roleVal.(models.Role)
	userIDVal := c.Locals("user_id")
	userID, _ := userIDVal.(string)

	if role == "" && os.Getenv("DEV_SHOW_ALL") != "true" {
		var settingsMap map[string]interface{}
		row := pool.QueryRow(ctx, `SELECT value FROM app_settings WHERE key = 'general' LIMIT 1`)
		var rawSettings []byte
		if err := row.Scan(&rawSettings); err == nil {
			_ = json.Unmarshal(rawSettings, &settingsMap)
		}

		return c.JSON(fiber.Map{
			"success":       true,
			"authenticated": false,
			"santri":        []models.Santri{},
			"users":         []models.UserProfile{},
			"classes":       []models.ClassInfo{},
			"guruList":      []models.GuruMonitoring{},
			"absensiList":   []models.AbsensiRecord{},
			"penilaianList": []models.PenilaianRecord{},
			"settings":      settingsMap,
		})
	}

	if role == models.RoleOrtu {
		santriID := strings.TrimPrefix(userID, "ortu-")
		usernameVal := c.Locals("username")
		username, _ := usernameVal.(string)

		santriRows, err := pool.Query(ctx, `
			SELECT 
				id, nis, name, gender, class, asrama, kamar, 
				base_score, current_score, status, avatar, COALESCE(avatar_url, ''),
				COALESCE(wali_name, ''), COALESCE(wali_phone, ''),
				COALESCE(total_hadir, 0), COALESCE(total_alpa, 0),
				COALESCE(musyrif_id, ''), COALESCE(musyrif_name, ''), COALESCE(musyrif_phone, ''),
				COALESCE(riwayat_alergi, ''), COALESCE(riwayat_penyakit, ''),
				COALESCE(current_health_status, 'Sehat'),
				COALESCE(izin_locked_until, ''), COALESCE(izin_lock_reason, ''), COALESCE(izin_locked_by, ''),
				COALESCE(kmi_score, 70.000), COALESCE(kmi_status, 'Aman'),
				COALESCE(kmi_hadir_jp, 0), COALESCE(kmi_izin_jp, 0), COALESCE(kmi_sakit_jp, 0),
				COALESCE(kmi_alpa_jp, 0), COALESCE(kmi_wajib_jp, 0)
			FROM santri 
			WHERE id = $1 OR LOWER(nis) = LOWER($2)
			ORDER BY name ASC
		`, santriID, username)
		if err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}
		defer santriRows.Close()

		santriList := make([]models.Santri, 0)
		for santriRows.Next() {
			var s models.Santri
			if err := santriRows.Scan(
				&s.ID, &s.NIS, &s.Name, &s.Gender, &s.Class, &s.Asrama, &s.Kamar,
				&s.BaseScore, &s.CurrentScore, &s.Status, &s.Avatar, &s.AvatarURL,
				&s.WaliName, &s.WaliPhone, &s.TotalHadir, &s.TotalAlpa,
				&s.MusyrifID, &s.MusyrifName, &s.MusyrifPhone,
				&s.RiwayatAlergi, &s.RiwayatPenyakit,
				&s.CurrentHealthStatus,
				&s.IzinLockedUntil, &s.IzinLockReason, &s.IzinLockedBy,
				&s.KmiScore, &s.KmiStatus, &s.KmiHadirJp, &s.KmiIzinJp,
				&s.KmiSakitJp, &s.KmiAlpaJp, &s.KmiWajibJp,
			); err == nil {
				santriList = append(santriList, s)
			}
		}

		var absTotal, penTotal int
		_ = pool.QueryRow(ctx, `
			SELECT COUNT(*)::int FROM absensi
			WHERE santri_id = $1 OR santri_id IN (SELECT id FROM santri WHERE id = $1 OR LOWER(nis) = LOWER($2))
		`, santriID, username).Scan(&absTotal)
		_ = pool.QueryRow(ctx, `
			SELECT COUNT(*)::int FROM penilaian
			WHERE santri_id = $1 OR santri_id IN (SELECT id FROM santri WHERE id = $1 OR LOWER(nis) = LOWER($2))
		`, santriID, username).Scan(&penTotal)

		absRows, _ := pool.Query(ctx, `
			SELECT 
				id, santri_id, santri_name, santri_class, gender, guru_id,
				guru_name, COALESCE(waktu_sholat, 'Subuh'), date, status, score_impact,
				notes, COALESCE(proof_url, ''), to_char(created_at AT TIME ZONE 'Asia/Jakarta', 'HH24:MI WIB')
			FROM absensi 
			WHERE santri_id = $1 OR santri_id IN (SELECT id FROM santri WHERE id = $1 OR LOWER(nis) = LOWER($2))
			ORDER BY created_at DESC LIMIT $3
		`, santriID, username, absLimit)
		absList := make([]models.AbsensiRecord, 0)
		if absRows != nil {
			defer absRows.Close()
			for absRows.Next() {
				var a models.AbsensiRecord
				if err := absRows.Scan(
					&a.ID, &a.SantriID, &a.SantriName, &a.SantriClass, &a.Gender,
					&a.GuruID, &a.GuruName, &a.WaktuSholat, &a.Date, &a.Status,
					&a.ScoreImpact, &a.Notes, &a.ProofURL, &a.CreatedAt,
				); err == nil {
					absList = append(absList, a)
				}
			}
		}

		penRows, penErr := pool.Query(ctx, `
			SELECT 
				id, santri_id, COALESCE(santri_name, ''), COALESCE(santri_class, ''), COALESCE(guru_id, ''),
				COALESCE(guru_name, ''), COALESCE(type, ''), COALESCE(category, ''), COALESCE(unsur_name, ''), COALESCE(indicator_text, ''),
				COALESCE(tingkat, 'Sedang'), COALESCE(score, 0), COALESCE(notes, ''), proof_file_name, proof_file_size,
				COALESCE(to_char(created_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD HH24:MI:SS'), ''), COALESCE(date_key, ''),
				COALESCE(proof_url, ''), COALESCE(incident_date, ''), COALESCE(incident_time, ''),
				COALESCE(location, ''), COALESCE(witness_name, ''), COALESCE(due_process_status, 'DISAHKAN'),
				sanggahan_reason, to_char(sanggahan_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD HH24:MI:SS'),
				sanggahan_decision, sanggahan_decision_by, sanggahan_notes
			FROM penilaian 
			WHERE santri_id = $1 OR santri_id IN (SELECT id FROM santri WHERE id = $1 OR LOWER(nis) = LOWER($2))
			ORDER BY created_at DESC LIMIT $3
		`, santriID, username, penLimit)
		penList := make([]models.PenilaianRecord, 0)
		if penErr != nil {
			fmt.Println("GetData ORTU penilaian query error:", penErr)
		} else if penRows != nil {
			defer penRows.Close()
			for penRows.Next() {
				var p models.PenilaianRecord
				if err := penRows.Scan(
					&p.ID, &p.SantriID, &p.SantriName, &p.SantriClass, &p.GuruID,
					&p.GuruName, &p.Type, &p.CategoryName, &p.UnsurName, &p.IndicatorText,
					&p.Tingkat, &p.Score, &p.Notes, &p.ProofFileName, &p.ProofFileSize,
					&p.CreatedAt, &p.DateKey,
					&p.ProofURL, &p.IncidentDate, &p.IncidentTime,
					&p.Location, &p.WitnessName, &p.DueProcess,
					&p.SanggahanReason, &p.SanggahanAt, &p.SanggahanDecision,
					&p.SanggahanDecisionBy, &p.SanggahanNotes,
				); err == nil {
					p.SanggahanText = p.SanggahanReason
					p.SanggahanState = p.SanggahanDecision
					penList = append(penList, p)
				}
			}
		}

		var settingsMap map[string]interface{}
		row := pool.QueryRow(ctx, `SELECT value FROM app_settings WHERE key = 'general' LIMIT 1`)
		var rawSettings []byte
		if err := row.Scan(&rawSettings); err == nil {
			_ = json.Unmarshal(rawSettings, &settingsMap)
		}

		return c.JSON(fiber.Map{
			"success":        true,
			"santri":         santriList,
			"users":          []models.UserProfile{},
			"classes":        []models.ClassInfo{},
			"guruList":       []models.GuruMonitoring{},
			"absensiList":    absList,
			"absensiTotal":   absTotal,
			"penilaianList":  penList,
			"penilaianTotal": penTotal,
			"settings":       settingsMap,
		})
	}

	actorGender := ResolveStaffGender(ctx, pool, c)
	santriSQL := `
		SELECT 
			id, nis, name, gender, class, asrama, kamar, 
			base_score, current_score, status, avatar, COALESCE(avatar_url, ''),
			COALESCE(wali_name, ''), COALESCE(wali_phone, ''),
			COALESCE(total_hadir, 0), COALESCE(total_alpa, 0),
			COALESCE(musyrif_id, ''), COALESCE(musyrif_name, ''), COALESCE(musyrif_phone, ''),
			COALESCE(riwayat_alergi, ''), COALESCE(riwayat_penyakit, ''),
			COALESCE(current_health_status, 'Sehat'),
			COALESCE(izin_locked_until, ''), COALESCE(izin_lock_reason, ''), COALESCE(izin_locked_by, ''),
			COALESCE(kmi_score, 70.000), COALESCE(kmi_status, 'Aman'),
			COALESCE(kmi_hadir_jp, 0), COALESCE(kmi_izin_jp, 0), COALESCE(kmi_sakit_jp, 0),
			COALESCE(kmi_alpa_jp, 0), COALESCE(kmi_wajib_jp, 0)
		FROM santri`
	var santriArgs []interface{}
	if actorGender != "" {
		santriSQL += " WHERE gender = $1"
		santriArgs = append(santriArgs, actorGender)
	}
	santriSQL += " ORDER BY name ASC"

	santriRows, err := pool.Query(ctx, santriSQL, santriArgs...)
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}
	defer santriRows.Close()

	santriList := make([]models.Santri, 0)
	for santriRows.Next() {
		var s models.Santri
		if err := santriRows.Scan(
			&s.ID, &s.NIS, &s.Name, &s.Gender, &s.Class, &s.Asrama, &s.Kamar,
			&s.BaseScore, &s.CurrentScore, &s.Status, &s.Avatar, &s.AvatarURL,
			&s.WaliName, &s.WaliPhone, &s.TotalHadir, &s.TotalAlpa,
			&s.MusyrifID, &s.MusyrifName, &s.MusyrifPhone,
			&s.RiwayatAlergi, &s.RiwayatPenyakit,
			&s.CurrentHealthStatus,
			&s.IzinLockedUntil, &s.IzinLockReason, &s.IzinLockedBy,
			&s.KmiScore, &s.KmiStatus, &s.KmiHadirJp, &s.KmiIzinJp,
			&s.KmiSakitJp, &s.KmiAlpaJp, &s.KmiWajibJp,
		); err == nil {
			santriList = append(santriList, s)
		}
	}

	userSQL := `
		SELECT 
			id, username, name, role, COALESCE(role_title, ''), 
			COALESCE(avatar_initials, ''), COALESCE(avatar_url, ''), 
			gender, COALESCE(assigned_class, ''), is_active, COALESCE(santri_id, '')
		FROM users`
	if role != models.RoleSuperAdmin {
		userSQL += " WHERE is_active = true"
	}
	userSQL += " ORDER BY name ASC"
	userRows, _ := pool.Query(ctx, userSQL)
	userList := make([]models.UserProfile, 0)
	if userRows != nil {
		defer userRows.Close()
		for userRows.Next() {
			var u models.UserProfile
			if err := userRows.Scan(
				&u.ID, &u.Username, &u.Name, &u.Role, &u.RoleTitle,
				&u.AvatarInitials, &u.AvatarURL, &u.Gender, &u.AssignedClass, &u.IsActive, &u.SantriID,
			); err == nil {
				userList = append(userList, u)
			}
		}
	}

	classSQL := `
		SELECT 
			c.id, c.name, COALESCE(c.gender, 'Putra'),
			COALESCE(c.wali_kelas, ''), COALESCE(c.guru_id, ''),
			COALESCE(c.pendamping_wali, ''), COALESCE(c.pendamping_id, ''),
			COALESCE(c.asisten_wali, '[]'::jsonb),
			COUNT(s.id)::int, COALESCE(ROUND(AVG(s.current_score), 3), 70.000)
		FROM classes c
		LEFT JOIN santri s ON UPPER(s.class) = UPPER(c.name)`
	var classArgs []interface{}
	if actorGender != "" {
		classSQL += " WHERE COALESCE(c.gender, 'Putra') = $1"
		classArgs = append(classArgs, actorGender)
	}
	classSQL += `
		GROUP BY c.id, c.name, c.gender, c.wali_kelas, c.guru_id, c.pendamping_wali, c.pendamping_id, c.asisten_wali
		ORDER BY c.name ASC
	`
	classRows, _ := pool.Query(ctx, classSQL, classArgs...)
	classList := make([]models.ClassInfo, 0)
	if classRows != nil {
		defer classRows.Close()
		for classRows.Next() {
			var cl models.ClassInfo
			var asistenRaw []byte
			if err := classRows.Scan(
				&cl.ID, &cl.Name, &cl.Gender, &cl.WaliKelas, &cl.GuruID,
				&cl.PendampingWali, &cl.PendampingID, &asistenRaw,
				&cl.StudentCount, &cl.AvgScore,
			); err == nil {
				if len(asistenRaw) > 0 {
					_ = json.Unmarshal(asistenRaw, &cl.AsistenWali)
				}
				if cl.AsistenWali == nil {
					cl.AsistenWali = []string{}
				}
				classList = append(classList, cl)
			}
		}
	}

	todayWIB := utils.FormatWIBDate(utils.NowWIB())
	guruRows, _ := pool.Query(ctx, `
		SELECT id, name, gender, assigned_class, asrama, last_login, report_count_today, status
		FROM (
			SELECT DISTINCT ON (u.id)
				u.id,
				u.name,
				u.gender,
				COALESCE(NULLIF(u.assigned_class, ''), gm.assigned_class, '1A') AS assigned_class,
				COALESCE(NULLIF(gm.asrama, ''), CASE WHEN u.gender = 'Putri' THEN 'Asrama Khadijah' ELSE 'Asrama Salman Al-Farisi' END) AS asrama,
				COALESCE(gm.last_login, 'Aktif') AS last_login,
				COALESCE(act.cnt, 0) AS report_count_today,
				CASE
					WHEN COALESCE(act.cnt, 0) > 0 THEN 'Sudah Lapor'
					WHEN COALESCE(gm.status, '') = 'Laporan Nihil' THEN 'Laporan Nihil'
					ELSE 'Belum Lapor'
				END AS status
			FROM users u
			LEFT JOIN guru_monitoring gm ON (gm.id = u.id OR gm.id = 'guru-' || u.id OR LOWER(gm.name) = LOWER(u.name))
			LEFT JOIN LATERAL (
				SELECT (
					(SELECT COUNT(*)::int FROM absensi a WHERE a.date = $1 AND (a.guru_id = u.id OR LOWER(a.guru_name) = LOWER(u.name))) +
					(SELECT COUNT(*)::int FROM penilaian p WHERE p.date_key = $1 AND (p.guru_id = u.id OR LOWER(p.guru_name) = LOWER(u.name)))
				) AS cnt
			) act ON true
			WHERE u.role IN ('GURU', 'PENGASUHAN') AND u.is_active = true
			ORDER BY u.id, CASE WHEN gm.id = u.id THEN 0 ELSE 1 END
		) t
		ORDER BY t.name ASC
	`, todayWIB)
	guruList := make([]models.GuruMonitoring, 0)
	if guruRows != nil {
		defer guruRows.Close()
		for guruRows.Next() {
			var g models.GuruMonitoring
			if err := guruRows.Scan(
				&g.ID, &g.Name, &g.Gender, &g.AssignedClass, &g.Asrama,
				&g.LastLogin, &g.ReportCountToday, &g.Status,
			); err == nil {
				guruList = append(guruList, g)
			}
		}
	}

	var absTotal, penTotal int
	if actorGender != "" {
		_ = pool.QueryRow(ctx, "SELECT COUNT(*)::int FROM absensi WHERE gender = $1", actorGender).Scan(&absTotal)
		_ = pool.QueryRow(ctx, "SELECT COUNT(*)::int FROM penilaian WHERE santri_id IN (SELECT id FROM santri WHERE gender = $1)", actorGender).Scan(&penTotal)
	} else {
		_ = pool.QueryRow(ctx, "SELECT COUNT(*)::int FROM absensi").Scan(&absTotal)
		_ = pool.QueryRow(ctx, "SELECT COUNT(*)::int FROM penilaian").Scan(&penTotal)
	}

	absSQL := `
		SELECT 
			id, santri_id, santri_name, santri_class, gender, guru_id,
			guru_name, COALESCE(waktu_sholat, 'Subuh'), date, status, score_impact,
			notes, COALESCE(proof_url, ''), to_char(created_at AT TIME ZONE 'Asia/Jakarta', 'HH24:MI WIB')
		FROM absensi`
	var absArgs []interface{}
	if actorGender != "" {
		absArgs = append(absArgs, actorGender)
		absSQL += fmt.Sprintf(" WHERE gender = $%d", len(absArgs))
	}
	absArgs = append(absArgs, absLimit)
	absSQL += fmt.Sprintf(" ORDER BY created_at DESC LIMIT $%d", len(absArgs))
	absRows, _ := pool.Query(ctx, absSQL, absArgs...)
	absList := make([]models.AbsensiRecord, 0)
	if absRows != nil {
		defer absRows.Close()
		for absRows.Next() {
			var a models.AbsensiRecord
			if err := absRows.Scan(
				&a.ID, &a.SantriID, &a.SantriName, &a.SantriClass, &a.Gender,
				&a.GuruID, &a.GuruName, &a.WaktuSholat, &a.Date, &a.Status,
				&a.ScoreImpact, &a.Notes, &a.ProofURL, &a.CreatedAt,
			); err == nil {
				absList = append(absList, a)
			}
		}
	}

	penSQL := `
		SELECT 
			id, santri_id, COALESCE(santri_name, ''), COALESCE(santri_class, ''), COALESCE(guru_id, ''),
			COALESCE(guru_name, ''), COALESCE(type, ''), COALESCE(category, ''), COALESCE(unsur_name, ''), COALESCE(indicator_text, ''),
			COALESCE(tingkat, 'Sedang'), COALESCE(score, 0), COALESCE(notes, ''), proof_file_name, proof_file_size,
			COALESCE(to_char(created_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD HH24:MI:SS'), ''), COALESCE(date_key, ''),
			COALESCE(proof_url, ''), COALESCE(incident_date, ''), COALESCE(incident_time, ''),
			COALESCE(location, ''), COALESCE(witness_name, ''), COALESCE(due_process_status, 'DISAHKAN'),
			sanggahan_reason, to_char(sanggahan_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD HH24:MI:SS'),
			sanggahan_decision, sanggahan_decision_by, sanggahan_notes
		FROM penilaian`
	var penArgs []interface{}
	if actorGender != "" {
		penArgs = append(penArgs, actorGender)
		penSQL += fmt.Sprintf(" WHERE santri_id IN (SELECT id FROM santri WHERE gender = $%d)", len(penArgs))
	}
	penArgs = append(penArgs, penLimit)
	penSQL += fmt.Sprintf(" ORDER BY created_at DESC LIMIT $%d", len(penArgs))
	penRows, penErr := pool.Query(ctx, penSQL, penArgs...)
	penList := make([]models.PenilaianRecord, 0)
	if penErr != nil {
		fmt.Println("GetData penilaian query error:", penErr)
	} else if penRows != nil {
		defer penRows.Close()
		for penRows.Next() {
			var p models.PenilaianRecord
			if err := penRows.Scan(
				&p.ID, &p.SantriID, &p.SantriName, &p.SantriClass, &p.GuruID,
				&p.GuruName, &p.Type, &p.CategoryName, &p.UnsurName, &p.IndicatorText,
				&p.Tingkat, &p.Score, &p.Notes, &p.ProofFileName, &p.ProofFileSize,
				&p.CreatedAt, &p.DateKey,
				&p.ProofURL, &p.IncidentDate, &p.IncidentTime,
				&p.Location, &p.WitnessName, &p.DueProcess,
				&p.SanggahanReason, &p.SanggahanAt, &p.SanggahanDecision,
				&p.SanggahanDecisionBy, &p.SanggahanNotes,
			); err == nil {
				p.SanggahanText = p.SanggahanReason
				p.SanggahanState = p.SanggahanDecision
				penList = append(penList, p)
			}
		}
	}

	var settingsMap map[string]interface{}
	row := pool.QueryRow(ctx, `SELECT value FROM app_settings WHERE key = 'general' LIMIT 1`)
	var rawSettings []byte
	if err := row.Scan(&rawSettings); err == nil {
		_ = json.Unmarshal(rawSettings, &settingsMap)
	}

	kelasListStrings := make([]string, 0)
	for _, c := range classList {
		kelasListStrings = append(kelasListStrings, c.Name)
	}

	type rawUnsur struct {
		id, catName, name, uType string
	}
	var allUnsurs []rawUnsur
	unsurRows, _ := pool.Query(ctx, "SELECT id, category_name, name, COALESCE(type, 'HASANAH') FROM unsurs ORDER BY id ASC")
	if unsurRows != nil {
		defer unsurRows.Close()
		for unsurRows.Next() {
			var u rawUnsur
			if err := unsurRows.Scan(&u.id, &u.catName, &u.name, &u.uType); err == nil {
				allUnsurs = append(allUnsurs, u)
			}
		}
	}

	type rawInd struct {
		id, unsurID, text, iType, tingkat string
		score                             float64
	}
	var allInds []rawInd
	indRows, _ := pool.Query(ctx, "SELECT id, unsur_id, text, type, default_score, tingkat FROM indicators ORDER BY id ASC")
	if indRows != nil {
		defer indRows.Close()
		for indRows.Next() {
			var i rawInd
			if err := indRows.Scan(&i.id, &i.unsurID, &i.text, &i.iType, &i.score, &i.tingkat); err == nil {
				allInds = append(allInds, i)
			}
		}
	}

	var categoriesList []models.Kategori
	catRows, _ := pool.Query(ctx, "SELECT id, code, name FROM categories ORDER BY code ASC")
	if catRows != nil {
		defer catRows.Close()
		for catRows.Next() {
			var cat models.Kategori
			if err := catRows.Scan(&cat.ID, &cat.Code, &cat.Name); err == nil {
				for _, u := range allUnsurs {
					if u.catName == cat.Name {
						unsur := models.Unsur{
							ID:   u.id,
							Name: u.name,
							Type: u.uType,
						}
						for _, ind := range allInds {
							if ind.unsurID == u.id {
								unsur.Indicators = append(unsur.Indicators, models.Indikator{
									ID:           ind.id,
									Text:         ind.text,
									Type:         ind.iType,
									DefaultScore: ind.score,
									Tingkat:      ind.tingkat,
								})
							}
						}
						cat.Unsurs = append(cat.Unsurs, unsur)
					}
				}
				categoriesList = append(categoriesList, cat)
			}
		}
	}

	return c.JSON(fiber.Map{
		"success":        true,
		"santri":         santriList,
		"users":          userList,
		"classes":        classList,
		"classList":      classList,
		"kelasList":      kelasListStrings,
		"guruList":       guruList,
		"absensiList":    absList,
		"absensiTotal":   absTotal,
		"penilaianList":  penList,
		"penilaianTotal": penTotal,
		"categories":     categoriesList,
		"settings":       settingsMap,
	})
}

func GetRekapSummary(c *fiber.Ctx) error {
	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}

	month := strings.TrimSpace(c.Query("month"))
	if month == "" {
		month = utils.NowWIB().Format("2006-01")
	}
	gender := strings.TrimSpace(c.Query("gender"))
	if gender == "" {
		gender = "ALL"
	}
	days := 7
	if d, err := strconv.Atoi(c.Query("days", "7")); err == nil && d == 30 {
		days = 30
	}

	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	defer cancel()

	classQuery := `
		SELECT
			c.id, c.name, COALESCE(c.gender, 'Putra'),
			COUNT(a.id)::int AS total,
			COUNT(a.id) FILTER (WHERE a.status = 'Hadir')::int AS hadir,
			COUNT(a.id) FILTER (WHERE a.status = 'Alpa')::int AS alpa,
			COUNT(a.id) FILTER (WHERE a.status IN ('Izin', 'Sakit'))::int AS izin,
			COALESCE(ROUND(100.0 * COUNT(a.id) FILTER (WHERE COALESCE(a.waktu_sholat, 'Subuh') = 'Tahajjud' AND a.status = 'Hadir') / NULLIF(COUNT(a.id) FILTER (WHERE COALESCE(a.waktu_sholat, 'Subuh') = 'Tahajjud'), 0)), 0)::int,
			COALESCE(ROUND(100.0 * COUNT(a.id) FILTER (WHERE COALESCE(a.waktu_sholat, 'Subuh') = 'Subuh' AND a.status = 'Hadir') / NULLIF(COUNT(a.id) FILTER (WHERE COALESCE(a.waktu_sholat, 'Subuh') = 'Subuh'), 0)), 0)::int,
			COALESCE(ROUND(100.0 * COUNT(a.id) FILTER (WHERE COALESCE(a.waktu_sholat, 'Subuh') = 'Dhuha' AND a.status = 'Hadir') / NULLIF(COUNT(a.id) FILTER (WHERE COALESCE(a.waktu_sholat, 'Subuh') = 'Dhuha'), 0)), 0)::int,
			COALESCE(ROUND(100.0 * COUNT(a.id) FILTER (WHERE COALESCE(a.waktu_sholat, 'Subuh') = 'Dzuhur' AND a.status = 'Hadir') / NULLIF(COUNT(a.id) FILTER (WHERE COALESCE(a.waktu_sholat, 'Subuh') = 'Dzuhur'), 0)), 0)::int,
			COALESCE(ROUND(100.0 * COUNT(a.id) FILTER (WHERE COALESCE(a.waktu_sholat, 'Subuh') = 'Ashar' AND a.status = 'Hadir') / NULLIF(COUNT(a.id) FILTER (WHERE COALESCE(a.waktu_sholat, 'Subuh') = 'Ashar'), 0)), 0)::int,
			COALESCE(ROUND(100.0 * COUNT(a.id) FILTER (WHERE COALESCE(a.waktu_sholat, 'Subuh') = 'Maghrib' AND a.status = 'Hadir') / NULLIF(COUNT(a.id) FILTER (WHERE COALESCE(a.waktu_sholat, 'Subuh') = 'Maghrib'), 0)), 0)::int,
			COALESCE(ROUND(100.0 * COUNT(a.id) FILTER (WHERE COALESCE(a.waktu_sholat, 'Subuh') = 'Isya' AND a.status = 'Hadir') / NULLIF(COUNT(a.id) FILTER (WHERE COALESCE(a.waktu_sholat, 'Subuh') = 'Isya'), 0)), 0)::int
		FROM classes c
		LEFT JOIN absensi a ON UPPER(a.santri_class) = UPPER(c.name) AND a.date LIKE $1
		WHERE ($2 = 'ALL' OR COALESCE(c.gender, 'Putra') = $2)
		GROUP BY c.id, c.name, c.gender
		ORDER BY c.name ASC
	`
	type classRecapRow struct {
		ClassID     string         `json:"classId"`
		ClassName   string         `json:"className"`
		Gender      string         `json:"gender"`
		Total       int            `json:"total"`
		Hadir       int            `json:"hadir"`
		Alpa        int            `json:"alpa"`
		Izin        int            `json:"izin"`
		Rate        int            `json:"rate"`
		PrayerRates map[string]int `json:"prayerRates"`
	}
	classRecaps := make([]classRecapRow, 0)
	if cRows, err := pool.Query(ctx, classQuery, month+"%", gender); err == nil {
		defer cRows.Close()
		for cRows.Next() {
			var id, name, g string
			var total, hadir, alpa, izin int
			var pTahajjud, pSubuh, pDhuha, pDzuhur, pAshar, pMaghrib, pIsya int
			if err := cRows.Scan(&id, &name, &g, &total, &hadir, &alpa, &izin,
				&pTahajjud, &pSubuh, &pDhuha, &pDzuhur, &pAshar, &pMaghrib, &pIsya); err == nil {
				rate := 0
				if total > 0 {
					rate = (hadir*100 + total/2) / total
				}
				classRecaps = append(classRecaps, classRecapRow{
					ClassID:   id,
					ClassName: name,
					Gender:    g,
					Total:     total,
					Hadir:     hadir,
					Alpa:      alpa,
					Izin:      izin,
					Rate:      rate,
					PrayerRates: map[string]int{
						"Tahajjud": pTahajjud,
						"Subuh":    pSubuh,
						"Dhuha":    pDhuha,
						"Dzuhur":   pDzuhur,
						"Ashar":    pAshar,
						"Maghrib":  pMaghrib,
						"Isya":     pIsya,
					},
				})
			}
		}
	}

	type alpaAttentionRow struct {
		SantriID  string `json:"santriId"`
		Name      string `json:"name"`
		Class     string `json:"class"`
		Gender    string `json:"gender"`
		AlpaCount int    `json:"alpaCount"`
	}
	alpaList := make([]alpaAttentionRow, 0)
	if aRows, err := pool.Query(ctx, `
		SELECT santri_id, MAX(santri_name), MAX(santri_class), MAX(gender), COUNT(*)::int AS alpa_count
		FROM absensi
		WHERE date LIKE $1 AND status = 'Alpa' AND ($2 = 'ALL' OR gender = $2)
		GROUP BY santri_id
		ORDER BY alpa_count DESC, MAX(santri_name) ASC
	`, month+"%", gender); err == nil {
		defer aRows.Close()
		for aRows.Next() {
			var r alpaAttentionRow
			if err := aRows.Scan(&r.SantriID, &r.Name, &r.Class, &r.Gender, &r.AlpaCount); err == nil {
				alpaList = append(alpaList, r)
			}
		}
	}

	cutoffDate := utils.FormatWIBDate(utils.NowWIB().AddDate(0, 0, -days))
	cutoffTime := utils.NowWIB().Add(-time.Duration(days) * 24 * time.Hour)
	type guruStatRow struct {
		ID           string `json:"id"`
		Name         string `json:"name"`
		SholatCount  int    `json:"sholatCount"`
		AdabCount    int    `json:"adabCount"`
		TotalReports int    `json:"totalReports"`
	}
	guruStats := make([]guruStatRow, 0)
	if gRows, err := pool.Query(ctx, `
		SELECT
			u.id,
			u.name,
			(
				SELECT COUNT(*)::int FROM absensi a
				WHERE a.date >= $1 AND (a.guru_id = u.id OR a.guru_id = 'guru-' || u.id OR LOWER(a.guru_name) = LOWER(u.name))
			) AS sholat_cnt,
			(
				SELECT COUNT(*)::int FROM penilaian p
				WHERE p.created_at >= $2 AND (p.guru_id = u.id OR p.guru_id = 'guru-' || u.id OR LOWER(p.guru_name) = LOWER(u.name))
			) AS adab_cnt
		FROM users u
		WHERE u.role IN ('GURU', 'PENGASUHAN') AND u.is_active = true
		ORDER BY u.name ASC
	`, cutoffDate, cutoffTime); err == nil {
		defer gRows.Close()
		for gRows.Next() {
			var gs guruStatRow
			if err := gRows.Scan(&gs.ID, &gs.Name, &gs.SholatCount, &gs.AdabCount); err == nil {
				gs.TotalReports = gs.SholatCount + gs.AdabCount
				guruStats = append(guruStats, gs)
			}
		}
	}

	type santriTotalRow struct {
		TotalHadir   int `json:"totalHadir"`
		TotalAlpa    int `json:"totalAlpa"`
		TotalIzin    int `json:"totalIzin"`
		TotalAbsensi int `json:"totalAbsensi"`
	}
	santriTotals := make(map[string]santriTotalRow)
	if sRows, err := pool.Query(ctx, `
		SELECT
			santri_id,
			COUNT(*) FILTER (WHERE status = 'Hadir')::int,
			COUNT(*) FILTER (WHERE status = 'Alpa')::int,
			COUNT(*) FILTER (WHERE status IN ('Izin', 'Sakit'))::int,
			COUNT(*)::int
		FROM absensi
		GROUP BY santri_id
	`); err == nil {
		defer sRows.Close()
		for sRows.Next() {
			var sID string
			var st santriTotalRow
			if err := sRows.Scan(&sID, &st.TotalHadir, &st.TotalAlpa, &st.TotalIzin, &st.TotalAbsensi); err == nil {
				santriTotals[sID] = st
			}
		}
	}

	return c.JSON(fiber.Map{
		"success":                true,
		"month":                  month,
		"days":                   days,
		"classRecap":             classRecaps,
		"santriAlpaAttention":    alpaList,
		"guruStats":              guruStats,
		"santriAttendanceTotals": santriTotals,
		"generatedAt":            fmt.Sprintf("%s WIB", utils.FormatWIBDateTime(utils.NowWIB())),
	})
}

func UpdateGuruStatus(c *fiber.Ctx) error {
	var req struct {
		ID     string `json:"id"`
		Status string `json:"status"`
	}
	if err := c.BodyParser(&req); err != nil || req.ID == "" || req.Status == "" {
		return utils.SendError(c, fiber.StatusBadRequest, "ID guru dan status wajib diisi")
	}

	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	var name, gender, assignedClass string
	_ = pool.QueryRow(ctx, "SELECT name, COALESCE(gender, 'Putra'), COALESCE(assigned_class, '1A') FROM users WHERE id = $1", req.ID).Scan(&name, &gender, &assignedClass)
	if name == "" {
		name = req.ID
	}

	_, err := pool.Exec(ctx, `
		INSERT INTO guru_monitoring (id, name, asrama, last_login, report_count_today, status, gender, assigned_class)
		VALUES ($1, $2, '', 'Aktif', 0, $3, $4, $5)
		ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, last_login = 'Aktif'
	`, req.ID, name, req.Status, gender, assignedClass)
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}

	return utils.SendSuccess(c, fiber.Map{"id": req.ID, "status": req.Status}, "Status guru diperbarui")
}
