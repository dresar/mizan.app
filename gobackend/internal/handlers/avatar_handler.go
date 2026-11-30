package handlers

import (
	"context"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/gofiber/fiber/v2"

	"gobackend/config"
	"gobackend/internal/database"
	"gobackend/internal/models"
	"gobackend/internal/utils"
)

func sanitizeUploadPrefix(raw string) string {
	clean := strings.Map(func(r rune) rune {
		if (r >= 'a' && r <= 'z') || (r >= 'A' && r <= 'Z') || (r >= '0' && r <= '9') || r == '-' || r == '_' {
			return r
		}
		return -1
	}, raw)
	if clean == "" {
		return "anonymous"
	}
	if len(clean) > 64 {
		return clean[:64]
	}
	return clean
}

func UploadAvatar(cfg *config.Config) fiber.Handler {
	allowedExt := map[string]bool{".jpg": true, ".jpeg": true, ".png": true, ".webp": true}
	return func(c *fiber.Ctx) error {
		file, err := c.FormFile("file")
		if err != nil {
			return utils.SendError(c, fiber.StatusBadRequest, "Berkas gambar tidak ditemukan")
		}

		ext := strings.ToLower(filepath.Ext(file.Filename))
		if !allowedExt[ext] {
			return utils.SendError(c, fiber.StatusBadRequest, "Format gambar tidak diizinkan (gunakan JPG, JPEG, PNG, atau WebP)")
		}

		userId := c.FormValue("userId")
		santriId := c.FormValue("santriId")

		if callerRole, ok := c.Locals("role").(models.Role); ok && callerRole != "" {
			callerID, _ := c.Locals("user_id").(string)
			if santriId != "" {
				allowedStaff := callerRole == models.RoleSuperAdmin || callerRole == models.RolePengasuhan || callerRole == models.RoleGuru
				allowedOrtu := callerRole == models.RoleOrtu && callerID == "ortu-"+santriId
				if !allowedStaff && !allowedOrtu {
					return utils.SendError(c, fiber.StatusForbidden, "Tidak memiliki izin mengubah foto santri ini")
				}
			} else if userId != "" && userId != "anonymous" && userId != "app-logo" {
				if callerRole != models.RoleSuperAdmin && callerID != userId {
					return utils.SendError(c, fiber.StatusForbidden, "Tidak memiliki izin mengubah foto pengguna lain")
				}
			}
		}

		prefix := userId
		if santriId != "" {
			prefix = santriId
		}
		safePrefix := sanitizeUploadPrefix(prefix)

		uploadDir := filepath.Join(cfg.StaticWebDir, "avatars")
		_ = os.MkdirAll(uploadDir, 0755)

		filename := fmt.Sprintf("%s-%d%s", safePrefix, time.Now().UnixNano(), ext)
		dst := filepath.Join(uploadDir, filename)

		if err := c.SaveFile(file, dst); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, "Gagal menyimpan berkas avatar")
		}

		avatarURL := "/avatars/" + filename

		pool := database.GetPool()
		if pool != nil {
			ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
			defer cancel()
			if santriId != "" {
				_, _ = pool.Exec(ctx, "UPDATE santri SET avatar_url = $1, updated_at = NOW() WHERE id = $2", avatarURL, santriId)
			} else if userId != "" && userId != "anonymous" && userId != "app-logo" {
				_, _ = pool.Exec(ctx, "UPDATE users SET avatar_url = $1, updated_at = NOW() WHERE id = $2", avatarURL, userId)
			}
		}

		return utils.SendSuccess(c, fiber.Map{
			"avatarUrl": avatarURL,
		}, "Avatar berhasil diunggah")
	}
}

func UploadProof(cfg *config.Config) fiber.Handler {
	allowedExt := map[string]bool{
		".jpg": true, ".jpeg": true, ".png": true, ".webp": true,
		".pdf": true, ".mp4": true, ".webm": true, ".mov": true,
	}
	return func(c *fiber.Ctx) error {
		file, err := c.FormFile("file")
		if err != nil {
			return utils.SendError(c, fiber.StatusBadRequest, "Berkas bukti tidak ditemukan")
		}

		ext := strings.ToLower(filepath.Ext(file.Filename))
		if !allowedExt[ext] {
			return utils.SendError(c, fiber.StatusBadRequest, "Format lampiran tidak diizinkan (hanya JPG, JPEG, PNG, WebP, PDF, MP4, WebM, MOV)")
		}

		uploadDir := filepath.Join(cfg.StaticWebDir, "proofs")
		_ = os.MkdirAll(uploadDir, 0755)

		filename := fmt.Sprintf("proof-%d%s", time.Now().UnixNano(), ext)
		dst := filepath.Join(uploadDir, filename)

		if err := c.SaveFile(file, dst); err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, "Gagal menyimpan bukti lampiran")
		}

		proofURL := "/proofs/" + filename
		return utils.SendSuccess(c, fiber.Map{
			"proofUrl":      proofURL,
			"proofFileName": file.Filename,
			"proofFileSize": file.Size,
		}, "Bukti berhasil diunggah")
	}
}
