package models

import (
	"time"

	"github.com/google/uuid"
)

type TransportService struct {
	ID                uuid.UUID `gorm:"type:uuid;primaryKey;default:gen_random_uuid()" json:"id"`
	OperatorID        uuid.UUID `gorm:"type:uuid;not null" json:"operator_id"`
	Title             string    `gorm:"not null" json:"title"`
	VehicleType       string    `gorm:"not null" json:"vehicle_type"`
	CapacityTons      int       `gorm:"not null" json:"capacity_tons"`
	OriginRegion      string    `gorm:"not null" json:"origin_region"`
	DestinationRegion string    `gorm:"not null" json:"destination_region"`
	CorridorLabel     string    `gorm:"not null" json:"corridor_label"`
	EstimatedTransit  string    `gorm:"not null" json:"estimated_transit"`
	RateTZS           int64     `gorm:"not null" json:"rate_tzs"`
	ImageURL          *string   `json:"image_url"`
	Description       string    `json:"description"`
	IsAvailable       bool      `gorm:"not null;default:true" json:"is_available"`

	Status          string     `gorm:"not null;default:draft" json:"status"`
	RejectionReason *string    `json:"rejection_reason"`
	SubmittedAt     *time.Time `json:"submitted_at"`
	ReviewedBy      *uuid.UUID `gorm:"type:uuid" json:"reviewed_by"`
	ReviewedAt      *time.Time `json:"reviewed_at"`
	PublishedAt     *time.Time `json:"published_at"`

	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}
