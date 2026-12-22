package repositories

import (
	"makutano-sys/models"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

type TransporterRepository struct {
	DB *gorm.DB
}

func NewTransporterRepository(db *gorm.DB) *TransporterRepository {
	return &TransporterRepository{DB: db}
}

func (r *TransporterRepository) Create(transporter *models.TransporterProfile) error {
	return r.DB.Create(transporter).Error
}

func (r *TransporterRepository) FindByID(id uuid.UUID) (*models.TransporterProfile, error) {
	var transporter models.TransporterProfile
	err := r.DB.First(&transporter, "id = ?", id).Error
	return &transporter, err
}

func (r *TransporterRepository) FindByUserID(userID uuid.UUID) (*models.TransporterProfile, error) {
	var transporter models.TransporterProfile
	err := r.DB.Where("user_id = ?", userID).First(&transporter).Error
	return &transporter, err
}

func (r *TransporterRepository) FindAll() ([]models.TransporterProfile, error) {
	var transporters []models.TransporterProfile
	err := r.DB.Find(&transporters).Error
	return transporters, err
}
