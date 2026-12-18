package main

import (
	"github.com/gofiber/fiber/v2"

	"gobackend/internal/handlers"
	"gobackend/internal/hub"
	"gobackend/internal/middleware"
	"gobackend/internal/models"
)

func registerKmiRoutes(api fiber.Router, realtimeHub *hub.Hub) {
	kmiAdminRoles := middleware.RequireRoles(models.RoleSuperAdmin, models.RoleKMI)
	kmiAbsensiReadRoles := middleware.RequireRoles(models.RoleSuperAdmin, models.RoleKMI, models.RoleOrtu, models.RolePengasuhan)
	kmiAbsensiWriteRoles := middleware.RequireRoles(models.RoleSuperAdmin, models.RoleKMI)
	kmiPenilaianReadRoles := middleware.RequireRoles(models.RoleSuperAdmin, models.RoleKMI, models.RoleOrtu, models.RolePengasuhan, models.RoleGuru)
	kmiPenilaianWriteRoles := middleware.RequireRoles(models.RoleSuperAdmin, models.RoleKMI, models.RoleGuru)
	kmiReadRoles := middleware.RequireRoles(models.RoleSuperAdmin, models.RoleKMI, models.RoleOrtu, models.RolePengasuhan, models.RoleGuru)
	kmiAllRoles := kmiReadRoles

	api.Get("/kmi/absensi", kmiAbsensiReadRoles, handlers.GetKmiAbsensi)
	api.Post("/kmi/absensi", kmiAbsensiWriteRoles, handlers.CreateKmiAbsensi(realtimeHub))
	api.Put("/kmi/absensi", kmiAbsensiWriteRoles, handlers.UpdateKmiAbsensi(realtimeHub))
	api.Delete("/kmi/absensi", kmiAbsensiWriteRoles, handlers.DeleteKmiAbsensi(realtimeHub))

	api.Get("/kmi/izin", kmiReadRoles, handlers.GetKmiIzin)
	api.Post("/kmi/izin", kmiAdminRoles, handlers.CreateKmiIzin(realtimeHub))
	api.Patch("/kmi/izin/approve", kmiAdminRoles, handlers.ApproveKmiIzin(realtimeHub))
	api.Delete("/kmi/izin", kmiAdminRoles, handlers.DeleteKmiIzin(realtimeHub))

	api.Get("/kmi/penilaian", kmiPenilaianReadRoles, handlers.GetKmiPenilaian)
	api.Post("/kmi/penilaian", kmiPenilaianWriteRoles, handlers.CreateKmiPenilaian(realtimeHub))
	api.Delete("/kmi/penilaian", kmiPenilaianWriteRoles, handlers.DeleteKmiPenilaian(realtimeHub))

	api.Get("/kmi/categories", kmiAllRoles, handlers.GetKmiCategories)
	api.Post("/kmi/categories", kmiAdminRoles, handlers.CreateKmiCategory(realtimeHub))
	api.Put("/kmi/categories", kmiAdminRoles, handlers.UpdateKmiCategory(realtimeHub))
	api.Delete("/kmi/categories", kmiAdminRoles, handlers.DeleteKmiCategory(realtimeHub))

	api.Get("/kmi/holidays", kmiAllRoles, handlers.GetKmiHolidays)
	api.Post("/kmi/holidays", kmiAdminRoles, handlers.CreateKmiHoliday(realtimeHub))
	api.Delete("/kmi/holidays", kmiAdminRoles, handlers.DeleteKmiHoliday(realtimeHub))

	api.Get("/kmi/mapel", kmiReadRoles, handlers.GetKmiMapel)
	api.Post("/kmi/mapel", kmiAdminRoles, handlers.CreateKmiMapel(realtimeHub))
	api.Put("/kmi/mapel", kmiAdminRoles, handlers.UpdateKmiMapel(realtimeHub))
	api.Delete("/kmi/mapel", kmiAdminRoles, handlers.DeleteKmiMapel(realtimeHub))

	api.Get("/kmi/jadwal", kmiReadRoles, handlers.GetKmiJadwal)
	api.Post("/kmi/jadwal", kmiAdminRoles, handlers.CreateKmiJadwal(realtimeHub))
	api.Put("/kmi/jadwal", kmiAdminRoles, handlers.UpdateKmiJadwal(realtimeHub))
	api.Delete("/kmi/jadwal", kmiAdminRoles, handlers.DeleteKmiJadwal(realtimeHub))

	api.Get("/kmi/jurnal", kmiAbsensiReadRoles, handlers.GetKmiJurnal)
}
