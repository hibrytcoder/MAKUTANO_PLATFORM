package repositories

import (
	"errors"

	"makutano-sys/models"

	"github.com/google/uuid"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type ProofOfDeliveryRepository struct {
	DB *gorm.DB
}

func NewProofOfDeliveryRepository(db *gorm.DB) *ProofOfDeliveryRepository {
	return &ProofOfDeliveryRepository{DB: db}
}

// CreateWithDeliveredMilestone records POD and completes the
// Delivered milestone in one atomic database transaction.
func (r *ProofOfDeliveryRepository) CreateWithDeliveredMilestone(
	proof *models.ProofOfDelivery,
) error {
	return r.DB.Transaction(func(tx *gorm.DB) error {
		var order models.Order

		err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Where("id = ? AND buyer_id = ?", proof.OrderID, proof.ConfirmedBy).
			First(&order).Error
		if err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return errors.New("order not found or buyer is not authorized")
			}
			return err
		}

		if order.EscrowStatus != "pod_pending" {
			return errors.New("order is not awaiting delivery confirmation")
		}

		if err := tx.Table("proof_of_delivery").Create(proof).Error; err != nil {
			return err
		}

		result := tx.Model(&models.OrderMilestone{}).
			Where("order_id = ? AND stage = ? AND completed = ?",
				proof.OrderID, "delivered", false).
			Updates(map[string]interface{}{
				"completed":    true,
				"completed_at": proof.ConfirmedAt,
			})

		if result.Error != nil {
			return result.Error
		}
		if result.RowsAffected == 0 {
			return errors.New("pending delivered milestone not found")
		}

		return nil
	})
}
func (r *ProofOfDeliveryRepository) Create(proof *models.ProofOfDelivery) error {
	return r.DB.Create(proof).Error
}

func (r *ProofOfDeliveryRepository) FindByID(id uuid.UUID) (*models.ProofOfDelivery, error) {
	var proof models.ProofOfDelivery

	err := r.DB.First(&proof, "id = ?", id).Error
	if err != nil {
		return nil, err
	}

	return &proof, nil
}

func (r *ProofOfDeliveryRepository) FindByOrder(orderID uuid.UUID) (*models.ProofOfDelivery, error) {
	var proof models.ProofOfDelivery

	err := r.DB.First(&proof, "order_id = ?", orderID).Error
	if err != nil {
		return nil, err
	}

	return &proof, nil
}

func (r *ProofOfDeliveryRepository) Update(proof *models.ProofOfDelivery) error {
	return r.DB.Save(proof).Error
}
