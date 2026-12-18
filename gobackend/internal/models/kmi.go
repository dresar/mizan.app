package models

type KmiAbsensiRecord struct {
	ID          string  `json:"id"`
	SantriID    string  `json:"santriId"`
	SantriName  string  `json:"santriName"`
	SantriClass string  `json:"santriClass"`
	Gender      string  `json:"gender"`
	PetugasID   string  `json:"petugasId"`
	PetugasName string  `json:"petugasName"`
	Date        string  `json:"date"`
	JpSlot      int     `json:"jpSlot"`
	Status      string  `json:"status"`
	ScoreImpact float64 `json:"scoreImpact"`
	IzinID      string  `json:"izinId,omitempty"`
	Notes       string  `json:"notes,omitempty"`
	CreatedAt   string  `json:"createdAt"`
}

type BatchKmiAbsensiItem struct {
	SantriID string `json:"santriId"`
	JpSlot   int    `json:"jpSlot"`
	Status   string `json:"status"`
	Notes    string `json:"notes,omitempty"`
}

type BatchKmiAbsensiPayload struct {
	Date        string                `json:"date"`
	JpSlot      int                   `json:"jpSlot"`
	Class       string                `json:"class"`
	Gender      string                `json:"gender"`
	PetugasID   string                `json:"petugasId"`
	PetugasName string                `json:"petugasName"`
	Records     []BatchKmiAbsensiItem `json:"records"`
}

type KmiIzinSekolahRecord struct {
	ID             string `json:"id"`
	SantriID       string `json:"santriId"`
	SantriName     string `json:"santriName"`
	SantriClass    string `json:"santriClass"`
	Gender         string `json:"gender"`
	Date           string `json:"date"`
	Mode           string `json:"mode"`
	JpStart        int    `json:"jpStart"`
	JpEnd          int    `json:"jpEnd"`
	Status         string `json:"status"`
	ApprovalStatus string `json:"approvalStatus"`
	Alasan         string `json:"alasan"`
	RefPengasuhan  string `json:"refPengasuhan,omitempty"`
	PetugasID      string `json:"petugasId"`
	PetugasName    string `json:"petugasName"`
	CreatedAt      string `json:"createdAt"`
}

type KmiHolidayRecord struct {
	ID         string `json:"id"`
	Date       string `json:"date"`
	Keterangan string `json:"keterangan"`
	Scope      string `json:"scope"`
	CreatedBy  string `json:"createdBy,omitempty"`
	CreatedAt  string `json:"createdAt,omitempty"`
}

type KmiCategoryRecord struct {
	ID            string  `json:"id"`
	Type          string  `json:"type"`
	Category      string  `json:"category"`
	IndicatorText string  `json:"indicatorText"`
	Tingkat       string  `json:"tingkat"`
	DefaultScore  float64 `json:"defaultScore"`
	CreatedAt     string  `json:"createdAt,omitempty"`
}

type KmiPenilaianRecord struct {
	ID            string  `json:"id"`
	SantriID      string  `json:"santriId"`
	SantriName    string  `json:"santriName"`
	SantriClass   string  `json:"santriClass"`
	Gender        string  `json:"gender"`
	PetugasID     string  `json:"petugasId"`
	PetugasName   string  `json:"petugasName"`
	Type          string  `json:"type"`
	Category      string  `json:"category"`
	IndicatorText string  `json:"indicatorText"`
	Tingkat       string  `json:"tingkat"`
	Score         float64 `json:"score"`
	Date          string  `json:"date"`
	JpRange       string  `json:"jpRange,omitempty"`
	Location      string  `json:"location,omitempty"`
	Notes         string  `json:"notes,omitempty"`
	ProofURL      string  `json:"proofUrl,omitempty"`
	ProofFileName string  `json:"proofFileName,omitempty"`
	CreatedAt     string  `json:"createdAt"`
}

type KmiSettings struct {
	MaxScore            float64
	BaseScore           float64
	PembinaanMin        float64
	Sp1Min              float64
	Sp2Min              float64
	AbsenHadirScore     float64
	AbsenIzinScore      float64
	AbsenSakitScore     float64
	AbsenAlpaScore      float64
	MinAttendancePct    float64
	MaxAlpaJpUjian      int
	PrestasiRingan      float64
	PrestasiSedang      float64
	PrestasiBerat       float64
	PelanggaranRingan   float64
	PelanggaranSedang   float64
	PelanggaranBerat    float64
}

type KmiAcademicStatusResult struct {
	Status            string `json:"status"`
	ExamWarning       bool   `json:"examWarning"`
	ExamWarningReason string `json:"examWarningReason"`
}
