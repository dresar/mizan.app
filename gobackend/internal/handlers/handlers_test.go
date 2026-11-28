package handlers

import (
	"bytes"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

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
