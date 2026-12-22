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

type SupplierService struct {
	SupplierRepo *repositories.SupplierRepository
	UserRepo     *repositories.UserRepository
}

func NewSupplierService(
	supplierRepo *repositories.SupplierRepository,
	userRepo *repositories.UserRepository,
) *SupplierService {
	return &SupplierService{
		SupplierRepo: supplierRepo,
		UserRepo:     userRepo,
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
	supplier.VerifiedBy = nil
	supplier.VerifiedAt = nil

	return s.SupplierRepo.Create(supplier)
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

		if supplier.IsVerified {
			return errors.New("supplier application is already approved")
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
				"is_verified": true,
				"verified_by": adminID,
				"verified_at": now,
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
		supplier.VerifiedBy = &adminID
		supplier.VerifiedAt = &now

		return nil
	})

	if err != nil {
		return nil, err
	}

	return &supplier, nil
}
