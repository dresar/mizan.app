package handlers

import (
	"context"
	"strings"

	"github.com/gofiber/fiber/v2"
	"github.com/jackc/pgx/v5/pgxpool"

	"gobackend/internal/models"
)

func ResolveStaffGender(ctx context.Context, pool *pgxpool.Pool, c *fiber.Ctx) string {
	role, _ := c.Locals("role").(models.Role)
	if role != models.RoleKMI && role != models.RoleGuru && role != models.RolePengasuhan {
		return ""
	}
	userID, _ := c.Locals("user_id").(string)
	username, _ := c.Locals("username").(string)
	if pool != nil && userID != "" {
		var gender string
		if err := pool.QueryRow(ctx, "SELECT COALESCE(gender, '') FROM users WHERE id = $1 LIMIT 1", userID).Scan(&gender); err == nil && gender != "" {
			return gender
		}
	}
	if role == models.RoleKMI {
		lowUser := strings.ToLower(username)
		lowID := strings.ToLower(userID)
		if strings.Contains(lowUser, "putri") || strings.Contains(lowID, "putri") {
			return "Putri"
		}
		return "Putra"
	}
	return ""
}
