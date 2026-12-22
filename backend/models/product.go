package models

import (
	"time"

	"github.com/google/uuid"
)

type Product struct {
	ID             uuid.UUID      `gorm:"type:uuid;primaryKey;default:gen_random_uuid()" json:"id"`
	SupplierID     uuid.UUID      `gorm:"type:uuid;not null" json:"supplier_id"`
	SKU            string         `gorm:"unique;not null" json:"sku"`
	Name           string         `gorm:"not null" json:"name"`
	Description    *string        `json:"description"`
	Category       string         `gorm:"type:product_category;not null" json:"category"`
	Subcategory    string         `gorm:"not null" json:"subcategory"`
	Unit           string         `gorm:"not null" json:"unit"`
	RetailPriceTZS int64          `gorm:"not null" json:"retail_price_tzs"`
	B2BPriceTZS    int64          `gorm:"column:b2b_price_tzs;not null" json:"b2b_price_tzs"`
	B2BMOQ         int            `gorm:"column:b2b_moq;not null;default:1" json:"b2b_moq"`
	StockCount     int            `gorm:"not null;default:0" json:"stock_count"`
	ReservedStock  int            `gorm:"not null;default:0" json:"-"`
	DepotLocation  string         `gorm:"not null" json:"depot_location"`
	Rating         float64        `gorm:"type:numeric(3,2);default:0" json:"rating"`
	ReviewCount    int            `gorm:"default:0" json:"review_count"`
	IsActive       bool           `gorm:"not null;default:true" json:"is_active"`
	CreatedAt      time.Time      `json:"created_at"`
	Images         []ProductImage `gorm:"-" json:"images"`
}

type ProductImage struct {
	ID        uuid.UUID `gorm:"type:uuid;primaryKey;default:gen_random_uuid()" json:"id"`
	ProductID uuid.UUID `gorm:"type:uuid;not null" json:"product_id"`
	ImageURL  string    `gorm:"not null" json:"image_url"`
	IsPrimary bool      `gorm:"not null;default:false" json:"is_primary"`
	SortOrder int       `gorm:"not null;default:0" json:"sort_order"`
}
