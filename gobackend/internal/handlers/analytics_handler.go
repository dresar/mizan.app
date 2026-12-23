package handlers

import (
	"context"
	"fmt"
	"math"
	"sort"
	"strconv"
	"strings"
	"time"

	"github.com/gofiber/fiber/v2"

	"gobackend/internal/database"
	"gobackend/internal/models"
	"gobackend/internal/utils"
)

type ewsAbsensiInput struct {
	SantriID    string
	SantriClass string
	Date        string
	WaktuSholat string
	Status      string
	ScoreImpact float64
}

type ewsPenilaianInput struct {
	SantriID    string
	SantriClass string
	Date        string
	Type        string
	Category    string
	UnsurName   string
	Score       float64
	DueProcess  string
}

type ewsKmiAbsensiInput struct {
	SantriID    string
	SantriClass string
	Date        string
	MapelName   string
	Status      string
}

type ewsKesehatanInput struct {
	SantriID    string
	Tanggal     string
	StatusRawat string
}

type ewsPerizinanInput struct {
	SantriID string
	Date     string
	Status   string
}

func round1(v float64) float64 {
	return math.Round(v*10) / 10
}

func round3(v float64) float64 {
	return math.Round(v*1000) / 1000
}

func ComputeNextDisciplineThreshold(score float64) (string, float64) {
	if score >= 70.0 {
		return "Peringatan Lisan (< 70,000)", round3(score - 70.0)
	}
	if score >= 50.0 {
		return "SP 1 (< 50,000)", round3(score - 50.0)
	}
	if score >= 36.0 {
		return "SP 2 (< 36,000)", round3(score - 36.0)
	}
	if score >= 21.0 {
		return "SP 3 (< 21,000)", round3(score - 21.0)
	}
	if score >= 6.0 {
		return "Pengembalian (< 6,000)", round3(score - 6.0)
	}
	return "Status Pengembalian", 0
}

func ComputeSantriEwsItem(
	s models.Santri,
	periodAbs []ewsAbsensiInput,
	periodPen []ewsPenilaianInput,
	allKmiAbs []ewsKmiAbsensiInput,
	periodKes int,
	periodIzin int,
	kmiSettings models.KmiSettings,
) models.EwsSantriItem {
	triggers := make([]models.EwsTrigger, 0)
	recs := make([]string, 0)
	risk := 0

	nextLabel, dist := ComputeNextDisciplineThreshold(s.CurrentScore)

	if s.CurrentScore < 6.0 {
		risk += 55
		triggers = append(triggers, models.EwsTrigger{
			Code:     "SCORE_PENGEMBALIAN",
			Domain:   "AKHLAK",
			Label:    "Status Pengembalian",
			Severity: "KRITIS",
			Detail:   fmt.Sprintf("Skor akhlak %.3f berada pada ambang Pengembalian (< 6,000)", s.CurrentScore),
		})
		recs = append(recs, "Rapat darurat pimpinan, pengasuhan, dan pemanggilan wali santri segera.")
	} else if s.CurrentScore < 36.0 {
		risk += 45
		triggers = append(triggers, models.EwsTrigger{
			Code:     "SCORE_SP2_SP3",
			Domain:   "AKHLAK",
			Label:    "Zona SP 2 / SP 3",
			Severity: "KRITIS",
			Detail:   fmt.Sprintf("Skor akhlak %.3f, tersisa %.3f poin menuju %s", s.CurrentScore, dist, nextLabel),
		})
		recs = append(recs, "Jadwalkan konseling intensif BK dan komunikasi resmi dengan wali santri.")
	} else if s.CurrentScore < 50.0 {
		risk += 34
		triggers = append(triggers, models.EwsTrigger{
			Code:     "SCORE_SP1",
			Domain:   "AKHLAK",
			Label:    "Zona SP 1",
			Severity: "TINGGI",
			Detail:   fmt.Sprintf("Skor akhlak %.3f dalam zona SP 1 (jarak %.3f ke SP 2)", s.CurrentScore, dist),
		})
		recs = append(recs, "Lakukan pembinaan khusus musyrif kamar & perjanjian tertulis perbaikan sikap.")
	} else if s.CurrentScore < 70.0 {
		if dist <= 5.0 {
			risk += 24
			triggers = append(triggers, models.EwsTrigger{
				Code:     "NEAR_SP1",
				Domain:   "AKHLAK",
				Label:    "Mendekati SP 1",
				Severity: "TINGGI",
				Detail:   fmt.Sprintf("Skor %.3f hanya berjarak %.3f poin dari batas SP 1 (50,000)", s.CurrentScore, dist),
			})
			recs = append(recs, "Intervensi preventif BK sebelum santri turun ke status SP 1.")
		} else {
			risk += 14
			triggers = append(triggers, models.EwsTrigger{
				Code:     "PERINGATAN_LISAN",
				Domain:   "AKHLAK",
				Label:    "Peringatan Lisan",
				Severity: "WASPADA",
				Detail:   fmt.Sprintf("Skor akhlak %.3f di bawah batas aman 70,000", s.CurrentScore),
			})
			recs = append(recs, "Berikan pendampingan pembina agar skor kembali di atas 70,000.")
		}
	} else if dist <= 1.5 {
		risk += 8
		triggers = append(triggers, models.EwsTrigger{
			Code:     "NEAR_DROP_SAFE",
			Domain:   "AKHLAK",
			Label:    "Dekat Batas Aman",
			Severity: "WASPADA",
			Detail:   fmt.Sprintf("Skor %.3f sangat dekat dengan ambang Peringatan Lisan (70,000)", s.CurrentScore),
		})
	}

	sholatTotal := len(periodAbs)
	sholatHadir := 0
	sholatAlpa := 0
	absImpact := 0.0
	for _, a := range periodAbs {
		absImpact += a.ScoreImpact
		if strings.EqualFold(a.Status, "Hadir") {
			sholatHadir++
		} else if strings.EqualFold(a.Status, "Alpa") {
			sholatAlpa++
		}
	}
	sholatPct := 100.0
	if sholatTotal > 0 {
		sholatPct = round1(float64(sholatHadir) * 100.0 / float64(sholatTotal))
	}

	if sholatAlpa >= 5 || (sholatTotal >= 7 && sholatPct < 70.0) {
		risk += 24
		triggers = append(triggers, models.EwsTrigger{
			Code:     "SHOLAT_ALPA_TINGGI",
			Domain:   "SHOLAT",
			Label:    fmt.Sprintf("Alpa Sholat %dx", sholatAlpa),
			Severity: "KRITIS",
			Detail:   fmt.Sprintf("Kehadiran sholat %.1f%% (%d alpa dari %d sesi)", sholatPct, sholatAlpa, sholatTotal),
		})
		recs = append(recs, "Koordinasi musyrif asrama untuk pendampingan langsung sholat berjamaah (terutama Subuh & Isya).")
	} else if sholatAlpa >= 3 || (sholatTotal >= 5 && sholatPct < 82.0) {
		risk += 14
		triggers = append(triggers, models.EwsTrigger{
			Code:     "SHOLAT_MENURUN",
			Domain:   "SHOLAT",
			Label:    fmt.Sprintf("Alpa Sholat %dx", sholatAlpa),
			Severity: "WASPADA",
			Detail:   fmt.Sprintf("Kehadiran sholat %.1f%% (%d alpa dari %d sesi)", sholatPct, sholatAlpa, sholatTotal),
		})
		recs = append(recs, "Ingatkan kedisiplinan jamaah bersama wali kamar.")
	}

	sayyiahCount := 0
	hasanahCount := 0
	penImpact := 0.0
	for _, p := range periodPen {
		if strings.EqualFold(p.DueProcess, "DIBATALKAN") {
			continue
		}
		penImpact += p.Score
		if strings.EqualFold(p.Type, "SAYYIAH") {
			sayyiahCount++
		} else if strings.EqualFold(p.Type, "HASANAH") {
			hasanahCount++
		}
	}

	scoreDelta := round3(absImpact + penImpact)

	if sayyiahCount >= 4 || scoreDelta <= -1.0 {
		risk += 22
		triggers = append(triggers, models.EwsTrigger{
			Code:     "SAYYIAH_LONJAKAN",
			Domain:   "AKHLAK",
			Label:    fmt.Sprintf("%d Pelanggaran", sayyiahCount),
			Severity: "KRITIS",
			Detail:   fmt.Sprintf("Tercatat %d sayyi'ah dengan perubahan skor %.3f pada periode aktif", sayyiahCount, scoreDelta),
		})
		recs = append(recs, "Evaluasi pola pelanggaran berulang & susun target perbaikan mingguan.")
	} else if sayyiahCount >= 2 || scoreDelta <= -0.4 {
		risk += 12
		triggers = append(triggers, models.EwsTrigger{
			Code:     "SAYYIAH_MENINGKAT",
			Domain:   "AKHLAK",
			Label:    fmt.Sprintf("%d Pelanggaran", sayyiahCount),
			Severity: "WASPADA",
			Detail:   fmt.Sprintf("Perubahan skor %.3f (%d sayyi'ah vs %d hasanah)", scoreDelta, sayyiahCount, hasanahCount),
		})
	}

	type mapelCount struct {
		total int
		hadir int
	}
	mapelStats := make(map[string]*mapelCount)
	kmiTotal := 0
	kmiHadir := 0
	kmiAlpa := 0
	for _, ka := range allKmiAbs {
		kmiTotal++
		if ka.Status == "Hadir" {
			kmiHadir++
		} else if ka.Status == "Alpa" {
			kmiAlpa++
		}
		mName := strings.TrimSpace(ka.MapelName)
		if mName == "" {
			continue
		}
		mc, ok := mapelStats[mName]
		if !ok {
			mc = &mapelCount{}
			mapelStats[mName] = mc
		}
		mc.total++
		if ka.Status == "Hadir" {
			mc.hadir++
		}
	}

	if kmiTotal == 0 && s.KmiWajibJp > 0 {
		kmiTotal = s.KmiWajibJp
		kmiHadir = s.KmiHadirJp
		kmiAlpa = s.KmiAlpaJp
	}

	kmiPct := 100.0
	if kmiTotal > 0 {
		kmiPct = round1(float64(kmiHadir) * 100.0 / float64(kmiTotal))
	}

	criticalMapels := make([]string, 0)
	for mName, mc := range mapelStats {
		if mc.total > 0 {
			mpct := float64(mc.hadir) * 100.0 / float64(mc.total)
			if mpct < kmiSettings.MinAttendancePct {
				criticalMapels = append(criticalMapels, mName)
			}
		}
	}
	sort.Strings(criticalMapels)

	examWarning := (kmiTotal > 0 && kmiPct < kmiSettings.MinAttendancePct) ||
		kmiAlpa >= kmiSettings.MaxAlpaJpUjian ||
		len(criticalMapels) > 0

	if examWarning {
		risk += 25
		detail := fmt.Sprintf("Kehadiran KMI %.1f%% (batas minimal %.0f%%), Alpa %d JP", kmiPct, kmiSettings.MinAttendancePct, kmiAlpa)
		if len(criticalMapels) > 0 {
			detail = fmt.Sprintf("%d mapel di bawah %.0f%% (%s)", len(criticalMapels), kmiSettings.MinAttendancePct, strings.Join(criticalMapels, ", "))
		}
		triggers = append(triggers, models.EwsTrigger{
			Code:     "KMI_UJIAN_KRITIS",
			Domain:   "KMI",
			Label:    "Risiko Syarat Ujian KMI",
			Severity: "KRITIS",
			Detail:   detail,
		})
		recs = append(recs, "Koordinasi segera dengan Bagian Kurikulum KMI & wali kelas terkait kelayakan ujian.")
	} else if kmiTotal > 0 && kmiPct <= kmiSettings.SafeAttendancePct {
		risk += 12
		triggers = append(triggers, models.EwsTrigger{
			Code:     "KMI_DEKAT_BATAS",
			Domain:   "KMI",
			Label:    "Kehadiran KBM Menurun",
			Severity: "WASPADA",
			Detail:   fmt.Sprintf("Kehadiran KMI %.1f%% mendekati ambang batas ujian %.0f%%", kmiPct, kmiSettings.MinAttendancePct),
		})
		recs = append(recs, "Pantau kehadiran kelas KBM agar tidak turun di bawah syarat ujian.")
	}

	if s.KmiScore < kmiSettings.PembinaanMin {
		risk += 16
		triggers = append(triggers, models.EwsTrigger{
			Code:     "KMI_SCORE_LOW",
			Domain:   "KMI",
			Label:    "Skor KMI Rendah",
			Severity: "TINGGI",
			Detail:   fmt.Sprintf("Skor akademik KMI %.3f berada di bawah batas pembinaan %.1f", s.KmiScore, kmiSettings.PembinaanMin),
		})
	}

	if periodKes >= 3 {
		risk += 8
		triggers = append(triggers, models.EwsTrigger{
			Code:     "KESEHATAN_SERING",
			Domain:   "KESEHATAN",
			Label:    fmt.Sprintf("Poskestren %dx", periodKes),
			Severity: "WASPADA",
			Detail:   fmt.Sprintf("Tercatat %d kunjungan poskestren pada periode aktif", periodKes),
		})
		recs = append(recs, "Tinjau kondisi kesehatan fisik santri bersama petugas poskestren.")
	}

	if periodIzin >= 3 {
		risk += 6
		triggers = append(triggers, models.EwsTrigger{
			Code:     "IZIN_SERING",
			Domain:   "PERIZINAN",
			Label:    fmt.Sprintf("Izin %dx", periodIzin),
			Severity: "WASPADA",
			Detail:   fmt.Sprintf("Frekuensi izin keluar/pulang %d kali pada periode aktif", periodIzin),
		})
	}

	if risk > 100 {
		risk = 100
	}

	riskLevel := "AMAN"
	if risk >= 65 {
		riskLevel = "KRITIS"
	} else if risk >= 40 {
		riskLevel = "TINGGI"
	} else if risk >= 20 {
		riskLevel = "WASPADA"
	}

	if len(recs) == 0 && riskLevel != "AMAN" {
		recs = append(recs, "Lakukan pemantauan rutin oleh wali kelas dan musyrif asrama.")
	}

	return models.EwsSantriItem{
		SantriID:            s.ID,
		NIS:                 s.NIS,
		Name:                s.Name,
		Class:               s.Class,
		Gender:              s.Gender,
		Asrama:              s.Asrama,
		Kamar:               s.Kamar,
		Avatar:              s.Avatar,
		AvatarURL:           s.AvatarURL,
		WaliName:            s.WaliName,
		WaliPhone:           s.WaliPhone,
		MusyrifName:         s.MusyrifName,
		CurrentScore:        round3(s.CurrentScore),
		Status:              s.Status,
		KmiScore:            round3(s.KmiScore),
		KmiStatus:           s.KmiStatus,
		RiskScore:           risk,
		RiskLevel:           riskLevel,
		ScoreDeltaPeriod:    scoreDelta,
		RecentSayyiahCount:  sayyiahCount,
		RecentHasanahCount:  hasanahCount,
		RecentAlpaSholat:    sholatAlpa,
		RecentSholatTotal:   sholatTotal,
		SholatPct:           sholatPct,
		KmiAttendancePct:    kmiPct,
		KmiAlpaJp:           kmiAlpa,
		KmiWajibJp:          kmiTotal,
		ExamWarning:         examWarning,
		CriticalMapelCount:  len(criticalMapels),
		CriticalMapelNames:  criticalMapels,
		RecentKesehatan:     periodKes,
		RecentPerizinan:     periodIzin,
		NextThresholdLabel:  nextLabel,
		DistanceToThreshold: dist,
		Triggers:            triggers,
		Recommendations:     recs,
	}
}

func BuildAnalyticsEwsResponse(
	nowWIB time.Time,
	days int,
	scopeGender string,
	scopeClass string,
	santriList []models.Santri,
	absensiRows []ewsAbsensiInput,
	penilaianRows []ewsPenilaianInput,
	kmiAbsensiRows []ewsKmiAbsensiInput,
	kesehatanRows []ewsKesehatanInput,
	perizinanRows []ewsPerizinanInput,
	kmiSettings models.KmiSettings,
) models.AnalyticsEwsResponse {
	endDate := utils.FormatWIBDate(nowWIB)
	startTime := nowWIB.AddDate(0, 0, -(days - 1))
	startDate := utils.FormatWIBDate(startTime)
	prevStartDate := utils.FormatWIBDate(startTime.AddDate(0, 0, -days))

	santriByID := make(map[string]models.Santri, len(santriList))
	for _, s := range santriList {
		santriByID[s.ID] = s
	}

	dateOrder := make([]string, 0, days)
	trendMap := make(map[string]*models.DailyTrendPoint, days)
	for i := 0; i < days; i++ {
		d := startTime.AddDate(0, 0, i)
		ds := utils.FormatWIBDate(d)
		dateOrder = append(dateOrder, ds)
		trendMap[ds] = &models.DailyTrendPoint{
			Date:  ds,
			Label: d.Format("02/01"),
		}
	}

	absBySantri := make(map[string][]ewsAbsensiInput)
	penBySantri := make(map[string][]ewsPenilaianInput)
	kmiAllBySantri := make(map[string][]ewsKmiAbsensiInput)
	kesBySantri := make(map[string]int)
	izinBySantri := make(map[string]int)

	prayerOrder := []string{"Subuh", "Dhuha", "Dzuhur", "Ashar", "Maghrib", "Isya", "Tahajjud"}
	prayerMap := make(map[string]*models.PrayerComplianceRow, len(prayerOrder))
	for _, p := range prayerOrder {
		prayerMap[p] = &models.PrayerComplianceRow{WaktuSholat: p}
	}

	type classAcc struct {
		gender       string
		santriCount  int
		sumAkhlak    float64
		sumKmi       float64
		sholatHadir  int
		sholatTotal  int
		kmiHadir     int
		kmiTotal     int
		hasanahCount int
		sayyiahCount int
		criticalCnt  int
		highCnt      int
		watchCnt     int
		examRiskCnt  int
	}
	classMap := make(map[string]*classAcc)
	getClassAcc := func(cls, gender string) *classAcc {
		if cls == "" {
			cls = "-"
		}
		acc, ok := classMap[cls]
		if !ok {
			acc = &classAcc{gender: gender}
			classMap[cls] = acc
		}
		return acc
	}

	totalAkhlak := 0.0
	totalKmi := 0.0
	for _, s := range santriList {
		totalAkhlak += s.CurrentScore
		totalKmi += s.KmiScore
		ca := getClassAcc(s.Class, s.Gender)
		ca.santriCount++
		ca.sumAkhlak += s.CurrentScore
		ca.sumKmi += s.KmiScore
	}

	curSholatHadir, curSholatTotal, curSholatAlpa := 0, 0, 0
	prevSholatHadir, prevSholatTotal := 0, 0

	for _, a := range absensiRows {
		s, ok := santriByID[a.SantriID]
		if !ok {
			continue
		}
		if a.Date >= startDate && a.Date <= endDate {
			absBySantri[a.SantriID] = append(absBySantri[a.SantriID], a)
			curSholatTotal++
			isHadir := strings.EqualFold(a.Status, "Hadir")
			isAlpa := strings.EqualFold(a.Status, "Alpa")
			if isHadir {
				curSholatHadir++
			} else if isAlpa {
				curSholatAlpa++
			}
			if tp, ok := trendMap[a.Date]; ok {
				tp.SholatTotal++
				if isHadir {
					tp.SholatHadir++
				} else if isAlpa {
					tp.SholatAlpa++
				}
				tp.NetScoreDelta = round3(tp.NetScoreDelta + a.ScoreImpact)
			}
			ca := getClassAcc(s.Class, s.Gender)
			ca.sholatTotal++
			if isHadir {
				ca.sholatHadir++
			}
			w := a.WaktuSholat
			if w == "" {
				w = "Subuh"
			}
			pm, exists := prayerMap[w]
			if !exists {
				pm = &models.PrayerComplianceRow{WaktuSholat: w}
				prayerMap[w] = pm
			}
			pm.Total++
			if isHadir {
				pm.Hadir++
			} else if isAlpa {
				pm.Alpa++
			} else {
				pm.IzinSakit++
			}
		} else if a.Date >= prevStartDate && a.Date < startDate {
			prevSholatTotal++
			if strings.EqualFold(a.Status, "Hadir") {
				prevSholatHadir++
			}
		}
	}

	curHasanah, curSayyiah := 0, 0
	prevHasanah, prevSayyiah := 0, 0
	violCatMap := make(map[string]*models.ViolationCategoryStat)

	for _, p := range penilaianRows {
		s, ok := santriByID[p.SantriID]
		if !ok {
			continue
		}
		if strings.EqualFold(p.DueProcess, "DIBATALKAN") {
			continue
		}
		isHasanah := strings.EqualFold(p.Type, "HASANAH")
		isSayyiah := strings.EqualFold(p.Type, "SAYYIAH")
		if p.Date >= startDate && p.Date <= endDate {
			penBySantri[p.SantriID] = append(penBySantri[p.SantriID], p)
			if isHasanah {
				curHasanah++
			} else if isSayyiah {
				curSayyiah++
				catName := strings.TrimSpace(p.Category)
				if catName == "" {
					catName = strings.TrimSpace(p.UnsurName)
				}
				if catName == "" {
					catName = "Lainnya"
				}
				vc, exists := violCatMap[catName]
				if !exists {
					vc = &models.ViolationCategoryStat{Category: catName}
					violCatMap[catName] = vc
				}
				vc.Count++
				vc.TotalImpact = round3(vc.TotalImpact + p.Score)
			}
			if tp, ok := trendMap[p.Date]; ok {
				if isHasanah {
					tp.HasanahCount++
				} else if isSayyiah {
					tp.SayyiahCount++
				}
				tp.NetScoreDelta = round3(tp.NetScoreDelta + p.Score)
			}
			ca := getClassAcc(s.Class, s.Gender)
			if isHasanah {
				ca.hasanahCount++
			} else if isSayyiah {
				ca.sayyiahCount++
			}
		} else if p.Date >= prevStartDate && p.Date < startDate {
			if isHasanah {
				prevHasanah++
			} else if isSayyiah {
				prevSayyiah++
			}
		}
	}

	curKmiHadir, curKmiTotal, curKmiAlpa := 0, 0, 0
	prevKmiHadir, prevKmiTotal := 0, 0

	for _, ka := range kmiAbsensiRows {
		s, ok := santriByID[ka.SantriID]
		if !ok {
			continue
		}
		kmiAllBySantri[ka.SantriID] = append(kmiAllBySantri[ka.SantriID], ka)
		if ka.Date >= startDate && ka.Date <= endDate {
			curKmiTotal++
			isHadir := ka.Status == "Hadir"
			isAlpa := ka.Status == "Alpa"
			if isHadir {
				curKmiHadir++
			} else if isAlpa {
				curKmiAlpa++
			}
			if tp, ok := trendMap[ka.Date]; ok {
				tp.KmiTotal++
				if isHadir {
					tp.KmiHadir++
				} else if isAlpa {
					tp.KmiAlpa++
				}
			}
			ca := getClassAcc(s.Class, s.Gender)
			ca.kmiTotal++
			if isHadir {
				ca.kmiHadir++
			}
		} else if ka.Date >= prevStartDate && ka.Date < startDate {
			prevKmiTotal++
			if ka.Status == "Hadir" {
				prevKmiHadir++
			}
		}
	}

	curKesehatan := 0
	for _, kr := range kesehatanRows {
		if _, ok := santriByID[kr.SantriID]; !ok {
			continue
		}
		if kr.Tanggal >= startDate && kr.Tanggal <= endDate {
			curKesehatan++
			kesBySantri[kr.SantriID]++
			if tp, ok := trendMap[kr.Tanggal]; ok {
				tp.KesehatanCount++
			}
		}
	}

	for _, pr := range perizinanRows {
		if _, ok := santriByID[pr.SantriID]; !ok {
			continue
		}
		if strings.EqualFold(pr.Status, "DITOLAK") {
			continue
		}
		if pr.Date >= startDate && pr.Date <= endDate {
			izinBySantri[pr.SantriID]++
		}
	}

	ewsList := make([]models.EwsSantriItem, 0, len(santriList))
	critCount, highCount, watchCount, safeCount, examRiskCount, dropAlertCount := 0, 0, 0, 0, 0, 0

	for _, s := range santriList {
		item := ComputeSantriEwsItem(
			s,
			absBySantri[s.ID],
			penBySantri[s.ID],
			kmiAllBySantri[s.ID],
			kesBySantri[s.ID],
			izinBySantri[s.ID],
			kmiSettings,
		)
		ca := getClassAcc(s.Class, s.Gender)
		switch item.RiskLevel {
		case "KRITIS":
			critCount++
			ca.criticalCnt++
		case "TINGGI":
			highCount++
			ca.highCnt++
		case "WASPADA":
			watchCount++
			ca.watchCnt++
		default:
			safeCount++
		}
		if item.ExamWarning {
			examRiskCount++
			ca.examRiskCnt++
		}
		if item.ScoreDeltaPeriod <= -0.5 {
			dropAlertCount++
		}
		ewsList = append(ewsList, item)
	}

	sort.Slice(ewsList, func(i, j int) bool {
		if ewsList[i].RiskScore != ewsList[j].RiskScore {
			return ewsList[i].RiskScore > ewsList[j].RiskScore
		}
		if ewsList[i].CurrentScore != ewsList[j].CurrentScore {
			return ewsList[i].CurrentScore < ewsList[j].CurrentScore
		}
		return ewsList[i].Name < ewsList[j].Name
	})

	dailyTrends := make([]models.DailyTrendPoint, 0, len(dateOrder))
	for _, ds := range dateOrder {
		tp := trendMap[ds]
		if tp.SholatTotal > 0 {
			tp.SholatPct = round1(float64(tp.SholatHadir) * 100.0 / float64(tp.SholatTotal))
		}
		if tp.KmiTotal > 0 {
			tp.KmiPct = round1(float64(tp.KmiHadir) * 100.0 / float64(tp.KmiTotal))
		}
		dailyTrends = append(dailyTrends, *tp)
	}

	classAnalytics := make([]models.ClassAnalyticsRow, 0, len(classMap))
	for cName, ca := range classMap {
		avgA := 70.0
		avgK := 70.0
		if ca.santriCount > 0 {
			avgA = round3(ca.sumAkhlak / float64(ca.santriCount))
			avgK = round3(ca.sumKmi / float64(ca.santriCount))
		}
		sPct := 0.0
		if ca.sholatTotal > 0 {
			sPct = round1(float64(ca.sholatHadir) * 100.0 / float64(ca.sholatTotal))
		}
		kPct := 0.0
		if ca.kmiTotal > 0 {
			kPct = round1(float64(ca.kmiHadir) * 100.0 / float64(ca.kmiTotal))
		}
		classAnalytics = append(classAnalytics, models.ClassAnalyticsRow{
			ClassName:      cName,
			Gender:         ca.gender,
			SantriCount:    ca.santriCount,
			AvgAkhlakScore: avgA,
			AvgKmiScore:    avgK,
			SholatPct:      sPct,
			KmiPct:         kPct,
			HasanahCount:   ca.hasanahCount,
			SayyiahCount:   ca.sayyiahCount,
			CriticalCount:  ca.criticalCnt,
			HighRiskCount:  ca.highCnt,
			WatchCount:     ca.watchCnt,
			ExamRiskCount:  ca.examRiskCnt,
		})
	}
	sort.Slice(classAnalytics, func(i, j int) bool {
		return classAnalytics[i].ClassName < classAnalytics[j].ClassName
	})

	prayerBreakdown := make([]models.PrayerComplianceRow, 0, len(prayerOrder))
	for _, p := range prayerOrder {
		pr := prayerMap[p]
		if pr.Total > 0 {
			pr.Pct = round1(float64(pr.Hadir) * 100.0 / float64(pr.Total))
		}
		prayerBreakdown = append(prayerBreakdown, *pr)
	}

	topViolations := make([]models.ViolationCategoryStat, 0, len(violCatMap))
	for _, vc := range violCatMap {
		topViolations = append(topViolations, *vc)
	}
	sort.Slice(topViolations, func(i, j int) bool {
		if topViolations[i].Count != topViolations[j].Count {
			return topViolations[i].Count > topViolations[j].Count
		}
		return topViolations[i].Category < topViolations[j].Category
	})
	if len(topViolations) > 8 {
		topViolations = topViolations[:8]
	}

	avgAkhlak := 70.0
	avgKmi := 70.0
	if len(santriList) > 0 {
		avgAkhlak = round3(totalAkhlak / float64(len(santriList)))
		avgKmi = round3(totalKmi / float64(len(santriList)))
	}

	curSholatPct := 0.0
	if curSholatTotal > 0 {
		curSholatPct = round1(float64(curSholatHadir) * 100.0 / float64(curSholatTotal))
	}
	prevSholatPct := curSholatPct
	if prevSholatTotal > 0 {
		prevSholatPct = round1(float64(prevSholatHadir) * 100.0 / float64(prevSholatTotal))
	}

	curKmiPct := 0.0
	if curKmiTotal > 0 {
		curKmiPct = round1(float64(curKmiHadir) * 100.0 / float64(curKmiTotal))
	}
	prevKmiPct := curKmiPct
	if prevKmiTotal > 0 {
		prevKmiPct = round1(float64(prevKmiHadir) * 100.0 / float64(prevKmiTotal))
	}

	return models.AnalyticsEwsResponse{
		Success:     true,
		GeneratedAt: utils.FormatWIBDateTime(nowWIB),
		ScopeGender: scopeGender,
		ScopeClass:  scopeClass,
		Summary: models.AnalyticsSummary{
			Days:                 days,
			StartDate:            startDate,
			EndDate:              endDate,
			TotalSantri:          len(santriList),
			AvgAkhlakScore:       avgAkhlak,
			AvgKmiScore:          avgKmi,
			SholatAttendancePct:  curSholatPct,
			KmiAttendancePct:     curKmiPct,
			EwsCriticalCount:     critCount,
			EwsHighCount:         highCount,
			EwsWatchCount:        watchCount,
			EwsSafeCount:         safeCount,
			ExamRiskCount:        examRiskCount,
			ScoreDropAlertCount:  dropAlertCount,
			PeriodHasanahCount:   curHasanah,
			PeriodSayyiahCount:   curSayyiah,
			PeriodAlpaSholat:     curSholatAlpa,
			PeriodAlpaKmi:        curKmiAlpa,
			PeriodKesehatanCount: curKesehatan,
			DeltaVsPrevPeriod: models.AnalyticsDelta{
				SholatPctDelta: round1(curSholatPct - prevSholatPct),
				KmiPctDelta:    round1(curKmiPct - prevKmiPct),
				SayyiahDelta:   curSayyiah - prevSayyiah,
				HasanahDelta:   curHasanah - prevHasanah,
			},
		},
		DailyTrends:            dailyTrends,
		ClassAnalytics:         classAnalytics,
		PrayerBreakdown:        prayerBreakdown,
		TopViolationCategories: topViolations,
		EwsList:                ewsList,
	}
}

func GetAnalyticsEws(c *fiber.Ctx) error {
	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}

	days := 30
	if d, err := strconv.Atoi(strings.TrimSpace(c.Query("days", "30"))); err == nil {
		if d == 14 || d == 30 || d == 60 || d == 90 {
			days = d
		}
	}

	reqGender := strings.TrimSpace(c.Query("gender", "ALL"))
	if reqGender == "" {
		reqGender = "ALL"
	}
	reqClass := strings.TrimSpace(c.Query("class", "ALL"))
	if reqClass == "" {
		reqClass = "ALL"
	}

	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	defer cancel()

	staffGender := ResolveStaffGender(ctx, pool, c)
	effectiveGender := reqGender
	if staffGender != "" {
		effectiveGender = staffGender
	}

	nowWIB := utils.NowWIB()
	startTime := nowWIB.AddDate(0, 0, -(days - 1))
	prevStartDate := utils.FormatWIBDate(startTime.AddDate(0, 0, -days))
	kmiSettings := LoadKmiSettings(ctx, pool)

	santriSQL := `
		SELECT
			id, nis, name, gender, class, COALESCE(asrama, ''), COALESCE(kamar, ''),
			base_score, current_score, status, avatar, COALESCE(avatar_url, ''),
			COALESCE(wali_name, ''), COALESCE(wali_phone, ''),
			COALESCE(total_hadir, 0), COALESCE(total_alpa, 0),
			COALESCE(musyrif_name, ''),
			COALESCE(kmi_score, 70.000), COALESCE(kmi_status, 'Aman'),
			COALESCE(kmi_hadir_jp, 0), COALESCE(kmi_alpa_jp, 0), COALESCE(kmi_wajib_jp, 0)
		FROM santri
		WHERE 1=1
	`
	var sArgs []interface{}
	if effectiveGender != "ALL" {
		sArgs = append(sArgs, effectiveGender)
		santriSQL += fmt.Sprintf(" AND gender = $%d", len(sArgs))
	}
	if reqClass != "ALL" {
		sArgs = append(sArgs, reqClass)
		santriSQL += fmt.Sprintf(" AND class = $%d", len(sArgs))
	}
	santriSQL += " ORDER BY name ASC"

	sRows, err := pool.Query(ctx, santriSQL, sArgs...)
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}
	defer sRows.Close()

	santriList := make([]models.Santri, 0)
	for sRows.Next() {
		var s models.Santri
		if err := sRows.Scan(
			&s.ID, &s.NIS, &s.Name, &s.Gender, &s.Class, &s.Asrama, &s.Kamar,
			&s.BaseScore, &s.CurrentScore, &s.Status, &s.Avatar, &s.AvatarURL,
			&s.WaliName, &s.WaliPhone, &s.TotalHadir, &s.TotalAlpa,
			&s.MusyrifName,
			&s.KmiScore, &s.KmiStatus, &s.KmiHadirJp, &s.KmiAlpaJp, &s.KmiWajibJp,
		); err == nil {
			santriList = append(santriList, s)
		}
	}

	absensiRows := make([]ewsAbsensiInput, 0)
	if aRows, err := pool.Query(ctx, `
		SELECT santri_id, COALESCE(santri_class, ''), SUBSTRING(date FROM 1 FOR 10),
			COALESCE(waktu_sholat, 'Subuh'), status, COALESCE(score_impact, 0)
		FROM absensi
		WHERE SUBSTRING(date FROM 1 FOR 10) >= $1
	`, prevStartDate); err == nil {
		defer aRows.Close()
		for aRows.Next() {
			var r ewsAbsensiInput
			if err := aRows.Scan(&r.SantriID, &r.SantriClass, &r.Date, &r.WaktuSholat, &r.Status, &r.ScoreImpact); err == nil {
				absensiRows = append(absensiRows, r)
			}
		}
	}

	penilaianRows := make([]ewsPenilaianInput, 0)
	if pRows, err := pool.Query(ctx, `
		SELECT
			santri_id,
			COALESCE(santri_class, ''),
			COALESCE(
				NULLIF(SUBSTRING(COALESCE(incident_date, '') FROM 1 FOR 10), ''),
				CASE WHEN date_key ~ '^\d{4}-\d{2}-\d{2}$' THEN date_key ELSE to_char(created_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD') END
			) AS eff_date,
			COALESCE(type, ''),
			COALESCE(category, ''),
			COALESCE(unsur_name, ''),
			COALESCE(score, 0),
			COALESCE(due_process_status, 'DISAHKAN')
		FROM penilaian
		WHERE created_at >= (NOW() - ($1 * INTERVAL '1 day'))
	`, days*2+5); err == nil {
		defer pRows.Close()
		for pRows.Next() {
			var r ewsPenilaianInput
			if err := pRows.Scan(&r.SantriID, &r.SantriClass, &r.Date, &r.Type, &r.Category, &r.UnsurName, &r.Score, &r.DueProcess); err == nil {
				penilaianRows = append(penilaianRows, r)
			}
		}
	}

	kmiAbsensiRows := make([]ewsKmiAbsensiInput, 0)
	if kRows, err := pool.Query(ctx, `
		SELECT santri_id, COALESCE(santri_class, ''), SUBSTRING(date FROM 1 FOR 10),
			COALESCE(mapel_name, ''), status
		FROM kmi_absensi
	`); err == nil {
		defer kRows.Close()
		for kRows.Next() {
			var r ewsKmiAbsensiInput
			if err := kRows.Scan(&r.SantriID, &r.SantriClass, &r.Date, &r.MapelName, &r.Status); err == nil {
				kmiAbsensiRows = append(kmiAbsensiRows, r)
			}
		}
	}

	kesehatanRows := make([]ewsKesehatanInput, 0)
	if keRows, err := pool.Query(ctx, `
		SELECT santri_id, SUBSTRING(tanggal FROM 1 FOR 10), COALESCE(status_rawat, '')
		FROM kesehatan_records
		WHERE SUBSTRING(tanggal FROM 1 FOR 10) >= $1
	`, prevStartDate); err == nil {
		defer keRows.Close()
		for keRows.Next() {
			var r ewsKesehatanInput
			if err := keRows.Scan(&r.SantriID, &r.Tanggal, &r.StatusRawat); err == nil {
				kesehatanRows = append(kesehatanRows, r)
			}
		}
	}

	perizinanRows := make([]ewsPerizinanInput, 0)
	if izRows, err := pool.Query(ctx, `
		SELECT santri_id, SUBSTRING(tgl_keluar FROM 1 FOR 10), COALESCE(status, '')
		FROM perizinan_records
		WHERE SUBSTRING(tgl_keluar FROM 1 FOR 10) >= $1
	`, prevStartDate); err == nil {
		defer izRows.Close()
		for izRows.Next() {
			var r ewsPerizinanInput
			if err := izRows.Scan(&r.SantriID, &r.Date, &r.Status); err == nil {
				perizinanRows = append(perizinanRows, r)
			}
		}
	}

	resp := BuildAnalyticsEwsResponse(
		nowWIB,
		days,
		effectiveGender,
		reqClass,
		santriList,
		absensiRows,
		penilaianRows,
		kmiAbsensiRows,
		kesehatanRows,
		perizinanRows,
		kmiSettings,
	)

	return c.JSON(resp)
}
