package repositories

import (
	"time"

	"makutano-sys/models"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

type AdvertisementRepository struct {
	DB *gorm.DB
}

func NewAdvertisementRepository(db *gorm.DB) *AdvertisementRepository {
	return &AdvertisementRepository{DB: db}
}

func (r *AdvertisementRepository) Create(ad *models.AdBanner) error {
	return r.DB.Create(ad).Error
}

func (r *AdvertisementRepository) FindByID(id uuid.UUID) (*models.AdBanner, error) {
	var ad models.AdBanner
	err := r.DB.First(&ad, "id = ?", id).Error
	return &ad, err
}

func (r *AdvertisementRepository) FindActive() ([]models.AdBanner, error) {
	var ads []models.AdBanner
	now := time.Now()

	err := r.DB.Where(
		"status = ? AND starts_at <= ? AND ends_at >= ?",
		"active", now, now,
	).Find(&ads).Error

	return ads, err
}

func (r *AdvertisementRepository) FindAll() ([]models.AdBanner, error) {
	var ads []models.AdBanner
	err := r.DB.Order("created_at DESC").Find(&ads).Error
	return ads, err
}

func (r *AdvertisementRepository) Update(ad *models.AdBanner) error {
	return r.DB.Save(ad).Error
}


