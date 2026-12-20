package middleware

import (
	"strings"
	"sync"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/constant"
	"github.com/QuantumNous/new-api/model"
	"github.com/gin-gonic/gin"
)

const (
	safetyWindowShort      = 1 * time.Hour
	safetyWindowLong       = 24 * time.Hour
	safetyThresholdShort   = 6  // 1 小时内 ≥ 6 次上游明确安全拒绝
	safetyThresholdLong    = 12 // 24 小时内 ≥ 12 次上游明确安全拒绝
)

type safetyTracker struct {
	mu   sync.Mutex
	hits map[int][]time.Time
}

var globalSafetyTracker = &safetyTracker{
	hits: make(map[int][]time.Time),
}

func isSafetyRejection(reason string) bool {
	return reason == "openai_finish_reason=content_filter" ||
		reason == "claude_stop_reason=refusal" ||
		strings.HasPrefix(reason, "gemini_block_reason=")
}

func (t *safetyTracker) record(userID int, now time.Time) (shortCount, longCount int) {
	t.mu.Lock()
	defer t.mu.Unlock()
	cutoffLong := now.Add(-safetyWindowLong)
	cutoffShort := now.Add(-safetyWindowShort)
	prev := t.hits[userID]
	kept := make([]time.Time, 0, len(prev)+1)
	for _, ts := range prev {
		if ts.After(cutoffLong) {
			kept = append(kept, ts)
			if ts.After(cutoffShort) {
				shortCount++
			}
		}
	}
	kept = append(kept, now)
	shortCount++
	longCount = len(kept)
	t.hits[userID] = kept
	return shortCount, longCount
}

// SafetyGuard observes upstream safety refusals (content_filter / refusal /
// block_reason) after each relay call and disables repeat offenders using
// lenient thresholds. Admins are never auto-disabled.
func SafetyGuard() gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Next()
		reason := common.GetContextKeyString(c, constant.ContextKeyAdminRejectReason)
		if !isSafetyRejection(reason) {
			return
		}
		userID := c.GetInt("id")
		if userID <= 0 {
			return
		}
		user, err := model.GetUserById(userID, false)
		if err != nil || user == nil || user.Role >= common.RoleAdminUser || user.Status == common.UserStatusDisabled {
			return
		}
		shortCnt, longCnt := globalSafetyTracker.record(userID, time.Now())
		common.SysLog(common.LogText(
			"safety guard observed rejection: user=%d reason=%s count_1h=%d count_24h=%d",
			userID, reason, shortCnt, longCnt,
		))
		if shortCnt < safetyThresholdShort && longCnt < safetyThresholdLong {
			return
		}
		user.Status = common.UserStatusDisabled
		if err := user.Update(false); err != nil {
			common.SysLog(common.LogText("safety guard failed to disable user=%d: %s", userID, err.Error()))
			return
		}
		if err := model.InvalidateUserTokensCache(userID); err != nil {
			common.SysLog(common.LogText("safety guard failed to invalidate tokens cache for user=%d: %s", userID, err.Error()))
		}
		common.SysLog(common.LogText(
			"safety guard auto-disabled user=%d (reversible) after %d rejections in 1h / %d in 24h (last=%s)",
			userID, shortCnt, longCnt, reason,
		))
	}
}
