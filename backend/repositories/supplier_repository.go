package repositories

import (
	"makutano-sys/models"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

type SupplierRepository struct {
	DB *gorm.DB
}

func NewSupplierRepository(db *gorm.DB) *SupplierRepository {
	return &SupplierRepository{DB: db}
}

func (r *SupplierRepository) Create(supplier *models.SupplierProfile) error {
	return r.DB.Create(supplier).Error
}

func (r *SupplierRepository) FindByID(id uuid.UUID) (*models.SupplierProfile, error) {
	var supplier models.SupplierProfile
	err := r.DB.First(&supplier, "id = ?", id).Error
	return &supplier, err
}

func (r *SupplierRepository) FindByUserID(userID uuid.UUID) (*models.SupplierProfile, error) {
	var supplier models.SupplierProfile
	err := r.DB.Where("user_id = ?", userID).First(&supplier).Error
	return &supplier, err
}

func (r *SupplierRepository) FindAll() ([]models.SupplierProfile, error) {
	var suppliers []models.SupplierProfile
	err := r.DB.Find(&suppliers).Error
	return suppliers, err
}

// FindByIDs retrieves multiple supplier profiles in one database query.
func (r *SupplierRepository) FindByIDs(ids []uuid.UUID) ([]models.SupplierProfile, error) {
	var suppliers []models.SupplierProfile

	if len(ids) == 0 {
		return suppliers, nil
	}

	err := r.DB.Where("id IN ?", ids).Find(&suppliers).Error
	return suppliers, err
}
