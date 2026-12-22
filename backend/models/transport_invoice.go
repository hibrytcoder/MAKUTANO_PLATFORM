package models

import (
	"time"

	"github.com/google/uuid"
)

type TransportInvoice struct {
	ID                        uuid.UUID  `gorm:"type:uuid;primaryKey;default:gen_random_uuid()" json:"id"`
	InvoiceNumber             string     `gorm:"uniqueIndex;not null" json:"invoice_number"`
	OrderID                   uuid.UUID  `gorm:"type:uuid;not null;uniqueIndex" json:"order_id"`
	TransporterID             uuid.UUID  `gorm:"type:uuid;not null" json:"transporter_id"`
	BuyerID                   uuid.UUID  `gorm:"type:uuid;not null" json:"buyer_id"`
	TransportServiceID        uuid.UUID  `gorm:"type:uuid;not null" json:"transport_service_id"`
	ServiceTitle              string     `gorm:"not null" json:"service_title"`
	CorridorLabel             string     `gorm:"not null" json:"corridor_label"`
	TransportChargeTZS        int64      `gorm:"not null" json:"transport_charge_tzs"`
	PlatformFeeBasisPoints    int        `gorm:"not null" json:"platform_fee_basis_points"`
	PlatformFeeTZS            int64      `gorm:"not null" json:"platform_fee_tzs"`
	TransporterNetEarningsTZS int64      `gorm:"not null" json:"transporter_net_earnings_tzs"`
	TotalPayableTZS           int64      `gorm:"not null" json:"total_payable_tzs"`
	Status                    string     `gorm:"not null;default:issued" json:"status"`
	IssuedAt                  time.Time  `json:"issued_at"`
	CancelledAt               *time.Time `json:"cancelled_at"`
}
