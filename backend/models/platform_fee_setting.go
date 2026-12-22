package models

import (
	"time"

	"github.com/google/uuid"
)

type PlatformFeeSetting struct {
	ID             int        `gorm:"primaryKey" json:"id"`
	FeeBasisPoints int        `gorm:"not null" json:"fee_basis_points"`
	UpdatedBy      *uuid.UUID `gorm:"type:uuid" json:"updated_by,omitempty"`
	UpdatedAt      time.Time  `gorm:"not null" json:"updated_at"`
}

func (PlatformFeeSetting) TableName() string {
	return "platform_fee_settings"
}
