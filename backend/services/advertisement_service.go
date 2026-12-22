package services

import (
	"errors"
	"strings"
	"time"

	"makutano-sys/models"
	"makutano-sys/repositories"

	"github.com/google/uuid"
)

type AdvertisementService struct {
	Repo *repositories.AdvertisementRepository
}

func NewAdvertisementService(
	repo *repositories.AdvertisementRepository,
) *AdvertisementService {
	return &AdvertisementService{Repo: repo}
}

func (s *AdvertisementService) Create(ad *models.AdBanner) error {
	if ad == nil {
		return errors.New("advertisement information is required")
	}

	ad.Title = strings.TrimSpace(ad.Title)
	ad.ShortCopy = strings.TrimSpace(ad.ShortCopy)
	ad.MediaURL = strings.TrimSpace(ad.MediaURL)

	if ad.CreatedBy == uuid.Nil ||
		ad.Title == "" ||
		ad.ShortCopy == "" ||
		ad.MediaURL == "" {
		return errors.New("required advertisement details are missing")
	}

	if !ad.StartsAt.Before(ad.EndsAt) {
		return errors.New("advertisement start time must be before end time")
	}

	if ad.Status != "active" &&
		ad.Status != "scheduled" &&
		ad.Status != "paused" &&
		ad.Status != "expired" {
		return errors.New("invalid advertisement status")
	}

	return s.Repo.Create(ad)
}

func (s *AdvertisementService) GetByID(
	id uuid.UUID,
) (*models.AdBanner, error) {
	return s.Repo.FindByID(id)
}

func (s *AdvertisementService) GetActive() ([]models.AdBanner, error) {
	return s.Repo.FindActive()
}

func (s *AdvertisementService) GetAll() ([]models.AdBanner, error) {
	return s.Repo.FindAll()
}

func (s *AdvertisementService) Update(ad *models.AdBanner) error {
	if ad == nil || ad.ID == uuid.Nil {
		return errors.New("valid advertisement information is required")
	}

	if strings.TrimSpace(ad.Title) == "" ||
		strings.TrimSpace(ad.MediaURL) == "" {
		return errors.New("advertisement title and media URL are required")
	}

	if !ad.StartsAt.Before(ad.EndsAt) {
		return errors.New("advertisement start time must be before end time")
	}

	if ad.Status != "active" &&
		ad.Status != "scheduled" &&
		ad.Status != "paused" &&
		ad.Status != "expired" {
		return errors.New("invalid advertisement status")
	}

	return s.Repo.Update(ad)
}

func (s *AdvertisementService) IsCurrentlyRunning(ad *models.AdBanner) bool {
	if ad == nil {
		return false
	}

	now := time.Now()

	return ad.Status == "active" &&
		!now.Before(ad.StartsAt) &&
		!now.After(ad.EndsAt)
}
