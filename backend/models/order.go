package models

import (
	"time"

	"github.com/google/uuid"
)

type Order struct {
	ID                       uuid.UUID  `gorm:"type:uuid;primaryKey;default:gen_random_uuid()" json:"id"`
	OrderCode                string     `gorm:"unique;not null" json:"order_code"`
	ProformaID               *uuid.UUID `gorm:"type:uuid;unique" json:"proforma_id"`
	BuyerID                  uuid.UUID  `gorm:"type:uuid;not null" json:"buyer_id"`
	BuyerName                string     `gorm:"->;-:migration" json:"buyer_name"`
	ProductNames             string     `gorm:"->;-:migration" json:"product_names"`
	SellerID                 uuid.UUID  `gorm:"type:uuid;not null" json:"seller_id"`
	TransporterID            *uuid.UUID `gorm:"type:uuid" json:"transporter_id"`
	PaymentRail              *string    `gorm:"type:payment_rail_enum" json:"payment_rail"`
	PaymentReference         *string    `json:"payment_reference"`
	Status                   string     `gorm:"type:order_status_enum;not null;default:pending_supplier_review" json:"status"`
	EscrowStatus             string     `gorm:"type:escrow_status_enum;not null;default:awaiting_proforma" json:"escrow_status"`
	GrossAmount              int64      `gorm:"column:gross_amount_tzs;not null" json:"gross_amount_tzs"`
	OwnerFee                 int64      `gorm:"column:owner_fee_tzs;not null" json:"owner_fee_tzs"`
	SellerPayout             int64      `gorm:"column:seller_payout_tzs;not null" json:"seller_payout_tzs"`
	FleetPayout              int64      `gorm:"column:fleet_payout_tzs;not null;default:0" json:"fleet_payout_tzs"`
	DisputeReason            *string    `json:"dispute_reason"`
	CreatedAt                time.Time  `json:"created_at"`
	ReleasedAt               *time.Time `json:"released_at"`
	DeliverySite             *string    `gorm:"type:text" json:"delivery_site"`
	TransportServiceID       *uuid.UUID `gorm:"type:uuid" json:"transport_service_id"`
	TransportStatus          string     `gorm:"type:varchar(20);not null;default:not_required" json:"transport_status"`
	TransportDecisionAt      *time.Time `json:"transport_decision_at"`
	TransportRejectionReason *string    `json:"transport_rejection_reason"`
	AdminReviewStatus        string     `gorm:"type:varchar(20);not null;default:not_required" json:"admin_review_status"`
	AdminVerifiedBy          *uuid.UUID `gorm:"type:uuid" json:"admin_verified_by"`
	AdminVerifiedAt          *time.Time `json:"admin_verified_at"`
	AdminForwardedBy         *uuid.UUID `gorm:"type:uuid" json:"admin_forwarded_by"`
	AdminForwardedAt         *time.Time `json:"admin_forwarded_at"`
}

type OrderItem struct {
	ID           uuid.UUID `gorm:"type:uuid;primaryKey;default:gen_random_uuid()" json:"id"`
	OrderID      uuid.UUID `gorm:"type:uuid;not null" json:"order_id"`
	ProductID    uuid.UUID `gorm:"type:uuid;not null" json:"product_id"`
	ProductName  string    `gorm:"not null" json:"product_name"`
	SKU          string    `gorm:"not null" json:"sku"`
	Unit         string    `gorm:"not null" json:"unit"`
	Quantity     int       `gorm:"not null" json:"quantity"`
	CreatedAt    time.Time `json:"created_at"`
	UnitPriceTZS int64     `gorm:"not null" json:"unit_price_tzs"`
	LineTotalTZS int64     `gorm:"not null" json:"line_total_tzs"`
}

type OrderMilestone struct {
	ID           uuid.UUID  `gorm:"type:uuid;primaryKey;default:gen_random_uuid()" json:"id"`
	OrderID      uuid.UUID  `gorm:"type:uuid;not null" json:"order_id"`
	Stage        string     `gorm:"not null" json:"stage"`
	Label        string     `gorm:"not null" json:"label"`
	LocationNote *string    `json:"location_note"`
	Completed    bool       `gorm:"not null;default:false" json:"completed"`
	CompletedAt  *time.Time `json:"completed_at"`
}
