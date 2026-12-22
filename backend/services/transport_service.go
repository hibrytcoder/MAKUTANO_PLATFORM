package services

import (
	"errors"
	"strings"
	"time"

	"makutano-sys/models"
	"makutano-sys/repositories"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

type TransporterService struct {
	TransporterRepo *repositories.TransporterRepository
	UserRepo        *repositories.UserRepository
}

func NewTransporterService(
	transporterRepo *repositories.TransporterRepository,
	userRepo *repositories.UserRepository,
) *TransporterService {
	return &TransporterService{
		TransporterRepo: transporterRepo,
		UserRepo:        userRepo,
	}
}

func (s *TransporterService) Create(transporter *models.TransporterProfile) error {
	if transporter == nil {
		return errors.New("transporter information is required")
	}

	transporter.CompanyName = strings.TrimSpace(transporter.CompanyName)
	transporter.TINNumber = strings.TrimSpace(transporter.TINNumber)
	transporter.FleetType = strings.TrimSpace(transporter.FleetType)

	if transporter.UserID == uuid.Nil {
		return errors.New("authenticated user is required")
	}

	if err := validateSettlement(transporter.SettlementMethod, &transporter.SettlementBank, &transporter.SettlementAccount, &transporter.SettlementProvider, &transporter.SettlementPhone); err != nil {
		return err
	}

	if transporter.CompanyName == "" ||
		transporter.TINNumber == "" ||
		transporter.FleetType == "" ||
		transporter.CapacityTons <= 0 ||
		len(transporter.PrimaryCorridors) == 0 {
		return errors.New("all transporter application fields are required")
	}

	user, err := s.UserRepo.FindByID(transporter.UserID)
	if err != nil {
		return err
	}

	if user.Role != "buyer" {
		return errors.New("only buyer accounts can apply for transporter status")
	}

	existing, err := s.TransporterRepo.FindByUserID(transporter.UserID)
	if err == nil && existing != nil {
		return errors.New("you already have a transporter application")
	}

	if err != nil && !errors.Is(err, gorm.ErrRecordNotFound) {
		return err
	}

	transporter.IsVerified = false
	transporter.VerifiedBy = nil
	transporter.VerifiedAt = nil

	return s.TransporterRepo.Create(transporter)
}

func (s *TransporterService) Approve(
	transporterID uuid.UUID,
	adminID uuid.UUID,
) (*models.TransporterProfile, error) {
	if transporterID == uuid.Nil || adminID == uuid.Nil {
		return nil, errors.New("invalid transporter or administrator ID")
	}

	var transporter models.TransporterProfile
	now := time.Now()

	err := s.TransporterRepo.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.First(&transporter, "id = ?", transporterID).Error; err != nil {
			return err
		}

		if transporter.IsVerified {
			return errors.New("transporter application is already approved")
		}

		var user models.User
		if err := tx.First(&user, "id = ?", transporter.UserID).Error; err != nil {
			return err
		}

		if user.Role != "buyer" {
			return errors.New("transporter account is not eligible for approval")
		}

		if err := tx.Model(&models.TransporterProfile{}).
			Where("id = ?", transporterID).
			Updates(map[string]interface{}{
				"is_verified": true,
				"verified_by": adminID,
				"verified_at": now,
			}).Error; err != nil {
			return err
		}

		result := tx.Exec(
			"UPDATE users SET role = ?::user_role, updated_at = ? WHERE id = ?",
			"transporter", now, transporter.UserID,
		)

		if result.Error != nil {
			return result.Error
		}

		if result.RowsAffected != 1 {
			return errors.New("transporter account could not be updated")
		}

		transporter.IsVerified = true
		transporter.VerifiedBy = &adminID
		transporter.VerifiedAt = &now

		return nil
	})

	if err != nil {
		return nil, err
	}

	return &transporter, nil
}

func (s *TransporterService) GetByID(id uuid.UUID) (*models.TransporterProfile, error) {
	if id == uuid.Nil {
		return nil, errors.New("invalid transporter ID")
	}

	return s.TransporterRepo.FindByID(id)
}

func (s *TransporterService) GetByUserID(userID uuid.UUID) (*models.TransporterProfile, error) {
	if userID == uuid.Nil {
		return nil, errors.New("invalid user ID")
	}

	return s.TransporterRepo.FindByUserID(userID)
}

func (s *TransporterService) GetAll() ([]models.TransporterProfile, error) {
	return s.TransporterRepo.FindAll()
}
