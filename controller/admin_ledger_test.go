package controller

import (
	"database/sql"
	"testing"

	_ "github.com/glebarez/go-sqlite"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestLoadLedgerSummaryModelBucketsAndAlerts(t *testing.T) {
	db, err := sql.Open("sqlite", ":memory:")
	require.NoError(t, err)
	t.Cleanup(func() { _ = db.Close() })

	schema := `
	CREATE TABLE channel_cost_rules (
		channel_id INTEGER,
		model_name TEXT,
		cost_mode TEXT,
		cost_value REAL,
		note TEXT,
		updated_at TEXT
	);
	CREATE TABLE daily_ledger (
		day TEXT,
		channel_id INTEGER,
		group_name TEXT,
		calls INTEGER,
		user_calls INTEGER,
		test_calls INTEGER,
		owner_calls INTEGER,
		prompt_tokens INTEGER,
		completion_tokens INTEGER,
		cache_tokens INTEGER,
		user_revenue_usd REAL,
		user_cost_usd REAL,
		test_cost_usd REAL,
		owner_cost_usd REAL,
		est_cost_usd REAL,
		actual_cost_usd REAL,
		reconcile_diff_usd REAL,
		reconciled_at TEXT
	);
	CREATE TABLE call_ledger (
		day TEXT,
		channel_id INTEGER,
		group_name TEXT,
		model_name TEXT,
		traffic_type TEXT,
		prompt_tokens INTEGER,
		completion_tokens INTEGER,
		cache_tokens INTEGER,
		revenue_usd REAL,
		est_cost_usd REAL
	);`
	_, err = db.Exec(schema)
	require.NoError(t, err)

	// Reconciled ch#2 where actual_cost (3.76) exceeds user_revenue (3.65) and est_cost (2.21)
	_, err = db.Exec(`
		INSERT INTO daily_ledger VALUES
		('2026-12-26', 2, 'GPT Plus', 100, 90, 10, 0, 5000000, 10000, 4000000, 3.65, 2.19, 0.02, 0.0, 2.21, 3.76, 1.55, '2026-12-26 23:55:00'),
		('2026-12-26', 3, 'GPT Pro', 50, 50, 0, 0, 1000000, 5000, 800000, 5.00, 2.50, 0.0, 0.0, 2.50, NULL, NULL, '')`)
	require.NoError(t, err)

	// call_ledger has a >272k negative-margin slice alongside a <=200k profitable slice on ch#3
	_, err = db.Exec(`
		INSERT INTO call_ledger VALUES
		('2026-12-26', 3, 'GPT Pro', 'gpt-6.1-sol', 'customer', 350000, 500, 300000, 1.00, 1.25),
		('2026-12-26', 3, 'GPT Pro', 'gpt-6.1-sol', 'customer', 240000, 500, 200000, 1.00, 0.50),
		('2026-12-26', 3, 'GPT Pro', 'gpt-6.2-astra', 'customer', 120000, 500, 90000, 3.00, 0.75)`)
	require.NoError(t, err)

	data, err := loadLedgerSummaryData(db, "2026-12-26", 14)
	require.NoError(t, err)

	buckets := data["model_buckets"].([]LedgerModelContextRow)
	require.Len(t, buckets, 3)

	// Sorted worst profit first: >272k slice (-0.25) must appear first.
	assert.Equal(t, ">272k", buckets[0].ContextBucket)
	assert.Equal(t, "gpt-6.1-sol", buckets[0].ModelName)
	assert.InDelta(t, -0.25, buckets[0].EstProfit, 1e-6)
	assert.InDelta(t, -25.0, buckets[0].MarginPct, 1e-6)

	foundBuckets := map[string]bool{}
	for _, b := range buckets {
		foundBuckets[b.ContextBucket] = true
	}
	assert.True(t, foundBuckets["<=200k"])
	assert.True(t, foundBuckets["200k-272k"])
	assert.True(t, foundBuckets[">272k"])

	alerts := data["margin_alerts"].([]LedgerMarginAlert)
	kinds := map[string]bool{}
	hasLongCtxAlert := false
	for _, a := range alerts {
		kinds[a.Kind] = true
		if a.Kind == "model_context_margin" && a.ContextBucket == ">272k" && a.Severity == "danger" {
			hasLongCtxAlert = true
		}
	}
	assert.True(t, kinds["channel_negative_margin"])
	assert.True(t, kinds["channel_reconcile_drift"])
	assert.True(t, hasLongCtxAlert)
}
