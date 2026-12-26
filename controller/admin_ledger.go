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
	OwnerCalls    int64   `json:"owner_calls"`
	UserRevenue   float64 `json:"user_revenue_usd"`
	UserCost      float64 `json:"user_cost_usd"`
	TestCost      float64 `json:"test_cost_usd"`
	OwnerCost     float64 `json:"owner_cost_usd"`
	OpCost        float64 `json:"op_cost_usd"`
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
	OwnerCalls    int64    `json:"owner_calls"`
	PromptTokens  int64    `json:"prompt_tokens"`
	OutputTokens  int64    `json:"completion_tokens"`
	CacheTokens   int64    `json:"cache_tokens"`
	UserRevenue   float64  `json:"user_revenue_usd"`
	UserCost      float64  `json:"user_cost_usd"`
	TestCost      float64  `json:"test_cost_usd"`
	OwnerCost     float64  `json:"owner_cost_usd"`
	OpCost        float64  `json:"op_cost_usd"`
	EstCost       float64  `json:"est_cost_usd"`
	ActualCost    *float64 `json:"actual_cost_usd"`
	CostEff       float64  `json:"cost_eff_usd"`
	ReconcileDiff *float64 `json:"reconcile_diff_usd"`
	NetProfit     float64  `json:"net_profit_usd"`
	ReconciledAt  string   `json:"reconciled_at"`
}

type LedgerPeriodStats struct {
	TotalDays             int     `json:"total_days"`
	TotalUserRevenue      float64 `json:"total_user_revenue_usd"`
	TotalOpCost           float64 `json:"total_op_cost_usd"`
	TotalSmokeCost        float64 `json:"total_smoke_cost_usd"`
	TotalOwnerCost        float64 `json:"total_owner_cost_usd"`
	TotalNetProfit        float64 `json:"total_net_profit_usd"`
	AvgDailyRevenue       float64 `json:"avg_daily_revenue_usd"`
	AvgDailyOpCost        float64 `json:"avg_daily_op_cost_usd"`
	AvgDailyProfit        float64 `json:"avg_daily_profit_usd"`
	Recent7Days           int     `json:"recent7_days"`
	Recent7NetProfit      float64 `json:"recent7_net_profit_usd"`
	Recent7AvgDailyProfit float64 `json:"recent7_avg_daily_profit_usd"`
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

func calcChannelOpCost(userCalls, testCalls int64, userCost, testCost, ownerCost float64, actual sql.NullFloat64) float64 {
	if actual.Valid {
		if userCalls+testCalls == 0 {
			return 0.0
		}
		return max(0.0, actual.Float64-ownerCost)
	}
	return userCost + testCost
}

func loadLedgerSummaryData(db *sql.DB, selectedDay string, limitDays int) (map[string]any, error) {
	if limitDays <= 0 || limitDays > 90 {
		limitDays = 14
	}

	allRows, err := db.Query(`
		SELECT day, channel_id, group_name,
		       COALESCE(calls, 0),
		       COALESCE(user_calls, 0),
		       COALESCE(test_calls, 0),
		       COALESCE(owner_calls, 0),
		       COALESCE(prompt_tokens, 0),
		       COALESCE(completion_tokens, 0),
		       COALESCE(cache_tokens, 0),
		       COALESCE(user_revenue_usd, 0),
		       COALESCE(user_cost_usd, 0),
		       COALESCE(test_cost_usd, 0),
		       COALESCE(owner_cost_usd, 0),
		       COALESCE(est_cost_usd, 0),
		       actual_cost_usd,
		       reconcile_diff_usd,
		       COALESCE(reconciled_at, '')
		FROM daily_ledger
		ORDER BY day DESC, user_revenue_usd DESC, est_cost_usd DESC`)
	if err != nil {
		return nil, err
	}
	defer allRows.Close()

	allDays := make([]LedgerDaySummary, 0)
	dayIdx := make(map[string]int)
	channelsByDay := make(map[string][]LedgerChannelRow)

	for allRows.Next() {
		var r LedgerChannelRow
		var act, diff sql.NullFloat64
		if err := allRows.Scan(
			&r.Day,
			&r.ChannelID,
			&r.GroupName,
			&r.Calls,
			&r.UserCalls,
			&r.TestCalls,
			&r.OwnerCalls,
			&r.PromptTokens,
			&r.OutputTokens,
			&r.CacheTokens,
			&r.UserRevenue,
			&r.UserCost,
			&r.TestCost,
			&r.OwnerCost,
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
		r.OpCost = calcChannelOpCost(r.UserCalls, r.TestCalls, r.UserCost, r.TestCost, r.OwnerCost, act)
		r.NetProfit = r.UserRevenue - r.OpCost

		channelsByDay[r.Day] = append(channelsByDay[r.Day], r)

		idx, exists := dayIdx[r.Day]
		if !exists {
			idx = len(allDays)
			dayIdx[r.Day] = idx
			allDays = append(allDays, LedgerDaySummary{Day: r.Day})
		}
		d := &allDays[idx]
		d.Calls += r.Calls
		d.UserCalls += r.UserCalls
		d.TestCalls += r.TestCalls
		d.OwnerCalls += r.OwnerCalls
		d.UserRevenue += r.UserRevenue
		d.UserCost += r.UserCost
		d.TestCost += r.TestCost
		d.OwnerCost += r.OwnerCost
		d.OpCost += r.OpCost
		d.EstCost += r.EstCost
		d.CostEff += r.CostEff
		if act.Valid {
			d.ActualCost += act.Float64
			d.HasActual = true
		}
	}
	if err := allRows.Err(); err != nil {
		return nil, err
	}

	var periodStats LedgerPeriodStats
	periodStats.TotalDays = len(allDays)
	for i := range allDays {
		d := &allDays[i]
		d.ReconcileDiff = d.CostEff - d.EstCost
		d.NetProfit = d.UserRevenue - d.OpCost

		periodStats.TotalUserRevenue += d.UserRevenue
		periodStats.TotalOpCost += d.OpCost
		periodStats.TotalSmokeCost += d.TestCost
		periodStats.TotalOwnerCost += d.OwnerCost
		periodStats.TotalNetProfit += d.NetProfit
		if i < 7 {
			periodStats.Recent7Days++
			periodStats.Recent7NetProfit += d.NetProfit
		}
	}
	if periodStats.TotalDays > 0 {
		n := float64(periodStats.TotalDays)
		periodStats.AvgDailyRevenue = periodStats.TotalUserRevenue / n
		periodStats.AvgDailyOpCost = periodStats.TotalOpCost / n
		periodStats.AvgDailyProfit = periodStats.TotalNetProfit / n
	}
	if periodStats.Recent7Days > 0 {
		periodStats.Recent7AvgDailyProfit = periodStats.Recent7NetProfit / float64(periodStats.Recent7Days)
	}

	if selectedDay == "" {
		if len(allDays) > 0 {
			selectedDay = allDays[0].Day
		} else {
			selectedDay = time.Now().Format("2006-01-02")
		}
	}

	days := allDays
	if len(days) > limitDays {
		days = days[:limitDays]
	}

	channels := channelsByDay[selectedDay]
	if channels == nil {
		channels = make([]LedgerChannelRow, 0)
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
		"period_stats": periodStats,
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
					"period_stats": LedgerPeriodStats{},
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
