package controller

import (
	"bytes"
	"database/sql"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/QuantumNous/new-api/common"
)

func setupTestLedgerDB(t *testing.T) string {
	t.Helper()
	dbPath := filepath.Join(t.TempDir(), "ledger.db")
	db, err := sql.Open("sqlite", dbPath)
	require.NoError(t, err)
	t.Cleanup(func() { _ = db.Close() })

	_, err = db.Exec(`
		CREATE TABLE channel_cost_rules (
			channel_id INTEGER NOT NULL,
			model_name TEXT NOT NULL DEFAULT '*',
			cost_mode  TEXT NOT NULL CHECK (cost_mode IN ('ratio', 'per_call')),
			cost_value REAL NOT NULL,
			note       TEXT NOT NULL DEFAULT '',
			updated_at TEXT NOT NULL,
			PRIMARY KEY (channel_id, model_name)
		);
		CREATE TABLE daily_ledger (
			day                 TEXT NOT NULL,
			channel_id          INTEGER NOT NULL,
			group_name          TEXT NOT NULL,
			calls               INTEGER NOT NULL DEFAULT 0,
			user_calls          INTEGER NOT NULL DEFAULT 0,
			test_calls          INTEGER NOT NULL DEFAULT 0,
			owner_calls         INTEGER NOT NULL DEFAULT 0,
			prompt_tokens       INTEGER NOT NULL DEFAULT 0,
			completion_tokens   INTEGER NOT NULL DEFAULT 0,
			cache_tokens        INTEGER NOT NULL DEFAULT 0,
			revenue_usd         REAL NOT NULL DEFAULT 0,
			user_revenue_usd    REAL NOT NULL DEFAULT 0,
			user_cost_usd       REAL NOT NULL DEFAULT 0,
			test_cost_usd       REAL NOT NULL DEFAULT 0,
			owner_cost_usd      REAL NOT NULL DEFAULT 0,
			est_cost_usd        REAL NOT NULL DEFAULT 0,
			est_profit_usd      REAL NOT NULL DEFAULT 0,
			actual_cost_usd     REAL,
			reconcile_diff_usd  REAL,
			reconciled_at       TEXT,
			updated_at          TEXT NOT NULL,
			PRIMARY KEY (day, channel_id, group_name)
		);
		INSERT INTO channel_cost_rules (channel_id, model_name, cost_mode, cost_value, note, updated_at)
		VALUES (3, '*', 'ratio', 0.15, 'GPT Pro', '2026-12-25 12:00:00');
		INSERT INTO daily_ledger (
			day, channel_id, group_name, calls, user_calls, test_calls, owner_calls,
			prompt_tokens, completion_tokens, cache_tokens,
			revenue_usd, user_revenue_usd, user_cost_usd, test_cost_usd, owner_cost_usd, est_cost_usd, est_profit_usd,
			actual_cost_usd, reconcile_diff_usd, reconciled_at, updated_at
		) VALUES
		-- Day 2026-12-25: ch#3 mixed (actual=1.20, owner=0.30 => op_cost=0.90), ch#13 smoke-only (op_cost=0.60)
		('2026-12-25', 3, 'GPT Pro', 12, 7, 3, 2, 1000, 500, 100, 2.80, 2.00, 0.80, 0.20, 0.30, 1.30, 1.00, 1.20, -0.10, '2026-12-25 23:00:00', '2026-12-25 23:00:00'),
		('2026-12-25', 13, 'Image', 5, 0, 5, 0, 0, 0, 0, 0.70, 0.00, 0.00, 0.60, 0.00, 0.60, -0.60, NULL, NULL, NULL, '2026-12-25 23:00:00'),
		-- Day 2026-12-24: ch#3 100% owner personal use (actual=5.00, user+test=0 => op_cost=0.00)
		('2026-12-24', 3, 'GPT Pro', 20, 0, 0, 20, 5000, 2000, 0, 10.00, 0.00, 0.00, 0.00, 5.00, 5.00, 0.00, 5.00, 0.00, '2026-12-24 23:00:00', '2026-12-24 23:00:00'),
		-- Day 2026-12-24: ch#2 customer only (rev=3.00, op_cost=1.50 => profit=1.50)
		('2026-12-24', 2, 'GPT Plus', 10, 10, 0, 0, 2000, 1000, 500, 3.00, 3.00, 1.50, 0.00, 0.00, 1.50, 1.50, NULL, NULL, NULL, '2026-12-24 23:00:00');
	`)
	require.NoError(t, err)
	return dbPath
}

func TestAdminLedgerSummaryAndRuleUpsert(t *testing.T) {
	gin.SetMode(gin.TestMode)

	// Missing DB returns available:false cleanly
	t.Setenv("YUNYI_LEDGER_DB", filepath.Join(t.TempDir(), "missing.db"))
	r := gin.New()
	r.GET("/api/admin/ledger/summary", GetAdminLedgerSummary)
	r.PUT("/api/admin/ledger/rule", UpdateAdminLedgerRule)

	w := httptest.NewRecorder()
	req := httptest.NewRequest(http.MethodGet, "/api/admin/ledger/summary", nil)
	r.ServeHTTP(w, req)
	require.Equal(t, http.StatusOK, w.Code)
	var missingResp struct {
		Success bool `json:"success"`
		Data    struct {
			Available bool `json:"available"`
		} `json:"data"`
	}
	require.NoError(t, common.Unmarshal(w.Body.Bytes(), &missingResp))
	assert.True(t, missingResp.Success)
	assert.False(t, missingResp.Data.Available)

	// Populated DB: smoke tests counted as cost, owner personal use excluded from operating cost & profit
	dbPath := setupTestLedgerDB(t)
	t.Setenv("YUNYI_LEDGER_DB", dbPath)

	w = httptest.NewRecorder()
	req = httptest.NewRequest(http.MethodGet, "/api/admin/ledger/summary?day=2026-12-25", nil)
	r.ServeHTTP(w, req)
	require.Equal(t, http.StatusOK, w.Code)

	var resp struct {
		Success bool `json:"success"`
		Data    struct {
			Available   bool               `json:"available"`
			SelectedDay string             `json:"selected_day"`
			Days        []LedgerDaySummary `json:"days"`
			Channels    []LedgerChannelRow `json:"channels"`
			Rules       []LedgerCostRule   `json:"rules"`
			PeriodStats LedgerPeriodStats  `json:"period_stats"`
		} `json:"data"`
	}
	require.NoError(t, common.Unmarshal(w.Body.Bytes(), &resp))
	assert.True(t, resp.Success)
	assert.True(t, resp.Data.Available)
	assert.Equal(t, "2026-12-25", resp.Data.SelectedDay)
	require.Len(t, resp.Data.Days, 2)

	// 2026-12-25: rev=2.00, ch#3 op_cost=(1.20-0.30)=0.90, ch#13 op_cost=0.60 => op_cost=1.50, profit=0.50, owner=0.30
	d25 := resp.Data.Days[0]
	assert.Equal(t, "2026-12-25", d25.Day)
	assert.InDelta(t, 2.00, d25.UserRevenue, 1e-6)
	assert.InDelta(t, 0.80, d25.UserCost, 1e-6)
	assert.InDelta(t, 0.80, d25.TestCost, 1e-6)
	assert.InDelta(t, 0.30, d25.OwnerCost, 1e-6)
	assert.Equal(t, int64(2), d25.OwnerCalls)
	assert.InDelta(t, 1.50, d25.OpCost, 1e-6)
	assert.InDelta(t, 0.50, d25.NetProfit, 1e-6)
	assert.True(t, d25.HasActual)

	// 2026-12-24: ch#3 is 100% owner (op_cost=0.00), ch#2 is customer (rev=3.00, op_cost=1.50) => profit=1.50
	d24 := resp.Data.Days[1]
	assert.Equal(t, "2026-12-24", d24.Day)
	assert.InDelta(t, 3.00, d24.UserRevenue, 1e-6)
	assert.InDelta(t, 1.50, d24.OpCost, 1e-6)
	assert.InDelta(t, 5.00, d24.OwnerCost, 1e-6)
	assert.InDelta(t, 1.50, d24.NetProfit, 1e-6)

	// Period stats across 2 days: total_rev=5.00, total_op_cost=3.00, total_profit=2.00, avg_daily_profit=1.00
	ps := resp.Data.PeriodStats
	assert.Equal(t, 2, ps.TotalDays)
	assert.InDelta(t, 5.00, ps.TotalUserRevenue, 1e-6)
	assert.InDelta(t, 3.00, ps.TotalOpCost, 1e-6)
	assert.InDelta(t, 0.80, ps.TotalSmokeCost, 1e-6)
	assert.InDelta(t, 5.30, ps.TotalOwnerCost, 1e-6)
	assert.InDelta(t, 2.00, ps.TotalNetProfit, 1e-6)
	assert.InDelta(t, 1.00, ps.AvgDailyProfit, 1e-6)
	assert.Equal(t, 2, ps.Recent7Days)
	assert.InDelta(t, 1.00, ps.Recent7AvgDailyProfit, 1e-6)

	// Invalid rule rejected
	badBody := []byte(`{"channel_id":0,"model_name":"*","cost_mode":"ratio","cost_value":0.1}`)
	w = httptest.NewRecorder()
	req = httptest.NewRequest(http.MethodPut, "/api/admin/ledger/rule", bytes.NewReader(badBody))
	r.ServeHTTP(w, req)
	var errResp struct {
		Success bool `json:"success"`
	}
	require.NoError(t, common.Unmarshal(w.Body.Bytes(), &errResp))
	assert.False(t, errResp.Success)

	// Valid rule upsert persists
	goodBody := []byte(`{"channel_id":14,"model_name":"gemini-nano-banana-3","cost_mode":"per_call","cost_value":0.2,"note":"Banana 3"}`)
	w = httptest.NewRecorder()
	req = httptest.NewRequest(http.MethodPut, "/api/admin/ledger/rule", bytes.NewReader(goodBody))
	r.ServeHTTP(w, req)
	var okResp struct {
		Success bool `json:"success"`
	}
	require.NoError(t, common.Unmarshal(w.Body.Bytes(), &okResp))
	assert.True(t, okResp.Success)

	w = httptest.NewRecorder()
	req = httptest.NewRequest(http.MethodGet, "/api/admin/ledger/summary?day=2026-12-25", nil)
	r.ServeHTTP(w, req)
	require.NoError(t, common.Unmarshal(w.Body.Bytes(), &resp))
	require.Len(t, resp.Data.Rules, 2)
	assert.Equal(t, int64(14), resp.Data.Rules[1].ChannelID)
	assert.Equal(t, "per_call", resp.Data.Rules[1].CostMode)
	assert.InDelta(t, 0.2, resp.Data.Rules[1].CostValue, 1e-6)
}
