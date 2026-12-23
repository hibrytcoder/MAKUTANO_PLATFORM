package repositories

import (
	"errors"
	"makutano-sys/models"

	"github.com/google/uuid"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type ProductImageRepository struct {
	DB *gorm.DB
}

func NewProductImageRepository(db *gorm.DB) *ProductImageRepository {
	return &ProductImageRepository{DB: db}
}

func (r *ProductImageRepository) Create(image *models.ProductImage) error {
	return r.DB.Transaction(func(tx *gorm.DB) error {
		var product models.Product
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Select("id").
			First(&product, "id = ?", image.ProductID).Error; err != nil {
			return err
		}

		var imageCount int64
		if err := tx.Model(&models.ProductImage{}).
			Where("product_id = ?", image.ProductID).
			Count(&imageCount).Error; err != nil {
			return err
		}

		var maxSortOrder int
		if err := tx.Model(&models.ProductImage{}).
			Where("product_id = ?", image.ProductID).
			Select("COALESCE(MAX(sort_order), -1)").
			Scan(&maxSortOrder).Error; err != nil {
			return err
		}

		image.SortOrder = maxSortOrder + 1

		if imageCount == 0 {
			image.IsPrimary = true
		}

		if image.IsPrimary {
			if err := tx.Model(&models.ProductImage{}).
				Where("product_id = ?", image.ProductID).
				Update("is_primary", false).Error; err != nil {
				return err
			}
		}

		return tx.Create(image).Error
	})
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
	return r.DB.Transaction(func(tx *gorm.DB) error {
		// Read the product ID so we know which product row to lock.
		var image models.ProductImage
		if err := tx.First(&image, "id = ?", id).Error; err != nil {
			return err
		}

		var product models.Product
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Select("id").
			First(&product, "id = ?", image.ProductID).Error; err != nil {
			return err
		}

		// Re-read the image after acquiring the product lock.
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			First(&image, "id = ?", id).Error; err != nil {
			return err
		}

		if err := tx.Delete(&models.ProductImage{}, "id = ?", id).Error; err != nil {
			return err
		}

		if image.IsPrimary {
			// Clear any remaining primary flags before promoting one image.
			if err := tx.Model(&models.ProductImage{}).
				Where("product_id = ?", image.ProductID).
				Update("is_primary", false).Error; err != nil {
				return err
			}

			var nextImage models.ProductImage
			err := tx.
				Where("product_id = ?", image.ProductID).
				Order("sort_order ASC").
				Order("id ASC").
				First(&nextImage).Error

			if err != nil && !errors.Is(err, gorm.ErrRecordNotFound) {
				return err
			}

			if err == nil {
				if err := tx.Model(&nextImage).
					Update("is_primary", true).Error; err != nil {
					return err
				}
			}
		}

		return nil
	})
}
