package controller

import (
	"net/http"
	"strings"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/gin-gonic/gin"
)

type legalConsentSubmitRequest struct {
	DocKey     string `json:"doc_key"`
	DocVersion string `json:"doc_version"`
	Scene      string `json:"scene"`
	Agreed     *bool  `json:"agreed"`
}

// ListLegalDocuments serves metadata for publicly published legal documents.
func ListLegalDocuments(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "",
		"data": gin.H{
			"version":        common.CurrentLegalVersion,
			"updated_at":     common.CurrentLegalUpdatedAt,
			"effective_date": common.CurrentLegalEffectiveDate,
			"pending_review": common.CurrentLegalPendingReview,
			"documents":      common.ListLegalDocuments(),
		},
	})
}

// GetLegalDocument returns one versioned legal document with its full Markdown body.
func GetLegalDocument(c *gin.Context) {
	doc, ok := common.GetLegalDocument(c.Param("key"))
	if !ok {
		common.ApiErrorT(c, "Legal document not found")
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "",
		"data":    doc,
	})
}

// GetUserLegalConsents returns the signed-in user's latest consent status per document key
// and whether re-consent is required for the current published version.
func GetUserLegalConsents(c *gin.Context) {
	userID := c.GetInt("id")
	if userID <= 0 {
		common.ApiErrorT(c, "Unauthorized")
		return
	}
	latest, err := model.GetUserLatestLegalConsents(userID)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	requiredKeys := []string{common.LegalDocTerms, common.LegalDocPrivacy}
	needsReconsent := false
	for _, k := range requiredKeys {
		rec, ok := latest[k]
		if !ok || !rec.Agreed || rec.DocVersion != common.CurrentLegalVersion {
			needsReconsent = true
			break
		}
	}
	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "",
		"data": gin.H{
			"current_version": common.CurrentLegalVersion,
			"pending_review":  common.CurrentLegalPendingReview,
			"needs_reconsent": needsReconsent,
			"consents":        latest,
		},
	})
}

// SubmitLegalConsent records an explicit consent or withdrawal for a single document key.
// Separate consent matters (such as cross_border) are recorded independently.
func SubmitLegalConsent(c *gin.Context) {
	userID := c.GetInt("id")
	if userID <= 0 {
		common.ApiErrorT(c, "Unauthorized")
		return
	}
	var req legalConsentSubmitRequest
	if err := common.DecodeJson(c.Request.Body, &req); err != nil {
		common.ApiErrorT(c, "Invalid parameters")
		return
	}
	docKey := strings.ToLower(strings.TrimSpace(req.DocKey))
	if !common.IsValidLegalConsentKey(docKey) || req.Agreed == nil {
		common.ApiErrorT(c, "Invalid parameters")
		return
	}
	hashKey := docKey
	if docKey == common.LegalDocCrossBorder {
		hashKey = common.LegalDocPrivacy
	}
	doc, ok := common.GetLegalDocument(hashKey)
	if !ok {
		common.ApiErrorT(c, "Legal document not found")
		return
	}
	scene := strings.TrimSpace(req.Scene)
	if scene == "" {
		if docKey == common.LegalDocCrossBorder {
			scene = "separate_consent"
		} else {
			scene = "upgrade"
		}
	}
	if len(scene) > 32 {
		scene = scene[:32]
	}
	entry := model.LegalConsent{
		UserId:      userID,
		DocKey:      docKey,
		DocVersion:  doc.Version,
		ContentHash: doc.ContentHash,
		Scene:       scene,
		Agreed:      *req.Agreed,
		Ip:          c.ClientIP(),
		UserAgent:   c.Request.UserAgent(),
	}
	if err := model.RecordLegalConsent(entry); err != nil {
		common.ApiError(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "",
		"data":    entry,
	})
}
