package middleware

import (
	"fmt"
	"net/http"
	"sync"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/setting"
	"github.com/gin-gonic/gin"
)

type userConcurrencyTracker struct {
	mu       sync.Mutex
	inFlight map[int]int
}

var globalUserConcurrency = &userConcurrencyTracker{
	inFlight: make(map[int]int),
}

func (t *userConcurrencyTracker) acquire(userID, limit int) bool {
	t.mu.Lock()
	defer t.mu.Unlock()
	if t.inFlight[userID] >= limit {
		return false
	}
	t.inFlight[userID]++
	return true
}

func (t *userConcurrencyTracker) release(userID int) {
	t.mu.Lock()
	defer t.mu.Unlock()
	if next := t.inFlight[userID] - 1; next > 0 {
		t.inFlight[userID] = next
	} else {
		delete(t.inFlight, userID)
	}
}

// UserConcurrencyLimit caps simultaneous in-flight relay requests per non-admin account.
// A limit <= 0 disables the check.
func UserConcurrencyLimit() gin.HandlerFunc {
	return func(c *gin.Context) {
		limit := setting.UserMaxConcurrency
		if limit <= 0 {
			c.Next()
			return
		}
		userID := c.GetInt("id")
		if userID <= 0 || c.GetInt("role") >= common.RoleAdminUser {
			c.Next()
			return
		}
		if !globalUserConcurrency.acquire(userID, limit) {
			c.JSON(http.StatusTooManyRequests, gin.H{
				"error": gin.H{
					"message": fmt.Sprintf(
						"Too many concurrent requests for this account (limit: %d). Please retry shortly.",
						limit,
					),
					"type": "rate_limit_error",
					"code": "concurrency_limit_exceeded",
				},
			})
			c.Abort()
			return
		}
		defer globalUserConcurrency.release(userID)
		c.Next()
	}
}
