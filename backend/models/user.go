package models

import (
	"time"

	"github.com/google/uuid"
)

type User struct {
	ID                uuid.UUID `gorm:"type:uuid;primaryKey;default:gen_random_uuid()" json:"id"`
	FullName          string    `gorm:"not null" json:"full_name"`
	Email             *string   `gorm:"unique" json:"email"`
	Phone             string    `gorm:"unique;not null" json:"phone"`
	PasswordHash      string    `gorm:"not null" json:"-"`
	Role              string    `gorm:"type:user_role;not null" json:"role"`
	AccountType       string    `gorm:"type:account_scope;not null;default:b2c" json:"account_type"`
	KYCStatus         string    `gorm:"type:kyc_status_enum;not null;default:pending" json:"kyc_status"`
	PreferredLang     string    `gorm:"not null;default:English" json:"preferred_lang"`
	PreferredCurrency string    `gorm:"not null;default:TZS" json:"preferred_currency"`
	CreatedAt         time.Time `json:"created_at"`
	UpdatedAt         time.Time `json:"updated_at"`
}

// MessageRecipient exposes only public information needed to start a conversation.
type MessageRecipient struct {
	ID       uuid.UUID `json:"id"`
	FullName string    `json:"full_name"`
	Role     string    `json:"role"`
}
