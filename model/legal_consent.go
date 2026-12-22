package model

import (
	"strings"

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

// RecordLegalConsent appends a single consent or withdrawal event.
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
	return DB.Create(&entry).Error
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
