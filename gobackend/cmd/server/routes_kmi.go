package main

import (
	"github.com/gofiber/fiber/v2"

	"gobackend/internal/handlers"
	"gobackend/internal/hub"
	"gobackend/internal/middleware"
	"gobackend/internal/models"
)

func registerKmiRoutes(api fiber.Router, realtimeHub *hub.Hub) {
	kmiReadRoles := middleware.RequireRoles(models.RoleSuperAdmin, models.RoleKMI, models.RoleOrtu)
	kmiWriteRoles := middleware.RequireRoles(models.RoleSuperAdmin, models.RoleKMI)
	kmiAllRoles := middleware.RequireRoles(models.RoleSuperAdmin, models.RoleKMI, models.RoleOrtu, models.RolePengasuhan, models.RoleGuru)

	api.Get("/kmi/absensi", kmiReadRoles, handlers.GetKmiAbsensi)
	api.Post("/kmi/absensi", kmiWriteRoles, handlers.CreateKmiAbsensi(realtimeHub))
	api.Put("/kmi/absensi", kmiWriteRoles, handlers.UpdateKmiAbsensi(realtimeHub))
	api.Delete("/kmi/absensi", kmiWriteRoles, handlers.DeleteKmiAbsensi(realtimeHub))

	api.Get("/kmi/izin", kmiReadRoles, handlers.GetKmiIzin)
	api.Post("/kmi/izin", kmiWriteRoles, handlers.CreateKmiIzin(realtimeHub))
	api.Patch("/kmi/izin/approve", kmiWriteRoles, handlers.ApproveKmiIzin(realtimeHub))
	api.Delete("/kmi/izin", kmiWriteRoles, handlers.DeleteKmiIzin(realtimeHub))

	api.Get("/kmi/penilaian", kmiReadRoles, handlers.GetKmiPenilaian)
	api.Post("/kmi/penilaian", kmiWriteRoles, handlers.CreateKmiPenilaian(realtimeHub))
	api.Delete("/kmi/penilaian", kmiWriteRoles, handlers.DeleteKmiPenilaian(realtimeHub))

	api.Get("/kmi/categories", kmiAllRoles, handlers.GetKmiCategories)
	api.Post("/kmi/categories", kmiWriteRoles, handlers.CreateKmiCategory(realtimeHub))
	api.Put("/kmi/categories", kmiWriteRoles, handlers.UpdateKmiCategory(realtimeHub))
	api.Delete("/kmi/categories", kmiWriteRoles, handlers.DeleteKmiCategory(realtimeHub))

	api.Get("/kmi/holidays", kmiAllRoles, handlers.GetKmiHolidays)
	api.Post("/kmi/holidays", kmiWriteRoles, handlers.CreateKmiHoliday(realtimeHub))
	api.Delete("/kmi/holidays", kmiWriteRoles, handlers.DeleteKmiHoliday(realtimeHub))
}
