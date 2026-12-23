package handlers

import (
	"testing"
	"time"

	"gobackend/internal/models"
)

func TestComputeNextDisciplineThreshold(t *testing.T) {
	cases := []struct {
		score    float64
		wantLbl  string
		wantDist float64
	}{
		{71.25, "Peringatan Lisan (< 70,000)", 1.25},
		{52.5, "SP 1 (< 50,000)", 2.5},
		{40.0, "SP 2 (< 36,000)", 4.0},
		{24.5, "SP 3 (< 21,000)", 3.5},
		{8.0, "Pengembalian (< 6,000)", 2.0},
		{4.5, "Status Pengembalian", 0},
	}
	for _, tc := range cases {
		lbl, dist := ComputeNextDisciplineThreshold(tc.score)
		if lbl != tc.wantLbl || dist != tc.wantDist {
			t.Fatalf("score %.3f: got (%q, %.3f), want (%q, %.3f)", tc.score, lbl, dist, tc.wantLbl, tc.wantDist)
		}
	}
}

func TestBuildAnalyticsEwsResponse(t *testing.T) {
	loc := time.FixedZone("WIB", 7*3600)
	now := time.Date(2026, 12, 22, 10, 0, 0, 0, loc)
	kmiSettings := DefaultKmiSettings()

	santri := []models.Santri{
		{
			ID:           "s-critical",
			NIS:          "202601",
			Name:         "Ahmad Kritis",
			Gender:       "Putra",
			Class:        "1A",
			CurrentScore: 34.5,
			Status:       "SP 2",
			KmiScore:     52.0,
			KmiStatus:    "SP 1 KMI",
		},
		{
			ID:           "s-safe",
			NIS:          "202602",
			Name:         "Budi Aman",
			Gender:       "Putra",
			Class:        "1A",
			CurrentScore: 78.5,
			Status:       "Aman",
			KmiScore:     75.0,
			KmiStatus:    "Aman",
		},
	}

	abs := []ewsAbsensiInput{
		{SantriID: "s-critical", SantriClass: "1A", Date: "2026-12-22", WaktuSholat: "Subuh", Status: "Alpa", ScoreImpact: -0.05},
		{SantriID: "s-critical", SantriClass: "1A", Date: "2026-12-21", WaktuSholat: "Subuh", Status: "Alpa", ScoreImpact: -0.05},
		{SantriID: "s-critical", SantriClass: "1A", Date: "2026-12-20", WaktuSholat: "Subuh", Status: "Alpa", ScoreImpact: -0.05},
		{SantriID: "s-critical", SantriClass: "1A", Date: "2026-12-19", WaktuSholat: "Isya", Status: "Alpa", ScoreImpact: -0.05},
		{SantriID: "s-critical", SantriClass: "1A", Date: "2026-12-18", WaktuSholat: "Maghrib", Status: "Alpa", ScoreImpact: -0.05},
		{SantriID: "s-safe", SantriClass: "1A", Date: "2026-12-22", WaktuSholat: "Subuh", Status: "Hadir", ScoreImpact: 0.05},
		{SantriID: "s-safe", SantriClass: "1A", Date: "2026-12-21", WaktuSholat: "Dzuhur", Status: "Hadir", ScoreImpact: 0.05},
		{SantriID: "s-safe", SantriClass: "1A", Date: "2026-11-30", WaktuSholat: "Subuh", Status: "Hadir", ScoreImpact: 0.05},
	}

	pen := []ewsPenilaianInput{
		{SantriID: "s-critical", SantriClass: "1A", Date: "2026-12-22", Type: "SAYYIAH", Category: "Kedisiplinan", UnsurName: "Terlambat", Score: -0.25, DueProcess: "DISAHKAN"},
		{SantriID: "s-critical", SantriClass: "1A", Date: "2026-12-21", Type: "SAYYIAH", Category: "Kedisiplinan", UnsurName: "Kabur", Score: -0.25, DueProcess: "DISAHKAN"},
		{SantriID: "s-critical", SantriClass: "1A", Date: "2026-12-20", Type: "SAYYIAH", Category: "Adab", UnsurName: "Ribut", Score: -0.25, DueProcess: "DISAHKAN"},
		{SantriID: "s-critical", SantriClass: "1A", Date: "2026-12-19", Type: "SAYYIAH", Category: "Adab", UnsurName: "Tidak sopan", Score: -0.25, DueProcess: "DISAHKAN"},
		{SantriID: "s-critical", SantriClass: "1A", Date: "2026-12-18", Type: "SAYYIAH", Category: "Adab", UnsurName: "Batal", Score: -0.25, DueProcess: "DIBATALKAN"},
		{SantriID: "s-safe", SantriClass: "1A", Date: "2026-12-22", Type: "HASANAH", Category: "Ubudiyah", UnsurName: "Muadzin", Score: 0.1, DueProcess: "DISAHKAN"},
	}

	kmiAbs := []ewsKmiAbsensiInput{
		{SantriID: "s-critical", SantriClass: "1A", Date: "2026-12-22", MapelName: "Nahwu", Status: "Alpa"},
		{SantriID: "s-critical", SantriClass: "1A", Date: "2026-12-21", MapelName: "Nahwu", Status: "Alpa"},
		{SantriID: "s-critical", SantriClass: "1A", Date: "2026-12-20", MapelName: "Nahwu", Status: "Hadir"},
		{SantriID: "s-safe", SantriClass: "1A", Date: "2026-12-22", MapelName: "Nahwu", Status: "Hadir"},
		{SantriID: "s-safe", SantriClass: "1A", Date: "2026-12-21", MapelName: "Nahwu", Status: "Hadir"},
	}

	resp := BuildAnalyticsEwsResponse(now, 14, "Putra", "ALL", santri, abs, pen, kmiAbs, nil, nil, kmiSettings)

	if !resp.Success {
		t.Fatal("expected success true")
	}
	if len(resp.DailyTrends) != 14 {
		t.Fatalf("expected 14 daily buckets, got %d", len(resp.DailyTrends))
	}
	if resp.Summary.EwsCriticalCount != 1 || resp.Summary.EwsSafeCount != 1 {
		t.Fatalf("unexpected EWS counts: crit=%d safe=%d", resp.Summary.EwsCriticalCount, resp.Summary.EwsSafeCount)
	}
	if resp.Summary.ExamRiskCount != 1 {
		t.Fatalf("expected 1 exam risk santri, got %d", resp.Summary.ExamRiskCount)
	}
	if resp.Summary.PeriodSayyiahCount != 4 || resp.Summary.PeriodHasanahCount != 1 {
		t.Fatalf("cancelled penilaian must be excluded: sayyiah=%d hasanah=%d", resp.Summary.PeriodSayyiahCount, resp.Summary.PeriodHasanahCount)
	}
	if len(resp.EwsList) != 2 || resp.EwsList[0].SantriID != "s-critical" {
		t.Fatalf("expected s-critical ranked first, got %+v", resp.EwsList)
	}
	if resp.EwsList[0].RiskLevel != "KRITIS" || !resp.EwsList[0].ExamWarning || len(resp.EwsList[0].CriticalMapelNames) != 1 {
		t.Fatalf("unexpected critical santri item: %+v", resp.EwsList[0])
	}
	if resp.EwsList[1].RiskLevel != "AMAN" || resp.EwsList[1].RiskScore != 0 {
		t.Fatalf("expected safe santri risk 0, got %+v", resp.EwsList[1])
	}
	if len(resp.PrayerBreakdown) != 7 {
		t.Fatalf("expected 7 prayer rows, got %d", len(resp.PrayerBreakdown))
	}
	if len(resp.TopViolationCategories) != 2 {
		t.Fatalf("expected 2 violation categories, got %d", len(resp.TopViolationCategories))
	}
}
