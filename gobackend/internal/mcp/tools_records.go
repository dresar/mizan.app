package mcp

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/modelcontextprotocol/go-sdk/mcp"

	"gobackend/internal/database"
	"gobackend/internal/models"
	"gobackend/internal/utils"
)

func (th *ToolHandlers) HandleListAbsensi(ctx context.Context, req *mcp.CallToolRequest, in ListAbsensiInput) (*mcp.CallToolResult, []models.AbsensiRecord, error) {
	pool := database.GetPool()
	if pool == nil {
		return nil, nil, fmt.Errorf("database belum terhubung")
	}

	limit := in.Limit
	if limit <= 0 || limit > 500 {
		limit = 50
	}

	var conditions []string
	var args []any
	argIndex := 1

	if in.Date != "" {
		conditions = append(conditions, fmt.Sprintf("date = $%d", argIndex))
		args = append(args, in.Date)
		argIndex++
	}

	if in.Class != "" {
		conditions = append(conditions, fmt.Sprintf("LOWER(santri_class) = LOWER($%d)", argIndex))
		args = append(args, in.Class)
		argIndex++
	}

	if in.WaktuSholat != "" {
		conditions = append(conditions, fmt.Sprintf("LOWER(waktu_sholat) = LOWER($%d)", argIndex))
		args = append(args, in.WaktuSholat)
		argIndex++
	}

	whereClause := ""
	if len(conditions) > 0 {
		whereClause = "WHERE " + strings.Join(conditions, " AND ")
	}

	query := fmt.Sprintf(`
		SELECT 
			id, santri_id, santri_name, santri_class, gender, guru_id,
			guru_name, COALESCE(waktu_sholat, 'Subuh'), date, status, score_impact,
			notes, to_char(created_at AT TIME ZONE 'Asia/Jakarta', 'HH24:MI WIB')
		FROM absensi
		%s
		ORDER BY created_at DESC
		LIMIT $%d
	`, whereClause, argIndex)
	args = append(args, limit)

	rows, err := pool.Query(ctx, query, args...)
	if err != nil {
		return nil, nil, err
	}
	defer rows.Close()

	var list []models.AbsensiRecord
	for rows.Next() {
		var a models.AbsensiRecord
		if err := rows.Scan(
			&a.ID, &a.SantriID, &a.SantriName, &a.SantriClass, &a.Gender,
			&a.GuruID, &a.GuruName, &a.WaktuSholat, &a.Date, &a.Status,
			&a.ScoreImpact, &a.Notes, &a.CreatedAt,
		); err == nil {
			list = append(list, a)
		}
	}

	return nil, list, nil
}

func (th *ToolHandlers) HandleRecordAbsensi(ctx context.Context, req *mcp.CallToolRequest, in RecordAbsensiInput) (*mcp.CallToolResult, map[string]any, error) {
	pool := database.GetPool()
	if pool == nil {
		return nil, nil, fmt.Errorf("database belum terhubung")
	}

	tx, err := pool.Begin(ctx)
	if err != nil {
		return nil, nil, fmt.Errorf("gagal memulai transaksi: %w", err)
	}
	defer tx.Rollback(ctx)

	var santriName, santriClass, santriGender string
	var curScore float64
	err = tx.QueryRow(ctx, `
		SELECT name, class, gender, current_score FROM santri WHERE id = $1 FOR UPDATE
	`, in.SantriID).Scan(&santriName, &santriClass, &santriGender, &curScore)
	if err != nil {
		return nil, nil, fmt.Errorf("santri ID %s tidak ditemukan", in.SantriID)
	}

	guruName := strings.TrimSpace(in.GuruName)
	if guruName == "" {
		guruName = "MCP-Agent"
	}
	waktu := strings.TrimSpace(in.WaktuSholat)
	if waktu == "" {
		waktu = "Subuh"
	}
	tgl := strings.TrimSpace(in.Date)
	if tgl == "" {
		tgl = utils.FormatWIBDate(utils.NowWIB())
	}

	sm := utils.LoadGeneralSettings(ctx, tx)
	scoreImpact := utils.AbsensiScoreFromSettings(sm, in.Status)
	maxScore := utils.MaxScoreFromSettings(sm)
	newHadir, newAlpa := utils.AbsensiStatusFlags(in.Status)

	var existingID, existingStatus string
	var existingImpact float64
	errExist := tx.QueryRow(ctx, `
		SELECT id, status, COALESCE(score_impact, 0)
		FROM absensi
		WHERE santri_id = $1 AND date = $2 AND waktu_sholat = $3
		ORDER BY created_at DESC LIMIT 1 FOR UPDATE
	`, in.SantriID, tgl, waktu).Scan(&existingID, &existingStatus, &existingImpact)

	recordID := existingID
	scoreDelta := scoreImpact
	hadirDelta, alpaDelta := newHadir, newAlpa

	if errExist == nil && existingID != "" {
		oldHadir, oldAlpa := utils.AbsensiStatusFlags(existingStatus)
		scoreDelta = scoreImpact - existingImpact
		hadirDelta = newHadir - oldHadir
		alpaDelta = newAlpa - oldAlpa
		_, err = tx.Exec(ctx, `
			UPDATE absensi SET
				guru_id = $1, guru_name = $2, status = $3, score_impact = $4, notes = $5
			WHERE id = $6
		`, "mcp-agent", guruName, in.Status, scoreImpact, in.Notes, existingID)
	} else {
		recordID = fmt.Sprintf("abs-%s-%d", in.SantriID, time.Now().UnixNano())
		_, err = tx.Exec(ctx, `
			INSERT INTO absensi (
				id, santri_id, santri_name, santri_class, gender,
				guru_id, guru_name, waktu_sholat, date, status,
				score_impact, notes, created_at
			) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, NOW())
		`, recordID, in.SantriID, santriName, santriClass, santriGender, "mcp-agent", guruName, waktu, tgl, in.Status, scoreImpact, in.Notes)
	}
	if err != nil {
		return nil, nil, fmt.Errorf("gagal menyimpan absensi: %w", err)
	}

	newScore := utils.ClampScore(curScore+scoreDelta, maxScore)
	if _, err := tx.Exec(ctx, `
		UPDATE santri SET
			current_score = $1,
			total_hadir = GREATEST(0, COALESCE(total_hadir, 0) + $2),
			total_alpa = GREATEST(0, COALESCE(total_alpa, 0) + $3)
		WHERE id = $4
	`, newScore, hadirDelta, alpaDelta, in.SantriID); err != nil {
		return nil, nil, fmt.Errorf("gagal memperbarui skor santri: %w", err)
	}

	utils.SyncGuruMonitoring(ctx, tx, "mcp-agent", guruName)

	if err := tx.Commit(ctx); err != nil {
		return nil, nil, fmt.Errorf("gagal commit absensi: %w", err)
	}

	if th.hub != nil {
		event := map[string]any{
			"channel": "absensi:sholat",
			"action":  "created",
			"data": map[string]any{
				"id":          recordID,
				"santriId":    in.SantriID,
				"santriName":  santriName,
				"waktuSholat": waktu,
				"status":      in.Status,
			},
			"timestamp": time.Now().Format(time.RFC3339),
		}
		bytes, _ := json.Marshal(event)
		th.hub.BroadcastMessage(bytes)
	}

	return nil, map[string]any{
		"success":     true,
		"recordId":    recordID,
		"santri":      santriName,
		"sholat":      waktu,
		"status":      in.Status,
		"scoreImpact": scoreImpact,
	}, nil
}

func (th *ToolHandlers) HandleListPenilaian(ctx context.Context, req *mcp.CallToolRequest, in ListPenilaianInput) (*mcp.CallToolResult, []models.PenilaianRecord, error) {
	pool := database.GetPool()
	if pool == nil {
		return nil, nil, fmt.Errorf("database belum terhubung")
	}

	limit := in.Limit
	if limit <= 0 || limit > 500 {
		limit = 50
	}

	var conditions []string
	var args []any
	argIndex := 1

	if in.SantriID != "" {
		conditions = append(conditions, fmt.Sprintf("p.santri_id = $%d", argIndex))
		args = append(args, in.SantriID)
		argIndex++
	}

	if in.Type != "" {
		conditions = append(conditions, fmt.Sprintf("UPPER(p.type) = UPPER($%d)", argIndex))
		args = append(args, in.Type)
		argIndex++
	}

	if in.CategoryName != "" {
		conditions = append(conditions, fmt.Sprintf("LOWER(p.category) = LOWER($%d)", argIndex))
		args = append(args, in.CategoryName)
		argIndex++
	}

	whereClause := ""
	if len(conditions) > 0 {
		whereClause = "WHERE " + strings.Join(conditions, " AND ")
	}

	query := fmt.Sprintf(`
		SELECT 
			p.id, p.santri_id, p.santri_name, p.santri_class, COALESCE(s.gender, ''),
			p.guru_id, p.guru_name, p.type, COALESCE(p.category, ''), p.unsur_name,
			p.indicator_text, p.tingkat, p.score, p.notes,
			to_char(p.created_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD HH24:MI:SS'), p.date_key
		FROM penilaian p
		LEFT JOIN santri s ON s.id = p.santri_id
		%s
		ORDER BY p.created_at DESC
		LIMIT $%d
	`, whereClause, argIndex)
	args = append(args, limit)

	rows, err := pool.Query(ctx, query, args...)
	if err != nil {
		return nil, nil, err
	}
	defer rows.Close()

	var list []models.PenilaianRecord
	for rows.Next() {
		var p models.PenilaianRecord
		if err := rows.Scan(
			&p.ID, &p.SantriID, &p.SantriName, &p.SantriClass, &p.Gender,
			&p.GuruID, &p.GuruName, &p.Type, &p.CategoryName, &p.UnsurName,
			&p.IndicatorText, &p.Tingkat, &p.Score, &p.Notes, &p.CreatedAt, &p.DateKey,
		); err == nil {
			list = append(list, p)
		}
	}

	return nil, list, nil
}

func (th *ToolHandlers) HandleRecordPenilaian(ctx context.Context, req *mcp.CallToolRequest, in RecordPenilaianInput) (*mcp.CallToolResult, map[string]any, error) {
	pool := database.GetPool()
	if pool == nil {
		return nil, nil, fmt.Errorf("database belum terhubung")
	}

	tx, err := pool.Begin(ctx)
	if err != nil {
		return nil, nil, fmt.Errorf("gagal memulai transaksi: %w", err)
	}
	defer tx.Rollback(ctx)

	var santriName, santriClass, santriGender, santriAsrama string
	var curScore float64
	err = tx.QueryRow(ctx, `
		SELECT name, class, gender, COALESCE(NULLIF(asrama, ''), 'Asrama Kampus Mahato'), current_score
		FROM santri WHERE id = $1 FOR UPDATE
	`, in.SantriID).Scan(&santriName, &santriClass, &santriGender, &santriAsrama, &curScore)
	if err != nil {
		return nil, nil, fmt.Errorf("santri ID %s tidak ditemukan", in.SantriID)
	}

	recordID := fmt.Sprintf("pen-%s-%d", in.SantriID, time.Now().UnixNano())
	guruName := strings.TrimSpace(in.GuruName)
	if guruName == "" {
		guruName = "MCP-Agent"
	}

	dateKey := utils.FormatWIBDate(utils.NowWIB())
	scoreDelta := in.Score
	if strings.ToUpper(in.Type) == "SAYYIAH" && scoreDelta > 0 {
		scoreDelta = -scoreDelta
	}

	maxScore := utils.MaxScoreFromSettings(utils.LoadGeneralSettings(ctx, tx))
	newScore := utils.ClampScore(curScore+scoreDelta, maxScore)

	_, err = tx.Exec(ctx, `
		INSERT INTO penilaian (
			id, santri_id, santri_name, santri_class, santri_asrama,
			guru_id, guru_name, type, category, unsur_name,
			indicator_text, tingkat, score, notes, created_at, date_key
		) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, NOW(), $15)
	`, recordID, in.SantriID, santriName, santriClass, santriAsrama, "mcp-agent", guruName, strings.ToUpper(in.Type), in.CategoryName, in.UnsurName, in.IndicatorText, "MCP", scoreDelta, in.Notes, dateKey)
	if err != nil {
		return nil, nil, fmt.Errorf("gagal menyimpan penilaian: %w", err)
	}

	if _, err := tx.Exec(ctx, `UPDATE santri SET current_score = $1 WHERE id = $2`, newScore, in.SantriID); err != nil {
		return nil, nil, fmt.Errorf("gagal memperbarui skor santri: %w", err)
	}

	utils.SyncGuruMonitoring(ctx, tx, "mcp-agent", guruName)

	if err := tx.Commit(ctx); err != nil {
		return nil, nil, fmt.Errorf("gagal commit penilaian: %w", err)
	}

	if th.hub != nil {
		event := map[string]any{
			"channel": "penilaian:sikap",
			"action":  "created",
			"data": map[string]any{
				"id":         recordID,
				"santriId":   in.SantriID,
				"santriName": santriName,
				"type":       in.Type,
				"score":      scoreDelta,
				"newScore":   newScore,
			},
			"timestamp": time.Now().Format(time.RFC3339),
		}
		bytes, _ := json.Marshal(event)
		th.hub.BroadcastMessage(bytes)
	}

	return nil, map[string]any{
		"success":  true,
		"recordId": recordID,
		"santri":   santriName,
		"gender":   santriGender,
		"type":     in.Type,
		"score":    scoreDelta,
		"newScore": newScore,
	}, nil
}

func (th *ToolHandlers) HandleListFeedback(ctx context.Context, req *mcp.CallToolRequest, in ListFeedbackInput) (*mcp.CallToolResult, []models.FeedbackRecord, error) {
	pool := database.GetPool()
	if pool == nil {
		return nil, nil, fmt.Errorf("database belum terhubung")
	}

	limit := in.Limit
	if limit <= 0 || limit > 200 {
		limit = 50
	}

	var conditions []string
	var args []any
	argIndex := 1

	if in.Type != "" {
		conditions = append(conditions, fmt.Sprintf("UPPER(type) = UPPER($%d)", argIndex))
		args = append(args, in.Type)
		argIndex++
	}

	if in.Status != "" {
		conditions = append(conditions, fmt.Sprintf("LOWER(status) = LOWER($%d)", argIndex))
		args = append(args, in.Status)
		argIndex++
	}

	whereClause := ""
	if len(conditions) > 0 {
		whereClause = "WHERE " + strings.Join(conditions, " AND ")
	}

	query := fmt.Sprintf(`
		SELECT 
			id, type, category, title, description,
			COALESCE(page_url, ''), COALESCE(user_id, ''),
			COALESCE(user_name, ''), COALESCE(user_role, ''),
			status, COALESCE(admin_notes, ''),
			to_char(created_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD HH24:MI:SS'),
			to_char(updated_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD HH24:MI:SS')
		FROM feedbacks
		%s
		ORDER BY created_at DESC
		LIMIT $%d
	`, whereClause, argIndex)
	args = append(args, limit)

	rows, err := pool.Query(ctx, query, args...)
	if err != nil {
		return nil, nil, err
	}
	defer rows.Close()

	var list []models.FeedbackRecord
	for rows.Next() {
		var f models.FeedbackRecord
		if err := rows.Scan(
			&f.ID, &f.Type, &f.Category, &f.Title, &f.Description,
			&f.PageURL, &f.UserID, &f.UserName, &f.UserRole,
			&f.Status, &f.AdminNotes, &f.CreatedAt, &f.UpdatedAt,
		); err == nil {
			list = append(list, f)
		}
	}

	return nil, list, nil
}

func (th *ToolHandlers) HandleBroadcast(ctx context.Context, req *mcp.CallToolRequest, in BroadcastMessageInput) (*mcp.CallToolResult, map[string]any, error) {
	if th.hub == nil {
		return nil, nil, fmt.Errorf("realtime WebSocket hub tidak aktif")
	}

	event := map[string]any{
		"channel":   in.Channel,
		"action":    in.Action,
		"data":      in.Message,
		"id":        uuid.New().String(),
		"timestamp": time.Now().Format(time.RFC3339),
	}

	bytes, err := json.Marshal(event)
	if err != nil {
		return nil, nil, err
	}

	th.hub.BroadcastMessage(bytes)

	return nil, map[string]any{
		"success": true,
		"channel": in.Channel,
		"action":  in.Action,
		"clients": th.hub.ClientCount(),
	}, nil
}
