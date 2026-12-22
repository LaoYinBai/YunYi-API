package middleware

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/setting"
	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestUserConcurrencyLimit(t *testing.T) {
	prevLimit := setting.UserMaxConcurrency
	setting.UserMaxConcurrency = 2
	t.Cleanup(func() {
		setting.UserMaxConcurrency = prevLimit
		globalUserConcurrency.mu.Lock()
		globalUserConcurrency.inFlight = make(map[int]int)
		globalUserConcurrency.mu.Unlock()
	})
	gin.SetMode(gin.TestMode)

	// Acquire 2 slots for user 100.
	require.True(t, globalUserConcurrency.acquire(100, 2))
	require.True(t, globalUserConcurrency.acquire(100, 2))
	assert.False(t, globalUserConcurrency.acquire(100, 2))

	// 3rd request for user 100 gets 429 concurrency_limit_exceeded.
	w := httptest.NewRecorder()
	c, _ := gin.CreateTestContext(w)
	c.Set("id", 100)
	c.Set("role", common.RoleCommonUser)
	c.Request = httptest.NewRequest(http.MethodPost, "/v1/chat/completions", nil)
	UserConcurrencyLimit()(c)
	assert.Equal(t, http.StatusTooManyRequests, w.Code)
	assert.Contains(t, w.Body.String(), "concurrency_limit_exceeded")

	// Another user (101) is unaffected.
	w = httptest.NewRecorder()
	c, _ = gin.CreateTestContext(w)
	c.Set("id", 101)
	c.Set("role", common.RoleCommonUser)
	c.Request = httptest.NewRequest(http.MethodPost, "/v1/chat/completions", nil)
	UserConcurrencyLimit()(c)
	assert.Equal(t, http.StatusOK, w.Code)

	// Admin user is exempt even if slots appear saturated.
	require.True(t, globalUserConcurrency.acquire(1, 2))
	require.True(t, globalUserConcurrency.acquire(1, 2))
	w = httptest.NewRecorder()
	c, _ = gin.CreateTestContext(w)
	c.Set("id", 1)
	c.Set("role", common.RoleAdminUser)
	c.Request = httptest.NewRequest(http.MethodPost, "/v1/chat/completions", nil)
	UserConcurrencyLimit()(c)
	assert.Equal(t, http.StatusOK, w.Code)

	// Releasing slots frees capacity and cleans map entry when zero.
	globalUserConcurrency.release(100)
	globalUserConcurrency.release(100)
	globalUserConcurrency.mu.Lock()
	_, exists := globalUserConcurrency.inFlight[100]
	globalUserConcurrency.mu.Unlock()
	assert.False(t, exists)
	require.True(t, globalUserConcurrency.acquire(100, 2))
	globalUserConcurrency.release(100)
}
