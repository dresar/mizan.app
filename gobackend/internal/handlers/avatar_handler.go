package handlers

import (
	"context"
	"fmt"
	"os"
	"path/filepath"
	"time"

	"github.com/gofiber/fiber/v2"

	"gobackend/config"
	"gobackend/internal/database"
	"gobackend/internal/utils"
)

func UploadAvatar(cfg *config.Config) fiber.Handler {
	return func(c *fiber.Ctx) error {
		file, err := c.FormFile("file")
		if err != nil {
			return utils.SendError(c, fiber.StatusBadRequest, "Berkas gambar tidak ditemukan")
		}

		userId := c.FormValue("userId")
		santriId := c.FormValue("santriId")
		prefix := userId
		if santriId != "" {
			prefix = santriId
		}
		if prefix == "" {
			prefix = "anonymous"
		}

		uploadDir := filepath.Join(cfg.StaticWebDir, "avatars")
		_ = os.MkdirAll(uploadDir, 0755)

		ext := filepath.Ext(file.Filename)
		filename := fmt.Sprintf("%s-%d%s", prefix, time.Now().UnixNano(), ext)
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
	return func(c *fiber.Ctx) error {
		file, err := c.FormFile("file")
		if err != nil {
			return utils.SendError(c, fiber.StatusBadRequest, "Berkas bukti tidak ditemukan")
		}

		uploadDir := filepath.Join(cfg.StaticWebDir, "proofs")
		_ = os.MkdirAll(uploadDir, 0755)

		ext := filepath.Ext(file.Filename)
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
