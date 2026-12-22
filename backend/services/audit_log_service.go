package services

import (
	"errors"
	"strings"

	"makutano-sys/models"
	"makutano-sys/repositories"

	"github.com/google/uuid"
)

type AuditLogService struct {
	AuditRepo *repositories.AuditLogRepository
}

func NewAuditLogService(repo *repositories.AuditLogRepository) *AuditLogService {
	return &AuditLogService{AuditRepo: repo}
}

func (s *AuditLogService) Record(log *models.AuditLog) error {
	if log == nil {
		return errors.New("audit log information is required")
	}

	if log.ActorID == uuid.Nil {
		return errors.New("actor ID is required")
	}

	if strings.TrimSpace(log.Action) == "" {
		return errors.New("audit action is required")
	}

	if strings.TrimSpace(log.TargetEntity) == "" {
		return errors.New("target entity is required")
	}

	if strings.TrimSpace(log.TargetID) == "" {
		return errors.New("target ID is required")
	}

	return s.AuditRepo.Create(log)
}

func (s *AuditLogService) GetByID(id uuid.UUID) (*models.AuditLog, error) {
	if id == uuid.Nil {
		return nil, errors.New("invalid audit log ID")
	}

	return s.AuditRepo.FindByID(id)
}

func (s *AuditLogService) GetByActor(actorID uuid.UUID) ([]models.AuditLog, error) {
	if actorID == uuid.Nil {
		return nil, errors.New("invalid actor ID")
	}

	return s.AuditRepo.FindByActor(actorID)
}

func (s *AuditLogService) GetByTarget(entity, targetID string) ([]models.AuditLog, error) {
	if strings.TrimSpace(entity) == "" || strings.TrimSpace(targetID) == "" {
		return nil, errors.New("target entity and target ID are required")
	}

	return s.AuditRepo.FindByTarget(entity, targetID)
}

func (s *AuditLogService) GetAll(limit int) ([]models.AuditLog, error) {
	return s.AuditRepo.FindAll(limit)
}