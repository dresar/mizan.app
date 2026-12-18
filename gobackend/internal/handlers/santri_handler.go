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

func GetSantri(c *fiber.Ctx) error {
	gender := c.Query("gender")
	className := c.Query("class")

	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	sql := `
		SELECT 
			id, nis, name, gender, class, asrama, kamar, 
			base_score, current_score, status, avatar, COALESCE(avatar_url, ''),
			COALESCE(wali_name, ''), COALESCE(wali_phone, ''),
			COALESCE(total_hadir, 0), COALESCE(total_alpa, 0),
			COALESCE(musyrif_id, ''), COALESCE(musyrif_name, ''), COALESCE(musyrif_phone, ''),
			COALESCE(riwayat_alergi, ''), COALESCE(riwayat_penyakit, ''),
			COALESCE(current_health_status, 'Sehat'),
			COALESCE(izin_locked_until, ''), COALESCE(izin_lock_reason, ''), COALESCE(izin_locked_by, ''),
			COALESCE(kmi_score, 70.000), COALESCE(kmi_status, 'Aman'),
			COALESCE(kmi_hadir_jp, 0), COALESCE(kmi_izin_jp, 0), COALESCE(kmi_sakit_jp, 0),
			COALESCE(kmi_alpa_jp, 0), COALESCE(kmi_wajib_jp, 0)
		FROM santri
		WHERE 1=1
	`
	var args []interface{}

	roleVal := c.Locals("role")
	role, _ := roleVal.(models.Role)
	if role == models.RoleKMI {
		actorGender := ResolveKmiActorGender(ctx, pool, c)
		args = append(args, actorGender)
		sql += fmt.Sprintf(" AND gender = $%d", len(args))
	} else if gender != "" && gender != "ALL" {
		args = append(args, gender)
		sql += fmt.Sprintf(" AND gender = $%d", len(args))
	}

	if className != "" && className != "ALL" {
		args = append(args, className)
		sql += fmt.Sprintf(" AND class = $%d", len(args))
	}

	if role == models.RoleOrtu {
		userIDVal := c.Locals("user_id")
		userID, _ := userIDVal.(string)
		santriID := strings.TrimPrefix(userID, "ortu-")
		usernameVal := c.Locals("username")
		username, _ := usernameVal.(string)
		args = append(args, santriID, username)
		sql += fmt.Sprintf(" AND (id = $%d OR LOWER(nis) = LOWER($%d))", len(args)-1, len(args))
	}

	sql += " ORDER BY name ASC"

	rows, err := pool.Query(ctx, sql, args...)
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}
	defer rows.Close()

	var list []models.Santri
	for rows.Next() {
		var s models.Santri
		if err := rows.Scan(
			&s.ID, &s.NIS, &s.Name, &s.Gender, &s.Class, &s.Asrama, &s.Kamar,
			&s.BaseScore, &s.CurrentScore, &s.Status, &s.Avatar, &s.AvatarURL,
			&s.WaliName, &s.WaliPhone, &s.TotalHadir, &s.TotalAlpa,
			&s.MusyrifID, &s.MusyrifName, &s.MusyrifPhone,
			&s.RiwayatAlergi, &s.RiwayatPenyakit,
			&s.CurrentHealthStatus,
			&s.IzinLockedUntil, &s.IzinLockReason, &s.IzinLockedBy,
			&s.KmiScore, &s.KmiStatus, &s.KmiHadirJp, &s.KmiIzinJp,
			&s.KmiSakitJp, &s.KmiAlpaJp, &s.KmiWajibJp,
		); err == nil {
			list = append(list, s)
		}
	}

	return c.JSON(fiber.Map{
		"success": true,
		"santri":  list,
	})
}

func CreateSantri(c *fiber.Ctx) error {
	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}

	var rawPayload []models.Santri
	if err := c.BodyParser(&rawPayload); err == nil && len(rawPayload) > 0 {
		ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
		defer cancel()

		count := 0
		for _, s := range rawPayload {
			if s.ID == "" {
				s.ID = "santri-" + s.NIS
			}
			avatar := "SN"
			if len(s.Name) > 1 {
				avatar = strings.ToUpper(s.Name[:2])
			}
			if s.BaseScore == 0 {
				s.BaseScore = 70.0
			}
			if s.CurrentScore == 0 {
				s.CurrentScore = 70.0
			}
			if s.Status == "" {
				s.Status = "Aman"
			}

			_, err := pool.Exec(ctx, `
				INSERT INTO santri (
					id, nis, name, gender, class, asrama, kamar,
					base_score, current_score, status, avatar,
					wali_name, wali_phone
				) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
				ON CONFLICT (nis) DO UPDATE SET
					name = EXCLUDED.name,
					gender = EXCLUDED.gender,
					class = EXCLUDED.class,
					asrama = EXCLUDED.asrama,
					kamar = EXCLUDED.kamar,
					wali_name = EXCLUDED.wali_name,
					wali_phone = EXCLUDED.wali_phone
			`, s.ID, s.NIS, s.Name, s.Gender, s.Class, s.Asrama, s.Kamar,
				s.BaseScore, s.CurrentScore, s.Status, avatar,
				s.WaliName, s.WaliPhone)
			if err == nil {
				count++
			}
		}

		return utils.SendSuccess(c, fiber.Map{"count": count}, fmt.Sprintf("Berhasil menambahkan %d santri", count))
	}

	var s models.Santri
	if err := c.BodyParser(&s); err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, "Format payload tidak valid")
	}

	if s.ID == "" {
		s.ID = "santri-" + s.NIS
	}
	avatar := "SN"
	if len(s.Name) > 1 {
		avatar = strings.ToUpper(s.Name[:2])
	}
	if s.BaseScore == 0 {
		s.BaseScore = 70.0
	}
	if s.CurrentScore == 0 {
		s.CurrentScore = 70.0
	}
	if s.Status == "" {
		s.Status = "Aman"
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	_, err := pool.Exec(ctx, `
		INSERT INTO santri (
			id, nis, name, gender, class, asrama, kamar,
			base_score, current_score, status, avatar, avatar_url,
			wali_name, wali_phone
		) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
	`, s.ID, s.NIS, s.Name, s.Gender, s.Class, s.Asrama, s.Kamar,
		s.BaseScore, s.CurrentScore, s.Status, avatar, s.AvatarURL,
		s.WaliName, s.WaliPhone)
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}

	return utils.SendSuccess(c, s, "Data santri berhasil ditambahkan")
}

func UpdateSantri(c *fiber.Ctx) error {
	var req struct {
		ID                  string   `json:"id"`
		NIS                 *string  `json:"nis"`
		Name                *string  `json:"name"`
		Gender              *string  `json:"gender"`
		Class               *string  `json:"class"`
		Asrama              *string  `json:"asrama"`
		Kamar               *string  `json:"kamar"`
		BaseScore           *float64 `json:"baseScore"`
		CurrentScore        *float64 `json:"currentScore"`
		Status              *string  `json:"status"`
		Avatar              *string  `json:"avatar"`
		AvatarURL           *string  `json:"avatarUrl"`
		WaliName            *string  `json:"waliName"`
		WaliPhone           *string  `json:"waliPhone"`
		TotalHadir          *int     `json:"totalHadir"`
		TotalAlpa           *int     `json:"totalAlpa"`
		MusyrifID           *string  `json:"musyrifId"`
		MusyrifName         *string  `json:"musyrifName"`
		MusyrifPhone        *string  `json:"musyrifPhone"`
		RiwayatAlergi       *string  `json:"riwayatAlergi"`
		RiwayatPenyakit     *string  `json:"riwayatPenyakit"`
		CurrentHealthStatus *string  `json:"currentHealthStatus"`
		IzinLockedUntil     *string  `json:"izinLockedUntil"`
		IzinLockReason      *string  `json:"izinLockReason"`
		IzinLockedBy        *string  `json:"izinLockedBy"`
	}
	if err := c.BodyParser(&req); err != nil || strings.TrimSpace(req.ID) == "" {
		return utils.SendError(c, fiber.StatusBadRequest, "ID Santri dibutuhkan")
	}

	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()

	tx, err := pool.Begin(ctx)
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, "Gagal memulai transaksi")
	}
	defer tx.Rollback(ctx)

	var oldName, oldClass, oldGender string
	err = tx.QueryRow(ctx, "SELECT name, class, gender FROM santri WHERE id = $1 FOR UPDATE", req.ID).
		Scan(&oldName, &oldClass, &oldGender)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return utils.SendError(c, fiber.StatusNotFound, "Santri tidak ditemukan")
		}
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}

	var newName, newClass, newGender string
	err = tx.QueryRow(ctx, `
		UPDATE santri SET
			name = COALESCE($1, name),
			gender = COALESCE($2, gender),
			class = COALESCE($3, class),
			asrama = COALESCE($4, asrama),
			kamar = COALESCE($5, kamar),
			current_score = COALESCE($6, current_score),
			status = COALESCE($7, status),
			wali_name = COALESCE($8, wali_name),
			wali_phone = COALESCE($9, wali_phone),
			musyrif_id = COALESCE($10, musyrif_id),
			musyrif_name = COALESCE($11, musyrif_name),
			musyrif_phone = COALESCE($12, musyrif_phone),
			riwayat_alergi = COALESCE($13, riwayat_alergi),
			riwayat_penyakit = COALESCE($14, riwayat_penyakit),
			current_health_status = COALESCE($15, current_health_status),
			avatar_url = COALESCE($16, avatar_url),
			nis = COALESCE($17, nis),
			base_score = COALESCE($18, base_score),
			avatar = COALESCE($19, avatar),
			total_hadir = COALESCE($20, total_hadir),
			total_alpa = COALESCE($21, total_alpa),
			izin_locked_until = COALESCE($22, izin_locked_until),
			izin_lock_reason = COALESCE($23, izin_lock_reason),
			izin_locked_by = COALESCE($24, izin_locked_by),
			updated_at = NOW()
		WHERE id = $25
		RETURNING name, class, gender
	`, req.Name, req.Gender, req.Class, req.Asrama, req.Kamar, req.CurrentScore, req.Status,
		req.WaliName, req.WaliPhone, req.MusyrifID, req.MusyrifName, req.MusyrifPhone,
		req.RiwayatAlergi, req.RiwayatPenyakit, req.CurrentHealthStatus, req.AvatarURL,
		req.NIS, req.BaseScore, req.Avatar, req.TotalHadir, req.TotalAlpa,
		req.IzinLockedUntil, req.IzinLockReason, req.IzinLockedBy, req.ID).
		Scan(&newName, &newClass, &newGender)
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}

	if newName != oldName || newClass != oldClass || newGender != oldGender {
		if _, err := tx.Exec(ctx, "UPDATE absensi SET santri_name = $1, santri_class = $2, gender = $3 WHERE santri_id = $4", newName, newClass, newGender, req.ID); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}
		if _, err := tx.Exec(ctx, "UPDATE penilaian SET santri_name = $1, santri_class = $2 WHERE santri_id = $3", newName, newClass, req.ID); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}
		if _, err := tx.Exec(ctx, "UPDATE perizinan_records SET santri_name = $1, santri_class = $2, gender = $3 WHERE santri_id = $4", newName, newClass, newGender, req.ID); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}
		if _, err := tx.Exec(ctx, "UPDATE tahfidz_records SET santri_name = $1, gender = $2 WHERE santri_id = $3", newName, newGender, req.ID); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}
		if _, err := tx.Exec(ctx, "UPDATE kesehatan_records SET santri_name = $1, gender = $2 WHERE santri_id = $3", newName, newGender, req.ID); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}
		if _, err := tx.Exec(ctx, "UPDATE keaktifan_records SET santri_name = $1, santri_class = $2, gender = $3 WHERE santri_id = $4", newName, newClass, newGender, req.ID); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}
		if _, err := tx.Exec(ctx, "UPDATE nilai_materi_records SET santri_name = $1, santri_class = $2, gender = $3 WHERE santri_id = $4", newName, newClass, newGender, req.ID); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}
		if _, err := tx.Exec(ctx, "UPDATE sambangan_records SET santri_name = $1, gender = $2 WHERE santri_id = $3", newName, newGender, req.ID); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}
		if _, err := tx.Exec(ctx, "UPDATE catatan_musyrif SET santri_name = $1, gender = $2 WHERE santri_id = $3", newName, newGender, req.ID); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}
		if _, err := tx.Exec(ctx, "UPDATE users SET gender = $1, assigned_class = $2, role_title = $3, updated_at = NOW() WHERE santri_id = $4 OR id = 'ortu-' || $4", newGender, newClass, "Wali Santri ("+newName+")", req.ID); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}
	}

	if err := tx.Commit(ctx); err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, "Gagal memperbarui data santri")
	}

	return utils.SendSuccess(c, nil, "Data santri berhasil diperbarui")
}

func deleteSantriInTx(ctx context.Context, tx pgx.Tx, santriID string) error {
	queries := []string{
		"DELETE FROM absensi WHERE santri_id = $1",
		"DELETE FROM penilaian WHERE santri_id = $1",
		"DELETE FROM tahfidz_records WHERE santri_id = $1",
		"DELETE FROM kesehatan_records WHERE santri_id = $1",
		"DELETE FROM perizinan_records WHERE santri_id = $1",
		"DELETE FROM sambangan_records WHERE santri_id = $1",
		"DELETE FROM catatan_musyrif WHERE santri_id = $1",
		"DELETE FROM keaktifan_records WHERE santri_id = $1",
		"DELETE FROM nilai_materi_records WHERE santri_id = $1",
		"DELETE FROM users WHERE santri_id = $1 OR id = 'ortu-' || $1",
		"DELETE FROM santri WHERE id = $1",
	}
	for _, q := range queries {
		if _, err := tx.Exec(ctx, q, santriID); err != nil {
			return err
		}
	}
	return nil
}

func DeleteSantri(c *fiber.Ctx) error {
	id := c.Query("id")
	idsStr := c.Query("ids")

	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()

	if idsStr != "" {
		tx, err := pool.Begin(ctx)
		if err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, "Gagal memulai transaksi")
		}
		defer tx.Rollback(ctx)

		ids := strings.Split(idsStr, ",")
		for _, singleID := range ids {
			trimmed := strings.TrimSpace(singleID)
			if trimmed != "" {
				if err := deleteSantriInTx(ctx, tx, trimmed); err != nil {
					return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
				}
			}
		}
		if err := tx.Commit(ctx); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, "Gagal menghapus santri terpilih")
		}
		return utils.SendSuccess(c, nil, "Santri terpilih berhasil dihapus")
	}

	if id == "" {
		return utils.SendError(c, fiber.StatusBadRequest, "ID Santri dibutuhkan")
	}

	tx, err := pool.Begin(ctx)
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, "Gagal memulai transaksi")
	}
	defer tx.Rollback(ctx)

	if err := deleteSantriInTx(ctx, tx, id); err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}
	if err := tx.Commit(ctx); err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, "Gagal menghapus santri")
	}

	return utils.SendSuccess(c, nil, "Santri berhasil dihapus")
}
