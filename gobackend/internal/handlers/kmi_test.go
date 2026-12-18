package handlers

import (
	"context"
	"net/http/httptest"
	"testing"

	"github.com/gofiber/fiber/v2"

	"gobackend/internal/models"
)

func TestKmiScheduleExpectedJp(t *testing.T) {
	holidays := []models.KmiHolidayRecord{
		{ID: "h1", Date: "2026-12-07", Keterangan: "Libur Nasional", Scope: "Putra"},
	}
	jadwal := []models.KmiJadwalRecord{
		{ID: "j1", DayOfWeek: 1, JpSlot: 1, Class: "1A", Gender: "Putra", MapelID: "m1", MapelName: "Fiqih", IsActive: true},
		{ID: "j2", DayOfWeek: 1, JpSlot: 2, Class: "1A", Gender: "Putra", MapelID: "m2", MapelName: "Nahwu", IsActive: true},
		{ID: "j3", DayOfWeek: 2, JpSlot: 1, Class: "1A", Gender: "Putra", MapelID: "m1", MapelName: "Fiqih", IsActive: true},
		{ID: "j4", DayOfWeek: 5, JpSlot: 1, Class: "1A", Gender: "Putra", MapelID: "m1", MapelName: "Fiqih", IsActive: false},
	}

	if got := KmiExpectedJpFromSchedule("2026-12-07", "1A", "Putra", holidays, jadwal); got != 0 {
		t.Fatalf("holiday Putra: got %d want 0", got)
	}
	if got := KmiExpectedJpFromSchedule("2026-12-07", "1A", "Putri", holidays, jadwal); got != 0 {
		t.Fatalf("class 1A Putri no schedule: got %d want 0", got)
	}
	noHoliday := []models.KmiHolidayRecord{}
	if got := KmiExpectedJpFromSchedule("2026-12-07", "1A", "Putra", noHoliday, jadwal); got != 2 {
		t.Fatalf("monday slots: got %d want 2", got)
	}
	if got := KmiExpectedJpFromSchedule("2026-12-08", "1A", "Putra", noHoliday, jadwal); got != 1 {
		t.Fatalf("tuesday slots: got %d want 1", got)
	}
	if got := KmiExpectedJpFromSchedule("2026-12-11", "1A", "Putra", noHoliday, jadwal); got != 0 {
		t.Fatalf("inactive slot should not count: got %d want 0", got)
	}
	sesi, ok := KmiSessionForSlot("2026-12-08", "1A", "Putra", 1, noHoliday, jadwal)
	if !ok || sesi.MapelName != "Fiqih" {
		t.Fatalf("session lookup mismatch: ok=%v sesi=%+v", ok, sesi)
	}
	if _, ok := KmiSessionForSlot("2026-12-08", "1A", "Putra", 4, noHoliday, jadwal); ok {
		t.Fatalf("unexpected session for empty slot")
	}
}

func TestCalculateKmiStatsAndDayFraction(t *testing.T) {
	pct0, days0 := CalculateKmiStats(0, 0)
	if pct0 != 100 || days0 != 0 {
		t.Fatalf("zero wajib: got (%.2f, %.2f) want (100, 0)", pct0, days0)
	}

	pctSat, _ := CalculateKmiStats(4, 6)
	daySat := CalculateKmiDayFraction(4, 6)
	if pctSat != 66.67 || daySat != 0.67 {
		t.Fatalf("sat 4/6: got pct=%.2f day=%.2f want 66.67 / 0.67", pctSat, daySat)
	}

	pctThu, _ := CalculateKmiStats(2, 4)
	dayThu := CalculateKmiDayFraction(2, 4)
	if pctThu != 50 || dayThu != 0.5 {
		t.Fatalf("thu 2/4: got pct=%.2f day=%.2f want 50 / 0.5", pctThu, dayThu)
	}
}

func TestGetKmiAcademicStatusAndExamWarning(t *testing.T) {
	s := DefaultKmiSettings()

	r1 := GetKmiAcademicStatus(70, 6, 0, 6, s)
	if r1.Status != "Aman" || r1.ExamWarning {
		t.Fatalf("aman case mismatch: %+v", r1)
	}

	r2 := GetKmiAcademicStatus(69.95, 6, 0, 6, s)
	if r2.Status != "Pembinaan KMI" || r2.ExamWarning {
		t.Fatalf("pembinaan case mismatch: %+v", r2)
	}

	r3 := GetKmiAcademicStatus(54.9, 6, 0, 6, s)
	if r3.Status != "SP 1 KMI" {
		t.Fatalf("sp1 case mismatch: %+v", r3)
	}

	r4 := GetKmiAcademicStatus(39.9, 6, 0, 6, s)
	if r4.Status != "SP 2 KMI" {
		t.Fatalf("sp2 case mismatch: %+v", r4)
	}

	r5 := GetKmiAcademicStatus(24.9, 6, 0, 6, s)
	if r5.Status != "SP 3 KMI" {
		t.Fatalf("sp3 case mismatch: %+v", r5)
	}

	rWarnPct := GetKmiAcademicStatus(80, 7, 0, 10, s)
	if rWarnPct.Status != "Aman" || !rWarnPct.ExamWarning {
		t.Fatalf("expected exam warning below 75%%: %+v", rWarnPct)
	}

	rWarnAlpa := GetKmiAcademicStatus(85, 48, 12, 60, s)
	if rWarnAlpa.Status != "Aman" || !rWarnAlpa.ExamWarning {
		t.Fatalf("expected exam warning for 12 alpa JP: %+v", rWarnAlpa)
	}
}

func TestKmiScoresAndGenderIsolation(t *testing.T) {
	s := DefaultKmiSettings()
	if KmiAbsensiScoreForStatus("Hadir", s) != 0.01 {
		t.Fatalf("hadir score mismatch")
	}
	if KmiAbsensiScoreForStatus("Izin", s) != 0 || KmiAbsensiScoreForStatus("Sakit", s) != 0 {
		t.Fatalf("izin/sakit score must default to 0")
	}
	if KmiAbsensiScoreForStatus("Alpa", s) != -0.05 {
		t.Fatalf("alpa score mismatch")
	}
	if KmiAbsensiScoreForStatus("Terlambat", s) != -0.01 {
		t.Fatalf("terlambat score mismatch")
	}

	app := fiber.New()
	app.Get("/test-kmi", func(c *fiber.Ctx) error {
		c.Locals("role", models.RoleKMI)
		c.Locals("username", "kmi_putri")
		g := ResolveKmiActorGender(context.Background(), nil, c)
		return c.SendString(g)
	})
	app.Get("/test-admin", func(c *fiber.Ctx) error {
		c.Locals("role", models.RoleSuperAdmin)
		c.Locals("username", "admin")
		g := ResolveKmiActorGender(context.Background(), nil, c)
		return c.SendString(g)
	})

	resp1, err := app.Test(httptest.NewRequest("GET", "/test-kmi", nil))
	if err != nil || resp1.StatusCode != 200 {
		t.Fatalf("test-kmi failed: %v", err)
	}
	buf1 := make([]byte, 16)
	n1, _ := resp1.Body.Read(buf1)
	if string(buf1[:n1]) != "Putri" {
		t.Fatalf("expected Putri isolation fallback, got %q", string(buf1[:n1]))
	}

	resp2, err := app.Test(httptest.NewRequest("GET", "/test-admin", nil))
	if err != nil || resp2.StatusCode != 200 {
		t.Fatalf("test-admin failed: %v", err)
	}
	buf2 := make([]byte, 16)
	n2, _ := resp2.Body.Read(buf2)
	if string(buf2[:n2]) != "" {
		t.Fatalf("expected unrestricted gender for SUPER_ADMIN, got %q", string(buf2[:n2]))
	}
}
