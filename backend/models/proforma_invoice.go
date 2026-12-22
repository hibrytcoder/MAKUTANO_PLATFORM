package models

import (
	"time"

	"github.com/google/uuid"
)

type ProformaInvoice struct {
	ID                 uuid.UUID  `gorm:"type:uuid;primaryKey;default:gen_random_uuid()" json:"id"`
	InvoiceNumber      string     `gorm:"unique;not null" json:"invoice_number"`
	BuyerID            uuid.UUID  `gorm:"type:uuid;not null" json:"buyer_id"`
	SellerID           uuid.UUID  `gorm:"type:uuid;not null" json:"seller_id"`
	TransporterID      *uuid.UUID `gorm:"type:uuid" json:"transporter_id"`
	TransportServiceID *uuid.UUID `gorm:"type:uuid" json:"transport_service_id"`
	DeliverySite       string     `gorm:"not null" json:"delivery_site"`
	MaterialSubtotal   int64      `gorm:"column:material_subtotal_tzs;not null" json:"material_subtotal_tzs"`
	TransportFee       int64      `gorm:"column:transport_fee_tzs;not null;default:0" json:"transport_fee_tzs"`
	PlatformFee        int64      `gorm:"column:platform_fee_tzs;not null;default:0" json:"platform_fee_tzs"`
	TotalPayable       int64      `gorm:"column:total_payable_tzs;not null" json:"total_payable_tzs"`
	Status             string     `gorm:"type:proforma_status;not null;default:draft" json:"status"`
	IssuedAt           time.Time  `json:"issued_at"`
	ExpiresAt          *time.Time `json:"expires_at"`
	SellerCompany      string     `gorm:"-" json:"seller_company"`
	AdminReviewStatus  string     `gorm:"type:varchar(20);not null;default:not_submitted" json:"admin_review_status"`
	AdminSubmittedAt   *time.Time `json:"admin_submitted_at"`
	AdminReviewedBy    *uuid.UUID `gorm:"type:uuid" json:"admin_reviewed_by"`
	AdminReviewedAt    *time.Time `json:"admin_reviewed_at"`
	AdminForwardedAt   *time.Time `json:"admin_forwarded_at"`
}

type ProformaLineItem struct {
	ID          uuid.UUID `gorm:"type:uuid;primaryKey;default:gen_random_uuid()" json:"id"`
	ProformaID  uuid.UUID `gorm:"type:uuid;not null" json:"proforma_id"`
	ProductID   uuid.UUID `gorm:"type:uuid;not null" json:"product_id"`
	Description string    `gorm:"not null" json:"description"`
	Quantity    int       `gorm:"not null" json:"quantity"`
	UnitPrice   int64     `gorm:"column:unit_price_tzs;not null" json:"unit_price_tzs"`
	LineTotal   int64     `gorm:"column:line_total_tzs;not null" json:"line_total_tzs"`
}
