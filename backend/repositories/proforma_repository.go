package repositories

import (
	"fmt"
	"strings"
	"time"

	"makutano-sys/models"

	"github.com/google/uuid"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type ProformaRepository struct {
	DB *gorm.DB
}

func NewProformaRepository(db *gorm.DB) *ProformaRepository {
	return &ProformaRepository{DB: db}
}

func (r *ProformaRepository) CreateWithItems(
	invoice *models.ProformaInvoice,
	items []models.ProformaLineItem,
) error {
	return r.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(invoice).Error; err != nil {
			return err
		}

		for i := range items {
			items[i].ProformaID = invoice.ID
		}

		if len(items) > 0 {
			if err := tx.Create(&items).Error; err != nil {
				return err
			}
		}

		return nil
	})
}

func (r *ProformaRepository) FindByID(id uuid.UUID) (*models.ProformaInvoice, error) {
	var invoice models.ProformaInvoice
	err := r.DB.First(&invoice, "id = ?", id).Error
	return &invoice, err
}

func (r *ProformaRepository) FindByBuyer(buyerID uuid.UUID) ([]models.ProformaInvoice, error) {
	var invoices []models.ProformaInvoice
	err := r.DB.Where("buyer_id = ? AND status = ?", buyerID, "awaiting_payment").
		Order("issued_at DESC").Find(&invoices).Error
	return invoices, err
}

func (r *ProformaRepository) FindItems(invoiceID uuid.UUID) ([]models.ProformaLineItem, error) {
	var items []models.ProformaLineItem
	err := r.DB.Where("proforma_id = ?", invoiceID).Find(&items).Error
	return items, err
}

func (r *ProformaRepository) FindByIDAndBuyer(
	id uuid.UUID,
	buyerID uuid.UUID,
) (*models.ProformaInvoice, error) {
	var invoice models.ProformaInvoice

	err := r.DB.Where(
		"id = ? AND buyer_id = ? AND status = ?",
		id,
		buyerID,
		"awaiting_payment",
	).First(&invoice).Error

	if err != nil {
		return nil, err
	}

	var supplier models.SupplierProfile

	err = r.DB.Select("company_name").
		First(&supplier, "id = ?", invoice.SellerID).Error

	if err != nil {
		return nil, err
	}

	invoice.SellerCompany = supplier.CompanyName

	return &invoice, nil
}

// CreateForAcceptedOrder creates a supplier proforma from an accepted order.
// The order lock and transaction prevent duplicate invoice creation.
func (r *ProformaRepository) CreateForAcceptedOrder(
	orderID uuid.UUID,
	supplierID uuid.UUID,
) (*models.ProformaInvoice, error) {
	var invoice *models.ProformaInvoice

	err := r.DB.Transaction(func(tx *gorm.DB) error {
		var order models.Order

		err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Where("id = ? AND seller_id = ?", orderID, supplierID).
			First(&order).Error
		if err != nil {
			if err == gorm.ErrRecordNotFound {
				return fmt.Errorf("order not found for this supplier")
			}
			return err
		}

		created, err := r.CreateForAcceptedOrderTx(tx, &order, supplierID)
		if err != nil {
			return err
		}

		invoice = created
		return nil
	})

	return invoice, err
}

// CreateForAcceptedOrderTx creates and links an invoice inside an existing transaction.
func (r *ProformaRepository) CreateForAcceptedOrderTx(
	tx *gorm.DB,
	order *models.Order,
	supplierID uuid.UUID,
) (*models.ProformaInvoice, error) {
	if order == nil || order.Status != "accepted" {
		return nil, fmt.Errorf("only accepted orders can receive a proforma invoice")
	}

	if order.SellerID != supplierID {
		return nil, fmt.Errorf("you are not authorized to invoice this order")
	}

	if order.ProformaID != nil {
		return nil, fmt.Errorf("a proforma invoice already exists for this order")
	}

	if order.DeliverySite == nil || strings.TrimSpace(*order.DeliverySite) == "" {
		return nil, fmt.Errorf("order delivery location is missing")
	}

	var orderItems []models.OrderItem
	if err := tx.Where("order_id = ?", order.ID).
		Order("created_at ASC").
		Find(&orderItems).Error; err != nil {
		return nil, err
	}

	if len(orderItems) == 0 {
		return nil, fmt.Errorf("order has no items")
	}

	var subtotal int64
	maxInt64 := int64(^uint64(0) >> 1)
	lineItems := make([]models.ProformaLineItem, 0, len(orderItems))

	for _, item := range orderItems {
		if item.Quantity <= 0 || item.UnitPriceTZS <= 0 || item.LineTotalTZS <= 0 {
			return nil, fmt.Errorf("order contains an invalid item")
		}

		if subtotal > maxInt64-item.LineTotalTZS {
			return nil, fmt.Errorf("order subtotal exceeds the supported amount")
		}

		subtotal += item.LineTotalTZS

		lineItems = append(lineItems, models.ProformaLineItem{
			ProductID:   item.ProductID,
			Description: item.ProductName,
			Quantity:    item.Quantity,
			UnitPrice:   item.UnitPriceTZS,
			LineTotal:   item.LineTotalTZS,
		})
	}

	if subtotal <= 0 || order.FleetPayout < 0 {
		return nil, fmt.Errorf("order contains invalid payable amounts")
	}

	if subtotal > maxInt64-order.FleetPayout {
		return nil, fmt.Errorf("order total exceeds the supported amount")
	}

	total := subtotal + order.FleetPayout
	if total <= 0 || order.GrossAmount != total {
		return nil, fmt.Errorf("order totals do not match the saved order items")
	}

	var feeSetting models.PlatformFeeSetting
	if err := tx.Clauses(clause.Locking{Strength: "SHARE"}).
		First(&feeSetting, "id = ?", 1).Error; err != nil {
		return nil, fmt.Errorf("platform fee configuration could not be loaded")
	}

	if feeSetting.FeeBasisPoints < 0 || feeSetting.FeeBasisPoints > 10000 {
		return nil, fmt.Errorf("invalid platform fee configuration")
	}

	supplierFee := calculatePlatformFee(subtotal, feeSetting.FeeBasisPoints)
	if supplierFee > subtotal {
		return nil, fmt.Errorf("supplier commission exceeds the material subtotal")
	}

	createdInvoice := &models.ProformaInvoice{
		InvoiceNumber:      "PF-" + uuid.NewString(),
		BuyerID:            order.BuyerID,
		SellerID:           order.SellerID,
		TransporterID:      order.TransporterID,
		TransportServiceID: order.TransportServiceID,
		DeliverySite:       strings.TrimSpace(*order.DeliverySite),
		MaterialSubtotal:   subtotal,
		TransportFee:       order.FleetPayout,
		PlatformFee:        0,
		TotalPayable:       total,
		Status:             "draft",
		IssuedAt:           time.Now(),
	}

	if err := tx.Create(createdInvoice).Error; err != nil {
		return nil, err
	}

	for i := range lineItems {
		lineItems[i].ProformaID = createdInvoice.ID
	}

	if err := tx.Create(&lineItems).Error; err != nil {
		return nil, err
	}

	result := tx.Model(&models.Order{}).
		Where("id = ? AND seller_id = ? AND proforma_id IS NULL AND status = ?",
			order.ID, supplierID, "accepted").
		Updates(map[string]interface{}{
			"proforma_id":       createdInvoice.ID,
			"status":            "accepted",
			"owner_fee_tzs":     supplierFee,
			"seller_payout_tzs": subtotal - supplierFee,
		})

	if result.Error != nil {
		return nil, result.Error
	}
	if result.RowsAffected != 1 {
		return nil, fmt.Errorf("order invoice link could not be completed")
	}

	return createdInvoice, nil
}

// FindByIDAndSupplier returns an invoice only when it belongs to this supplier.
func (r *ProformaRepository) FindByIDAndSupplier(
	id uuid.UUID,
	supplierID uuid.UUID,
) (*models.ProformaInvoice, error) {
	var invoice models.ProformaInvoice

	err := r.DB.Where(
		"id = ? AND seller_id = ?",
		id,
		supplierID,
	).First(&invoice).Error

	return &invoice, err
}

// SendToBuyer atomically makes the invoice payable and updates its order.
func (r *ProformaRepository) SendToBuyer(
	invoiceID uuid.UUID,
	supplierID uuid.UUID,
) error {
	return r.DB.Transaction(func(tx *gorm.DB) error {
		var invoice models.ProformaInvoice

		err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Where("id = ? AND seller_id = ?", invoiceID, supplierID).
			First(&invoice).Error
		if err != nil {
			if err == gorm.ErrRecordNotFound {
				return fmt.Errorf("invoice not found for this supplier")
			}
			return err
		}

		if invoice.Status != "draft" {
			return fmt.Errorf("only draft invoices can be sent")
		}

		var order models.Order

		err = tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Where(
				"proforma_id = ? AND seller_id = ?",
				invoice.ID,
				supplierID,
			).
			First(&order).Error
		if err != nil {
			if err == gorm.ErrRecordNotFound {
				return fmt.Errorf("associated order was not found")
			}
			return err
		}

		if order.Status != "accepted" {
			return fmt.Errorf("associated order is not accepted")
		}

		invoice.Status = "awaiting_payment"
		if err := tx.Save(&invoice).Error; err != nil {
			return err
		}

		result := tx.Model(&models.Order{}).
			Where(
				"id = ? AND seller_id = ? AND proforma_id = ? AND status = ?",
				order.ID,
				supplierID,
				invoice.ID,
				"accepted",
			).
			Update("status", "awaiting_payment")

		if result.Error != nil {
			return result.Error
		}

		if result.RowsAffected != 1 {
			return fmt.Errorf("order status could not be updated")
		}

		return nil
	})
}
