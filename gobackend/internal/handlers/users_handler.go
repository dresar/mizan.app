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
		SantriID      string      `json:"santriId"`
	}
	if err := c.BodyParser(&u); err != nil {
		return utils.SendError(c, fiber.StatusBadRequest, "Data pengguna tidak valid")
	}
	u.Username = strings.TrimSpace(u.Username)
	u.Name = strings.TrimSpace(u.Name)
	u.RoleTitle = strings.TrimSpace(u.RoleTitle)
	u.Gender = strings.TrimSpace(u.Gender)
	u.AssignedClass = strings.TrimSpace(u.AssignedClass)
	u.SantriID = strings.TrimSpace(u.SantriID)
	if u.Role == "" {
		u.Role = models.RoleGuru
	}
	if u.Role == models.RoleOrtu && u.SantriID == "" {
		return utils.SendError(c, fiber.StatusBadRequest, "Santri untuk akun wali santri wajib dipilih")
	}

	pool := database.GetPool()
	if pool == nil {
		return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	if u.Role == models.RoleOrtu {
		var sName, sNIS, sGender, sClass, sWali string
		errS := pool.QueryRow(ctx, `
			SELECT name, nis, gender, class, COALESCE(wali_name, '')
			FROM santri WHERE id = $1 LIMIT 1
		`, u.SantriID).Scan(&sName, &sNIS, &sGender, &sClass, &sWali)
		if errS != nil {
			return utils.SendError(c, fiber.StatusBadRequest, "Santri tidak ditemukan")
		}
		if u.Username == "" {
			u.Username = sNIS
		}
		if u.Name == "" {
			if strings.TrimSpace(sWali) != "" {
				u.Name = strings.TrimSpace(sWali)
			} else {
				u.Name = "Wali " + sName
			}
		}
		if u.Gender == "" {
			u.Gender = sGender
		}
		if u.AssignedClass == "" {
			u.AssignedClass = sClass
		}
		if u.RoleTitle == "" {
			u.RoleTitle = "Wali Santri (" + sName + ")"
		}
		if u.Password == "" {
			u.Password = "RDS1234"
		}
		var waliExists bool
		if err := pool.QueryRow(ctx, "SELECT EXISTS(SELECT 1 FROM users WHERE role = 'ORTU' AND santri_id = $1)", u.SantriID).Scan(&waliExists); err == nil && waliExists {
			return utils.SendError(c, fiber.StatusConflict, "Akun wali untuk santri ini sudah ada")
		}
	} else {
		u.SantriID = ""
		if u.Password == "" {
			u.Password = "RDS123"
		}
	}

	if u.Username == "" || u.Name == "" {
		return utils.SendError(c, fiber.StatusBadRequest, "Data pengguna tidak valid")
	}

	var exists bool
	if err := pool.QueryRow(ctx, "SELECT EXISTS(SELECT 1 FROM users WHERE LOWER(username) = LOWER($1))", u.Username).Scan(&exists); err == nil && exists {
		return utils.SendError(c, fiber.StatusConflict, "Username sudah digunakan")
	}

	initials := "US"
	if u.Role == models.RoleOrtu {
		initials = "WS"
	} else if len(u.Name) >= 2 {
		initials = strings.ToUpper(u.Name[:2])
	}
	id := fmt.Sprintf("user-%s-%d", strings.ToLower(u.Username), time.Now().Unix())
	if u.Role == models.RoleOrtu {
		id = "ortu-" + u.SantriID
	}

	_, err := pool.Exec(ctx, `
		INSERT INTO users (
			id, username, password, name, role, role_title,
			avatar_initials, gender, assigned_class, santri_id, is_active
		) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,true)
	`, id, u.Username, u.Password, u.Name, u.Role, u.RoleTitle,
		initials, u.Gender, u.AssignedClass, u.SantriID)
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
		SantriID      *string `json:"santriId"`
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

	var existingRole models.Role
	var existingSantriID string
	errExisting := pool.QueryRow(ctx, "SELECT role, COALESCE(santri_id, '') FROM users WHERE id = $1", u.ID).Scan(&existingRole, &existingSantriID)
	if errExisting != nil {
		if errors.Is(errExisting, pgx.ErrNoRows) {
			return utils.SendError(c, fiber.StatusNotFound, "Pengguna tidak ditemukan")
		}
		return utils.SendError(c, fiber.StatusInternalServerError, errExisting.Error())
	}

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

	effectiveRole := existingRole
	if u.Role != nil && strings.TrimSpace(*u.Role) != "" {
		effectiveRole = models.Role(strings.TrimSpace(*u.Role))
	}
	effectiveSantriID := existingSantriID
	if u.SantriID != nil {
		effectiveSantriID = strings.TrimSpace(*u.SantriID)
	}
	newID := u.ID
	if effectiveRole == models.RoleOrtu {
		if effectiveSantriID == "" {
			return utils.SendError(c, fiber.StatusBadRequest, "Santri untuk akun wali santri wajib dipilih")
		}
		var santriExists bool
		if err := pool.QueryRow(ctx, "SELECT EXISTS(SELECT 1 FROM santri WHERE id = $1)", effectiveSantriID).Scan(&santriExists); err != nil || !santriExists {
			return utils.SendError(c, fiber.StatusBadRequest, "Santri tidak ditemukan")
		}
		var dupWali bool
		if err := pool.QueryRow(ctx, "SELECT EXISTS(SELECT 1 FROM users WHERE role = 'ORTU' AND santri_id = $1 AND id <> $2)", effectiveSantriID, u.ID).Scan(&dupWali); err == nil && dupWali {
			return utils.SendError(c, fiber.StatusConflict, "Akun wali untuk santri ini sudah ada")
		}
		newID = "ortu-" + effectiveSantriID
		if newID != u.ID {
			var dupID bool
			if err := pool.QueryRow(ctx, "SELECT EXISTS(SELECT 1 FROM users WHERE id = $1)", newID).Scan(&dupID); err == nil && dupID {
				return utils.SendError(c, fiber.StatusConflict, "Akun wali untuk santri ini sudah ada")
			}
		}
	} else {
		effectiveSantriID = ""
	}

	var pwdPtr *string
	if u.Password != nil && *u.Password != "" {
		pwdPtr = u.Password
	}

	res, err := pool.Exec(ctx, `
		UPDATE users SET
			id = $1,
			username = COALESCE($2, username),
			name = COALESCE($3, name),
			role = COALESCE(NULLIF($4, ''), role),
			role_title = COALESCE($5, role_title),
			gender = COALESCE($6, gender),
			assigned_class = COALESCE($7, assigned_class),
			password = COALESCE($8, password),
			is_active = COALESCE($9, is_active),
			avatar_url = COALESCE($10, avatar_url),
			santri_id = $11,
			updated_at = NOW()
		WHERE id = $12
	`, newID, u.Username, u.Name, u.Role, u.RoleTitle, u.Gender, u.AssignedClass, pwdPtr, u.IsActive, u.AvatarURL, effectiveSantriID, u.ID)
	if err != nil {
		return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
	}
	if res.RowsAffected() == 0 {
		return utils.SendError(c, fiber.StatusNotFound, "Pengguna tidak ditemukan")
	}

	return utils.SendSuccess(c, fiber.Map{"id": newID}, "Pengguna berhasil diperbarui")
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
