package repositories

import (
	"makutano-sys/models"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

type OrderMilestoneRepository struct {
	DB *gorm.DB
}

func NewOrderMilestoneRepository(db *gorm.DB) *OrderMilestoneRepository {
	return &OrderMilestoneRepository{DB: db}
}

func (r *OrderMilestoneRepository) Create(milestone *models.OrderMilestone) error {
	return r.DB.Create(milestone).Error
}

func (r *OrderMilestoneRepository) FindByID(id uuid.UUID) (*models.OrderMilestone, error) {
	var milestone models.OrderMilestone

	err := r.DB.First(&milestone, "id = ?", id).Error
	if err != nil {
		return nil, err
	}

	return &milestone, nil
}

func (r *OrderMilestoneRepository) FindByOrder(orderID uuid.UUID) ([]models.OrderMilestone, error) {
	var milestones []models.OrderMilestone

	err := r.DB.
		Where("order_id = ?", orderID).
		Order("CASE stage WHEN 'order_placed' THEN 1 WHEN 'payment_confirmation' THEN 2 WHEN 'escrow_secured' THEN 3 WHEN 'order_processing' THEN 4 WHEN 'dispatched' THEN 5 WHEN 'delivered' THEN 6 ELSE 7 END ASC").
		Find(&milestones).Error

	return milestones, err
}

func (r *OrderMilestoneRepository) Update(milestone *models.OrderMilestone) error {
	return r.DB.Save(milestone).Error
}
