package handlers

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"
	"sync"
	"time"

	"github.com/gofiber/fiber/v2"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"gobackend/internal/database"
	"gobackend/internal/hub"
	"gobackend/internal/models"
	"gobackend/internal/utils"
)

const (
	reminderCategory        = "Pengingat"
	reminderType            = "warning"
	defaultReminderHours    = 24
	reminderScanInterval    = 30 * time.Minute
	reminderInitialDelay    = time.Minute
	reminderMaxMessageNames = 6
)

type ReminderScanResult struct {
	Enabled            bool `json:"enabled"`
	Hours              int  `json:"hours"`
	TotalStaff         int  `json:"totalStaff"`
	ActiveStaff        int  `json:"activeStaff"`
	InactiveStaff      int  `json:"inactiveStaff"`
	UserNotifications  int  `json:"userNotifications"`
	AdminNotifications int  `json:"adminNotifications"`
	DryRun             bool `json:"dryRun"`
}

type staffActivity struct {
	ID           string
	Name         string
	Role         string
	LastActivity time.Time
}

var reminderScanMu sync.Mutex

func reminderSettings(ctx context.Context, q utils.DBQuerier) (bool, int) {
	enabled := true
	hours := defaultReminderHours
	sm := loadSettingsMap(ctx, q)
	if sm == nil {
		return enabled, hours
	}
	if v, ok := sm["notificationReminderEnabled"].(bool); ok {
		enabled = v
	}
	if v, ok := sm["notificationReminderHours"].(float64); ok && v >= 1 && v <= 168 {
		hours = int(v)
	}
	return enabled, hours
}

func reminderLink(role string) string {
	switch role {
	case string(models.RoleGuru):
		return "/guru/input-penilaian"
	case string(models.RolePengasuhan):
		return "/bk/penilaian"
	case string(models.RoleKMI):
		return "/kmi/penilaian"
	default:
		return "/"
	}
}

func loadStaffActivity(ctx context.Context, pool *pgxpool.Pool, cutoff time.Time) ([]staffActivity, error) {
	rows, err := pool.Query(ctx, `
		SELECT
			u.id,
			u.name,
			u.role,
			GREATEST(
				COALESCE((SELECT MAX(a.created_at) FROM absensi a WHERE a.guru_id = u.id OR a.guru_id = 'guru-' || u.id OR LOWER(a.guru_name) = LOWER(u.name)), 'epoch'::timestamptz),
				COALESCE((SELECT MAX(p.created_at) FROM penilaian p WHERE p.guru_id = u.id OR p.guru_id = 'guru-' || u.id OR LOWER(p.guru_name) = LOWER(u.name)), 'epoch'::timestamptz),
				COALESCE((SELECT MAX(ka.updated_at) FROM kmi_absensi ka WHERE ka.petugas_id = u.id OR LOWER(ka.petugas_name) = LOWER(u.name)), 'epoch'::timestamptz),
				COALESCE((SELECT MAX(kp.created_at) FROM kmi_penilaian kp WHERE kp.petugas_id = u.id OR LOWER(kp.petugas_name) = LOWER(u.name)), 'epoch'::timestamptz),
				COALESCE((SELECT MAX(kr.created_at) FROM keaktifan_records kr WHERE kr.pembina_id = u.id OR LOWER(kr.pembina_name) = LOWER(u.name)), 'epoch'::timestamptz),
				COALESCE((SELECT MAX(tf.created_at) FROM tahfidz_records tf WHERE tf.ustadz_id = u.id OR LOWER(tf.ustadz_name) = LOWER(u.name)), 'epoch'::timestamptz),
				COALESCE((SELECT MAX(cm.created_at) FROM catatan_musyrif cm WHERE cm.musyrif_id = u.id OR LOWER(cm.musyrif_name) = LOWER(u.name)), 'epoch'::timestamptz),
				COALESCE((SELECT MAX(ks.created_at) FROM kesehatan_records ks WHERE LOWER(ks.petugas_nama) = LOWER(u.name)), 'epoch'::timestamptz)
			) AS last_activity
		FROM users u
		WHERE u.role IN ($1, $2, $3)
			AND u.is_active = true
			AND (u.created_at IS NULL OR u.created_at <= $4)
		ORDER BY u.name ASC
	`, pgx.QueryExecModeExec, string(models.RoleGuru), string(models.RolePengasuhan), string(models.RoleKMI), cutoff)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	list := make([]staffActivity, 0)
	for rows.Next() {
		var item staffActivity
		if err := rows.Scan(&item.ID, &item.Name, &item.Role, &item.LastActivity); err == nil {
			list = append(list, item)
		}
	}
	return list, rows.Err()
}

func recentReminderExists(ctx context.Context, pool *pgxpool.Pool, title, targetRole, targetUserID string, cutoff time.Time) bool {
	var exists bool
	err := pool.QueryRow(ctx, `
		SELECT EXISTS(
			SELECT 1 FROM notifications
			WHERE category = $1
				AND title = $2
				AND COALESCE(target_role, 'ALL') = $3
				AND COALESCE(target_user_id, '') = $4
				AND created_at >= $5
		)
	`, pgx.QueryExecModeExec, reminderCategory, title, targetRole, targetUserID, cutoff).Scan(&exists)
	return err == nil && exists
}

func insertReminder(ctx context.Context, pool *pgxpool.Pool, h *hub.Hub, notification models.MizanNotification, dryRun bool) (bool, error) {
	if dryRun {
		return false, nil
	}
	_, err := pool.Exec(ctx, `
		INSERT INTO notifications (id, title, message, time, category, type, link, is_active, target_role, target_user_id, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, true, $8, $9, NOW(), NOW())
		ON CONFLICT (id) DO NOTHING
	`, pgx.QueryExecModeExec, notification.ID, notification.Title, notification.Message, notification.Time, notification.Category, notification.Type, notification.Link, notification.TargetRole, notification.TargetUserID)
	if err != nil {
		return false, err
	}

	memNotifsLock.Lock()
	memNotifs = append([]models.MizanNotification{notification}, memNotifs...)
	memNotifsLock.Unlock()

	if h != nil {
		eventBytes, _ := json.Marshal(fiber.Map{
			"channel":   "notifications",
			"action":    "created",
			"data":      notification,
			"timestamp": time.Now().Format(time.RFC3339),
		})
		h.BroadcastMessage(eventBytes)
	}
	return true, nil
}

func RunActivityReminderScan(ctx context.Context, pool *pgxpool.Pool, h *hub.Hub, dryRun bool) (ReminderScanResult, error) {
	reminderScanMu.Lock()
	defer reminderScanMu.Unlock()

	result := ReminderScanResult{DryRun: dryRun}
	enabled, hours := reminderSettings(ctx, pool)
	result.Enabled = enabled
	result.Hours = hours
	if !enabled {
		return result, nil
	}

	now := time.Now()
	cutoff := now.Add(-time.Duration(hours) * time.Hour)
	staff, err := loadStaffActivity(ctx, pool, cutoff)
	if err != nil {
		return result, err
	}
	result.TotalStaff = len(staff)

	title := fmt.Sprintf("Pengingat Aktivitas %d Jam", hours)
	inactiveNames := make([]string, 0)
	sequence := 0
	for _, item := range staff {
		if !item.LastActivity.IsZero() && item.LastActivity.After(cutoff) {
			result.ActiveStaff++
			continue
		}
		result.InactiveStaff++
		if len(inactiveNames) < reminderMaxMessageNames {
			inactiveNames = append(inactiveNames, item.Name)
		}

		if recentReminderExists(ctx, pool, title, item.Role, item.ID, cutoff) {
			continue
		}
		sequence++
		notification := models.MizanNotification{
			ID:           fmt.Sprintf("rem-%d-%d", now.UnixNano(), sequence),
			Title:        title,
			Message:      fmt.Sprintf("Assalamu'alaikum %s, belum ada laporan atau aktivitas tercatat dalam %d jam terakhir. Mohon segera mengisi laporan atau penilaian di Mizan.", item.Name, hours),
			Time:         "Baru saja",
			Category:     reminderCategory,
			Type:         reminderType,
			Link:         reminderLink(item.Role),
			IsActive:     true,
			TargetRole:   item.Role,
			TargetUserID: item.ID,
			CreatedAt:    utils.NowWIB().Format("2006-01-02 15:04:05"),
			UpdatedAt:    utils.NowWIB().Format("2006-01-02 15:04:05"),
		}
		created, insertErr := insertReminder(ctx, pool, h, notification, dryRun)
		if insertErr != nil {
			return result, insertErr
		}
		if dryRun || created {
			result.UserNotifications++
		}
	}

	if result.InactiveStaff > 0 && result.TotalStaff > 0 {
		adminTitle := "Belum Ada Laporan Aktivitas"
		if !recentReminderExists(ctx, pool, adminTitle, string(models.RoleSuperAdmin), "", cutoff) {
			sequence++
			var message string
			if result.InactiveStaff == result.TotalStaff {
				message = fmt.Sprintf(
					"Belum ada laporan atau aktivitas dari %d staff dalam %d jam terakhir. Mohon cek dan tindak lanjuti melalui menu Keaktifan Pembina.",
					result.TotalStaff, hours,
				)
			} else {
				sample := strings.Join(inactiveNames, ", ")
				if result.InactiveStaff > len(inactiveNames) {
					sample += ", dll"
				}
				message = fmt.Sprintf(
					"%d dari %d staff belum mengisi laporan atau aktivitas dalam %d jam terakhir. Staff: %s. Buka Keaktifan Pembina untuk detail.",
					result.InactiveStaff, result.TotalStaff, hours, sample,
				)
			}
			notification := models.MizanNotification{
				ID:         fmt.Sprintf("rem-%d-%d", now.UnixNano(), sequence),
				Title:      adminTitle,
				Message:    message,
				Time:       "Baru saja",
				Category:   reminderCategory,
				Type:       reminderType,
				Link:       "/admin/keaktifan-guru",
				IsActive:   true,
				TargetRole: string(models.RoleSuperAdmin),
				CreatedAt:  utils.NowWIB().Format("2006-01-02 15:04:05"),
				UpdatedAt:  utils.NowWIB().Format("2006-01-02 15:04:05"),
			}
			created, insertErr := insertReminder(ctx, pool, h, notification, dryRun)
			if insertErr != nil {
				return result, insertErr
			}
			if dryRun || created {
				result.AdminNotifications++
			}
		}
	}

	return result, nil
}

func RunNotificationReminders(h *hub.Hub) fiber.Handler {
	return func(c *fiber.Ctx) error {
		pool := database.GetPool()
		if pool == nil {
			return utils.SendError(c, fiber.StatusServiceUnavailable, "Database belum terhubung")
		}
		ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
		defer cancel()
		dryRun := c.Query("dryRun") == "1"
		result, err := RunActivityReminderScan(ctx, pool, h, dryRun)
		if err != nil {
			return utils.SendError(c, fiber.StatusInternalServerError, err.Error())
		}
		message := "Pemindaian pengingat selesai"
		if dryRun {
			message = "Simulasi pemindaian pengingat selesai"
		}
		return utils.SendSuccess(c, result, message)
	}
}

func StartNotificationReminderScheduler(h *hub.Hub) {
	go func() {
		timer := time.NewTimer(reminderInitialDelay)
		defer timer.Stop()
		for {
			<-timer.C
			pool := database.GetPool()
			if pool != nil {
				ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
				_, _ = RunActivityReminderScan(ctx, pool, h, false)
				cancel()
			}
			timer.Reset(reminderScanInterval)
		}
	}()
}
