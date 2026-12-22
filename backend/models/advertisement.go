package models

import (
	"time"

	"github.com/google/uuid"
)

type AdBanner struct {
	ID            uuid.UUID `gorm:"type:uuid;primaryKey;default:gen_random_uuid()" json:"id"`
	CreatedBy     uuid.UUID `gorm:"type:uuid;not null" json:"created_by"`
	Title         string    `gorm:"not null" json:"title"`
	ShortCopy     string    `gorm:"not null" json:"short_copy"`
	MediaType     string    `gorm:"type:ad_media_type;not null" json:"media_type"`
	MediaURL      string    `gorm:"not null" json:"media_url"`
	TargetScreen  string    `gorm:"type:ad_target_screen;not null" json:"target_screen"`
	CTALabel      *string   `json:"cta_label"`
	InternalRoute string    `gorm:"not null;default:/orders" json:"internal_route"`
	StartsAt      time.Time `gorm:"not null" json:"starts_at"`
	EndsAt        time.Time `gorm:"not null" json:"ends_at"`
	Status        string    `gorm:"type:ad_status_enum;not null;default:active" json:"status"`
	Impressions   int64     `gorm:"not null;default:0" json:"impressions"`
	Clicks        int64     `gorm:"not null;default:0" json:"clicks"`
	CreatedAt     time.Time `json:"created_at"`
}

type AuditLog struct {
	ID           uuid.UUID      `gorm:"type:uuid;primaryKey;default:gen_random_uuid()" json:"id"`
	ActorID      uuid.UUID      `gorm:"type:uuid;not null" json:"actor_id"`
	ActorLabel   string         `gorm:"not null" json:"actor_label"`
	Action       string         `gorm:"not null" json:"action"`
	TargetEntity string         `gorm:"not null" json:"target_entity"`
	TargetID     string         `gorm:"not null" json:"target_id"`
	Metadata     map[string]any `gorm:"type:jsonb;not null;serializer:json" json:"metadata"`
	CreatedAt    time.Time      `json:"created_at"`
}
