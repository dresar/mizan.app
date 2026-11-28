package models

type NilaiMateriConfigItem struct {
	ID        string   `json:"id"`
	Name      string   `json:"name"`
	SubMateri []string `json:"subMateri"`
}

type NilaiMateriRecord struct {
	ID          string  `json:"id"`
	SantriID    string  `json:"santriId"`
	SantriName  string  `json:"santriName"`
	SantriClass string  `json:"santriClass"`
	Gender      string  `json:"gender"`
	Semester    string  `json:"semester"`
	Materi      string  `json:"materi"`
	SubMateri   string  `json:"subMateri"`
	Nilai       float64 `json:"nilai"`
	Predikat    string  `json:"predikat"`
	Catatan     string  `json:"catatan"`
	GuruID      string  `json:"guruId"`
	GuruName    string  `json:"guruName"`
	UpdatedAt   string  `json:"updatedAt"`
	CreatedAt   string  `json:"createdAt"`
}
