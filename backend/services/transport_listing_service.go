package services

import (
	"errors"
	"strings"

	"makutano-sys/models"
	"makutano-sys/repositories"

	"github.com/google/uuid"
)

type TransportService struct {
	Repo *repositories.TransportRepository
}

func NewTransportService(repo *repositories.TransportRepository) *TransportService {
	return &TransportService{Repo: repo}
}

func (s *TransportService) Create(transport *models.TransportService) error {
	if transport == nil {
		return errors.New("transport service information is required")
	}

	transport.Title = strings.TrimSpace(transport.Title)
	transport.VehicleType = strings.TrimSpace(transport.VehicleType)
	transport.OriginRegion = strings.TrimSpace(transport.OriginRegion)
	transport.DestinationRegion = strings.TrimSpace(transport.DestinationRegion)
	transport.CorridorLabel = strings.TrimSpace(transport.CorridorLabel)

	if transport.Title == "" ||
		transport.VehicleType == "" ||
		transport.OriginRegion == "" ||
		transport.DestinationRegion == "" ||
		transport.CorridorLabel == "" {
		return errors.New("all transport service fields are required")
	}

	if transport.CapacityTons <= 0 || transport.RateTZS <= 0 {
		return errors.New("capacity and rate must be greater than zero")
	}

	transport.Status = "draft"
	transport.IsAvailable = false

	return s.Repo.Create(transport)
}

func (s *TransportService) GetByID(id uuid.UUID) (*models.TransportService, error) {
	if id == uuid.Nil {
		return nil, errors.New("invalid transport ID")
	}

	return s.Repo.FindByID(id)
}

func (s *TransportService) GetPublishedByID(id uuid.UUID) (*models.TransportService, error) {
	if id == uuid.Nil {
		return nil, errors.New("invalid transport service ID")
	}

	return s.Repo.FindPublishedByID(id)
}
func (s *TransportService) GetAvailable() ([]models.TransportService, error) {
	return s.Repo.FindAvailable()
}

func (s *TransportService) GetByRoute(origin, destination string) ([]models.TransportService, error) {
	origin = strings.TrimSpace(origin)
	destination = strings.TrimSpace(destination)

	if origin == "" || destination == "" {
		return nil, errors.New("origin and destination are required")
	}

	return s.Repo.FindByRoute(origin, destination)
}

func (s *TransportService) GetByOperatorID(operatorID uuid.UUID) ([]models.TransportService, error) {
	if operatorID == uuid.Nil {
		return nil, errors.New("invalid transporter profile ID")
	}

	return s.Repo.FindByOperatorID(operatorID)
}

// validateListing checks the fields required for a transport service listing.
func validateListing(transport *models.TransportService) error {
	if transport == nil {
		return errors.New("transport service information is required")
	}

	transport.Title = strings.TrimSpace(transport.Title)
	transport.VehicleType = strings.TrimSpace(transport.VehicleType)
	transport.OriginRegion = strings.TrimSpace(transport.OriginRegion)
	transport.DestinationRegion = strings.TrimSpace(transport.DestinationRegion)
	transport.CorridorLabel = strings.TrimSpace(transport.CorridorLabel)
	transport.EstimatedTransit = strings.TrimSpace(transport.EstimatedTransit)
	transport.Description = strings.TrimSpace(transport.Description)

	if transport.Title == "" ||
		transport.VehicleType == "" ||
		transport.OriginRegion == "" ||
		transport.DestinationRegion == "" ||
		transport.CorridorLabel == "" ||
		transport.EstimatedTransit == "" {
		return errors.New("all required transport service fields must be provided")
	}

	if transport.CapacityTons <= 0 || transport.RateTZS <= 0 {
		return errors.New("capacity and rate must be greater than zero")
	}

	return nil
}

// UpdateOwned edits a draft or rejected service belonging to the transporter.
func (s *TransportService) UpdateOwned(transport *models.TransportService) error {
	if transport == nil || transport.ID == uuid.Nil || transport.OperatorID == uuid.Nil {
		return errors.New("valid transport service and transporter IDs are required")
	}

	if err := validateListing(transport); err != nil {
		return err
	}

	return s.Repo.UpdateOwned(transport)
}

// SubmitOwned submits a draft or rejected service for administrator review.
func (s *TransportService) SubmitOwned(id, operatorID uuid.UUID) error {
	if id == uuid.Nil || operatorID == uuid.Nil {
		return errors.New("valid transport service and transporter IDs are required")
	}

	return s.Repo.SubmitOwned(id, operatorID)
}

// GetPending returns services awaiting administrator review.
func (s *TransportService) GetPending() ([]models.TransportService, error) {
	return s.Repo.FindPending()
}

// Review approves or rejects a pending service.
func (s *TransportService) Review(
	id uuid.UUID,
	adminID uuid.UUID,
	approved bool,
	reason string,
) error {
	if id == uuid.Nil || adminID == uuid.Nil {
		return errors.New("valid transport service and administrator IDs are required")
	}

	reason = strings.TrimSpace(reason)

	if !approved && reason == "" {
		return errors.New("a rejection reason is required")
	}

	return s.Repo.Review(id, adminID, approved, reason)
}

// PublishOwned publishes an approved service belonging to the transporter.
func (s *TransportService) PublishOwned(id, operatorID uuid.UUID) error {
	if id == uuid.Nil || operatorID == uuid.Nil {
		return errors.New("valid transport service and transporter IDs are required")
	}

	return s.Repo.PublishOwned(id, operatorID)
}

// SetAvailabilityOwned updates availability for a published service owned by the transporter.
func (s *TransportService) SetAvailabilityOwned(
	id uuid.UUID,
	operatorID uuid.UUID,
	available bool,
) error {
	if id == uuid.Nil || operatorID == uuid.Nil {
		return errors.New("valid transport service and transporter IDs are required")
	}

	return s.Repo.SetAvailabilityOwned(id, operatorID, available)
}
