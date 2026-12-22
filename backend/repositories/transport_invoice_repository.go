package repositories

import (
	"fmt"
	"time"

	"makutano-sys/models"

	"github.com/google/uuid"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type TransportInvoiceRepository struct {
	DB *gorm.DB
}

func NewTransportInvoiceRepository(db *gorm.DB) *TransportInvoiceRepository {
	return &TransportInvoiceRepository{DB: db}
}

// CreateForAcceptedOrder creates one invoice for an accepted transport assignment.
// The order row lock prevents concurrent duplicate invoice creation.
func (r *TransportInvoiceRepository) CreateForAcceptedOrder(
	orderID uuid.UUID,
	transporterID uuid.UUID,
) (*models.TransportInvoice, error) {
	var invoice models.TransportInvoice

	err := r.DB.Transaction(func(tx *gorm.DB) error {
		var order models.Order

		err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Where(
				"id = ? AND transporter_id = ? AND transport_status = ?",
				orderID,
				transporterID,
				"accepted",
			).
			First(&order).Error

		if err != nil {
			if err == gorm.ErrRecordNotFound {
				return fmt.Errorf("accepted transport assignment not found")
			}
			return err
		}

		// Return the existing invoice instead of creating a duplicate.
		err = tx.Where(
			"order_id = ? AND transporter_id = ?",
			order.ID,
			transporterID,
		).First(&invoice).Error

		if err == nil {
			return nil
		}
		if err != gorm.ErrRecordNotFound {
			return err
		}

		if order.FleetPayout <= 0 {
			return fmt.Errorf("this transport assignment has no valid transport charge")
		}

		if order.TransportServiceID == nil {
			return fmt.Errorf("transport service information is missing")
		}

		var transporter models.TransporterProfile
		if err := tx.Where(
			"id = ? AND is_verified = ?",
			transporterID,
			true,
		).First(&transporter).Error; err != nil {
			return fmt.Errorf("verified transporter profile not found")
		}

		var transportService models.TransportService
		if err := tx.Where(
			"id = ? AND operator_id = ?",
			*order.TransportServiceID,
			transporterID,
		).First(&transportService).Error; err != nil {
			return fmt.Errorf("assigned transport service not found")
		}

		var feeSetting models.PlatformFeeSetting
		if err := tx.Clauses(clause.Locking{Strength: "SHARE"}).
			First(&feeSetting, "id = ?", 1).Error; err != nil {
			return fmt.Errorf("platform fee configuration could not be loaded")
		}

		if feeSetting.FeeBasisPoints < 0 || feeSetting.FeeBasisPoints > 10000 {
			return fmt.Errorf("invalid platform fee configuration")
		}

		charge := order.FleetPayout
		fee := calculatePlatformFee(charge, feeSetting.FeeBasisPoints)
		net := charge - fee

		invoice = models.TransportInvoice{
			InvoiceNumber:             fmt.Sprintf("TRN-%s-%s", time.Now().Format("20060102"), uuid.NewString()[:8]),
			OrderID:                   order.ID,
			TransporterID:             transporterID,
			BuyerID:                   order.BuyerID,
			TransportServiceID:        *order.TransportServiceID,
			ServiceTitle:              transportService.Title,
			CorridorLabel:             transportService.CorridorLabel,
			TransportChargeTZS:        charge,
			PlatformFeeBasisPoints:    feeSetting.FeeBasisPoints,
			PlatformFeeTZS:            fee,
			TransporterNetEarningsTZS: net,
			TotalPayableTZS:           charge,
			Status:                    "issued",
			IssuedAt:                  time.Now(),
		}

		if err := tx.Create(&invoice).Error; err != nil {
			return err
		}

		return nil
	})

	if err != nil {
		return nil, err
	}

	return &invoice, nil
}

// calculatePlatformFee uses integer arithmetic and avoids charge*basisPoints overflow.
func calculatePlatformFee(charge int64, basisPoints int) int64 {
	whole := (charge / 10000) * int64(basisPoints)
	remainder := ((charge%10000)*int64(basisPoints) + 5000) / 10000
	return whole + remainder
}

func (r *TransportInvoiceRepository) FindByTransporterID(
	transporterID uuid.UUID,
) ([]models.TransportInvoice, error) {
	var invoices []models.TransportInvoice

	err := r.DB.
		Where("transporter_id = ?", transporterID).
		Order("issued_at DESC").
		Find(&invoices).Error

	return invoices, err
}

func (r *TransportInvoiceRepository) FindByIDAndTransporterID(
	invoiceID uuid.UUID,
	transporterID uuid.UUID,
) (*models.TransportInvoice, error) {
	var invoice models.TransportInvoice

	err := r.DB.Where(
		"id = ? AND transporter_id = ?",
		invoiceID,
		transporterID,
	).First(&invoice).Error

	if err != nil {
		return nil, err
	}

	return &invoice, nil
}
