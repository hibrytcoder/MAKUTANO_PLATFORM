package models

import (
	"github.com/google/uuid"
	"time"
)

type SupplierProfile struct {
	ID                 uuid.UUID  `gorm:"type:uuid;primaryKey;default:gen_random_uuid()" json:"id"`
	UserID             uuid.UUID  `gorm:"type:uuid;not null;uniqueIndex" json:"user_id"`
	CompanyName        string     `gorm:"not null" json:"company_name"`
	TINNumber          string     `gorm:"not null;unique" json:"tin_number"`
	BRELANumber        string     `gorm:"not null;unique" json:"brela_number"`
	DepotLocation      string     `gorm:"not null" json:"depot_location"`
	Region             string     `gorm:"not null" json:"region"`
	SettlementMethod   *string    `json:"settlement_method"`
	SettlementBank     *string    `json:"settlement_bank"`
	SettlementAccount  *string    `json:"settlement_account"`
	SettlementProvider *string    `json:"settlement_provider"`
	SettlementPhone    *string    `json:"settlement_phone"`
	IsVerified         bool       `gorm:"not null;default:false" json:"is_verified"`
	ApplicationStatus  string     `gorm:"type:text;not null;default:pending" json:"application_status"`
	RejectionReason    *string    `gorm:"type:text" json:"rejection_reason,omitempty"`
	VerifiedBy         *uuid.UUID `gorm:"type:uuid" json:"verified_by"`
	VerifiedAt         *time.Time `json:"verified_at"`
}
