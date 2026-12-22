package repositories

import (
	"errors"
	"fmt"
	"time"

	"makutano-sys/models"

	"github.com/google/uuid"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type OrderDeliveryRepository struct {
	DB *gorm.DB
}

func NewOrderDeliveryRepository(db *gorm.DB) *OrderDeliveryRepository {
	return &OrderDeliveryRepository{DB: db}
}

func (r *OrderDeliveryRepository) FindByOrder(orderID uuid.UUID) (*models.OrderDelivery, error) {
	var delivery models.OrderDelivery
	err := r.DB.Where("order_id = ?", orderID).First(&delivery).Error
	return &delivery, err
}

// Prepare saves delivery details only while the order is eligible for dispatch.
func (r *OrderDeliveryRepository) Prepare(delivery *models.OrderDelivery) error {
	if delivery == nil || delivery.OrderID == uuid.Nil {
		return errors.New("valid delivery information is required")
	}

	return r.DB.Transaction(func(tx *gorm.DB) error {
		var order models.Order

		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			First(&order, "id = ?", delivery.OrderID).Error; err != nil {
			return fmt.Errorf("order not found: %w", err)
		}

		if order.EscrowStatus != "held_in_escrow" {
			return errors.New("payment must be secured in escrow before delivery preparation")
		}

		if order.Status != "accepted" &&
			order.Status != "awaiting_payment" &&
			order.Status != "processing" {
			return errors.New("order must be accepted before delivery preparation")
		}

		if order.TransporterID != nil && order.TransportStatus != "accepted" {
			return errors.New("assigned transporter must accept the delivery request first")
		}

		var existing models.OrderDelivery
		err := tx.Where("order_id = ?", delivery.OrderID).First(&existing).Error

		if errors.Is(err, gorm.ErrRecordNotFound) {
			delivery.Status = "prepared"
			return tx.Create(delivery).Error
		}
		if err != nil {
			return err
		}

		if existing.Status == "dispatched" {
			return errors.New("delivery details cannot be changed after dispatch")
		}

		delivery.ID = existing.ID
		delivery.CreatedAt = existing.CreatedAt
		delivery.Status = "prepared"

		return tx.Model(&existing).Updates(map[string]interface{}{
			"submitted_by":       delivery.SubmittedBy,
			"delivery_method":    delivery.DeliveryMethod,
			"driver_name":        delivery.DriverName,
			"driver_phone":       delivery.DriverPhone,
			"vehicle_plate":      delivery.VehiclePlate,
			"tracking_reference": delivery.TrackingReference,
			"estimated_arrival":  delivery.EstimatedArrival,
			"delivery_notes":     delivery.DeliveryNotes,
			"updated_at":         time.Now().UTC(),
		}).Error
	})
}

// Dispatch atomically marks the delivery and dispatched milestone complete.
func (r *OrderDeliveryRepository) Dispatch(orderID uuid.UUID) (*models.OrderDelivery, error) {
	var delivery models.OrderDelivery

	err := r.DB.Transaction(func(tx *gorm.DB) error {
		var order models.Order

		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			First(&order, "id = ?", orderID).Error; err != nil {
			return fmt.Errorf("order not found: %w", err)
		}

		if order.EscrowStatus != "held_in_escrow" {
			return errors.New("payment must remain secured in escrow before dispatch")
		}

		if order.Status != "accepted" &&
			order.Status != "awaiting_payment" &&
			order.Status != "processing" {
			return errors.New("order is not eligible for dispatch")
		}

		if order.TransporterID != nil && order.TransportStatus != "accepted" {
			return errors.New("assigned transporter has not accepted the delivery request")
		}

		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Where("order_id = ?", orderID).First(&delivery).Error; err != nil {
			return errors.New("delivery details must be prepared before dispatch")
		}

		if delivery.Status != "prepared" {
			return errors.New("delivery has already been dispatched")
		}

		now := time.Now().UTC()

		result := tx.Model(&models.OrderDelivery{}).
			Where("id = ? AND status = ?", delivery.ID, "prepared").
			Updates(map[string]interface{}{
				"status":        "dispatched",
				"dispatched_at": now,
				"updated_at":    now,
			})

		if result.Error != nil {
			return result.Error
		}
		if result.RowsAffected != 1 {
			return errors.New("delivery dispatch could not be completed")
		}

		milestone := tx.Model(&models.OrderMilestone{}).
			Where("order_id = ? AND stage = ? AND completed = ?", orderID, "dispatched", false).
			Updates(map[string]interface{}{
				"completed":    true,
				"completed_at": now,
			})

		if milestone.Error != nil {
			return milestone.Error
		}
		if milestone.RowsAffected != 1 {
			return errors.New("pending dispatched milestone not found")
		}

		if err := tx.Model(&models.Order{}).
			Where("id = ?", orderID).
			Updates(map[string]interface{}{
				"status":        "processing",
				"escrow_status": "pod_pending",
			}).Error; err != nil {
			return err
		}

		delivery.Status = "dispatched"
		delivery.DispatchedAt = &now
		delivery.UpdatedAt = now

		return nil
	})

	if err != nil {
		return nil, err
	}

	return &delivery, nil
}
