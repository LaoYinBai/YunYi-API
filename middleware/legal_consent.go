package middleware

import (
	"fmt"
	"net/http"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/gin-gonic/gin"
)

// RequireLegalConsent hard-blocks protected API and relay calls when the
// authenticated user has not accepted the current Terms of Service and
// Privacy Policy version.
func RequireLegalConsent(relayFormat bool) gin.HandlerFunc {
	return func(c *gin.Context) {
		userID := c.GetInt("id")
		if userID <= 0 {
			c.Next()
			return
		}
		accepted, err := model.HasAcceptedCurrentLegalConsents(userID)
		if err != nil {
			if relayFormat {
				abortWithOpenAiMessage(c, http.StatusInternalServerError, "Failed to verify legal consent status")
			} else {
				common.ApiErrorT(c, "Database error, please contact the administrator")
				c.Abort()
			}
			return
		}
		if accepted {
			c.Next()
			return
		}
		if relayFormat {
			msg := fmt.Sprintf(
				"Please review and agree to the latest Terms of Service and Privacy Policy (%s) at https://yunyi.silvite.cn/terms before using this API.",
				common.CurrentLegalVersion,
			)
			c.JSON(http.StatusForbidden, gin.H{
				"error": gin.H{
					"message": msg,
					"type":    "permission_error",
					"code":    "legal_consent_required",
				},
			})
			c.Abort()
			return
		}
		c.JSON(http.StatusForbidden, gin.H{
			"success":     false,
			"message":     "Please review and agree to the latest Terms of Service and Privacy Policy",
			"message_key": "Please review and agree to the latest Terms of Service and Privacy Policy",
			"code":        "legal_consent_required",
		})
		c.Abort()
	}
}
