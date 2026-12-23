package services

import (
	"errors"
	"log"
	"strings"
	"time"

	"makutano-sys/models"
	"makutano-sys/repositories"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

type TransporterService struct {
	TransporterRepo     *repositories.TransporterRepository
	UserRepo            *repositories.UserRepository
	NotificationService *NotificationService
}

func NewTransporterService(
	transporterRepo *repositories.TransporterRepository,
	userRepo *repositories.UserRepository,
	notificationService *NotificationService,
) *TransporterService {
	return &TransporterService{
		TransporterRepo:     transporterRepo,
		UserRepo:            userRepo,
		NotificationService: notificationService,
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
	transporter.ApplicationStatus = "pending"
	transporter.RejectionReason = nil
	transporter.VerifiedBy = nil
	transporter.VerifiedAt = nil

	if err := s.TransporterRepo.Create(transporter); err != nil {
		return err
	}

	if err := s.NotificationService.NotifyAdminsTransporterApplication(transporter); err != nil {
		log.Printf("WARNING: application saved but admin notification failed: %v", err)
	}

	return nil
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

		if transporter.ApplicationStatus != "pending" {
			return errors.New("only pending transporter applications can be approved")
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
				"is_verified":        true,
				"application_status": "approved",
				"rejection_reason":   nil,
				"verified_by":        adminID,
				"verified_at":        now,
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
		transporter.ApplicationStatus = "approved"
		transporter.RejectionReason = nil
		transporter.VerifiedBy = &adminID
		transporter.VerifiedAt = &now

		return nil
	})

	if err != nil {
		return nil, err
	}

	if err := s.NotificationService.NotifyApplicationDecision(transporter.UserID, "transporter", transporter.CompanyName, "approved", ""); err != nil {
		log.Printf("WARNING: transporter approved but applicant notification failed: %v", err)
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

func (s *TransporterService) Reject(transporterID, adminID uuid.UUID, reason string) (*models.TransporterProfile, error) {
	reason = strings.TrimSpace(reason)
	if transporterID == uuid.Nil || adminID == uuid.Nil {
		return nil, errors.New("invalid transporter or administrator ID")
	}
	if reason == "" {
		return nil, errors.New("a rejection reason is required")
	}
	var transporter models.TransporterProfile
	err := s.TransporterRepo.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.First(&transporter, "id = ?", transporterID).Error; err != nil {
			return err
		}
		if transporter.ApplicationStatus != "pending" {
			return errors.New("only pending transporter applications can be rejected")
		}
		var user models.User
		if err := tx.First(&user, "id = ?", transporter.UserID).Error; err != nil {
			return err
		}
		if user.Role != "buyer" {
			return errors.New("transporter account is not eligible for rejection")
		}
		if err := tx.Model(&models.TransporterProfile{}).Where("id = ?", transporterID).Updates(map[string]interface{}{"application_status": "rejected", "rejection_reason": reason, "is_verified": false}).Error; err != nil {
			return err
		}
		transporter.ApplicationStatus = "rejected"
		transporter.RejectionReason = &reason
		transporter.IsVerified = false
		return nil
	})
	if err != nil {
		return nil, err
	}
	if err := s.NotificationService.NotifyApplicationDecision(transporter.UserID, "transporter", transporter.CompanyName, "rejected", reason); err != nil {
		log.Printf("WARNING: transporter rejected but applicant notification failed: %v", err)
	}
	return &transporter, nil
}

func (s *TransporterService) ResubmitByUserID(userID uuid.UUID, application *models.TransporterProfile) error {
	if userID == uuid.Nil || application == nil {
		return errors.New("invalid transporter application")
	}

	application.CompanyName = strings.TrimSpace(application.CompanyName)
	application.TINNumber = strings.TrimSpace(application.TINNumber)
	application.FleetType = strings.TrimSpace(application.FleetType)

	if err := validateSettlement(application.SettlementMethod, &application.SettlementBank, &application.SettlementAccount, &application.SettlementProvider, &application.SettlementPhone); err != nil {
		return err
	}

	if application.CompanyName == "" || application.TINNumber == "" ||
		application.FleetType == "" || application.CapacityTons <= 0 ||
		len(application.PrimaryCorridors) == 0 {
		return errors.New("all transporter application fields are required")
	}

	var transporter models.TransporterProfile

	err := s.TransporterRepo.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.First(&transporter, "user_id = ?", userID).Error; err != nil {
			return err
		}

		if transporter.ApplicationStatus != "rejected" {
			return errors.New("only rejected transporter applications can be resubmitted")
		}

		var user models.User
		if err := tx.First(&user, "id = ?", userID).Error; err != nil {
			return err
		}
		if user.Role != "buyer" {
			return errors.New("only buyer accounts can resubmit transporter applications")
		}

		result := tx.Model(&models.TransporterProfile{}).
			Where("id = ? AND user_id = ? AND application_status = ?", transporter.ID, userID, "rejected").
			Updates(map[string]interface{}{
				"company_name":        application.CompanyName,
				"tin_number":          application.TINNumber,
				"fleet_type":          application.FleetType,
				"capacity_tons":       application.CapacityTons,
				"primary_corridors":   application.PrimaryCorridors,
				"vehicle_plate":       application.VehiclePlate,
				"settlement_method":   application.SettlementMethod,
				"settlement_bank":     application.SettlementBank,
				"settlement_account":  application.SettlementAccount,
				"settlement_provider": application.SettlementProvider,
				"settlement_phone":    application.SettlementPhone,
				"application_status":  "pending",
				"is_verified":         false,
				"rejection_reason":    nil,
				"verified_by":         nil,
				"verified_at":         nil,
			})
		if result.Error != nil {
			return result.Error
		}
		if result.RowsAffected != 1 {
			return errors.New("transporter application is no longer eligible for resubmission")
		}

		transporter.CompanyName = application.CompanyName
		return nil
	})
	if err != nil {
		return err
	}

	if err := s.NotificationService.NotifyAdminsTransporterApplication(&transporter); err != nil {
		log.Printf("WARNING: transporter application resubmitted but admin notification failed: %v", err)
	}

	return nil
}
