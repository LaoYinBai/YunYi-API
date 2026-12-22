package common

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestLegalDocumentsSingleSourceAndChecklistExcluded(t *testing.T) {
	docs := ListLegalDocuments()
	require.Len(t, docs, 3)

	keys := make([]string, 0, len(docs))
	for _, doc := range docs {
		keys = append(keys, doc.Key)
		assert.Len(t, doc.ContentHash, 64)
		assert.Equal(t, CurrentLegalVersion, doc.Version)
		assert.False(t, doc.PendingReview)
		assert.Empty(t, doc.Content, "list endpoint omits full markdown body")

		full, ok := GetLegalDocument(doc.Key)
		require.True(t, ok)
		assert.NotEmpty(t, full.Content)
		assert.Equal(t, doc.ContentHash, full.ContentHash)
		assert.NotContains(t, full.Content, "内部使用，不作为公开条款发布")
		assert.Empty(t, full.Placeholders, "published documents must not contain unresolved bracket placeholders")
	}

	assert.Equal(t, []string{LegalDocTerms, LegalDocPrivacy, LegalDocDisclaimer}, keys)

	_, ok := GetLegalDocument("checklist")
	assert.False(t, ok)
	assert.True(t, IsValidLegalConsentKey(LegalDocCrossBorder))
	assert.False(t, IsValidLegalConsentKey("checklist"))
}
