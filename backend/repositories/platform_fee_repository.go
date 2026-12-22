package repositories

import (
	"makutano-sys/models"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

type PlatformFeeRepository struct {
	DB *gorm.DB
}

func NewPlatformFeeRepository(db *gorm.DB) *PlatformFeeRepository {
	return &PlatformFeeRepository{DB: db}
}

func (r *PlatformFeeRepository) Get() (*models.PlatformFeeSetting, error) {
	var setting models.PlatformFeeSetting

	if err := r.DB.First(&setting, "id = ?", 1).Error; err != nil {
		return nil, err
	}

	return &setting, nil
}

func (r *PlatformFeeRepository) Update(basisPoints int, userID uuid.UUID) error {
	return r.DB.Model(&models.PlatformFeeSetting{}).
		Where("id = ?", 1).
		Updates(map[string]interface{}{
			"fee_basis_points": basisPoints,
			"updated_by":       userID,
			"updated_at":       gorm.Expr("NOW()"),
		}).Error
}
