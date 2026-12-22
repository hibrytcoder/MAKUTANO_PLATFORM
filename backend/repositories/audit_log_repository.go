package repositories

import (
	"makutano-sys/models"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

type AuditLogRepository struct {
	DB *gorm.DB
}

func NewAuditLogRepository(db *gorm.DB) *AuditLogRepository {
	return &AuditLogRepository{DB: db}
}

func (r *AuditLogRepository) Create(log *models.AuditLog) error {
	return r.DB.Create(log).Error
}

func (r *AuditLogRepository) FindByID(id uuid.UUID) (*models.AuditLog, error) {
	var log models.AuditLog

	err := r.DB.First(&log, "id = ?", id).Error
	if err != nil {
		return nil, err
	}

	return &log, nil
}

func (r *AuditLogRepository) FindByActor(actorID uuid.UUID) ([]models.AuditLog, error) {
	var logs []models.AuditLog

	err := r.DB.
		Where("actor_id = ?", actorID).
		Order("created_at DESC").
		Find(&logs).Error

	return logs, err
}

func (r *AuditLogRepository) FindByTarget(entity, targetID string) ([]models.AuditLog, error) {
	var logs []models.AuditLog

	err := r.DB.
		Where("target_entity = ? AND target_id = ?", entity, targetID).
		Order("created_at DESC").
		Find(&logs).Error

	return logs, err
}

func (r *AuditLogRepository) FindAll(limit int) ([]models.AuditLog, error) {
	var logs []models.AuditLog

	if limit <= 0 || limit > 500 {
		limit = 100
	}

	err := r.DB.
		Order("created_at DESC").
		Limit(limit).
		Find(&logs).Error

	return logs, err
}