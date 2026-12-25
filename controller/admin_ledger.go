package controller

import (
	"context"
	"database/sql"
	"errors"
	"math"
	"net/http"
	"os"
	"os/exec"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	_ "github.com/glebarez/go-sqlite"

	"github.com/QuantumNous/new-api/common"
)

const (
	defaultLedgerDBPath     = "/var/lib/relay-station/ledger.db"
	defaultLedgerScriptPath = "/usr/local/sbin/relay-station-ledger.py"
)

type LedgerDaySummary struct {
	Day           string  `json:"day"`
	Calls         int64   `json:"calls"`
	UserCalls     int64   `json:"user_calls"`
	TestCalls     int64   `json:"test_calls"`
	UserRevenue   float64 `json:"user_revenue_usd"`
	UserCost      float64 `json:"user_cost_usd"`
	TestCost      float64 `json:"test_cost_usd"`
	EstCost       float64 `json:"est_cost_usd"`
	ActualCost    float64 `json:"actual_cost_usd"`
	CostEff       float64 `json:"cost_eff_usd"`
	NetProfit     float64 `json:"net_profit_usd"`
	ReconcileDiff float64 `json:"reconcile_diff_usd"`
	HasActual     bool    `json:"has_actual"`
}

type LedgerChannelRow struct {
	Day           string   `json:"day"`
	ChannelID     int64    `json:"channel_id"`
	GroupName     string   `json:"group_name"`
	Calls         int64    `json:"calls"`
	UserCalls     int64    `json:"user_calls"`
	TestCalls     int64    `json:"test_calls"`
	PromptTokens  int64    `json:"prompt_tokens"`
	OutputTokens  int64    `json:"completion_tokens"`
	CacheTokens   int64    `json:"cache_tokens"`
	UserRevenue   float64  `json:"user_revenue_usd"`
	UserCost      float64  `json:"user_cost_usd"`
	TestCost      float64  `json:"test_cost_usd"`
	EstCost       float64  `json:"est_cost_usd"`
	ActualCost    *float64 `json:"actual_cost_usd"`
	CostEff       float64  `json:"cost_eff_usd"`
	ReconcileDiff *float64 `json:"reconcile_diff_usd"`
	NetProfit     float64  `json:"net_profit_usd"`
	ReconciledAt  string   `json:"reconciled_at"`
}

type LedgerCostRule struct {
	ChannelID int64   `json:"channel_id"`
	ModelName string  `json:"model_name"`
	CostMode  string  `json:"cost_mode"`
	CostValue float64 `json:"cost_value"`
	Note      string  `json:"note"`
	UpdatedAt string  `json:"updated_at"`
}

type LedgerRuleUpdateRequest struct {
	ChannelID int64   `json:"channel_id"`
	ModelName string  `json:"model_name"`
	CostMode  string  `json:"cost_mode"`
	CostValue float64 `json:"cost_value"`
	Note      string  `json:"note"`
}

func ledgerDBPath() string {
	if p := strings.TrimSpace(os.Getenv("YUNYI_LEDGER_DB")); p != "" {
		return p
	}
	return defaultLedgerDBPath
}

func openLedgerDB() (*sql.DB, error) {
	path := ledgerDBPath()
	if _, err := os.Stat(path); err != nil {
		return nil, err
	}
	dsn := "file:" + path + "?_pragma=busy_timeout(5000)"
	return sql.Open("sqlite", dsn)
}

func loadLedgerSummaryData(db *sql.DB, selectedDay string, limitDays int) (map[string]any, error) {
	if limitDays <= 0 || limitDays > 90 {
		limitDays = 14
	}
	dayRows, err := db.Query(`
		SELECT day,
		       COALESCE(SUM(calls), 0),
		       COALESCE(SUM(user_calls), 0),
		       COALESCE(SUM(test_calls), 0),
		       COALESCE(SUM(user_revenue_usd), 0),
		       COALESCE(SUM(user_cost_usd), 0),
		       COALESCE(SUM(test_cost_usd), 0),
		       COALESCE(SUM(est_cost_usd), 0),
		       COALESCE(SUM(COALESCE(actual_cost_usd, est_cost_usd)), 0),
		       COALESCE(SUM(COALESCE(actual_cost_usd, 0)), 0),
		       COALESCE(SUM(CASE WHEN actual_cost_usd IS NOT NULL THEN 1 ELSE 0 END), 0)
		FROM daily_ledger
		GROUP BY day
		ORDER BY day DESC
		LIMIT ?`, limitDays)
	if err != nil {
		return nil, err
	}
	defer dayRows.Close()

	days := make([]LedgerDaySummary, 0, limitDays)
	for dayRows.Next() {
		var d LedgerDaySummary
		var actualOnly float64
		var actualCount int64
		if err := dayRows.Scan(
			&d.Day,
			&d.Calls,
			&d.UserCalls,
			&d.TestCalls,
			&d.UserRevenue,
			&d.UserCost,
			&d.TestCost,
			&d.EstCost,
			&d.CostEff,
			&actualOnly,
			&actualCount,
		); err != nil {
			return nil, err
		}
		d.HasActual = actualCount > 0
		if d.HasActual {
			d.ActualCost = actualOnly
		}
		d.ReconcileDiff = d.CostEff - d.EstCost
		d.NetProfit = d.UserRevenue - d.CostEff
		days = append(days, d)
	}
	if err := dayRows.Err(); err != nil {
		return nil, err
	}

	if selectedDay == "" {
		if len(days) > 0 {
			selectedDay = days[0].Day
		} else {
			selectedDay = time.Now().Format("2006-01-02")
		}
	}

	chRows, err := db.Query(`
		SELECT day, channel_id, group_name, calls, user_calls, test_calls,
		       prompt_tokens, completion_tokens, cache_tokens,
		       user_revenue_usd, user_cost_usd, test_cost_usd, est_cost_usd,
		       actual_cost_usd, reconcile_diff_usd, COALESCE(reconciled_at, '')
		FROM daily_ledger
		WHERE day = ?
		ORDER BY user_revenue_usd DESC, est_cost_usd DESC`, selectedDay)
	if err != nil {
		return nil, err
	}
	defer chRows.Close()

	channels := make([]LedgerChannelRow, 0)
	for chRows.Next() {
		var r LedgerChannelRow
		var act, diff sql.NullFloat64
		if err := chRows.Scan(
			&r.Day,
			&r.ChannelID,
			&r.GroupName,
			&r.Calls,
			&r.UserCalls,
			&r.TestCalls,
			&r.PromptTokens,
			&r.OutputTokens,
			&r.CacheTokens,
			&r.UserRevenue,
			&r.UserCost,
			&r.TestCost,
			&r.EstCost,
			&act,
			&diff,
			&r.ReconciledAt,
		); err != nil {
			return nil, err
		}
		if act.Valid {
			v := act.Float64
			r.ActualCost = &v
			r.CostEff = v
		} else {
			r.CostEff = r.EstCost
		}
		if diff.Valid {
			v := diff.Float64
			r.ReconcileDiff = &v
		}
		r.NetProfit = r.UserRevenue - r.CostEff
		channels = append(channels, r)
	}
	if err := chRows.Err(); err != nil {
		return nil, err
	}

	ruleRows, err := db.Query(`
		SELECT channel_id, model_name, cost_mode, cost_value, COALESCE(note, ''), COALESCE(updated_at, '')
		FROM channel_cost_rules
		ORDER BY channel_id ASC, model_name ASC`)
	if err != nil {
		return nil, err
	}
	defer ruleRows.Close()

	rules := make([]LedgerCostRule, 0)
	for ruleRows.Next() {
		var rule LedgerCostRule
		if err := ruleRows.Scan(
			&rule.ChannelID,
			&rule.ModelName,
			&rule.CostMode,
			&rule.CostValue,
			&rule.Note,
			&rule.UpdatedAt,
		); err != nil {
			return nil, err
		}
		rules = append(rules, rule)
	}
	if err := ruleRows.Err(); err != nil {
		return nil, err
	}

	return map[string]any{
		"available":    true,
		"selected_day": selectedDay,
		"days":         days,
		"channels":     channels,
		"rules":        rules,
	}, nil
}

func GetAdminLedgerSummary(c *gin.Context) {
	selectedDay := strings.TrimSpace(c.Query("day"))
	limitDays, _ := strconv.Atoi(strings.TrimSpace(c.DefaultQuery("days", "14")))

	db, err := openLedgerDB()
	if err != nil {
		if errors.Is(err, os.ErrNotExist) {
			c.JSON(http.StatusOK, gin.H{
				"success": true,
				"data": map[string]any{
					"available":    false,
					"selected_day": selectedDay,
					"days":         []LedgerDaySummary{},
					"channels":     []LedgerChannelRow{},
					"rules":        []LedgerCostRule{},
				},
			})
			return
		}
		common.ApiError(c, err)
		return
	}
	defer db.Close()

	data, err := loadLedgerSummaryData(db, selectedDay, limitDays)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    data,
	})
}

func UpdateAdminLedgerRule(c *gin.Context) {
	var req LedgerRuleUpdateRequest
	if err := common.DecodeJson(c.Request.Body, &req); err != nil {
		common.ApiError(c, err)
		return
	}
	req.ModelName = strings.TrimSpace(req.ModelName)
	if req.ModelName == "" {
		req.ModelName = "*"
	}
	req.CostMode = strings.TrimSpace(req.CostMode)
	if req.ChannelID <= 0 {
		common.ApiError(c, errors.New("channel_id must be positive"))
		return
	}
	if req.CostMode != "ratio" && req.CostMode != "per_call" {
		common.ApiError(c, errors.New("cost_mode must be ratio or per_call"))
		return
	}
	if math.IsNaN(req.CostValue) || math.IsInf(req.CostValue, 0) || req.CostValue < 0 {
		common.ApiError(c, errors.New("cost_value must be a non-negative number"))
		return
	}

	db, err := openLedgerDB()
	if err != nil {
		common.ApiError(c, err)
		return
	}
	defer db.Close()

	nowStr := time.Now().Format("2006-01-02 15:04:05")
	_, err = db.Exec(`
		INSERT INTO channel_cost_rules (channel_id, model_name, cost_mode, cost_value, note, updated_at)
		VALUES (?, ?, ?, ?, ?, ?)
		ON CONFLICT(channel_id, model_name) DO UPDATE SET
			cost_mode = excluded.cost_mode,
			cost_value = excluded.cost_value,
			note = excluded.note,
			updated_at = excluded.updated_at`,
		req.ChannelID, req.ModelName, req.CostMode, req.CostValue, strings.TrimSpace(req.Note), nowStr,
	)
	if err != nil {
		common.ApiError(c, err)
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "ok",
	})
}

func ReconcileAdminLedger(c *gin.Context) {
	selectedDay := strings.TrimSpace(c.Query("day"))
	if _, err := os.Stat(defaultLedgerScriptPath); err == nil {
		ctx, cancel := context.WithTimeout(c.Request.Context(), 45*time.Second)
		defer cancel()
		if out, err := exec.CommandContext(ctx, defaultLedgerScriptPath, "sync").CombinedOutput(); err != nil {
			common.SysError("ledger sync failed: " + err.Error() + " | " + strings.TrimSpace(string(out)))
			common.ApiError(c, errors.New("ledger sync failed"))
			return
		}
		if out, err := exec.CommandContext(ctx, defaultLedgerScriptPath, "reconcile").CombinedOutput(); err != nil {
			common.SysError("ledger reconcile failed: " + err.Error() + " | " + strings.TrimSpace(string(out)))
			common.ApiError(c, errors.New("ledger reconcile failed"))
			return
		}
	}

	db, err := openLedgerDB()
	if err != nil {
		common.ApiError(c, err)
		return
	}
	defer db.Close()

	data, err := loadLedgerSummaryData(db, selectedDay, 14)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    data,
	})
}
