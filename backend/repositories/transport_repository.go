package repositories

import (
	"errors"
	"time"

	"makutano-sys/models"

	"github.com/google/uuid"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type TransportRepository struct {
	DB *gorm.DB
}

func NewTransportRepository(db *gorm.DB) *TransportRepository {
	return &TransportRepository{DB: db}
}

func (r *TransportRepository) Create(service *models.TransportService) error {
	return r.DB.Create(service).Error
}

// FindByID is an internal lookup. It can retrieve services in any status.
func (r *TransportRepository) FindByID(id uuid.UUID) (*models.TransportService, error) {
	var service models.TransportService

	err := r.DB.First(&service, "id = ?", id).Error
	if err != nil {
		return nil, err
	}

	return &service, nil
}

// FindPublishedByID only exposes published and available services publicly.
func (r *TransportRepository) FindPublishedByID(id uuid.UUID) (*models.TransportService, error) {
	var service models.TransportService

	err := r.DB.Where(
		"id = ? AND status = ? AND is_available = ?",
		id,
		"published",
		true,
	).First(&service).Error

	if err != nil {
		return nil, err
	}

	return &service, nil
}

// FindAvailable returns only published and available services.
func (r *TransportRepository) FindAvailable() ([]models.TransportService, error) {
	var services []models.TransportService

	err := r.DB.Where(
		"status = ? AND is_available = ?",
		"published",
		true,
	).Order("created_at DESC").Find(&services).Error

	return services, err
}

// FindByRoute returns only published and available services on the requested route.
func (r *TransportRepository) FindByRoute(
	origin string,
	destination string,
) ([]models.TransportService, error) {
	var services []models.TransportService

	err := r.DB.Where(
		"status = ? AND is_available = ? AND origin_region = ? AND destination_region = ?",
		"published",
		true,
		origin,
		destination,
	).Order("created_at DESC").Find(&services).Error

	return services, err
}

// FindAvailableByID is retained for compatibility with existing callers.
func (r *TransportRepository) FindAvailableByID(id uuid.UUID) (*models.TransportService, error) {
	return r.FindPublishedByID(id)
}

// FindByOperatorID allows a transporter to view all their own services.
func (r *TransportRepository) FindByOperatorID(
	operatorID uuid.UUID,
) ([]models.TransportService, error) {
	var services []models.TransportService

	err := r.DB.Where(
		"operator_id = ?",
		operatorID,
	).Order("created_at DESC").Find(&services).Error

	return services, err
}

// UpdateOwned allows editing only a draft or rejected listing belonging to the transporter.
func (r *TransportRepository) UpdateOwned(service *models.TransportService) error {
	result := r.DB.Model(&models.TransportService{}).
		Where(
			"id = ? AND operator_id = ? AND status IN ?",
			service.ID,
			service.OperatorID,
			[]string{"draft", "rejected"},
		).
		Updates(map[string]interface{}{
			"title":              service.Title,
			"vehicle_type":       service.VehicleType,
			"capacity_tons":      service.CapacityTons,
			"origin_region":      service.OriginRegion,
			"destination_region": service.DestinationRegion,
			"corridor_label":     service.CorridorLabel,
			"estimated_transit":  service.EstimatedTransit,
			"rate_tzs":           service.RateTZS,
			"image_url":          service.ImageURL,
			"description":        service.Description,
			"updated_at":         time.Now(),
		})

	if result.Error != nil {
		return result.Error
	}
	if result.RowsAffected == 0 {
		return errors.New("transport service not found, not owned by transporter, or cannot be edited in its current status")
	}

	return nil
}

// SubmitOwned moves a draft or rejected listing into admin review.
func (r *TransportRepository) SubmitOwned(id, operatorID uuid.UUID) error {
	now := time.Now()

	result := r.DB.Model(&models.TransportService{}).
		Where(
			"id = ? AND operator_id = ? AND status IN ?",
			id,
			operatorID,
			[]string{"draft", "rejected"},
		).
		Updates(map[string]interface{}{
			"status":           "pending_approval",
			"submitted_at":     now,
			"rejection_reason": nil,
			"reviewed_by":      nil,
			"reviewed_at":      nil,
			"updated_at":       now,
		})

	if result.Error != nil {
		return result.Error
	}
	if result.RowsAffected == 0 {
		return errors.New("transport service not found, not owned by transporter, or cannot be submitted in its current status")
	}

	return nil
}

// FindPending returns listings waiting for administrator review.
func (r *TransportRepository) FindPending() ([]models.TransportService, error) {
	var services []models.TransportService

	err := r.DB.Where(
		"status = ?",
		"pending_approval",
	).Order("submitted_at ASC").Find(&services).Error

	return services, err
}

// Review processes an administrator's approval or rejection decision.
func (r *TransportRepository) Review(
	id uuid.UUID,
	adminID uuid.UUID,
	approved bool,
	reason string,
) error {
	return r.DB.Transaction(func(tx *gorm.DB) error {
		var service models.TransportService

		err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			First(&service, "id = ?", id).Error
		if err != nil {
			return err
		}

		if service.Status != "pending_approval" {
			return errors.New("only pending transport services can be reviewed")
		}

		now := time.Now()
		status := "rejected"
		var rejectionReason interface{} = reason

		if approved {
			status = "approved"
			rejectionReason = nil
		} else if reason == "" {
			return errors.New("a rejection reason is required")
		}

		return tx.Model(&service).Updates(map[string]interface{}{
			"status":           status,
			"reviewed_by":      adminID,
			"reviewed_at":      now,
			"rejection_reason": rejectionReason,
			"updated_at":       now,
		}).Error
	})
}

// PublishOwned allows the transporter to publish only an approved listing they own.
func (r *TransportRepository) PublishOwned(id, operatorID uuid.UUID) error {
	now := time.Now()

	result := r.DB.Model(&models.TransportService{}).
		Where(
			"id = ? AND operator_id = ? AND status = ?",
			id,
			operatorID,
			"approved",
		).
		Updates(map[string]interface{}{
			"status":       "published",
			"is_available": true,
			"published_at": now,
			"updated_at":   now,
		})

	if result.Error != nil {
		return result.Error
	}
	if result.RowsAffected == 0 {
		return errors.New("transport service not found, not owned by transporter, or not approved for publication")
	}

	return nil
}

// SetAvailabilityOwned changes availability only for a published service owned by the transporter.
func (r *TransportRepository) SetAvailabilityOwned(
	id uuid.UUID,
	operatorID uuid.UUID,
	available bool,
) error {
	result := r.DB.Model(&models.TransportService{}).
		Where(
			"id = ? AND operator_id = ? AND status = ?",
			id,
			operatorID,
			"published",
		).
		Updates(map[string]interface{}{
			"is_available": available,
			"updated_at":   time.Now(),
		})

	if result.Error != nil {
		return result.Error
	}
	if result.RowsAffected == 0 {
		return errors.New("published transport service not found or not owned by transporter")
	}

	return nil
}
