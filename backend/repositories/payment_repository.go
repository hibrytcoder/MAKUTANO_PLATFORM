package repositories

import (
	"errors"
	"strings"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"

	"makutano-sys/models"
)

type PaymentRepository struct {
	DB *gorm.DB
}

func NewPaymentRepository(db *gorm.DB) *PaymentRepository {
	return &PaymentRepository{DB: db}
}

func (r *PaymentRepository) Create(payment *models.Payment) error {
	return r.DB.Create(payment).Error
}

func (r *PaymentRepository) Update(payment *models.Payment) error {
	return r.DB.Save(payment).Error
}

func (r *PaymentRepository) FindByID(id uuid.UUID) (*models.Payment, error) {
	var payment models.Payment

	err := r.DB.First(&payment, "id = ?", id).Error
	if err != nil {
		return nil, err
	}

	return &payment, nil
}

func (r *PaymentRepository) FindByMerchantReference(
	merchantReference string,
) (*models.Payment, error) {
	var payment models.Payment

	err := r.DB.First(
		&payment,
		"merchant_reference = ?",
		merchantReference,
	).Error

	if err != nil {
		return nil, err
	}

	return &payment, nil
}

func (r *PaymentRepository) CreateForInvoice(
	invoiceID uuid.UUID,
	buyerID uuid.UUID,
	paymentRail string,
	payment *models.Payment,
) error {
	rail := strings.TrimSpace(paymentRail)

	if rail != "mobile_money" && rail != "bank_transfer" {
		return errors.New("unsupported payment rail")
	}

	if payment == nil {
		return errors.New("payment details are required")
	}

	return r.DB.Transaction(func(tx *gorm.DB) error {
		// Lock the invoice and verify buyer ownership.
		var invoice models.ProformaInvoice

		if err := tx.Clauses(clause.Locking{
			Strength: "UPDATE",
		}).First(&invoice, "id = ? AND buyer_id = ?", invoiceID, buyerID).Error; err != nil {
			return err
		}

		if invoice.Status != "awaiting_payment" {
			return errors.New("invoice is not awaiting payment")
		}

		if invoice.TotalPayable <= 0 {
			return errors.New("invoice has an invalid payable amount")
		}

		// Lock the order linked to this invoice.
		var order models.Order

		if err := tx.Clauses(clause.Locking{
			Strength: "UPDATE",
		}).First(&order, "proforma_id = ?", invoice.ID).Error; err != nil {
			return err
		}

		if order.BuyerID != invoice.BuyerID ||
			order.SellerID != invoice.SellerID {
			return errors.New("invoice ownership does not match order")
		}

		if order.Status != "awaiting_payment" {
			return errors.New("order is not awaiting payment")
		}

		if order.EscrowStatus != "awaiting_proforma" {
			return errors.New("order is not eligible for payment")
		}

		if order.GrossAmount != invoice.TotalPayable {
			return errors.New("invoice total does not match order total")
		}

		// Prevent another active or successful payment for this order.
		var existing int64

		if err := tx.Model(&models.Payment{}).
			Where(
				"order_id = ? AND status IN ?",
				order.ID,
				[]string{"pending", "processing", "succeeded"},
			).
			Count(&existing).Error; err != nil {
			return err
		}

		if existing > 0 {
			return errors.New("an active or successful payment already exists for this order")
		}

		// Save the buyer's selected rail.
		if err := tx.Model(&models.Order{}).
			Where("id = ?", order.ID).
			Update("payment_rail", rail).Error; err != nil {
			return err
		}

		// The amount always comes from the verified invoice.
		payment.OrderID = order.ID
		payment.PaymentRail = rail
		payment.Amount = invoice.TotalPayable
		payment.Currency = "TZS"
		payment.Status = "pending"

		if err := tx.Create(payment).Error; err != nil {
			return err
		}

		return nil
	})
}

// ConfirmSuccessfulPayment records payment success and marks the invoice paid.
// It deliberately does NOT mark the order as held in escrow.
func (r *PaymentRepository) ConfirmSuccessfulPayment(
	paymentID uuid.UUID,
	providerReference string,
	providerEventID *string,
	amount int64,
	currency string,
) error {
	providerReference = strings.TrimSpace(providerReference)
	if providerReference == "" {
		return errors.New("provider reference is required")
	}

	if providerEventID != nil {
		eventID := strings.TrimSpace(*providerEventID)
		if eventID == "" {
			return errors.New("provider event ID cannot be empty")
		}
		providerEventID = &eventID
	}

	return r.DB.Transaction(func(tx *gorm.DB) error {
		now := time.Now().UTC()

		var payment models.Payment
		if err := tx.Clauses(clause.Locking{
			Strength: "UPDATE",
		}).First(&payment, "id = ?", paymentID).Error; err != nil {
			return err
		}

		if payment.Amount != amount {
			return errors.New("payment amount does not match")
		}

		if strings.TrimSpace(payment.Currency) != strings.TrimSpace(currency) {
			return errors.New("payment currency does not match")
		}

		if payment.Status == "succeeded" {
			if payment.ProviderReference == nil ||
				strings.TrimSpace(*payment.ProviderReference) != providerReference {
				return errors.New("provider reference does not match existing confirmation")
			}

			if (payment.ProviderEventID == nil) != (providerEventID == nil) {
				return errors.New("provider event ID does not match existing confirmation")
			}

			if payment.ProviderEventID != nil &&
				*payment.ProviderEventID != *providerEventID {
				return errors.New("provider event ID does not match existing confirmation")
			}

			return nil
		}

		if payment.Status != "pending" && payment.Status != "processing" {
			return errors.New("payment is not eligible for confirmation")
		}

		var order models.Order
		if err := tx.Clauses(clause.Locking{
			Strength: "UPDATE",
		}).First(&order, "id = ?", payment.OrderID).Error; err != nil {
			return err
		}

		if order.PaymentRail == nil || *order.PaymentRail != payment.PaymentRail {
			return errors.New("payment rail does not match order")
		}

		if order.GrossAmount != payment.Amount {
			return errors.New("payment amount does not match order total")
		}

		if order.EscrowStatus != "awaiting_proforma" {
			return errors.New("order is not awaiting payment")
		}

		if order.ProformaID == nil || *order.ProformaID == uuid.Nil {
			return errors.New("order has no associated proforma invoice")
		}

		var invoice models.ProformaInvoice
		if err := tx.Clauses(clause.Locking{
			Strength: "UPDATE",
		}).First(&invoice, "id = ?", *order.ProformaID).Error; err != nil {
			return err
		}

		if invoice.Status != "awaiting_payment" {
			return errors.New("invoice is not awaiting payment")
		}

		if invoice.BuyerID != order.BuyerID || invoice.SellerID != order.SellerID {
			return errors.New("invoice ownership does not match order")
		}

		if invoice.TotalPayable != payment.Amount {
			return errors.New("invoice total does not match payment")
		}

		payment.Status = "succeeded"
		payment.ProviderReference = &providerReference
		payment.ProviderEventID = providerEventID
		payment.PaidAt = &now
		payment.UpdatedAt = now

		if err := tx.Save(&payment).Error; err != nil {
			return err
		}

		invoice.Status = "paid"
		if err := tx.Save(&invoice).Error; err != nil {
			return err
		}

		return tx.Model(&models.OrderMilestone{}).
			Where("order_id = ? AND stage = ?", order.ID, "payment_confirmation").
			Updates(map[string]interface{}{
				"completed":    true,
				"completed_at": now,
			}).Error
	})
}

func (r *PaymentRepository) ConfirmEscrowHeld(paymentID uuid.UUID) error {
	return r.DB.Transaction(func(tx *gorm.DB) error {
		now := time.Now().UTC()

		var payment models.Payment
		if err := tx.Clauses(clause.Locking{
			Strength: "UPDATE",
		}).First(&payment, "id = ?", paymentID).Error; err != nil {
			return err
		}

		if payment.Status != "succeeded" {
			return errors.New("payment must succeed before escrow can be confirmed")
		}

		if payment.ProviderReference == nil ||
			strings.TrimSpace(*payment.ProviderReference) == "" {
			return errors.New("valid provider reference is required for escrow confirmation")
		}

		var order models.Order
		if err := tx.Clauses(clause.Locking{
			Strength: "UPDATE",
		}).First(&order, "id = ?", payment.OrderID).Error; err != nil {
			return err
		}

		if order.EscrowStatus != "awaiting_proforma" &&
			order.EscrowStatus != "held_in_escrow" {
			return errors.New("order is not eligible for escrow confirmation")
		}

		if order.ProformaID == nil || *order.ProformaID == uuid.Nil {
			return errors.New("order has no associated proforma invoice")
		}

		var invoice models.ProformaInvoice
		if err := tx.First(&invoice, "id = ?", *order.ProformaID).Error; err != nil {
			return err
		}

		if invoice.Status != "paid" {
			return errors.New("invoice must be paid before escrow confirmation")
		}

		if invoice.BuyerID != order.BuyerID ||
			invoice.SellerID != order.SellerID ||
			invoice.TotalPayable != payment.Amount {
			return errors.New("payment, invoice and order details do not match")
		}

		if order.EscrowStatus == "awaiting_proforma" {
			order.EscrowStatus = "held_in_escrow"
			order.PaymentReference = payment.ProviderReference

			if err := tx.Save(&order).Error; err != nil {
				return err
			}

			if err := tx.Model(&models.OrderMilestone{}).
				Where("order_id = ? AND stage = ?", order.ID, "escrow_secured").
				Updates(map[string]interface{}{
					"completed":    true,
					"completed_at": now,
				}).Error; err != nil {
				return err
			}
		}

		// seller_id is a supplier profile ID, not a user ID.
		var supplier models.SupplierProfile
		if err := tx.First(&supplier, "id = ?", order.SellerID).Error; err != nil {
			return err
		}

		notification := models.Notification{
			UserID:  supplier.UserID,
			OrderID: &order.ID,
			Type:    "escrow_payment_secured",
			Title:   "Payment secured in escrow",
			Body: "Payment for order " + order.OrderCode +
				" has been confirmed as held in escrow. You may now begin preparing the order. Funds will be released according to Makutano's delivery and settlement process.",
			DeduplicationKey: "escrow_payment_secured:" + order.ID.String(),
		}

		return tx.Clauses(clause.OnConflict{
			Columns:   []clause.Column{{Name: "deduplication_key"}},
			DoNothing: true,
		}).Create(&notification).Error
	})
}
