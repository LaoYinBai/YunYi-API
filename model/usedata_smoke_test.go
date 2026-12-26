package model

import (
	"testing"

	"github.com/stretchr/testify/require"
)

func TestQuotaDataExcludesSmokeTestFromNonCostStats(t *testing.T) {
	truncateTables(t)

	require.NoError(t, DB.Create(&Token{Id: 101, UserId: 1, Key: "sk-normal", Name: "primary"}).Error)
	require.NoError(t, DB.Create(&Token{Id: 102, UserId: 1, Key: "sk-smoke", Name: "__smoke_test_openai"}).Error)
	require.NoError(t, DB.Create(&Token{Id: 103, UserId: 1, Key: "sk-probe", Name: "codex-test"}).Error)
	// Soft-deleted smoke-test tokens must still be excluded.
	require.NoError(t, DB.Delete(&Token{Id: 102}).Error)

	require.NoError(t, DB.Create(&QuotaData{
		UserID:              1,
		Username:            "alice",
		ModelName:           "gpt-6.3-astra",
		CreatedAt:           3600,
		TokenID:             101,
		Count:               10,
		Quota:               500,
		TokenUsed:           1000,
		CacheReadTokens:     900,
		CacheCreationTokens: 50,
	}).Error)
	require.NoError(t, DB.Create(&QuotaData{
		UserID:              1,
		Username:            "alice",
		ModelName:           "gpt-6.3-astra",
		CreatedAt:           3600,
		TokenID:             102,
		Count:               100,
		Quota:               200,
		TokenUsed:           5000,
		CacheReadTokens:     0,
		CacheCreationTokens: 0,
	}).Error)
	// Smoke-only model must not appear as a 0-call / 0-token ghost row.
	require.NoError(t, DB.Create(&QuotaData{
		UserID:              1,
		Username:            "alice",
		ModelName:           "smoke-only-model",
		CreatedAt:           3600,
		TokenID:             103,
		Count:               25,
		Quota:               300,
		TokenUsed:           2500,
		CacheReadTokens:     0,
		CacheCreationTokens: 0,
	}).Error)

	rows, err := GetAllQuotaDates(0, 7200, "")
	require.NoError(t, err)
	require.Len(t, rows, 1)
	require.Equal(t, "gpt-6.3-astra", rows[0].ModelName)
	require.Equal(t, 500, rows[0].Quota)
	require.Equal(t, 10, rows[0].Count)
	require.Equal(t, 1000, rows[0].TokenUsed)
	require.Equal(t, int64(900), rows[0].CacheReadTokens)
	require.Equal(t, int64(50), rows[0].CacheCreationTokens)

	totals, err := GetModelUsageTotals(0, 7200)
	require.NoError(t, err)
	require.Len(t, totals, 1)
	require.Equal(t, "gpt-6.3-astra", totals[0].ModelName)
	require.Equal(t, int64(10), totals[0].Requests)
	require.Equal(t, int64(1000), totals[0].Tokens)
}
