package handlers

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"strings"
	"time"

	"github.com/gofiber/fiber/v2"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"gobackend/internal/hub"
	"gobackend/internal/models"
)

func DefaultKmiSettings() models.KmiSettings {
	return models.KmiSettings{
		MaxScore:          100,
		BaseScore:         70,
		PembinaanMin:      55,
		Sp1Min:            40,
		Sp2Min:            25,
		AbsenHadirScore:   0.01,
		AbsenIzinScore:    0,
		AbsenSakitScore:   0,
		AbsenAlpaScore:    -0.05,
		MinAttendancePct:  75,
		MaxAlpaJpUjian:    12,
		PrestasiRingan:    0.05,
		PrestasiSedang:    0.1,
		PrestasiBerat:     0.25,
		PelanggaranRingan: -0.05,
		PelanggaranSedang: -0.1,
		PelanggaranBerat:  -0.25,
	}
}

func ParseKmiSettingsMap(sm map[string]interface{}) models.KmiSettings {
	s := DefaultKmiSettings()
	if sm == nil {
		return s
	}
	if v, ok := sm["kmiMaxScore"].(float64); ok && v > 0 {
		s.MaxScore = v
	}
	if v, ok := sm["kmiBaseScore"].(float64); ok && v > 0 {
		s.BaseScore = v
	}
	if v, ok := sm["kmiPembinaanMin"].(float64); ok {
		s.PembinaanMin = v
	}
	if v, ok := sm["kmiSp1Min"].(float64); ok {
		s.Sp1Min = v
	}
	if v, ok := sm["kmiSp2Min"].(float64); ok {
		s.Sp2Min = v
	}
	if v, ok := sm["kmiAbsenHadirScore"].(float64); ok {
		s.AbsenHadirScore = v
	}
	if v, ok := sm["kmiAbsenIzinScore"].(float64); ok {
		s.AbsenIzinScore = v
	}
	if v, ok := sm["kmiAbsenSakitScore"].(float64); ok {
		s.AbsenSakitScore = v
	}
	if v, ok := sm["kmiAbsenAlpaScore"].(float64); ok {
		s.AbsenAlpaScore = v
	}
	if v, ok := sm["kmiMinAttendancePct"].(float64); ok && v > 0 {
		s.MinAttendancePct = v
	}
	if v, ok := sm["kmiMaxAlpaJpUjian"].(float64); ok && v > 0 {
		s.MaxAlpaJpUjian = int(v)
	}
	if v, ok := sm["kmiPrestasiRingan"].(float64); ok {
		s.PrestasiRingan = v
	}
	if v, ok := sm["kmiPrestasiSedang"].(float64); ok {
		s.PrestasiSedang = v
	}
	if v, ok := sm["kmiPrestasiBerat"].(float64); ok {
		s.PrestasiBerat = v
	}
	if v, ok := sm["kmiPelanggaranRingan"].(float64); ok {
		s.PelanggaranRingan = v
	}
	if v, ok := sm["kmiPelanggaranSedang"].(float64); ok {
		s.PelanggaranSedang = v
	}
	if v, ok := sm["kmiPelanggaranBerat"].(float64); ok {
		s.PelanggaranBerat = v
	}
	return s
}

func LoadKmiSettings(ctx context.Context, q interface {
	QueryRow(context.Context, string, ...interface{}) pgx.Row
}) models.KmiSettings {
	var raw []byte
	if err := q.QueryRow(ctx, "SELECT value FROM app_settings WHERE key = 'general' LIMIT 1").Scan(&raw); err == nil {
		var sm map[string]interface{}
		if json.Unmarshal(raw, &sm) == nil {
			return ParseKmiSettingsMap(sm)
		}
	}
	return DefaultKmiSettings()
}

func KmiAbsensiScoreForStatus(status string, s models.KmiSettings) float64 {
	switch status {
	case "Hadir":
		return s.AbsenHadirScore
	case "Izin":
		return s.AbsenIzinScore
	case "Sakit":
		return s.AbsenSakitScore
	case "Alpa":
		return s.AbsenAlpaScore
	default:
		return 0
	}
}

func ResolveKmiActorGender(ctx context.Context, pool *pgxpool.Pool, c *fiber.Ctx) string {
	role, _ := c.Locals("role").(models.Role)
	if role != models.RoleKMI {
		return ""
	}
	userID, _ := c.Locals("user_id").(string)
	username, _ := c.Locals("username").(string)
	if pool != nil && userID != "" {
		var gender string
		if err := pool.QueryRow(ctx, "SELECT COALESCE(gender, '') FROM users WHERE id = $1 LIMIT 1", userID).Scan(&gender); err == nil && gender != "" {
			return gender
		}
	}
	if strings.Contains(strings.ToLower(username), "putri") || strings.Contains(strings.ToLower(userID), "putri") {
		return "Putri"
	}
	return "Putra"
}

func ParseOrtuKmiFilter(c *fiber.Ctx) (bool, string, string) {
	role, _ := c.Locals("role").(models.Role)
	if role != models.RoleOrtu {
		return false, "", ""
	}
	userID, _ := c.Locals("user_id").(string)
	username, _ := c.Locals("username").(string)
	return true, strings.TrimPrefix(userID, "ortu-"), username
}

func LoadKmiHolidays(ctx context.Context, q interface {
	Query(context.Context, string, ...interface{}) (pgx.Rows, error)
}) []models.KmiHolidayRecord {
	rows, err := q.Query(ctx, `
		SELECT id, date, keterangan, COALESCE(scope, 'Semua'), COALESCE(created_by, ''),
			to_char(created_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD HH24:MI:SS')
		FROM kmi_holidays
		ORDER BY date DESC
	`)
	list := make([]models.KmiHolidayRecord, 0)
	if err != nil {
		return list
	}
	defer rows.Close()
	for rows.Next() {
		var h models.KmiHolidayRecord
		if err := rows.Scan(&h.ID, &h.Date, &h.Keterangan, &h.Scope, &h.CreatedBy, &h.CreatedAt); err == nil {
			list = append(list, h)
		}
	}
	return list
}

func ExpectedKmiJpForDate(dateStr string, gender string, holidays []models.KmiHolidayRecord) int {
	t, err := time.Parse("2006-01-02", strings.TrimSpace(dateStr))
	if err != nil {
		return 6
	}
	for _, h := range holidays {
		if h.Date == dateStr {
			if h.Scope == "" || strings.EqualFold(h.Scope, "Semua") || strings.EqualFold(h.Scope, gender) {
				return 0
			}
		}
	}
	switch t.Weekday() {
	case time.Friday:
		return 0
	case time.Thursday:
		return 4
	default:
		return 6
	}
}

func CalculateKmiDayFraction(hadirOnDate int, expectedOnDate int) float64 {
	if expectedOnDate <= 0 || hadirOnDate <= 0 {
		return 0
	}
	return math.Round((float64(hadirOnDate)/float64(expectedOnDate))*100) / 100
}

func CalculateKmiStats(hadirJp int, wajibJp int) (float64, float64) {
	if wajibJp <= 0 {
		return 100, 0
	}
	pct := math.Round((float64(hadirJp)/float64(wajibJp))*10000) / 100
	days := math.Round((float64(hadirJp)/float64(wajibJp))*100) / 100
	return pct, days
}

func GetKmiAcademicStatus(kmiScore float64, hadirJp int, alpaJp int, wajibJp int, s models.KmiSettings) models.KmiAcademicStatusResult {
	status := "SP 3 KMI"
	switch {
	case kmiScore >= s.BaseScore:
		status = "Aman"
	case kmiScore >= s.PembinaanMin:
		status = "Pembinaan KMI"
	case kmiScore >= s.Sp1Min:
		status = "SP 1 KMI"
	case kmiScore >= s.Sp2Min:
		status = "SP 2 KMI"
	}

	pct, _ := CalculateKmiStats(hadirJp, wajibJp)
	var reasons []string
	if wajibJp > 0 && pct < s.MinAttendancePct {
		reasons = append(reasons, fmt.Sprintf("Kehadiran %.2f%% di bawah batas %.0f%%", pct, s.MinAttendancePct))
	}
	if alpaJp >= s.MaxAlpaJpUjian && s.MaxAlpaJpUjian > 0 {
		reasons = append(reasons, fmt.Sprintf("Alpa %d JP mencapai batas %d JP", alpaJp, s.MaxAlpaJpUjian))
	}

	return models.KmiAcademicStatusResult{
		Status:            status,
		ExamWarning:       len(reasons) > 0,
		ExamWarningReason: strings.Join(reasons, "; "),
	}
}

func RecalcKmiSantriInTx(ctx context.Context, tx pgx.Tx, santriID string, scoreDelta float64, settings models.KmiSettings, holidays []models.KmiHolidayRecord) error {
	var gender string
	var curScore float64
	if err := tx.QueryRow(ctx, `
		SELECT COALESCE(gender, 'Putra'), COALESCE(kmi_score, 70.000)
		FROM santri WHERE id = $1 FOR UPDATE
	`, santriID).Scan(&gender, &curScore); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil
		}
		return err
	}

	newScore := clampScoreWithMax(curScore+scoreDelta, settings.MaxScore)

	rows, err := tx.Query(ctx, `
		SELECT date, status
		FROM kmi_absensi
		WHERE santri_id = $1
	`, santriID)
	if err != nil {
		return err
	}

	hadirJp, izinJp, sakitJp, alpaJp := 0, 0, 0, 0
	activeDates := make(map[string]bool)
	for rows.Next() {
		var dt, st string
		if err := rows.Scan(&dt, &st); err == nil {
			activeDates[dt] = true
			switch st {
			case "Hadir":
				hadirJp++
			case "Izin":
				izinJp++
			case "Sakit":
				sakitJp++
			case "Alpa":
				alpaJp++
			}
		}
	}
	rows.Close()

	wajibJp := 0
	for dt := range activeDates {
		wajibJp += ExpectedKmiJpForDate(dt, gender, holidays)
	}

	res := GetKmiAcademicStatus(newScore, hadirJp, alpaJp, wajibJp, settings)

	_, err = tx.Exec(ctx, `
		UPDATE santri SET
			kmi_score = $1,
			kmi_status = $2,
			kmi_hadir_jp = $3,
			kmi_izin_jp = $4,
			kmi_sakit_jp = $5,
			kmi_alpa_jp = $6,
			kmi_wajib_jp = $7,
			updated_at = NOW()
		WHERE id = $8
	`, newScore, res.Status, hadirJp, izinJp, sakitJp, alpaJp, wajibJp, santriID)
	return err
}

func BroadcastKmiEvent(h *hub.Hub, channel string, action string, extra map[string]interface{}) {
	if h == nil {
		return
	}
	payload := map[string]interface{}{
		"channel":   channel,
		"action":    action,
		"timestamp": time.Now().Format(time.RFC3339),
	}
	for k, v := range extra {
		payload[k] = v
	}
	if b, err := json.Marshal(payload); err == nil {
		h.BroadcastMessage(b)
	}
}
