package controller

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestLegalCenterEndpointsAndSeparateConsent(t *testing.T) {
	setupManageUserTestDB(t)
	require.NoError(t, model.DB.AutoMigrate(&model.LegalConsent{}))
	gin.SetMode(gin.TestMode)

	// 1. Public list & detail endpoints work; internal checklist is never served.
	w := httptest.NewRecorder()
	c, _ := gin.CreateTestContext(w)
	c.Request = httptest.NewRequest(http.MethodGet, "/api/legal/documents", nil)
	ListLegalDocuments(c)
	require.Equal(t, http.StatusOK, w.Code)
	assert.Contains(t, w.Body.String(), `"pending_review":false`)
	assert.Contains(t, w.Body.String(), `"terms"`)
	assert.Contains(t, w.Body.String(), `"privacy"`)
	assert.Contains(t, w.Body.String(), `"disclaimer"`)

	w = httptest.NewRecorder()
	c, _ = gin.CreateTestContext(w)
	c.Params = gin.Params{{Key: "key", Value: "checklist"}}
	c.Request = httptest.NewRequest(http.MethodGet, "/api/legal/documents/checklist", nil)
	GetLegalDocument(c)
	assert.Contains(t, w.Body.String(), `"success":false`)

	// 2. Authenticated user starts with needs_reconsent=true.
	user := model.User{
		Username: "legaluser",
		Email:    "legal@example.com",
		Password: "StrongPassword!1",
		Role:     common.RoleCommonUser,
		Status:   common.UserStatusEnabled,
	}
	require.NoError(t, model.DB.Create(&user).Error)

	w = httptest.NewRecorder()
	c, _ = gin.CreateTestContext(w)
	c.Set("id", user.Id)
	c.Request = httptest.NewRequest(http.MethodGet, "/api/legal/consents", nil)
	GetUserLegalConsents(c)
	assert.Contains(t, w.Body.String(), `"needs_reconsent":true`)

	// 3. Agreeing to terms and privacy independently clears needs_reconsent without implying cross_border consent.
	for _, key := range []string{"terms", "privacy"} {
		w = httptest.NewRecorder()
		c, _ = gin.CreateTestContext(w)
		c.Set("id", user.Id)
		c.Request = httptest.NewRequest(http.MethodPost, "/api/legal/consents", strings.NewReader(`{"doc_key":"`+key+`","agreed":true}`))
		SubmitLegalConsent(c)
		require.Equal(t, http.StatusOK, w.Code)
		assert.Contains(t, w.Body.String(), `"success":true`)
	}

	w = httptest.NewRecorder()
	c, _ = gin.CreateTestContext(w)
	c.Set("id", user.Id)
	c.Request = httptest.NewRequest(http.MethodGet, "/api/legal/consents", nil)
	GetUserLegalConsents(c)
	assert.Contains(t, w.Body.String(), `"needs_reconsent":false`)
	assert.NotContains(t, w.Body.String(), `"cross_border"`)

	// 4. Separate cross_border consent can be granted and later withdrawn independently.
	w = httptest.NewRecorder()
	c, _ = gin.CreateTestContext(w)
	c.Set("id", user.Id)
	c.Request = httptest.NewRequest(http.MethodPost, "/api/legal/consents", strings.NewReader(`{"doc_key":"cross_border","agreed":true}`))
	SubmitLegalConsent(c)
	assert.Contains(t, w.Body.String(), `"scene":"separate_consent"`)

	w = httptest.NewRecorder()
	c, _ = gin.CreateTestContext(w)
	c.Set("id", user.Id)
	c.Request = httptest.NewRequest(http.MethodPost, "/api/legal/consents", strings.NewReader(`{"doc_key":"cross_border","agreed":false}`))
	SubmitLegalConsent(c)
	assert.Contains(t, w.Body.String(), `"agreed":false`)

	latest, err := model.GetUserLatestLegalConsents(user.Id)
	require.NoError(t, err)
	assert.True(t, latest[common.LegalDocTerms].Agreed)
	assert.True(t, latest[common.LegalDocPrivacy].Agreed)
	assert.False(t, latest[common.LegalDocCrossBorder].Agreed)

	accepted, err := model.HasAcceptedCurrentLegalConsents(user.Id)
	require.NoError(t, err)
	assert.True(t, accepted)

	// 5. Withdrawing privacy immediately revokes server-side acceptance gate (cache invalidated).
	w = httptest.NewRecorder()
	c, _ = gin.CreateTestContext(w)
	c.Set("id", user.Id)
	c.Request = httptest.NewRequest(http.MethodPost, "/api/legal/consents", strings.NewReader(`{"doc_key":"privacy","agreed":false}`))
	SubmitLegalConsent(c)
	require.Equal(t, http.StatusOK, w.Code)

	accepted, err = model.HasAcceptedCurrentLegalConsents(user.Id)
	require.NoError(t, err)
	assert.False(t, accepted)
}
