package services

import (
	"errors"
	"strings"

	"makutano-sys/models"
	"makutano-sys/repositories"

	"github.com/google/uuid"
)

type ProductImageService struct {
	ImageRepo *repositories.ProductImageRepository
}

func NewProductImageService(repo *repositories.ProductImageRepository) *ProductImageService {
	return &ProductImageService{ImageRepo: repo}
}

func (s *ProductImageService) Create(image *models.ProductImage) error {
	if image == nil {
		return errors.New("product image information is required")
	}

	if image.ProductID == uuid.Nil {
		return errors.New("product ID is required")
	}

	if strings.TrimSpace(image.ImageURL) == "" {
		return errors.New("image URL is required")
	}

	return s.ImageRepo.Create(image)
}

func (s *ProductImageService) GetByID(id uuid.UUID) (*models.ProductImage, error) {
	if id == uuid.Nil {
		return nil, errors.New("invalid image ID")
	}

	return s.ImageRepo.FindByID(id)
}

func (s *ProductImageService) GetByProduct(productID uuid.UUID) ([]models.ProductImage, error) {
	if productID == uuid.Nil {
		return nil, errors.New("invalid product ID")
	}

	return s.ImageRepo.FindByProduct(productID)
}

func (s *ProductImageService) Delete(id uuid.UUID) error {
	if id == uuid.Nil {
		return errors.New("invalid image ID")
	}

	return s.ImageRepo.Delete(id)
}