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

type SupplierService struct {
	SupplierRepo        *repositories.SupplierRepository
	UserRepo            *repositories.UserRepository
	NotificationService *NotificationService
}

func NewSupplierService(
	supplierRepo *repositories.SupplierRepository,
	userRepo *repositories.UserRepository,
	notificationService *NotificationService,
) *SupplierService {
	return &SupplierService{
		SupplierRepo:        supplierRepo,
		UserRepo:            userRepo,
		NotificationService: notificationService,
	}
}

func (s *SupplierService) Create(supplier *models.SupplierProfile) error {
	if supplier == nil {
		return errors.New("supplier information is required")
	}

	supplier.CompanyName = strings.TrimSpace(supplier.CompanyName)
	supplier.TINNumber = strings.TrimSpace(supplier.TINNumber)
	supplier.BRELANumber = strings.TrimSpace(supplier.BRELANumber)
	supplier.DepotLocation = strings.TrimSpace(supplier.DepotLocation)
	supplier.Region = strings.TrimSpace(supplier.Region)

	if supplier.UserID == uuid.Nil {
		return errors.New("authenticated user is required")
	}

	if err := validateSettlement(supplier.SettlementMethod, &supplier.SettlementBank, &supplier.SettlementAccount, &supplier.SettlementProvider, &supplier.SettlementPhone); err != nil {
		return err
	}

	if supplier.CompanyName == "" ||
		supplier.TINNumber == "" ||
		supplier.BRELANumber == "" ||
		supplier.DepotLocation == "" ||
		supplier.Region == "" {
		return errors.New("all supplier application fields are required")
	}

	user, err := s.UserRepo.FindByID(supplier.UserID)
	if err != nil {
		return err
	}

	if user.Role != "buyer" {
		return errors.New("only buyer accounts can apply for supplier status")
	}

	existing, err := s.SupplierRepo.FindByUserID(supplier.UserID)
	if err == nil && existing != nil {
		return errors.New("you already have a supplier application")
	}
	if err != nil && !errors.Is(err, gorm.ErrRecordNotFound) {
		return err
	}

	supplier.IsVerified = false
	supplier.ApplicationStatus = "pending"
	supplier.RejectionReason = nil
	supplier.VerifiedBy = nil
	supplier.VerifiedAt = nil

	if err := s.SupplierRepo.Create(supplier); err != nil {
		return err
	}

	if err := s.NotificationService.NotifyAdminsSupplierApplication(supplier); err != nil {
		log.Printf("WARNING: application saved but admin notification failed: %v", err)
	}

	return nil
}

func (s *SupplierService) GetByID(id uuid.UUID) (*models.SupplierProfile, error) {
	if id == uuid.Nil {
		return nil, errors.New("invalid supplier ID")
	}
	return s.SupplierRepo.FindByID(id)
}

func (s *SupplierService) GetByUserID(userID uuid.UUID) (*models.SupplierProfile, error) {
	if userID == uuid.Nil {
		return nil, errors.New("invalid user ID")
	}
	return s.SupplierRepo.FindByUserID(userID)
}

func (s *SupplierService) GetAll() ([]models.SupplierProfile, error) {
	return s.SupplierRepo.FindAll()
}

func (s *SupplierService) Approve(
	supplierID uuid.UUID,
	adminID uuid.UUID,
) (*models.SupplierProfile, error) {

	if supplierID == uuid.Nil || adminID == uuid.Nil {
		return nil, errors.New("invalid supplier or administrator ID")
	}

	var supplier models.SupplierProfile
	now := time.Now()

	err := s.SupplierRepo.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.First(&supplier, "id = ?", supplierID).Error; err != nil {
			return err
		}

		if supplier.ApplicationStatus != "pending" {
			return errors.New("only pending supplier applications can be approved")
		}

		var user models.User
		if err := tx.First(&user, "id = ?", supplier.UserID).Error; err != nil {
			return err
		}

		if user.Role != "buyer" {
			return errors.New("supplier account is not eligible for approval")
		}

		if err := tx.Model(&models.SupplierProfile{}).
			Where("id = ?", supplierID).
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
			"supplier", now, supplier.UserID,
		)

		if result.Error != nil {
			return result.Error
		}
		if result.RowsAffected != 1 {
			return errors.New("supplier account could not be updated")
		}

		supplier.IsVerified = true
		supplier.ApplicationStatus = "approved"
		supplier.RejectionReason = nil
		supplier.VerifiedBy = &adminID
		supplier.VerifiedAt = &now

		return nil
	})

	if err != nil {
		return nil, err
	}

	if err := s.NotificationService.NotifyApplicationDecision(supplier.UserID, "supplier", supplier.CompanyName, "approved", ""); err != nil {
		log.Printf("WARNING: supplier approved but applicant notification failed: %v", err)
	}
	return &supplier, nil
}

func (s *SupplierService) Reject(supplierID, adminID uuid.UUID, reason string) (*models.SupplierProfile, error) {
	reason = strings.TrimSpace(reason)
	if supplierID == uuid.Nil || adminID == uuid.Nil {
		return nil, errors.New("invalid supplier or administrator ID")
	}
	if reason == "" {
		return nil, errors.New("a rejection reason is required")
	}
	var supplier models.SupplierProfile
	err := s.SupplierRepo.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.First(&supplier, "id = ?", supplierID).Error; err != nil {
			return err
		}
		if supplier.ApplicationStatus != "pending" {
			return errors.New("only pending supplier applications can be rejected")
		}
		var user models.User
		if err := tx.First(&user, "id = ?", supplier.UserID).Error; err != nil {
			return err
		}
		if user.Role != "buyer" {
			return errors.New("supplier account is not eligible for rejection")
		}
		if err := tx.Model(&models.SupplierProfile{}).Where("id = ?", supplierID).Updates(map[string]interface{}{"application_status": "rejected", "rejection_reason": reason, "is_verified": false}).Error; err != nil {
			return err
		}
		supplier.ApplicationStatus = "rejected"
		supplier.RejectionReason = &reason
		supplier.IsVerified = false
		return nil
	})
	if err != nil {
		return nil, err
	}
	if err := s.NotificationService.NotifyApplicationDecision(supplier.UserID, "supplier", supplier.CompanyName, "rejected", reason); err != nil {
		log.Printf("WARNING: supplier rejected but applicant notification failed: %v", err)
	}
	return &supplier, nil
}

func (s *SupplierService) ResubmitByUserID(userID uuid.UUID, application *models.SupplierProfile) error {
	if userID == uuid.Nil || application == nil {
		return errors.New("invalid supplier application")
	}

	application.CompanyName = strings.TrimSpace(application.CompanyName)
	application.TINNumber = strings.TrimSpace(application.TINNumber)
	application.BRELANumber = strings.TrimSpace(application.BRELANumber)
	application.DepotLocation = strings.TrimSpace(application.DepotLocation)
	application.Region = strings.TrimSpace(application.Region)

	if err := validateSettlement(application.SettlementMethod, &application.SettlementBank, &application.SettlementAccount, &application.SettlementProvider, &application.SettlementPhone); err != nil {
		return err
	}

	if application.CompanyName == "" || application.TINNumber == "" ||
		application.BRELANumber == "" || application.DepotLocation == "" ||
		application.Region == "" {
		return errors.New("all supplier application fields are required")
	}

	var supplier models.SupplierProfile

	err := s.SupplierRepo.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.First(&supplier, "user_id = ?", userID).Error; err != nil {
			return err
		}

		if supplier.ApplicationStatus != "rejected" {
			return errors.New("only rejected supplier applications can be resubmitted")
		}

		var user models.User
		if err := tx.First(&user, "id = ?", userID).Error; err != nil {
			return err
		}
		if user.Role != "buyer" {
			return errors.New("only buyer accounts can resubmit supplier applications")
		}

		result := tx.Model(&models.SupplierProfile{}).
			Where("id = ? AND user_id = ? AND application_status = ?", supplier.ID, userID, "rejected").
			Updates(map[string]interface{}{
				"company_name":        application.CompanyName,
				"tin_number":          application.TINNumber,
				"brela_number":        application.BRELANumber,
				"depot_location":      application.DepotLocation,
				"region":              application.Region,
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
			return errors.New("supplier application is no longer eligible for resubmission")
		}

		supplier.CompanyName = application.CompanyName
		return nil
	})
	if err != nil {
		return err
	}

	if err := s.NotificationService.NotifyAdminsSupplierApplication(&supplier); err != nil {
		log.Printf("WARNING: supplier application resubmitted but admin notification failed: %v", err)
	}

	return nil
}
