package models

type AnalyticsDelta struct {
	SholatPctDelta float64 `json:"sholatPctDelta"`
	KmiPctDelta    float64 `json:"kmiPctDelta"`
	SayyiahDelta   int     `json:"sayyiahDelta"`
	HasanahDelta   int     `json:"hasanahDelta"`
}

type AnalyticsSummary struct {
	Days                 int            `json:"days"`
	StartDate            string         `json:"startDate"`
	EndDate              string         `json:"endDate"`
	TotalSantri          int            `json:"totalSantri"`
	AvgAkhlakScore       float64        `json:"avgAkhlakScore"`
	AvgKmiScore          float64        `json:"avgKmiScore"`
	SholatAttendancePct  float64        `json:"sholatAttendancePct"`
	KmiAttendancePct     float64        `json:"kmiAttendancePct"`
	EwsCriticalCount     int            `json:"ewsCriticalCount"`
	EwsHighCount         int            `json:"ewsHighCount"`
	EwsWatchCount        int            `json:"ewsWatchCount"`
	EwsSafeCount         int            `json:"ewsSafeCount"`
	ExamRiskCount        int            `json:"examRiskCount"`
	ScoreDropAlertCount  int            `json:"scoreDropAlertCount"`
	PeriodHasanahCount   int            `json:"periodHasanahCount"`
	PeriodSayyiahCount   int            `json:"periodSayyiahCount"`
	PeriodAlpaSholat     int            `json:"periodAlpaSholat"`
	PeriodAlpaKmi        int            `json:"periodAlpaKmi"`
	PeriodKesehatanCount int            `json:"periodKesehatanCount"`
	DeltaVsPrevPeriod    AnalyticsDelta `json:"deltaVsPrevPeriod"`
}

type DailyTrendPoint struct {
	Date           string  `json:"date"`
	Label          string  `json:"label"`
	SholatHadir    int     `json:"sholatHadir"`
	SholatAlpa     int     `json:"sholatAlpa"`
	SholatTotal    int     `json:"sholatTotal"`
	SholatPct      float64 `json:"sholatPct"`
	HasanahCount   int     `json:"hasanahCount"`
	SayyiahCount   int     `json:"sayyiahCount"`
	NetScoreDelta  float64 `json:"netScoreDelta"`
	KmiHadir       int     `json:"kmiHadir"`
	KmiAlpa        int     `json:"kmiAlpa"`
	KmiTotal       int     `json:"kmiTotal"`
	KmiPct         float64 `json:"kmiPct"`
	KesehatanCount int     `json:"kesehatanCount"`
}

type ClassAnalyticsRow struct {
	ClassName      string  `json:"className"`
	Gender         string  `json:"gender"`
	SantriCount    int     `json:"santriCount"`
	AvgAkhlakScore float64 `json:"avgAkhlakScore"`
	AvgKmiScore    float64 `json:"avgKmiScore"`
	SholatPct      float64 `json:"sholatPct"`
	KmiPct         float64 `json:"kmiPct"`
	HasanahCount   int     `json:"hasanahCount"`
	SayyiahCount   int     `json:"sayyiahCount"`
	CriticalCount  int     `json:"criticalCount"`
	HighRiskCount  int     `json:"highRiskCount"`
	WatchCount     int     `json:"watchCount"`
	ExamRiskCount  int     `json:"examRiskCount"`
}

type PrayerComplianceRow struct {
	WaktuSholat string  `json:"waktuSholat"`
	Hadir       int     `json:"hadir"`
	Alpa        int     `json:"alpa"`
	IzinSakit   int     `json:"izinSakit"`
	Total       int     `json:"total"`
	Pct         float64 `json:"pct"`
}

type ViolationCategoryStat struct {
	Category    string  `json:"category"`
	Count       int     `json:"count"`
	TotalImpact float64 `json:"totalImpact"`
}

type EwsTrigger struct {
	Code     string `json:"code"`
	Domain   string `json:"domain"`
	Label    string `json:"label"`
	Severity string `json:"severity"`
	Detail   string `json:"detail"`
}

type EwsSantriItem struct {
	SantriID            string       `json:"santriId"`
	NIS                 string       `json:"nis"`
	Name                string       `json:"name"`
	Class               string       `json:"class"`
	Gender              string       `json:"gender"`
	Asrama              string       `json:"asrama"`
	Kamar               string       `json:"kamar"`
	Avatar              string       `json:"avatar"`
	AvatarURL           string       `json:"avatarUrl"`
	WaliName            string       `json:"waliName"`
	WaliPhone           string       `json:"waliPhone"`
	MusyrifName         string       `json:"musyrifName"`
	CurrentScore        float64      `json:"currentScore"`
	Status              string       `json:"status"`
	KmiScore            float64      `json:"kmiScore"`
	KmiStatus           string       `json:"kmiStatus"`
	RiskScore           int          `json:"riskScore"`
	RiskLevel           string       `json:"riskLevel"`
	ScoreDeltaPeriod    float64      `json:"scoreDeltaPeriod"`
	RecentSayyiahCount  int          `json:"recentSayyiahCount"`
	RecentHasanahCount  int          `json:"recentHasanahCount"`
	RecentAlpaSholat    int          `json:"recentAlpaSholat"`
	RecentSholatTotal   int          `json:"recentSholatTotal"`
	SholatPct           float64      `json:"sholatPct"`
	KmiAttendancePct    float64      `json:"kmiAttendancePct"`
	KmiAlpaJp           int          `json:"kmiAlpaJp"`
	KmiWajibJp          int          `json:"kmiWajibJp"`
	ExamWarning         bool         `json:"examWarning"`
	CriticalMapelCount  int          `json:"criticalMapelCount"`
	CriticalMapelNames  []string     `json:"criticalMapelNames"`
	RecentKesehatan     int          `json:"recentKesehatan"`
	RecentPerizinan     int          `json:"recentPerizinan"`
	NextThresholdLabel  string       `json:"nextThresholdLabel"`
	DistanceToThreshold float64      `json:"distanceToThreshold"`
	Triggers            []EwsTrigger `json:"triggers"`
	Recommendations     []string     `json:"recommendations"`
}

type AnalyticsEwsResponse struct {
	Success                bool                    `json:"success"`
	GeneratedAt            string                  `json:"generatedAt"`
	ScopeGender            string                  `json:"scopeGender"`
	ScopeClass             string                  `json:"scopeClass"`
	Summary                AnalyticsSummary        `json:"summary"`
	DailyTrends            []DailyTrendPoint       `json:"dailyTrends"`
	ClassAnalytics         []ClassAnalyticsRow     `json:"classAnalytics"`
	PrayerBreakdown        []PrayerComplianceRow   `json:"prayerBreakdown"`
	TopViolationCategories []ViolationCategoryStat `json:"topViolationCategories"`
	EwsList                []EwsSantriItem         `json:"ewsList"`
}
