package handlers

import (
	"context"
	"fmt"
	"strings"
	"time"

	"github.com/gofiber/fiber/v2"
	"github.com/jackc/pgx/v5"

	"gobackend/internal/database"
	"gobackend/internal/models"
	"gobackend/internal/utils"
)

func GetUsers(c *fiber.Ctx) error {
	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	rows, err := pool.Query(ctx, `
		SELECT 
			id, username, name, role, COALESCE(role_title, ''), 
			COALESCE(avatar_initials, ''), COALESCE(avatar_url, ''), 
			gender, COALESCE(assigned_class, ''), is_active, COALESCE(santri_id, '')
		FROM users 
		ORDER BY name ASC
	`)
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}
	defer rows.Close()

	var list []models.UserProfile
	for rows.Next() {
		var u models.UserProfile
		if err := rows.Scan(
			&u.ID, &u.Username, &u.Name, &u.Role, &u.RoleTitle,
			&u.AvatarInitials, &u.AvatarURL, &u.Gender, &u.AssignedClass, &u.IsActive, &u.SantriID,
		); err == nil {
			list = append(list, u)
		}
	}

	return c.JSON(fiber.Map{
		"success": true,
		"users":   list,
	})
}

func CreateUser(c *fiber.Ctx) error {
	var u struct {
		Username      string      `json:"username"`
		Password      string      `json:"password"`
		Name          string      `json:"name"`
		Role          models.Role `json:"role"`
		RoleTitle     string      `json:"roleTitle"`
		Gender        string      `json:"gender"`
		AssignedClass string      `json:"assignedClass"`
	}
	if err := c.BodyParser(&u); err != nil || strings.TrimSpace(u.Username) == "" {
		return utils.SendError(c, fiber.StatusBadRequest, "Data pengguna tidak valid")
	}
	u.Username = strings.TrimSpace(u.Username)

	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	var exists bool
	if err := pool.QueryRow(ctx, "SELECT EXISTS(SELECT 1 FROM users WHERE LOWER(username) = LOWER($1))", u.Username).Scan(&exists); err == nil && exists {
		return utils.SendError(c, fiber.StatusConflict, "Username sudah digunakan")
	}

	if u.Password == "" {
		u.Password = "RDS123"
	}
	if u.Role == "" {
		u.Role = models.RoleGuru
	}
	initials := "US"
	if len(u.Name) >= 2 {
		initials = strings.ToUpper(u.Name[:2])
	}
	id := fmt.Sprintf("user-%s-%d", strings.ToLower(u.Username), time.Now().Unix())

	_, err := pool.Exec(ctx, `
		INSERT INTO users (
			id, username, password, name, role, role_title,
			avatar_initials, gender, assigned_class, is_active
		) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,true)
	`, id, u.Username, u.Password, u.Name, u.Role, u.RoleTitle,
		initials, u.Gender, u.AssignedClass)
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}

	return utils.SendSuccess(c, fiber.Map{"id": id}, "Pengguna berhasil ditambahkan")
}

func UpdateUser(c *fiber.Ctx) error {
	var u struct {
		ID            string  `json:"id"`
		Username      *string `json:"username"`
		Name          *string `json:"name"`
		Role          *string `json:"role"`
		RoleTitle     *string `json:"roleTitle"`
		Gender        *string `json:"gender"`
		AssignedClass *string `json:"assignedClass"`
		Password      *string `json:"password"`
		IsActive      *bool   `json:"isActive"`
		AvatarURL     *string `json:"avatarUrl"`
	}
	if err := c.BodyParser(&u); err != nil || strings.TrimSpace(u.ID) == "" {
		return utils.SendError(c, fiber.StatusBadRequest, "ID pengguna dibutuhkan")
	}

	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	if u.Username != nil {
		trimmedUname := strings.TrimSpace(*u.Username)
		if trimmedUname == "" {
			return utils.SendError(c, fiber.StatusBadRequest, "Username tidak boleh kosong")
		}
		u.Username = &trimmedUname
		var dup bool
		if err := pool.QueryRow(ctx, "SELECT EXISTS(SELECT 1 FROM users WHERE LOWER(username) = LOWER($1) AND id <> $2)", trimmedUname, u.ID).Scan(&dup); err == nil && dup {
			return utils.SendError(c, fiber.StatusConflict, "Username sudah digunakan")
		}
	}

	var pwdPtr *string
	if u.Password != nil && *u.Password != "" {
		pwdPtr = u.Password
	}

	res, err := pool.Exec(ctx, `
		UPDATE users SET
			username = COALESCE($1, username),
			name = COALESCE($2, name),
			role = COALESCE(NULLIF($3, ''), role),
			role_title = COALESCE($4, role_title),
			gender = COALESCE($5, gender),
			assigned_class = COALESCE($6, assigned_class),
			password = COALESCE($7, password),
			is_active = COALESCE($8, is_active),
			avatar_url = COALESCE($9, avatar_url),
			updated_at = NOW()
		WHERE id = $10
	`, u.Username, u.Name, u.Role, u.RoleTitle, u.Gender, u.AssignedClass, pwdPtr, u.IsActive, u.AvatarURL, u.ID)
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}
	if res.RowsAffected() == 0 {
		return utils.SendError(c, fiber.StatusNotFound, "Pengguna tidak ditemukan")
	}

	return utils.SendSuccess(c, nil, "Pengguna berhasil diperbarui")
}

func deleteUserInTx(ctx context.Context, tx pgx.Tx, userID string) error {
	if _, err := tx.Exec(ctx, "DELETE FROM guru_monitoring WHERE id = $1", userID); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `
		UPDATE classes SET
			wali_kelas = CASE WHEN guru_id = $1 THEN '' ELSE wali_kelas END,
			guru_id = CASE WHEN guru_id = $1 THEN '' ELSE guru_id END,
			pendamping_wali = CASE WHEN pendamping_id = $1 THEN '' ELSE pendamping_wali END,
			pendamping_id = CASE WHEN pendamping_id = $1 THEN '' ELSE pendamping_id END
		WHERE guru_id = $1 OR pendamping_id = $1
	`, userID); err != nil {
		return err
	}
	_, err := tx.Exec(ctx, "DELETE FROM users WHERE id = $1", userID)
	return err
}

func DeleteUser(c *fiber.Ctx) error {
	id := c.Query("id")
	idsStr := c.Query("ids")

	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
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
				if err := deleteUserInTx(ctx, tx, trimmed); err != nil {
					return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
				}
			}
		}
		if err := tx.Commit(ctx); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, "Gagal menghapus pengguna terpilih")
		}
		return utils.SendSuccess(c, nil, "Pengguna terpilih berhasil dihapus")
	}

	if id == "" {
		return utils.SendError(c, fiber.StatusBadRequest, "ID pengguna dibutuhkan")
	}

	tx, err := pool.Begin(ctx)
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, "Gagal memulai transaksi")
	}
	defer tx.Rollback(ctx)

	if err := deleteUserInTx(ctx, tx, id); err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}
	if err := tx.Commit(ctx); err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, "Gagal menghapus pengguna")
	}

	return utils.SendSuccess(c, nil, "Pengguna berhasil dihapus")
}
