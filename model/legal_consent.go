package model

import (
	"strings"
	"sync"
	"time"

	"github.com/QuantumNous/new-api/common"
)

// LegalConsent stores an append-only audit record of a user's explicit
// acknowledgement, consent, or withdrawal for a specific legal document
// version and SHA-256 content digest.
type LegalConsent struct {
	Id          int    `json:"id"`
	UserId      int    `json:"user_id" gorm:"index;not null"`
	DocKey      string `json:"doc_key" gorm:"type:varchar(64);index;not null"`
	DocVersion  string `json:"doc_version" gorm:"type:varchar(32);not null"`
	ContentHash string `json:"content_hash" gorm:"type:varchar(64);not null"`
	Scene       string `json:"scene" gorm:"type:varchar(32);not null"`
	Agreed      bool   `json:"agreed" gorm:"not null"`
	Ip          string `json:"ip" gorm:"type:varchar(64)"`
	UserAgent   string `json:"user_agent" gorm:"type:varchar(256)"`
	CreatedAt   int64  `json:"created_at" gorm:"bigint;index;not null"`
}

type legalConsentCacheEntry struct {
	version   string
	accepted  bool
	expiresAt time.Time
}

var (
	legalConsentCacheMu sync.RWMutex
	legalConsentCache   = make(map[int]legalConsentCacheEntry)
)

const legalConsentCacheTTL = 30 * time.Second

func InvalidateLegalConsentCache(userID int) {
	legalConsentCacheMu.Lock()
	delete(legalConsentCache, userID)
	legalConsentCacheMu.Unlock()
}

// RecordLegalConsent appends a single consent or withdrawal event and
// immediately invalidates the per-user consent cache.
func RecordLegalConsent(entry LegalConsent) error {
	if entry.CreatedAt == 0 {
		entry.CreatedAt = common.GetTimestamp()
	}
	if len(entry.Ip) > 64 {
		entry.Ip = entry.Ip[:64]
	}
	entry.UserAgent = strings.TrimSpace(entry.UserAgent)
	if len(entry.UserAgent) > 256 {
		entry.UserAgent = entry.UserAgent[:256]
	}
	if err := DB.Create(&entry).Error; err != nil {
		return err
	}
	InvalidateLegalConsentCache(entry.UserId)
	return nil
}

// GetUserLatestLegalConsents returns the most recent record for each doc_key
// belonging to userID, compatible with SQLite, MySQL, and PostgreSQL.
func GetUserLatestLegalConsents(userID int) (map[string]LegalConsent, error) {
	var rows []LegalConsent
	err := DB.Where("user_id = ?", userID).
		Order("created_at desc, id desc").
		Find(&rows).Error
	if err != nil {
		return nil, err
	}
	latest := make(map[string]LegalConsent, len(rows))
	for _, row := range rows {
		if _, exists := latest[row.DocKey]; exists {
			continue
		}
		latest[row.DocKey] = row
	}
	return latest, nil
}

// HasAcceptedCurrentLegalConsents reports whether userID has explicitly agreed
// to the current published version of both Terms of Service and Privacy Policy.
func HasAcceptedCurrentLegalConsents(userID int) (bool, error) {
	if userID <= 0 {
		return false, nil
	}
	now := time.Now()
	legalConsentCacheMu.RLock()
	cached, ok := legalConsentCache[userID]
	legalConsentCacheMu.RUnlock()
	if ok && cached.version == common.CurrentLegalVersion && now.Before(cached.expiresAt) {
		return cached.accepted, nil
	}
	latest, err := GetUserLatestLegalConsents(userID)
	if err != nil {
		return false, err
	}
	terms, hasTerms := latest[common.LegalDocTerms]
	privacy, hasPrivacy := latest[common.LegalDocPrivacy]
	accepted := hasTerms && terms.Agreed && terms.DocVersion == common.CurrentLegalVersion &&
		hasPrivacy && privacy.Agreed && privacy.DocVersion == common.CurrentLegalVersion
	legalConsentCacheMu.Lock()
	legalConsentCache[userID] = legalConsentCacheEntry{
		version:   common.CurrentLegalVersion,
		accepted:  accepted,
		expiresAt: now.Add(legalConsentCacheTTL),
	}
	legalConsentCacheMu.Unlock()
	return accepted, nil
}
