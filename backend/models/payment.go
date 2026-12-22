package models

import (
	"time"

	"github.com/google/uuid"
)

type Payment struct {
	ID uuid.UUID `gorm:"type:uuid;primaryKey;default:gen_random_uuid()" json:"id"`

	OrderID uuid.UUID `gorm:"type:uuid;not null" json:"order_id"`

	PaymentRail string `gorm:"type:payment_rail_enum;not null" json:"payment_rail"`

	ProviderCode string `gorm:"not null" json:"provider_code"`

	MerchantReference string `gorm:"not null;unique" json:"merchant_reference"`

	ProviderReference *string `json:"provider_reference"`

	ProviderEventID *string `json:"provider_event_id"`

	IdempotencyKey string `gorm:"not null;unique" json:"idempotency_key"`

	Amount int64 `gorm:"column:amount_tzs;not null" json:"amount_tzs"`

	Currency string `gorm:"type:char(3);not null;default:TZS" json:"currency"`

	Status string `gorm:"not null;default:pending" json:"status"`

	FailureCode *string `json:"failure_code"`

	FailureMessage *string `json:"failure_message"`

	CreatedAt time.Time `json:"created_at"`

	UpdatedAt time.Time `json:"updated_at"`

	PaidAt *time.Time `json:"paid_at"`
}
