package models

import (
	"time"

	"github.com/google/uuid"
)

type OrderDelivery struct {
	ID                uuid.UUID  `gorm:"type:uuid;primaryKey;default:gen_random_uuid()" json:"id"`
	OrderID           uuid.UUID  `gorm:"type:uuid;not null;uniqueIndex" json:"order_id"`
	SubmittedBy       uuid.UUID  `gorm:"type:uuid;not null" json:"submitted_by"`
	DeliveryMethod    string     `gorm:"type:varchar(40);not null" json:"delivery_method"`
	DriverName        *string    `gorm:"type:varchar(150)" json:"driver_name"`
	DriverPhone       *string    `gorm:"type:varchar(30)" json:"driver_phone"`
	VehiclePlate      *string    `gorm:"type:varchar(40)" json:"vehicle_plate"`
	TrackingReference *string    `gorm:"type:varchar(120)" json:"tracking_reference"`
	EstimatedArrival  *time.Time `json:"estimated_arrival"`
	DeliveryNotes     *string    `gorm:"type:text" json:"delivery_notes"`
	Status            string     `gorm:"type:varchar(20);not null;default:prepared" json:"status"`
	DispatchedAt      *time.Time `json:"dispatched_at"`
	CreatedAt         time.Time  `json:"created_at"`
	UpdatedAt         time.Time  `json:"updated_at"`
}
