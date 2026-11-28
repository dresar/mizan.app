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
