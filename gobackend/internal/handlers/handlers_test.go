package handlers

import (
	"bytes"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gofiber/fiber/v2"

	"gobackend/config"
	"gobackend/internal/models"
)

func TestClampAbsensiScore(t *testing.T) {
	cases := []struct {
		name string
		in   float64
		want float64
	}{
		{"negative clamped", -2.5, 0},
		{"above hundred clamped", 104.25, 100},
		{"precision rounded", 70.05000000000001, 70.05},
		{"zero unchanged", 0, 0},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			if got := clampAbsensiScore(tc.in); got != tc.want {
				t.Fatalf("clampAbsensiScore(%v) = %v, want %v", tc.in, got, tc.want)
			}
		})
	}
}

func TestAbsensiStatusFlags(t *testing.T) {
	cases := []struct {
		status    string
		wantHadir int
		wantAlpa  int
	}{
		{"Hadir", 1, 0},
		{"Alpa", 0, 1},
		{"Izin", 0, 0},
		{"Sakit", 0, 0},
	}
	for _, tc := range cases {
		t.Run(tc.status, func(t *testing.T) {
			hadir, alpa := absensiStatusFlags(tc.status)
			if hadir != tc.wantHadir || alpa != tc.wantAlpa {
				t.Fatalf("absensiStatusFlags(%q) = (%d, %d), want (%d, %d)", tc.status, hadir, alpa, tc.wantHadir, tc.wantAlpa)
			}
		})
	}
}

func TestSanitizeUploadPrefix(t *testing.T) {
	cases := []struct {
		in   string
		want string
	}{
		{"../../etc/passwd", "etcpasswd"},
		{"", "anonymous"},
		{"santri-123_abc", "santri-123_abc"},
		{"!@#$%", "anonymous"},
	}
	for _, tc := range cases {
		if got := sanitizeUploadPrefix(tc.in); got != tc.want {
			t.Fatalf("sanitizeUploadPrefix(%q) = %q, want %q", tc.in, got, tc.want)
		}
	}
}

func TestParseIzinLockTime(t *testing.T) {
	t1, ok1 := parseIzinLockTime("2026-11-28T08:00")
	t2, ok2 := parseIzinLockTime("2026-11-27T08:00")
	if !ok1 || !ok2 {
		t.Fatal("expected valid dates to parse")
	}
	if !t2.Before(t1) {
		t.Fatal("expected t2 to be before t1")
	}
}

func TestUploadExtensionRejection(t *testing.T) {
	app := fiber.New()
	cfg := &config.Config{StaticWebDir: t.TempDir()}
	app.Post("/upload-avatar", UploadAvatar(cfg))
	app.Post("/upload-proof", UploadProof(cfg))

	buildUploadReq := func(path string, filename string) *http.Request {
		var body bytes.Buffer
		w := multipart.NewWriter(&body)
		part, _ := w.CreateFormFile("file", filename)
		_, _ = part.Write([]byte("<svg></svg>"))
		_ = w.Close()
		req := httptest.NewRequest(http.MethodPost, path, &body)
		req.Header.Set("Content-Type", w.FormDataContentType())
		return req
	}

	respAvatar, err := app.Test(buildUploadReq("/upload-avatar", "xss.svg"))
	if err != nil {
		t.Fatal(err)
	}
	if respAvatar.StatusCode != fiber.StatusBadRequest {
		t.Fatalf("expected 400 for .svg avatar, got %d", respAvatar.StatusCode)
	}

	respProof, err := app.Test(buildUploadReq("/upload-proof", "payload.html"))
	if err != nil {
		t.Fatal(err)
	}
	if respProof.StatusCode != fiber.StatusBadRequest {
		t.Fatalf("expected 400 for .html proof, got %d", respProof.StatusCode)
	}
}

func TestCreatePerizinanDateValidation(t *testing.T) {
	app := fiber.New()
	app.Post("/perizinan", CreatePerizinan(nil))

	payload := `{"santriId":"s1","jenisIzin":"Pulang","tglKeluar":"2026-11-29T10:00","tglKembali":"2026-11-28T10:00"}`
	req := httptest.NewRequest(http.MethodPost, "/perizinan", strings.NewReader(payload))
	req.Header.Set("Content-Type", "application/json")

	resp, err := app.Test(req)
	if err != nil {
		t.Fatal(err)
	}
	if resp.StatusCode != fiber.StatusBadRequest {
		t.Fatalf("expected 400 when tglKembali < tglKeluar, got %d", resp.StatusCode)
	}
}

func TestIsValidSambanganStatus(t *testing.T) {
	cases := []struct {
		status string
		want   bool
	}{
		{"TERKONFIRMASI", true},
		{"DITOLAK", true},
		{"BATAL", true},
		{"SELESAI", true},
		{"MENUNGGU", false},
		{"", false},
		{"INVALID", false},
	}
	for _, tc := range cases {
		if got := isValidSambanganStatus(tc.status); got != tc.want {
			t.Fatalf("isValidSambanganStatus(%q) = %v, want %v", tc.status, got, tc.want)
		}
	}
}

func TestValidateSambanganDate(t *testing.T) {
	wib := time.FixedZone("WIB", 7*3600)
	nowWIB := time.Date(2026, 11, 28, 22, 30, 0, 0, wib)

	if err := validateSambanganDate("2026-11-28", nowWIB); err != nil {
		t.Fatalf("expected today to be valid, got %v", err)
	}
	if err := validateSambanganDate("2026-11-29", nowWIB); err != nil {
		t.Fatalf("expected future date to be valid, got %v", err)
	}
	if err := validateSambanganDate("2026-11-27", nowWIB); err == nil {
		t.Fatal("expected yesterday to return error")
	}
	if err := validateSambanganDate("invalid-date", nowWIB); err == nil {
		t.Fatal("expected malformed date to return error")
	}
}

func TestShouldCountPerizinanQuota(t *testing.T) {
	wib := time.FixedZone("WIB", 7*3600)
	nowWIB := time.Date(2026, 11, 28, 10, 0, 0, 0, wib)
	thisMonth := time.Date(2026, 11, 2, 8, 0, 0, 0, wib)
	prevMonth := time.Date(2026, 10, 29, 23, 0, 0, 0, wib)

	cases := []struct {
		name      string
		status    string
		createdAt time.Time
		want      bool
	}{
		{"rejected current month excluded", "DITOLAK", thisMonth, false},
		{"completed previous month excluded", "SELESAI", prevMonth, false},
		{"completed current month counted", "SELESAI", thisMonth, true},
		{"active approval from previous month counted", "BERJALAN", prevMonth, true},
		{"pending from previous month counted", "MENUNGGU", prevMonth, true},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			if got := shouldCountPerizinanQuota(tc.status, tc.createdAt, nowWIB); got != tc.want {
				t.Fatalf("shouldCountPerizinanQuota(%q) = %v, want %v", tc.status, got, tc.want)
			}
		})
	}
}

func TestApproveSambanganValidation(t *testing.T) {
	app := fiber.New()
	app.Patch("/sambangan/approve", ApproveSambangan(nil))

	cases := []struct {
		name    string
		payload string
	}{
		{"missing id", `{"id":"","status":"TERKONFIRMASI"}`},
		{"empty status", `{"id":"smb-1","status":""}`},
		{"invalid status", `{"id":"smb-1","status":"DISETUJUI"}`},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodPatch, "/sambangan/approve", strings.NewReader(tc.payload))
			req.Header.Set("Content-Type", "application/json")
			resp, err := app.Test(req)
			if err != nil {
				t.Fatal(err)
			}
			if resp.StatusCode != fiber.StatusBadRequest {
				t.Fatalf("expected 400 for %s, got %d", tc.name, resp.StatusCode)
			}
		})
	}
}

func TestCreateSambanganPastDateValidation(t *testing.T) {
	app := fiber.New()
	app.Post("/sambangan", CreateSambangan(nil))

	payload := `{"santriId":"s1","tanggalSambang":"2020-01-01","sesiWaktu":"Sesi Pagi (09:00 - 11:30)"}`
	req := httptest.NewRequest(http.MethodPost, "/sambangan", strings.NewReader(payload))
	req.Header.Set("Content-Type", "application/json")

	resp, err := app.Test(req)
	if err != nil {
		t.Fatal(err)
	}
	if resp.StatusCode != fiber.StatusBadRequest {
		t.Fatalf("expected 400 for past tanggalSambang, got %d", resp.StatusCode)
	}
}

func TestUpdatePasswordAuthorization(t *testing.T) {
	app := fiber.New()
	app.Post("/update-password", func(c *fiber.Ctx) error {
		if uid := c.Get("X-Test-User"); uid != "" {
			c.Locals("user_id", uid)
		}
		if role := c.Get("X-Test-Role"); role != "" {
			c.Locals("role", models.Role(role))
		}
		return c.Next()
	}, UpdatePassword)

	cases := []struct {
		name     string
		uid      string
		role     string
		payload  string
		wantCode int
	}{
		{"unauthenticated rejected", "", "", `{"userId":"guru-1","newPassword":"1234"}`, fiber.StatusUnauthorized},
		{"other user forbidden for guru", "guru-1", "GURU", `{"userId":"admin-1","newPassword":"1234"}`, fiber.StatusForbidden},
		{"short password rejected", "guru-1", "GURU", `{"userId":"guru-1","newPassword":"12"}`, fiber.StatusBadRequest},
		{"super admin allowed to reach db check", "admin-1", "SUPER_ADMIN", `{"userId":"guru-1","newPassword":"1234"}`, fiber.StatusServiceUnavailable},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodPost, "/update-password", strings.NewReader(tc.payload))
			req.Header.Set("Content-Type", "application/json")
			if tc.uid != "" {
				req.Header.Set("X-Test-User", tc.uid)
			}
			if tc.role != "" {
				req.Header.Set("X-Test-Role", tc.role)
			}
			resp, err := app.Test(req)
			if err != nil {
				t.Fatal(err)
			}
			if resp.StatusCode != tc.wantCode {
				t.Fatalf("got status %d, want %d", resp.StatusCode, tc.wantCode)
			}
		})
	}
}

func TestUploadAvatarOwnershipGuard(t *testing.T) {
	app := fiber.New()
	cfg := &config.Config{StaticWebDir: t.TempDir()}
	app.Post("/upload-avatar", func(c *fiber.Ctx) error {
		c.Locals("user_id", "guru-1")
		c.Locals("role", models.RoleGuru)
		return c.Next()
	}, UploadAvatar(cfg))

	var body bytes.Buffer
	w := multipart.NewWriter(&body)
	_ = w.WriteField("userId", "admin-1")
	part, _ := w.CreateFormFile("file", "avatar.png")
	_, _ = part.Write([]byte("png"))
	_ = w.Close()

	req := httptest.NewRequest(http.MethodPost, "/upload-avatar", &body)
	req.Header.Set("Content-Type", w.FormDataContentType())
	resp, err := app.Test(req)
	if err != nil {
		t.Fatal(err)
	}
	if resp.StatusCode != fiber.StatusForbidden {
		t.Fatalf("expected 403 when guru uploads avatar for admin, got %d", resp.StatusCode)
	}
}

func TestSettingFloatHelper(t *testing.T) {
	m := map[string]interface{}{
		"defaultBaseScore": 75.5,
		"penaltyRingan":    -0.025,
	}
	if got := settingFloat(m, "defaultBaseScore", 70.0); got != 75.5 {
		t.Fatalf("expected 75.5, got %v", got)
	}
	if got := settingFloat(m, "missingKey", -0.05); got != -0.05 {
		t.Fatalf("expected fallback -0.05, got %v", got)
	}
}

func TestUpdateAbsensiProofValidation(t *testing.T) {
	app := fiber.New()
	app.Put("/absensi", UpdateAbsensi(nil))

	cases := []struct {
		name     string
		payload  string
		wantCode int
	}{
		{"missing id and session", `{"status":"Hadir"}`, fiber.StatusBadRequest},
		{"missing id with empty proof", `{"date":"2026-11-30","waktuSholat":"Subuh"}`, fiber.StatusBadRequest},
		{"session proof missing db pool", `{"date":"2026-11-30","waktuSholat":"Subuh","gender":"Putra","proofUrl":"/uploads/test.jpg"}`, fiber.StatusServiceUnavailable},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodPut, "/absensi", strings.NewReader(tc.payload))
			req.Header.Set("Content-Type", "application/json")
			resp, err := app.Test(req)
			if err != nil {
				t.Fatal(err)
			}
			if resp.StatusCode != tc.wantCode {
				t.Fatalf("got %d, want %d", resp.StatusCode, tc.wantCode)
			}
		})
	}
}

func TestUpdateOrtuProfileAuthorization(t *testing.T) {
	app := fiber.New()
	app.Patch("/ortu/profile", func(c *fiber.Ctx) error {
		if uid := c.Get("X-Test-User"); uid != "" {
			c.Locals("user_id", uid)
		}
		if role := c.Get("X-Test-Role"); role != "" {
			c.Locals("role", models.Role(role))
		}
		return c.Next()
	}, UpdateOrtuProfile)

	cases := []struct {
		name     string
		uid      string
		role     string
		payload  string
		wantCode int
	}{
		{"missing santriId", "", "", `{"waliName":"Ibu Budi"}`, fiber.StatusBadRequest},
		{"ortu other santri forbidden", "ortu-s1", "ORTU", `{"santriId":"s2","waliPhone":"0812"}`, fiber.StatusForbidden},
		{"guru role forbidden", "guru-1", "GURU", `{"santriId":"s1","waliPhone":"0812"}`, fiber.StatusForbidden},
		{"unauthenticated hits db guard", "", "", `{"santriId":"s1","verification":"5A"}`, fiber.StatusServiceUnavailable},
		{"ortu own santri hits db guard", "ortu-s1", "ORTU", `{"santriId":"s1","waliPhone":"0812"}`, fiber.StatusServiceUnavailable},
		{"pengasuhan hits db guard", "bk-1", "PENGASUHAN", `{"santriId":"s1","waliPhone":"0812"}`, fiber.StatusServiceUnavailable},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodPatch, "/ortu/profile", strings.NewReader(tc.payload))
			req.Header.Set("Content-Type", "application/json")
			if tc.uid != "" {
				req.Header.Set("X-Test-User", tc.uid)
			}
			if tc.role != "" {
				req.Header.Set("X-Test-Role", tc.role)
			}
			resp, err := app.Test(req)
			if err != nil {
				t.Fatal(err)
			}
			if resp.StatusCode != tc.wantCode {
				t.Fatalf("%s: got %d, want %d", tc.name, resp.StatusCode, tc.wantCode)
			}
		})
	}
}

func TestUpdateCategoryAndUnsurValidation(t *testing.T) {
	app := fiber.New()
	app.Put("/categories", UpdateCategory)
	app.Delete("/categories/:code", DeleteCategory)
	app.Put("/categories/unsur", UpdateUnsur)
	app.Delete("/categories/unsur/:id", DeleteUnsur)

	cases := []struct {
		name     string
		method   string
		path     string
		payload  string
		wantCode int
	}{
		{"category missing name", http.MethodPut, "/categories", `{"oldCode":"A","code":"A"}`, fiber.StatusBadRequest},
		{"category missing code", http.MethodPut, "/categories", `{"name":"Ibadah"}`, fiber.StatusBadRequest},
		{"category valid hits db guard", http.MethodPut, "/categories", `{"oldCode":"A","code":"A1","name":"Ibadah Baru"}`, fiber.StatusServiceUnavailable},
		{"category delete hits db guard", http.MethodDelete, "/categories/A1", ``, fiber.StatusServiceUnavailable},
		{"unsur missing id", http.MethodPut, "/categories/unsur", `{"name":"Sholat"}`, fiber.StatusBadRequest},
		{"unsur missing name", http.MethodPut, "/categories/unsur", `{"id":"U-1"}`, fiber.StatusBadRequest},
		{"unsur valid hits db guard", http.MethodPut, "/categories/unsur", `{"id":"U-1","categoryName":"Ibadah","name":"Sholat Jamaah","type":"HASANAH"}`, fiber.StatusServiceUnavailable},
		{"unsur delete hits db guard", http.MethodDelete, "/categories/unsur/U-1", ``, fiber.StatusServiceUnavailable},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			var req *http.Request
			if tc.payload != "" {
				req = httptest.NewRequest(tc.method, tc.path, strings.NewReader(tc.payload))
				req.Header.Set("Content-Type", "application/json")
			} else {
				req = httptest.NewRequest(tc.method, tc.path, nil)
			}
			resp, err := app.Test(req)
			if err != nil {
				t.Fatal(err)
			}
			if resp.StatusCode != tc.wantCode {
				t.Fatalf("%s: got %d, want %d", tc.name, resp.StatusCode, tc.wantCode)
			}
		})
	}
}

func TestUpdatePenilaianValidation(t *testing.T) {
	app := fiber.New()
	app.Put("/penilaian", func(c *fiber.Ctx) error {
		if role := c.Get("X-Test-Role"); role != "" {
			c.Locals("role", models.Role(role))
		}
		return c.Next()
	}, UpdatePenilaian(nil))

	cases := []struct {
		name     string
		role     string
		payload  string
		wantCode int
	}{
		{"missing id", "GURU", `{"action":"edit","score":-0.1}`, fiber.StatusBadRequest},
		{"invalid action", "GURU", `{"id":"pen-1","action":"unknown"}`, fiber.StatusBadRequest},
		{"edit forbidden for ortu", "ORTU", `{"id":"pen-1","action":"edit","notes":"ubah"}`, fiber.StatusForbidden},
		{"edit missing fields for guru", "GURU", `{"id":"pen-1","action":"edit"}`, fiber.StatusBadRequest},
		{"edit explicit hits db guard", "GURU", `{"id":"pen-1","action":"edit","score":-0.1}`, fiber.StatusServiceUnavailable},
		{"edit implicit action hits db guard", "SUPER_ADMIN", `{"id":"pen-1","notes":"catatan baru","dueProcessStatus":"DIBATALKAN"}`, fiber.StatusServiceUnavailable},
		{"resolve sanggahan forbidden for guru", "GURU", `{"id":"pen-1","action":"resolve_sanggahan","decision":"TERIMA"}`, fiber.StatusForbidden},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodPut, "/penilaian", strings.NewReader(tc.payload))
			req.Header.Set("Content-Type", "application/json")
			if tc.role != "" {
				req.Header.Set("X-Test-Role", tc.role)
			}
			resp, err := app.Test(req)
			if err != nil {
				t.Fatal(err)
			}
			if resp.StatusCode != tc.wantCode {
				t.Fatalf("%s: got %d, want %d", tc.name, resp.StatusCode, tc.wantCode)
			}
		})
	}
}
func TestPenilaianNullSafeFieldsAndHolidayGuard(t *testing.T) {
	var p models.PenilaianRecord
	p.ID = "pen-test-1"
	p.SantriID = "s-1"
	p.Type = "SAYYIAH"
	if p.ProofFileName != nil || p.ProofFileSize != nil || p.SanggahanReason != nil {
		t.Fatal("expected optional pointer fields on PenilaianRecord to default to nil safely")
	}

	holidays := []models.KmiHolidayRecord{
		{ID: "h-libur", Date: "2026-12-05", Keterangan: "Libur Pondok", Scope: "Semua"},
	}
	jadwal := []models.KmiJadwalRecord{
		{ID: "j-1", DayOfWeek: 6, JpSlot: 1, Class: "1A", Gender: "Putra", MapelID: "m-1", MapelName: "Fiqih", IsActive: true},
	}
	if got := KmiMaxJpForDate("2026-12-05", "1A", "Putra", holidays, jadwal); got != 0 {
		t.Fatalf("expected 0 JP on holiday, got %d", got)
	}
}
