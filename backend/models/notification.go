package models

import (
    "time"

    "github.com/google/uuid"
)

type Notification struct {
    ID               uuid.UUID  `gorm:"type:uuid;primaryKey;default:gen_random_uuid()" json:"id"`
    UserID           uuid.UUID  `gorm:"type:uuid;not null" json:"user_id"`
    OrderID          *uuid.UUID `gorm:"type:uuid" json:"order_id,omitempty"`
    Type             string     `gorm:"type:varchar(50);not null" json:"type"`
    Title            string     `gorm:"type:varchar(200);not null" json:"title"`
    Body             string     `gorm:"type:text;not null" json:"body"`
    DeduplicationKey string     `gorm:"type:varchar(200);not null;uniqueIndex" json:"-"`
    ReadAt           *time.Time `json:"read_at"`
    CreatedAt        time.Time  `json:"created_at"`
}