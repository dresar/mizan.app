package main

import (
	"crypto/subtle"
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"path"
	"path/filepath"
	"runtime"
	"strings"
	"time"

	"github.com/gofiber/contrib/websocket"
	"github.com/gofiber/fiber/v2"
	"github.com/gofiber/fiber/v2/middleware/adaptor"
	"github.com/gofiber/fiber/v2/middleware/recover"
	"github.com/modelcontextprotocol/go-sdk/mcp"

	"gobackend/config"
	"gobackend/internal/database"
	"gobackend/internal/handlers"
	"gobackend/internal/hub"
	"gobackend/internal/logger"
	mizanserver "gobackend/internal/mcp"
	"gobackend/internal/middleware"
	"gobackend/internal/models"
	"gobackend/internal/utils"
)

type EventPayload struct {
	Channel   string      `json:"channel"`
	Action    string      `json:"action"`
	Data      interface{} `json:"data"`
	Timestamp string      `json:"timestamp"`
}

func resolveNextRscTxt(staticDir, reqPath string) string {
	baseRoot := filepath.Clean(staticDir)
	direct := filepath.Clean(filepath.Join(baseRoot, filepath.FromSlash(reqPath)))
	if strings.HasPrefix(direct, baseRoot+string(filepath.Separator)) {
		if info, err := os.Stat(direct); err == nil && !info.IsDir() {
			return direct
		}
	}
	fileName := path.Base(reqPath)
	dirPath := path.Dir(reqPath)
	if dirPath == "." {
		dirPath = ""
	}
	if strings.HasPrefix(fileName, "__next.") && strings.HasSuffix(fileName, ".txt") {
		inner := strings.TrimSuffix(strings.TrimPrefix(fileName, "__next."), ".txt")
		if strings.Contains(inner, ".") {
			mappedName := "__next." + strings.ReplaceAll(inner, ".", "/") + ".txt"
			candidate := filepath.Clean(filepath.Join(baseRoot, filepath.FromSlash(dirPath), filepath.FromSlash(mappedName)))
			if strings.HasPrefix(candidate, baseRoot+string(filepath.Separator)) {
				if info, err := os.Stat(candidate); err == nil && !info.IsDir() {
					return candidate
				}
			}
		}
		if dirPath != "" {
			fullFallback := filepath.Clean(filepath.Join(baseRoot, filepath.FromSlash(dirPath), "__next._full.txt"))
			if strings.HasPrefix(fullFallback, baseRoot+string(filepath.Separator)) {
				if info, err := os.Stat(fullFallback); err == nil && !info.IsDir() {
					return fullFallback
				}
			}
		}
	}
	return ""
}

func main() {
	cfg := config.LoadConfig()

	_, _ = database.InitDB(cfg.DatabaseURL)

	app := fiber.New(fiber.Config{
		ServerHeader: "Mizan-Go-Core",
		AppName:      "Mizan High-Performance Backend v2.0",
		BodyLimit:    50 * 1024 * 1024,
	})

	app.Use(recover.New())
	app.Use(middleware.SecurityHeaders())
	app.Use(middleware.CORSMiddleware())

	realtimeHub := hub.NewHub()
	go realtimeHub.Run()

	logSvc := logger.InitLogger("data/system_logs.json", realtimeHub)
	logSvc.Log(logger.LogEntry{
		Level:    "INFO",
		Category: "SYSTEM",
		Action:   "SERVER_INIT",
		Actor: logger.LogActor{
			Name: "Mizan Core Engine",
			Role: "SYSTEM",
			IP:   "127.0.0.1",
		},
		Message: "Backend engine Mizan Go siap melayani",
	})
	handlers.StartNotificationReminderScheduler(realtimeHub)

	app.Use(func(c *fiber.Ctx) error {
		start := time.Now()
		err := c.Next()
		duration := time.Since(start)

		p := c.Path()
		method := c.Method()
		status := c.Response().StatusCode()

		if strings.HasPrefix(p, "/api/") && p != "/api/logs" && p != "/health" {
			level := "INFO"
			category := "HTTP"

			if strings.Contains(p, "auth") {
				category = "AUTH"
			} else if strings.Contains(p, "absensi") {
				category = "PRESENSI"
			} else if strings.Contains(p, "penilaian") {
				category = "PENILAIAN"
			} else if strings.Contains(p, "santri") {
				category = "SANTRI"
			} else if strings.Contains(p, "classes") {
				category = "KELAS"
			} else if strings.Contains(p, "categories") {
				category = "KATEGORI"
			} else if strings.Contains(p, "feedback") {
				category = "FEEDBACK"
			}

			if status >= 500 {
				level = "ERROR"
			} else if status >= 400 {
				level = "WARN"
			}

			if method != "GET" || status >= 400 {
				actorName := "Guest"
				actorRole := "PUBLIC"
				actorID := ""
				if uname, ok := c.Locals("username").(string); ok && uname != "" {
					actorName = uname
				}
				if urole, ok := c.Locals("role").(models.Role); ok && urole != "" {
					actorRole = string(urole)
				} else if uroleStr, ok := c.Locals("role").(string); ok && uroleStr != "" {
					actorRole = uroleStr
				}
				if uid, ok := c.Locals("user_id").(string); ok && uid != "" {
					actorID = uid
				}

				errMsg := ""
				if err != nil {
					errMsg = err.Error()
				}

				logSvc.Log(logger.LogEntry{
					Level:    level,
					Category: category,
					Action:   method + " " + p,
					Actor: logger.LogActor{
						ID:   actorID,
						Name: actorName,
						Role: actorRole,
						IP:   c.IP(),
					},
					Message: fmt.Sprintf("[%d] %s %s (%dms)", status, method, p, duration.Milliseconds()),
					Details: map[string]interface{}{
						"method":      method,
						"path":        p,
						"status":      status,
						"duration_ms": duration.Milliseconds(),
						"error":       errMsg,
						"user_agent":  c.Get("User-Agent"),
					},
				})
			}
		}
		return err
	})

	startTime := time.Now()

	app.Get("/health", func(c *fiber.Ctx) error {
		var m runtime.MemStats
		runtime.ReadMemStats(&m)

		return c.JSON(fiber.Map{
			"status":     "ok",
			"engine":     "Golang Fiber v2",
			"uptime":     time.Since(startTime).String(),
			"clients":    realtimeHub.ClientCount(),
			"alloc_mb":   fmt.Sprintf("%.2f MB", float64(m.Alloc)/1024/1024),
			"sys_mb":     fmt.Sprintf("%.2f MB", float64(m.Sys)/1024/1024),
			"goroutines": runtime.NumGoroutine(),
		})
	})

	mcpServer := mizanserver.NewMizanMCPServer(realtimeHub)
	mcpHandler := mcp.NewStreamableHTTPHandler(func(r *http.Request) *mcp.Server {
		return mcpServer
	}, nil)

	mcpAuth := func(c *fiber.Ctx) error {
		mcpKey := os.Getenv("MCP_API_KEY")
		if mcpKey == "" {
			return utils.SendError(c, fiber.StatusUnauthorized, "Akses MCP dinonaktifkan")
		}

		authHeader := c.Get("Authorization")
		var bearerToken string
		if strings.HasPrefix(authHeader, "Bearer ") {
			bearerToken = strings.TrimPrefix(authHeader, "Bearer ")
			if len(bearerToken) == len(mcpKey) && subtle.ConstantTimeCompare([]byte(bearerToken), []byte(mcpKey)) == 1 {
				return c.Next()
			}
		}

		sessionToken := c.Cookies("mizan_session")
		if sessionToken == "" && bearerToken != "" {
			sessionToken = bearerToken
		}

		if sessionToken != "" {
			payload, err := middleware.VerifySessionToken(sessionToken, cfg.SessionSecret)
			if err == nil && payload.Role == models.RoleSuperAdmin {
				return c.Next()
			}
		}

		return utils.SendError(c, fiber.StatusUnauthorized, "Autentikasi MCP diperlukan")
	}

	app.All("/mcp*", mcpAuth, adaptor.HTTPHandler(mcpHandler))

	app.Use("/ws", func(c *fiber.Ctx) error {
		if !websocket.IsWebSocketUpgrade(c) {
			return fiber.ErrUpgradeRequired
		}
		token := c.Cookies("mizan_session")
		if token == "" {
			authHeader := c.Get("Authorization")
			if strings.HasPrefix(authHeader, "Bearer ") {
				token = strings.TrimPrefix(authHeader, "Bearer ")
			}
		}
		if token == "" {
			token = c.Query("token")
		}
		if token == "" {
			return fiber.ErrUnauthorized
		}
		if _, err := middleware.VerifySessionToken(token, cfg.SessionSecret); err != nil {
			return fiber.ErrUnauthorized
		}
		return c.Next()
	})

	app.Get("/ws", websocket.New(func(c *websocket.Conn) {
		welcomeEvent := EventPayload{
			Channel:   "system",
			Action:    "connected",
			Data:      fiber.Map{"message": "Terhubung ke Mizan Realtime Engine"},
			Timestamp: time.Now().Format(time.RFC3339),
		}
		welcomeBytes, _ := json.Marshal(welcomeEvent)
		realtimeHub.RegisterWithWelcome(c, welcomeBytes)
		defer realtimeHub.Unregister(c)

		for {
			messageType, message, err := c.ReadMessage()
			if err != nil {
				break
			}
			if messageType == websocket.TextMessage {
				realtimeHub.BroadcastMessage(message)
			}
		}
	}))

	api := app.Group("/api")

	api.Post("/auth/login", handlers.Login(cfg))
	api.Post("/auth/forgot-password", middleware.OptionalAuth(cfg.SessionSecret), handlers.ForgotPassword)
	api.Post("/auth/logout", handlers.Logout(cfg))
	api.Get("/auth/logout", handlers.Logout(cfg))
	api.Get("/auth/me", handlers.GetMe(cfg))
	api.Get("/share", handlers.GetShareCard)
	api.Get("/download/ios-profile", func(c *fiber.Ctx) error {
		profilePath := filepath.Join(cfg.StaticWebDir, "downloads", "mizan.mobileconfig")
		if _, err := os.Stat(profilePath); err != nil {
			return utils.SendError(c, fiber.StatusNotFound, "Profil iOS tidak ditemukan")
		}
		c.Set("Content-Type", "application/x-apple-aspen-config")
		c.Set("Content-Disposition", `attachment; filename="mizan.mobileconfig"`)
		return c.SendFile(profilePath)
	})
	api.Get("/data", middleware.OptionalAuth(cfg.SessionSecret), handlers.GetData)
	api.Get("/feedback", middleware.OptionalAuth(cfg.SessionSecret), handlers.GetFeedback)
	api.Post("/feedback", middleware.OptionalAuth(cfg.SessionSecret), handlers.CreateFeedback(realtimeHub))
	api.Get("/notifications", middleware.OptionalAuth(cfg.SessionSecret), handlers.GetNotifications)
	api.Get("/monitoring/tahfidz", middleware.OptionalAuth(cfg.SessionSecret), handlers.GetTahfidz)
	api.Get("/monitoring/kesehatan", middleware.OptionalAuth(cfg.SessionSecret), handlers.GetKesehatan)
	api.Get("/monitoring/perizinan", middleware.OptionalAuth(cfg.SessionSecret), handlers.GetPerizinan)
	api.Get("/monitoring/perizinan/settings", middleware.OptionalAuth(cfg.SessionSecret), handlers.GetPerizinanSettings)
	api.Get("/monitoring/sambangan", middleware.OptionalAuth(cfg.SessionSecret), handlers.GetSambangan)
	api.Get("/monitoring/catatan-musyrif", middleware.OptionalAuth(cfg.SessionSecret), handlers.GetCatatanMusyrif)
	api.Get("/monitoring/keaktifan", middleware.OptionalAuth(cfg.SessionSecret), handlers.GetKeaktifan)
	api.Get("/monitoring/nilai-materi/config", middleware.OptionalAuth(cfg.SessionSecret), handlers.GetNilaiMateriConfig)
	api.Get("/monitoring/nilai-materi", middleware.OptionalAuth(cfg.SessionSecret), handlers.GetNilaiMateri)
	api.Get("/classes", handlers.GetClasses)
	api.Get("/categories", handlers.GetCategories)
	api.Get("/logs", middleware.OptionalAuth(cfg.SessionSecret), handlers.GetLogs(logSvc))
	api.Post("/logs", middleware.OptionalAuth(cfg.SessionSecret), handlers.CreateLog(logSvc))
	api.Get("/logs/stats", middleware.OptionalAuth(cfg.SessionSecret), handlers.GetLogStats(logSvc))
	api.Patch("/ortu/profile", middleware.OptionalAuth(cfg.SessionSecret), handlers.UpdateOrtuProfile)

	api.Use(middleware.AuthRequired(cfg.SessionSecret))

	api.Delete("/logs", middleware.RequireRoles(models.RoleSuperAdmin), handlers.ClearLogs(logSvc))

	api.Patch("/data", middleware.RequireRoles(models.RoleSuperAdmin, models.RolePengasuhan, models.RoleGuru), handlers.UpdateGuruStatus)
	api.Get("/rekap/summary", middleware.RequireRoles(models.RoleSuperAdmin, models.RolePengasuhan, models.RoleGuru), handlers.GetRekapSummary)
	api.Get("/analytics/ews", middleware.RequireRoles(models.RoleSuperAdmin, models.RolePengasuhan, models.RoleGuru, models.RoleKMI), handlers.GetAnalyticsEws)
	api.Post("/auth/update-password", handlers.UpdatePassword)

	api.Get("/santri", handlers.GetSantri)
	api.Post("/santri", middleware.RequireRoles(models.RoleSuperAdmin, models.RolePengasuhan, models.RoleGuru), handlers.CreateSantri)
	api.Patch("/santri", middleware.RequireRoles(models.RoleSuperAdmin, models.RolePengasuhan, models.RoleGuru), handlers.UpdateSantri)
	api.Put("/santri", middleware.RequireRoles(models.RoleSuperAdmin, models.RolePengasuhan, models.RoleGuru), handlers.UpdateSantri)
	api.Delete("/santri", middleware.RequireRoles(models.RoleSuperAdmin), handlers.DeleteSantri)

	api.Post("/classes", middleware.RequireRoles(models.RoleSuperAdmin), handlers.CreateClass)
	api.Patch("/classes", middleware.RequireRoles(models.RoleSuperAdmin), handlers.UpdateClass)
	api.Put("/classes", middleware.RequireRoles(models.RoleSuperAdmin), handlers.UpdateClass)
	api.Delete("/classes", middleware.RequireRoles(models.RoleSuperAdmin), handlers.DeleteClass)

	api.Post("/categories", middleware.RequireRoles(models.RoleSuperAdmin), handlers.CreateCategory)
	api.Put("/categories", middleware.RequireRoles(models.RoleSuperAdmin), handlers.UpdateCategory)
	api.Post("/categories/unsur", middleware.RequireRoles(models.RoleSuperAdmin), handlers.CreateUnsur)
	api.Put("/categories/unsur", middleware.RequireRoles(models.RoleSuperAdmin), handlers.UpdateUnsur)
	api.Delete("/categories/unsur/:id", middleware.RequireRoles(models.RoleSuperAdmin), handlers.DeleteUnsur)
	api.Delete("/categories/:code", middleware.RequireRoles(models.RoleSuperAdmin), handlers.DeleteCategory)
	api.Post("/categories/indicator", middleware.RequireRoles(models.RoleSuperAdmin), handlers.CreateIndicator)
	api.Put("/categories/indicator", middleware.RequireRoles(models.RoleSuperAdmin), handlers.UpdateIndicator)
	api.Delete("/categories/indicator/:id", middleware.RequireRoles(models.RoleSuperAdmin), handlers.DeleteIndicator)

	api.Get("/absensi", handlers.GetAbsensi)
	api.Post("/absensi", middleware.RequireRoles(models.RoleSuperAdmin, models.RolePengasuhan, models.RoleGuru), handlers.CreateAbsensi(realtimeHub))
	api.Patch("/absensi", middleware.RequireRoles(models.RoleSuperAdmin, models.RolePengasuhan, models.RoleGuru), handlers.UpdateAbsensi(realtimeHub))
	api.Put("/absensi", middleware.RequireRoles(models.RoleSuperAdmin, models.RolePengasuhan, models.RoleGuru), handlers.UpdateAbsensi(realtimeHub))
	api.Delete("/absensi", middleware.RequireRoles(models.RoleSuperAdmin, models.RolePengasuhan, models.RoleGuru), handlers.DeleteAbsensi)

	api.Get("/penilaian", handlers.GetPenilaian)
	api.Post("/penilaian", middleware.RequireRoles(models.RoleSuperAdmin, models.RolePengasuhan, models.RoleGuru), handlers.CreatePenilaian(realtimeHub))
	api.Put("/penilaian", handlers.UpdatePenilaian(realtimeHub))
	api.Patch("/penilaian", handlers.UpdatePenilaian(realtimeHub))
	api.Delete("/penilaian", middleware.RequireRoles(models.RoleSuperAdmin, models.RolePengasuhan, models.RoleGuru), handlers.DeletePenilaian)

	api.Get("/users", middleware.RequireRoles(models.RoleSuperAdmin, models.RolePengasuhan, models.RoleGuru), handlers.GetUsers)
	api.Post("/users", middleware.RequireRoles(models.RoleSuperAdmin), handlers.CreateUser)
	api.Patch("/users", middleware.RequireRoles(models.RoleSuperAdmin), handlers.UpdateUser)
	api.Put("/users", middleware.RequireRoles(models.RoleSuperAdmin), handlers.UpdateUser)
	api.Delete("/users", middleware.RequireRoles(models.RoleSuperAdmin), handlers.DeleteUser)

	api.Get("/settings", handlers.GetSettings)
	api.Post("/settings", middleware.RequireRoles(models.RoleSuperAdmin), handlers.UpdateSettings)
	api.Put("/settings", middleware.RequireRoles(models.RoleSuperAdmin), handlers.UpdateSettings)

	api.Post("/share", handlers.CreateShareCard)

	api.Post("/monitoring/tahfidz", middleware.RequireRoles(models.RoleSuperAdmin, models.RolePengasuhan), handlers.CreateTahfidz(realtimeHub))
	api.Put("/monitoring/tahfidz", middleware.RequireRoles(models.RoleSuperAdmin, models.RolePengasuhan, models.RoleGuru), handlers.UpdateTahfidz(realtimeHub))
	api.Delete("/monitoring/tahfidz", middleware.RequireRoles(models.RoleSuperAdmin, models.RolePengasuhan), handlers.DeleteTahfidz)

	api.Post("/monitoring/kesehatan", middleware.RequireRoles(models.RoleSuperAdmin, models.RolePengasuhan), handlers.CreateKesehatan(realtimeHub))
	api.Put("/monitoring/kesehatan", middleware.RequireRoles(models.RoleSuperAdmin, models.RolePengasuhan), handlers.UpdateKesehatan(realtimeHub))
	api.Delete("/monitoring/kesehatan", middleware.RequireRoles(models.RoleSuperAdmin, models.RolePengasuhan), handlers.DeleteKesehatan)

	api.Post("/monitoring/perizinan", middleware.RequireRoles(models.RoleSuperAdmin, models.RolePengasuhan, models.RoleOrtu), handlers.CreatePerizinan(realtimeHub))
	api.Put("/monitoring/perizinan", middleware.RequireRoles(models.RoleSuperAdmin, models.RolePengasuhan), handlers.UpdatePerizinan(realtimeHub))
	api.Delete("/monitoring/perizinan", middleware.RequireRoles(models.RoleSuperAdmin, models.RolePengasuhan), handlers.DeletePerizinan)
	api.Patch("/monitoring/perizinan/approve", middleware.RequireRoles(models.RoleSuperAdmin, models.RolePengasuhan), handlers.ApprovePerizinan(realtimeHub))
	api.Put("/monitoring/perizinan/settings", middleware.RequireRoles(models.RoleSuperAdmin, models.RolePengasuhan), handlers.UpdatePerizinanSettings(realtimeHub))
	api.Put("/monitoring/perizinan/santri-lock", middleware.RequireRoles(models.RoleSuperAdmin, models.RolePengasuhan), handlers.UpdateSantriIzinLock(realtimeHub))
	api.Post("/monitoring/perizinan/verify", middleware.RequireRoles(models.RoleSuperAdmin, models.RolePengasuhan, models.RoleSatpam), handlers.VerifyPerizinanQR(realtimeHub))

	api.Post("/monitoring/sambangan", middleware.RequireRoles(models.RoleSuperAdmin, models.RolePengasuhan, models.RoleOrtu), handlers.CreateSambangan(realtimeHub))
	api.Put("/monitoring/sambangan", middleware.RequireRoles(models.RoleSuperAdmin, models.RolePengasuhan), handlers.UpdateSambangan(realtimeHub))
	api.Patch("/monitoring/sambangan/approve", middleware.RequireRoles(models.RoleSuperAdmin, models.RolePengasuhan), handlers.ApproveSambangan(realtimeHub))
	api.Delete("/monitoring/sambangan", middleware.RequireRoles(models.RoleSuperAdmin, models.RolePengasuhan), handlers.DeleteSambangan)

	api.Post("/monitoring/catatan-musyrif", middleware.RequireRoles(models.RoleSuperAdmin, models.RolePengasuhan, models.RoleGuru), handlers.CreateCatatanMusyrif(realtimeHub))
	api.Put("/monitoring/catatan-musyrif", middleware.RequireRoles(models.RoleSuperAdmin, models.RolePengasuhan, models.RoleGuru), handlers.UpdateCatatanMusyrif(realtimeHub))
	api.Delete("/monitoring/catatan-musyrif/:id", middleware.RequireRoles(models.RoleSuperAdmin, models.RolePengasuhan, models.RoleGuru), handlers.DeleteCatatanMusyrif(realtimeHub))
	api.Delete("/monitoring/catatan-musyrif", middleware.RequireRoles(models.RoleSuperAdmin, models.RolePengasuhan, models.RoleGuru), handlers.DeleteCatatanMusyrif(realtimeHub))
	api.Post("/monitoring/keaktifan", middleware.RequireRoles(models.RoleSuperAdmin, models.RolePengasuhan, models.RoleGuru), handlers.CreateKeaktifan(realtimeHub))
	api.Put("/monitoring/keaktifan", middleware.RequireRoles(models.RoleSuperAdmin, models.RolePengasuhan, models.RoleGuru), handlers.UpdateKeaktifan(realtimeHub))
	api.Delete("/monitoring/keaktifan", middleware.RequireRoles(models.RoleSuperAdmin, models.RolePengasuhan), handlers.DeleteKeaktifan)
	api.Put("/monitoring/nilai-materi/config", middleware.RequireRoles(models.RoleSuperAdmin, models.RolePengasuhan), handlers.UpdateNilaiMateriConfig(realtimeHub))
	api.Post("/monitoring/nilai-materi/batch", middleware.RequireRoles(models.RoleSuperAdmin, models.RolePengasuhan), handlers.SaveNilaiMateriBatch(realtimeHub))
	api.Delete("/monitoring/nilai-materi", middleware.RequireRoles(models.RoleSuperAdmin, models.RolePengasuhan), handlers.DeleteNilaiMateri)

	api.Patch("/feedback", middleware.RequireRoles(models.RoleSuperAdmin, models.RolePengasuhan, models.RoleGuru), handlers.UpdateFeedbackStatus)
	api.Delete("/feedback", middleware.RequireRoles(models.RoleSuperAdmin), handlers.DeleteFeedback)
	api.Post("/feedback/analyze", middleware.RequireRoles(models.RoleSuperAdmin, models.RolePengasuhan, models.RoleGuru), handlers.AnalyzeFeedback(cfg))

	api.Post("/notifications", middleware.RequireRoles(models.RoleSuperAdmin), handlers.CreateNotification(realtimeHub))
	api.Post("/notifications/reminders", middleware.RequireRoles(models.RoleSuperAdmin), handlers.RunNotificationReminders(realtimeHub))
	api.Patch("/notifications", middleware.RequireRoles(models.RoleSuperAdmin), handlers.UpdateNotification)
	api.Delete("/notifications", middleware.RequireRoles(models.RoleSuperAdmin), handlers.DeleteNotification)

	api.Get("/admin/backup", middleware.RequireRoles(models.RoleSuperAdmin), handlers.ExportBackup)
	api.Post("/upload-avatar", handlers.UploadAvatar(cfg))
	api.Post("/upload-proof", middleware.RequireRoles(models.RoleSuperAdmin, models.RolePengasuhan, models.RoleGuru, models.RoleKMI, models.RoleOrtu), handlers.UploadProof(cfg))

	registerKmiRoutes(api, realtimeHub)

	api.Post("/broadcast", middleware.RequireRoles(models.RoleSuperAdmin, models.RolePengasuhan, models.RoleGuru), func(c *fiber.Ctx) error {
		var payload EventPayload
		if err := c.BodyParser(&payload); err != nil {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Payload tidak valid"})
		}
		if payload.Timestamp == "" {
			payload.Timestamp = time.Now().Format(time.RFC3339)
		}
		bytes, _ := json.Marshal(payload)
		realtimeHub.BroadcastMessage(bytes)
		return c.JSON(fiber.Map{"success": true, "clients": realtimeHub.ClientCount()})
	})

	app.Use(func(c *fiber.Ctx) error {
		p := c.Path()
		if p == "/sw.js" || p == "/manifest.json" || p == "/site.webmanifest" {
			c.Set("Cache-Control", "no-cache, no-store, must-revalidate")
		} else if strings.HasPrefix(p, "/_next/static/") || strings.HasPrefix(p, "/assets/") {
			c.Set("Cache-Control", "public, max-age=31536000, immutable")
		} else if p == "/" || strings.HasSuffix(p, ".html") {
			c.Set("Cache-Control", "no-cache, no-store, must-revalidate")
		}
		return c.Next()
	})

	if _, err := os.Stat(cfg.StaticWebDir); err == nil {
		app.Static("/", cfg.StaticWebDir, fiber.Static{
			Compress:  true,
			ByteRange: true,
			Browse:    false,
			Next: func(c *fiber.Ctx) bool {
				p := strings.Trim(c.Path(), "/")
				if p == "" || p == "login" || p == "register" || p == "logout" || strings.HasSuffix(p, ".html") || strings.HasSuffix(p, ".txt") || p == "sw.js" {
					return true
				}
				return false
			},
		})
	}

	app.Use(func(c *fiber.Ctx) error {
		p := c.Path()
		if strings.Contains(p, "..") {
			return c.Status(fiber.StatusForbidden).SendString("Forbidden")
		}
		if strings.HasPrefix(p, "/api") || strings.HasPrefix(p, "/ws") || strings.HasPrefix(p, "/mcp") {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
				"success": false,
				"error":   "Endpoint tidak ditemukan",
			})
		}

		reqPath := strings.Trim(p, "/")
		if reqPath == "" || reqPath == "login" || reqPath == "register" {
			loginFile := cfg.StaticWebDir + "/login.html"
			if _, err := os.Stat(loginFile); err == nil {
				c.Set("Cache-Control", "no-cache, no-store, must-revalidate")
				return c.SendFile(loginFile)
			}
			return c.SendFile(cfg.StaticWebDir + "/index.html")
		}

		if reqPath == "logout" {
			isHTTPS := c.Protocol() == "https" || c.Get("X-Forwarded-Proto") == "https"
			cookieDomain := ""
			h := strings.ToLower(c.Hostname())
			if xfh := c.Get("X-Forwarded-Host"); xfh != "" {
				h = strings.ToLower(strings.TrimSpace(strings.Split(xfh, ",")[0]))
			}
			if strings.HasSuffix(h, "agentai.my.id") {
				cookieDomain = ".agentai.my.id"
			}
			c.Cookie(&fiber.Cookie{
				Name:     "mizan_session",
				Value:    "",
				Expires:  time.Now().Add(-24 * time.Hour),
				HTTPOnly: true,
				Path:     "/",
				Domain:   cookieDomain,
				SameSite: "Lax",
				Secure:   isHTTPS,
				MaxAge:   -1,
			})
			c.Cookie(&fiber.Cookie{
				Name:     "mizan_auth",
				Value:    "",
				Expires:  time.Now().Add(-24 * time.Hour),
				Path:     "/",
				Domain:   cookieDomain,
				SameSite: "Lax",
				Secure:   isHTTPS,
				MaxAge:   -1,
			})
			c.Cookie(&fiber.Cookie{
				Name:     "mizan_uid",
				Value:    "",
				Expires:  time.Now().Add(-24 * time.Hour),
				Path:     "/",
				Domain:   cookieDomain,
				SameSite: "Lax",
				Secure:   isHTTPS,
				MaxAge:   -1,
			})
			return c.Redirect("/login")
		}

		if reqPath == "sw.js" {
			c.Set("Cache-Control", "no-cache, no-store, must-revalidate")
			return c.SendFile(cfg.StaticWebDir + "/sw.js")
		}

		isRSC := c.Get("RSC") == "1" || c.Get("Next-Router-Prefetch") == "1" || c.Query("_rsc") != ""
		if strings.HasSuffix(reqPath, ".txt") {
			if resolvedTxt := resolveNextRscTxt(cfg.StaticWebDir, reqPath); resolvedTxt != "" {
				c.Set("Content-Type", "text/x-component; charset=utf-8")
				c.Set("Cache-Control", "no-cache, no-store, must-revalidate")
				return c.SendFile(resolvedTxt)
			}
		}
		if isRSC {
			txtFile := cfg.StaticWebDir + "/" + reqPath + ".txt"
			if _, err := os.Stat(txtFile); err == nil {
				c.Set("Content-Type", "text/x-component; charset=utf-8")
				c.Set("Cache-Control", "no-cache, no-store, must-revalidate")
				return c.SendFile(txtFile)
			}
			nestedTxt := cfg.StaticWebDir + "/" + reqPath + "/__next._full.txt"
			if _, err := os.Stat(nestedTxt); err == nil {
				c.Set("Content-Type", "text/x-component; charset=utf-8")
				c.Set("Cache-Control", "no-cache, no-store, must-revalidate")
				return c.SendFile(nestedTxt)
			}
		}

		htmlFile := cfg.StaticWebDir + "/" + reqPath + ".html"
		if _, err := os.Stat(htmlFile); err == nil {
			c.Set("Cache-Control", "no-cache, no-store, must-revalidate")
			return c.SendFile(htmlFile)
		}

		directFile := cfg.StaticWebDir + "/" + reqPath
		if !strings.HasPrefix(filepath.Clean(directFile), filepath.Clean(cfg.StaticWebDir)+string(filepath.Separator)) {
			return c.Status(fiber.StatusForbidden).SendString("Forbidden")
		}
		if info, err := os.Stat(directFile); err == nil && !info.IsDir() {
			if strings.HasSuffix(reqPath, ".txt") {
				c.Set("Content-Type", "text/x-component; charset=utf-8")
				c.Set("Cache-Control", "public, max-age=1800, stale-while-revalidate=86400")
			}
			return c.SendFile(directFile)
		}

		if strings.HasPrefix(reqPath, "guru/santri/") {
			if strings.HasSuffix(reqPath, ".txt") {
				if resolved := resolveNextRscTxt(cfg.StaticWebDir, "guru/santri/detail/"+path.Base(reqPath)); resolved != "" {
					c.Set("Content-Type", "text/x-component; charset=utf-8")
					return c.SendFile(resolved)
				}
				return c.SendFile(cfg.StaticWebDir + "/guru/santri/detail.txt")
			}
			return c.SendFile(cfg.StaticWebDir + "/guru/santri/detail.html")
		}

		if strings.HasPrefix(reqPath, "bk/santri/") {
			if strings.HasSuffix(reqPath, ".txt") {
				if resolved := resolveNextRscTxt(cfg.StaticWebDir, "bk/santri/detail/"+path.Base(reqPath)); resolved != "" {
					c.Set("Content-Type", "text/x-component; charset=utf-8")
					return c.SendFile(resolved)
				}
				return c.SendFile(cfg.StaticWebDir + "/bk/santri/detail.txt")
			}
			return c.SendFile(cfg.StaticWebDir + "/bk/santri/detail.html")
		}

		if strings.HasPrefix(reqPath, "admin/kategori-pelanggaran/") {
			if strings.HasSuffix(reqPath, ".txt") {
				if resolved := resolveNextRscTxt(cfg.StaticWebDir, "admin/kategori-pelanggaran/detail/"+path.Base(reqPath)); resolved != "" {
					c.Set("Content-Type", "text/x-component; charset=utf-8")
					return c.SendFile(resolved)
				}
				return c.SendFile(cfg.StaticWebDir + "/admin/kategori-pelanggaran/detail.txt")
			}
			return c.SendFile(cfg.StaticWebDir + "/admin/kategori-pelanggaran/detail.html")
		}

		if strings.HasPrefix(reqPath, "admin/kelas/") {
			if strings.HasSuffix(reqPath, ".txt") {
				if resolved := resolveNextRscTxt(cfg.StaticWebDir, "admin/kelas/detail/"+path.Base(reqPath)); resolved != "" {
					c.Set("Content-Type", "text/x-component; charset=utf-8")
					return c.SendFile(resolved)
				}
				return c.SendFile(cfg.StaticWebDir + "/admin/kelas/detail.txt")
			}
			return c.SendFile(cfg.StaticWebDir + "/admin/kelas/detail.html")
		}

		if strings.HasPrefix(reqPath, "admin/rapor/") {
			if strings.HasSuffix(reqPath, ".txt") {
				if resolved := resolveNextRscTxt(cfg.StaticWebDir, "admin/rapor/detail/"+path.Base(reqPath)); resolved != "" {
					c.Set("Content-Type", "text/x-component; charset=utf-8")
					return c.SendFile(resolved)
				}
				return c.SendFile(cfg.StaticWebDir + "/admin/rapor/detail.txt")
			}
			return c.SendFile(cfg.StaticWebDir + "/admin/rapor/detail.html")
		}

		if strings.HasPrefix(reqPath, "admin/absensi/sesi/") {
			if strings.HasSuffix(reqPath, ".txt") {
				if resolved := resolveNextRscTxt(cfg.StaticWebDir, "admin/absensi/sesi/detail/"+path.Base(reqPath)); resolved != "" {
					c.Set("Content-Type", "text/x-component; charset=utf-8")
					return c.SendFile(resolved)
				}
				return c.SendFile(cfg.StaticWebDir + "/admin/absensi/sesi/detail.txt")
			}
			return c.SendFile(cfg.StaticWebDir + "/admin/absensi/sesi/detail.html")
		}

		if strings.HasPrefix(reqPath, "share/") {
			if strings.HasSuffix(reqPath, ".txt") {
				if resolved := resolveNextRscTxt(cfg.StaticWebDir, "share/preview/"+path.Base(reqPath)); resolved != "" {
					c.Set("Content-Type", "text/x-component; charset=utf-8")
					return c.SendFile(resolved)
				}
				return c.SendFile(cfg.StaticWebDir + "/share/preview.txt")
			}
			return c.SendFile(cfg.StaticWebDir + "/share/preview.html")
		}

		nestedIndex := cfg.StaticWebDir + "/" + reqPath + "/index.html"
		if _, err := os.Stat(nestedIndex); err == nil {
			return c.SendFile(nestedIndex)
		}

		if strings.Contains(reqPath, ".") {
			if strings.HasSuffix(reqPath, ".css") {
				c.Set("Content-Type", "text/css; charset=utf-8")
				return c.Status(fiber.StatusNotFound).SendString("")
			}
			if strings.HasSuffix(reqPath, ".js") {
				c.Set("Content-Type", "application/javascript; charset=utf-8")
				return c.Status(fiber.StatusNotFound).SendString("")
			}
			return c.Status(fiber.StatusNotFound).SendString("File not found")
		}

		return c.SendFile(cfg.StaticWebDir + "/index.html")
	})

	serverAddr := ":" + cfg.Port
	if err := app.Listen(serverAddr); err != nil {
		os.Exit(1)
	}
}
