package models

import (
	"time"

	"github.com/google/uuid"
)

type ProofOfDelivery struct {
	ID           uuid.UUID `gorm:"type:uuid;primaryKey;default:gen_random_uuid()" json:"id"`
	OrderID      uuid.UUID `gorm:"type:uuid;not null;unique" json:"order_id"`
	ConfirmedBy  uuid.UUID `gorm:"type:uuid;not null" json:"confirmed_by"`
	SignatureURL *string   `json:"signature_url"`
	PhotoURL     *string   `json:"photo_url"`
	Notes        *string   `json:"notes"`
	ConfirmedAt  time.Time `json:"confirmed_at"`
}

func (ProofOfDelivery) TableName() string {
	return "proof_of_delivery"
}
