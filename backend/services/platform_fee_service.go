package services

import (
	"errors"
	"math"

	"makutano-sys/models"
	"makutano-sys/repositories"

	"github.com/google/uuid"
)

type PlatformFeeService struct {
	FeeRepo *repositories.PlatformFeeRepository
}

func NewPlatformFeeService(repo *repositories.PlatformFeeRepository) *PlatformFeeService {
	return &PlatformFeeService{FeeRepo: repo}
}

func (s *PlatformFeeService) Get() (*models.PlatformFeeSetting, error) {
	return s.FeeRepo.Get()
}

func (s *PlatformFeeService) Update(percentage float64, userID uuid.UUID) error {
	if userID == uuid.Nil {
		return errors.New("valid administrator ID is required")
	}

	if math.IsNaN(percentage) || math.IsInf(percentage, 0) ||
		percentage < 0 || percentage > 100 {
		return errors.New("platform fee percentage must be between 0 and 100")
	}

	basisPoints := int(math.Round(percentage * 100))

	return s.FeeRepo.Update(basisPoints, userID)
}
