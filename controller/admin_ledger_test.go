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
			prompt_tokens       INTEGER NOT NULL DEFAULT 0,
			completion_tokens   INTEGER NOT NULL DEFAULT 0,
			cache_tokens        INTEGER NOT NULL DEFAULT 0,
			revenue_usd         REAL NOT NULL DEFAULT 0,
			user_revenue_usd    REAL NOT NULL DEFAULT 0,
			user_cost_usd       REAL NOT NULL DEFAULT 0,
			test_cost_usd       REAL NOT NULL DEFAULT 0,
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
			day, channel_id, group_name, calls, user_calls, test_calls,
			prompt_tokens, completion_tokens, cache_tokens,
			revenue_usd, user_revenue_usd, user_cost_usd, test_cost_usd, est_cost_usd, est_profit_usd,
			actual_cost_usd, reconcile_diff_usd, reconciled_at, updated_at
		) VALUES
		('2026-12-25', 3, 'GPT Pro', 10, 7, 3, 1000, 500, 100, 2.50, 2.00, 0.80, 0.20, 1.00, 1.00, 0.90, -0.10, '2026-12-25 23:00:00', '2026-12-25 23:00:00'),
		('2026-12-25', 13, 'Image', 5, 0, 5, 0, 0, 0, 0.70, 0.00, 0.00, 0.60, 0.60, -0.60, NULL, NULL, NULL, '2026-12-25 23:00:00');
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

	// Populated DB: smoke tests counted strictly as cost, not revenue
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
		} `json:"data"`
	}
	require.NoError(t, common.Unmarshal(w.Body.Bytes(), &resp))
	assert.True(t, resp.Success)
	assert.True(t, resp.Data.Available)
	assert.Equal(t, "2026-12-25", resp.Data.SelectedDay)
	require.Len(t, resp.Data.Days, 1)
	d := resp.Data.Days[0]
	assert.InDelta(t, 2.00, d.UserRevenue, 1e-6)
	assert.InDelta(t, 0.80, d.UserCost, 1e-6)
	assert.InDelta(t, 0.80, d.TestCost, 1e-6)
	// ch#3 uses actual_cost=0.90, ch#13 uses est_cost=0.60 => total cost_eff=1.50
	assert.InDelta(t, 1.50, d.CostEff, 1e-6)
	// net profit = user_rev (2.00) - cost_eff (1.50) = 0.50
	assert.InDelta(t, 0.50, d.NetProfit, 1e-6)
	assert.True(t, d.HasActual)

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
