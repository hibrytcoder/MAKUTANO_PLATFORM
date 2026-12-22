package repositories

import (
	"makutano-sys/models"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

type ProductImageRepository struct {
	DB *gorm.DB
}

func NewProductImageRepository(db *gorm.DB) *ProductImageRepository {
	return &ProductImageRepository{DB: db}
}

func (r *ProductImageRepository) Create(image *models.ProductImage) error {
	return r.DB.Create(image).Error
}

func (r *ProductImageRepository) FindByID(id uuid.UUID) (*models.ProductImage, error) {
	var image models.ProductImage

	err := r.DB.First(&image, "id = ?", id).Error
	if err != nil {
		return nil, err
	}

	return &image, nil
}

func (r *ProductImageRepository) FindByProduct(productID uuid.UUID) ([]models.ProductImage, error) {
	var images []models.ProductImage

	err := r.DB.
		Where("product_id = ?", productID).
		Order("sort_order ASC").
		Find(&images).Error

	return images, err
}

func (r *ProductImageRepository) Delete(id uuid.UUID) error {
	return r.DB.Delete(&models.ProductImage{}, "id = ?", id).Error
}