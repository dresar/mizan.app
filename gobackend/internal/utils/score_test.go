package utils

import "testing"

func TestClampScore(t *testing.T) {
	cases := []struct {
		name string
		val  float64
		max  float64
		want float64
	}{
		{"negative clamped", -0.5, 99, 0},
		{"over max clamped", 101.25, 99, 99},
		{"default max when zero", 105, 0, 100},
		{"three decimal rounding", 70.0250000001, 100, 70.025},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			if got := ClampScore(tc.val, tc.max); got != tc.want {
				t.Fatalf("ClampScore(%v, %v) = %v, want %v", tc.val, tc.max, got, tc.want)
			}
		})
	}
}

func TestAbsensiScoreFromSettings(t *testing.T) {
	sm := map[string]interface{}{
		"absenHadirScore": 0.025,
		"absenIzinScore":  0.0,
		"absenSakitScore": 0.0,
		"absenAlpaScore":  -0.075,
	}
	cases := []struct {
		status string
		want   float64
	}{
		{"Hadir", 0.025},
		{"hadir", 0.025},
		{"Izin", 0},
		{"Sakit", 0},
		{"Alpa", -0.075},
	}
	for _, tc := range cases {
		if got := AbsensiScoreFromSettings(sm, tc.status); got != tc.want {
			t.Fatalf("AbsensiScoreFromSettings(%q) = %v, want %v", tc.status, got, tc.want)
		}
	}
	if got := AbsensiScoreFromSettings(nil, "Hadir"); got != 0.05 {
		t.Fatalf("default Hadir = %v, want 0.05", got)
	}
}
