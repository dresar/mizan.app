package handlers

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/gofiber/fiber/v2"
	"github.com/jackc/pgx/v5"

	"gobackend/internal/database"
	"gobackend/internal/models"
	"gobackend/internal/utils"
)

func GetCategories(c *fiber.Ctx) error {
	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	catRows, err := pool.Query(ctx, "SELECT id, code, name FROM categories ORDER BY code ASC")
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}
	defer catRows.Close()

	unsurRows, _ := pool.Query(ctx, "SELECT id, category_name, name, COALESCE(type, 'HASANAH') FROM unsurs ORDER BY id ASC")
	type rawUnsur struct {
		id, catName, name, uType string
	}
	var allUnsurs []rawUnsur
	if unsurRows != nil {
		defer unsurRows.Close()
		for unsurRows.Next() {
			var u rawUnsur
			if err := unsurRows.Scan(&u.id, &u.catName, &u.name, &u.uType); err == nil {
				allUnsurs = append(allUnsurs, u)
			}
		}
	}

	indRows, _ := pool.Query(ctx, "SELECT id, unsur_id, text, type, default_score, tingkat FROM indicators ORDER BY id ASC")
	type rawInd struct {
		id, unsurID, text, iType, tingkat string
		score                             float64
	}
	var allInds []rawInd
	if indRows != nil {
		defer indRows.Close()
		for indRows.Next() {
			var i rawInd
			if err := indRows.Scan(&i.id, &i.unsurID, &i.text, &i.iType, &i.score, &i.tingkat); err == nil {
				allInds = append(allInds, i)
			}
		}
	}

	var categories []models.Kategori
	for catRows.Next() {
		var cat models.Kategori
		if err := catRows.Scan(&cat.ID, &cat.Code, &cat.Name); err == nil {
			for _, u := range allUnsurs {
				if u.catName == cat.Name {
					unsur := models.Unsur{
						ID:   u.id,
						Name: u.name,
						Type: u.uType,
					}
					for _, ind := range allInds {
						if ind.unsurID == u.id {
							unsur.Indicators = append(unsur.Indicators, models.Indikator{
								ID:           ind.id,
								Text:         ind.text,
								Type:         ind.iType,
								DefaultScore: ind.score,
								Tingkat:      ind.tingkat,
							})
						}
					}
					cat.Unsurs = append(cat.Unsurs, unsur)
				}
			}
			categories = append(categories, cat)
		}
	}

	return c.JSON(fiber.Map{
		"success":    true,
		"categories": categories,
	})
}

func CreateCategory(c *fiber.Ctx) error {
	var req struct {
		Code string `json:"code"`
		Name string `json:"name"`
	}
	if err := c.BodyParser(&req); err != nil || req.Name == "" {
		return utils.SendError(c, fiber.StatusBadRequest, "Nama kategori wajib diisi")
	}

	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	id := fmt.Sprintf("cat-%d", time.Now().Unix())
	_, err := pool.Exec(ctx, "INSERT INTO categories (id, code, name) VALUES ($1,$2,$3)", id, req.Code, req.Name)
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}

	return utils.SendSuccess(c, fiber.Map{"id": id}, "Kategori berhasil dibuat")
}

func UpdateCategory(c *fiber.Ctx) error {
	var req struct {
		OldCode string `json:"oldCode"`
		Code    string `json:"code"`
		Name    string `json:"name"`
	}
	if err := c.BodyParser(&req); err != nil || strings.TrimSpace(req.Name) == "" || (strings.TrimSpace(req.OldCode) == "" && strings.TrimSpace(req.Code) == "") {
		return utils.SendError(c, fiber.StatusBadRequest, "Kode dan nama kategori wajib diisi")
	}

	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	tx, err := pool.Begin(ctx)
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, "Gagal memulai transaksi")
	}
	defer tx.Rollback(ctx)

	lookup := strings.TrimSpace(req.OldCode)
	if lookup == "" {
		lookup = strings.TrimSpace(req.Code)
	}
	var catID, oldCode, oldName string
	err = tx.QueryRow(ctx, `
		SELECT id, code, name FROM categories
		WHERE LOWER(code) = LOWER($1) OR LOWER(name) = LOWER($1)
		LIMIT 1 FOR UPDATE
	`, lookup).Scan(&catID, &oldCode, &oldName)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return utils.SendError(c, fiber.StatusNotFound, "Kategori tidak ditemukan")
		}
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}

	newCode := strings.TrimSpace(req.Code)
	if newCode == "" {
		newCode = oldCode
	}
	newName := strings.TrimSpace(req.Name)

	if _, err := tx.Exec(ctx, "UPDATE categories SET code = $1, name = $2 WHERE id = $3", newCode, newName, catID); err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}

	if newName != oldName {
		if _, err := tx.Exec(ctx, "UPDATE unsurs SET category_name = $1 WHERE category_name = $2", newName, oldName); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}
		if _, err := tx.Exec(ctx, "UPDATE penilaian SET category = $1 WHERE category = $2", newName, oldName); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}
	}

	if err := tx.Commit(ctx); err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, "Gagal memperbarui kategori")
	}

	return utils.SendSuccess(c, fiber.Map{"id": catID, "code": newCode, "name": newName}, "Kategori berhasil diperbarui")
}

func DeleteCategory(c *fiber.Ctx) error {
	code := strings.TrimSpace(c.Params("code"))
	if code == "" {
		code = strings.TrimSpace(c.Query("code"))
	}
	if code == "" {
		return utils.SendError(c, fiber.StatusBadRequest, "Kode kategori wajib diisi")
	}

	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	tx, err := pool.Begin(ctx)
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, "Gagal memulai transaksi")
	}
	defer tx.Rollback(ctx)

	var catName string
	err = tx.QueryRow(ctx, `
		SELECT name FROM categories
		WHERE LOWER(code) = LOWER($1) OR LOWER(name) = LOWER($1)
		LIMIT 1 FOR UPDATE
	`, code).Scan(&catName)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return utils.SendError(c, fiber.StatusNotFound, "Kategori tidak ditemukan")
		}
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}

	if _, err := tx.Exec(ctx, "DELETE FROM indicators WHERE unsur_id IN (SELECT id FROM unsurs WHERE category_name = $1)", catName); err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}
	if _, err := tx.Exec(ctx, "DELETE FROM unsurs WHERE category_name = $1", catName); err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}
	if _, err := tx.Exec(ctx, "DELETE FROM categories WHERE LOWER(code) = LOWER($1) OR LOWER(name) = LOWER($1)", code); err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}

	if err := tx.Commit(ctx); err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, "Gagal menghapus kategori")
	}

	return utils.SendSuccess(c, fiber.Map{"code": code}, "Kategori berhasil dihapus")
}

func CreateUnsur(c *fiber.Ctx) error {
	var req struct {
		ID           string `json:"id"`
		CategoryName string `json:"categoryName"`
		Name         string `json:"name"`
		Type         string `json:"type"`
	}
	if err := c.BodyParser(&req); err != nil || strings.TrimSpace(req.Name) == "" || strings.TrimSpace(req.CategoryName) == "" {
		return utils.SendError(c, fiber.StatusBadRequest, "Data unsur tidak lengkap")
	}

	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	id := strings.TrimSpace(req.ID)
	if id == "" {
		id = fmt.Sprintf("U-CUSTOM-%d", time.Now().UnixMilli())
	}
	uType := strings.TrimSpace(req.Type)
	if uType == "" {
		uType = "HASANAH"
	}
	catName := strings.TrimSpace(req.CategoryName)
	uName := strings.TrimSpace(req.Name)

	_, err := pool.Exec(ctx, "INSERT INTO unsurs (id, category_name, name, type) VALUES ($1,$2,$3,$4)", id, catName, uName, uType)
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}

	return utils.SendSuccess(c, fiber.Map{
		"id":           id,
		"categoryName": catName,
		"name":         uName,
		"type":         uType,
	}, "Unsur berhasil ditambahkan")
}

func UpdateUnsur(c *fiber.Ctx) error {
	var req struct {
		ID           string `json:"id"`
		CategoryName string `json:"categoryName"`
		Name         string `json:"name"`
		Type         string `json:"type"`
	}
	if err := c.BodyParser(&req); err != nil || strings.TrimSpace(req.ID) == "" || strings.TrimSpace(req.Name) == "" {
		return utils.SendError(c, fiber.StatusBadRequest, "ID dan nama unsur wajib diisi")
	}

	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	tx, err := pool.Begin(ctx)
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, "Gagal memulai transaksi")
	}
	defer tx.Rollback(ctx)

	var oldCat, oldName, oldType string
	err = tx.QueryRow(ctx, `
		SELECT category_name, name, COALESCE(type, 'HASANAH')
		FROM unsurs WHERE id = $1 FOR UPDATE
	`, strings.TrimSpace(req.ID)).Scan(&oldCat, &oldName, &oldType)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return utils.SendError(c, fiber.StatusNotFound, "Unsur tidak ditemukan")
		}
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}

	newCat := strings.TrimSpace(req.CategoryName)
	if newCat == "" {
		newCat = oldCat
	}
	newName := strings.TrimSpace(req.Name)
	newType := strings.TrimSpace(req.Type)
	if newType == "" {
		newType = oldType
	}

	if _, err := tx.Exec(ctx, "UPDATE unsurs SET category_name = $1, name = $2, type = $3 WHERE id = $4", newCat, newName, newType, strings.TrimSpace(req.ID)); err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}

	if newName != oldName {
		if _, err := tx.Exec(ctx, "UPDATE penilaian SET unsur_name = $1 WHERE unsur_name = $2", newName, oldName); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}
	}

	if err := tx.Commit(ctx); err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, "Gagal memperbarui unsur")
	}

	return utils.SendSuccess(c, fiber.Map{
		"id":           strings.TrimSpace(req.ID),
		"categoryName": newCat,
		"name":         newName,
		"type":         newType,
	}, "Unsur berhasil diperbarui")
}

func DeleteUnsur(c *fiber.Ctx) error {
	id := strings.TrimSpace(c.Params("id"))
	if id == "" {
		id = strings.TrimSpace(c.Query("id"))
	}
	if id == "" {
		return utils.SendError(c, fiber.StatusBadRequest, "ID unsur wajib diisi")
	}

	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	tx, err := pool.Begin(ctx)
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, "Gagal memulai transaksi")
	}
	defer tx.Rollback(ctx)

	if _, err := tx.Exec(ctx, "DELETE FROM indicators WHERE unsur_id = $1", id); err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}
	if _, err := tx.Exec(ctx, "DELETE FROM unsurs WHERE id = $1", id); err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}

	if err := tx.Commit(ctx); err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, "Gagal menghapus unsur")
	}

	return utils.SendSuccess(c, fiber.Map{"id": id}, "Unsur berhasil dihapus")
}

func CreateIndicator(c *fiber.Ctx) error {
	var req struct {
		ID           string  `json:"id"`
		UnsurID      string  `json:"unsurId"`
		Text         string  `json:"text"`
		Type         string  `json:"type"`
		DefaultScore float64 `json:"defaultScore"`
		Tingkat      string  `json:"tingkat"`
	}
	if err := c.BodyParser(&req); err != nil || req.UnsurID == "" || req.Text == "" {
		return utils.SendError(c, fiber.StatusBadRequest, "Data indikator tidak lengkap")
	}

	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	if req.ID == "" {
		req.ID = fmt.Sprintf("ind-%d", time.Now().UnixNano())
	}
	if req.Type == "" {
		req.Type = "HASANAH"
	}
	if req.Tingkat == "" {
		req.Tingkat = "Sedang"
	}

	_, err := pool.Exec(ctx, "INSERT INTO indicators (id, unsur_id, text, type, default_score, tingkat) VALUES ($1,$2,$3,$4,$5,$6)", req.ID, req.UnsurID, req.Text, req.Type, req.DefaultScore, req.Tingkat)
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}

	return utils.SendSuccess(c, fiber.Map{"id": req.ID}, "Indikator berhasil ditambahkan")
}

func UpdateIndicator(c *fiber.Ctx) error {
	var req struct {
		ID           string   `json:"id"`
		Text         *string  `json:"text"`
		Type         *string  `json:"type"`
		DefaultScore *float64 `json:"defaultScore"`
		Tingkat      *string  `json:"tingkat"`
	}
	if err := c.BodyParser(&req); err != nil || req.ID == "" {
		return utils.SendError(c, fiber.StatusBadRequest, "ID indikator wajib diisi")
	}

	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	if req.Text != nil {
		_, _ = pool.Exec(ctx, "UPDATE indicators SET text = $1 WHERE id = $2", *req.Text, req.ID)
	}
	if req.Type != nil {
		_, _ = pool.Exec(ctx, "UPDATE indicators SET type = $1 WHERE id = $2", *req.Type, req.ID)
	}
	if req.DefaultScore != nil {
		_, _ = pool.Exec(ctx, "UPDATE indicators SET default_score = $1 WHERE id = $2", *req.DefaultScore, req.ID)
	}
	if req.Tingkat != nil {
		_, _ = pool.Exec(ctx, "UPDATE indicators SET tingkat = $1 WHERE id = $2", *req.Tingkat, req.ID)
	}

	return utils.SendSuccess(c, fiber.Map{"id": req.ID}, "Indikator berhasil diperbarui")
}

func DeleteIndicator(c *fiber.Ctx) error {
	id := c.Params("id")
	if id == "" {
		return utils.SendError(c, fiber.StatusBadRequest, "ID indikator wajib diisi")
	}

	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	_, err := pool.Exec(ctx, "DELETE FROM indicators WHERE id = $1", id)
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}

	return utils.SendSuccess(c, fiber.Map{"id": id}, "Indikator berhasil dihapus")
}
