package services

import (
	"errors"
	"strings"
	"time"

	"makutano-sys/models"
	"makutano-sys/repositories"

	"github.com/google/uuid"
)

type OrderMilestoneService struct {
	MilestoneRepo   *repositories.OrderMilestoneRepository
	OrderRepo       *repositories.OrderRepository
	SupplierRepo    *repositories.SupplierRepository
	TransporterRepo *repositories.TransporterRepository
}

func NewOrderMilestoneService(
	milestoneRepo *repositories.OrderMilestoneRepository,
	orderRepo *repositories.OrderRepository,
	supplierRepo *repositories.SupplierRepository,
	transporterRepo *repositories.TransporterRepository,
) *OrderMilestoneService {
	return &OrderMilestoneService{
		MilestoneRepo:   milestoneRepo,
		OrderRepo:       orderRepo,
		SupplierRepo:    supplierRepo,
		TransporterRepo: transporterRepo,
	}
}

func (s *OrderMilestoneService) Create(milestone *models.OrderMilestone) error {
	if milestone == nil {
		return errors.New("milestone information is required")
	}

	if milestone.OrderID == uuid.Nil {
		return errors.New("order ID is required")
	}

	if strings.TrimSpace(milestone.Stage) == "" {
		return errors.New("milestone stage is required")
	}

	if strings.TrimSpace(milestone.Label) == "" {
		return errors.New("milestone label is required")
	}

	if milestone.Completed && milestone.CompletedAt == nil {
		now := time.Now().UTC()
		milestone.CompletedAt = &now
	}

	return s.MilestoneRepo.Create(milestone)
}

func (s *OrderMilestoneService) GetByID(id uuid.UUID) (*models.OrderMilestone, error) {
	if id == uuid.Nil {
		return nil, errors.New("invalid milestone ID")
	}

	return s.MilestoneRepo.FindByID(id)
}

func (s *OrderMilestoneService) GetByOrder(orderID uuid.UUID) ([]models.OrderMilestone, error) {
	if orderID == uuid.Nil {
		return nil, errors.New("invalid order ID")
	}

	return s.MilestoneRepo.FindByOrder(orderID)
}

func (s *OrderMilestoneService) Update(milestone *models.OrderMilestone) error {
	if milestone == nil || milestone.ID == uuid.Nil {
		return errors.New("valid milestone information is required")
	}

	if milestone.Completed && milestone.CompletedAt == nil {
		now := time.Now().UTC()
		milestone.CompletedAt = &now
	}

	return s.MilestoneRepo.Update(milestone)
}

// GetByOrderForUser allows only the buyer, assigned supplier,
// or assigned transporter to view order milestones.
func (s *OrderMilestoneService) GetByOrderForUser(
	orderID uuid.UUID,
	userID uuid.UUID,
) ([]models.OrderMilestone, error) {
	if orderID == uuid.Nil || userID == uuid.Nil {
		return nil, errors.New("valid order and user IDs are required")
	}

	order, err := s.OrderRepo.FindByID(orderID)
	if err != nil {
		return nil, err
	}

	// The buyer can view their own order.
	if order.BuyerID == userID {
		return s.MilestoneRepo.FindByOrder(orderID)
	}

	// Check whether this user owns the assigned supplier profile.
	supplier, err := s.SupplierRepo.FindByUserID(userID)
	if err == nil && supplier.ID == order.SellerID {
		return s.MilestoneRepo.FindByOrder(orderID)
	}

	// Check whether this user owns the assigned transporter profile.
	transporter, err := s.TransporterRepo.FindByUserID(userID)
	if err == nil &&
		order.TransporterID != nil &&
		*order.TransporterID == transporter.ID {
		return s.MilestoneRepo.FindByOrder(orderID)
	}

	return nil, errors.New("you are not authorized to view these milestones")
}

// UpdateForUser allows only the assigned supplier or transporter
// to update delivery progress. Completion timestamps are server-controlled.
func (s *OrderMilestoneService) UpdateForUser(
	milestoneID uuid.UUID,
	userID uuid.UUID,
	locationNote *string,
	completed bool,
) error {
	if milestoneID == uuid.Nil || userID == uuid.Nil {
		return errors.New("valid milestone and user IDs are required")
	}

	milestone, err := s.MilestoneRepo.FindByID(milestoneID)
	if err != nil {
		return err
	}

	order, err := s.OrderRepo.FindByID(milestone.OrderID)
	if err != nil {
		return err
	}

	authorized := false

	supplier, err := s.SupplierRepo.FindByUserID(userID)
	if err == nil && supplier.ID == order.SellerID {
		authorized = true
	}

	if !authorized && order.TransporterID != nil {
		transporter, err := s.TransporterRepo.FindByUserID(userID)
		if err == nil && *order.TransporterID == transporter.ID {
			authorized = true
		}
	}

	if !authorized {
		return errors.New("only the assigned supplier or transporter can update delivery progress")
	}

	if milestone.Stage != "order_processing" {
		return errors.New("only the delivery dispatch workflow can complete the dispatched milestone")
	}

	if milestone.Completed && !completed {
		return errors.New("completed milestones cannot be reverted")
	}

	milestone.LocationNote = locationNote
	milestone.Completed = completed

	if completed {
		now := time.Now().UTC()
		milestone.CompletedAt = &now
	} else {
		milestone.CompletedAt = nil
	}

	return s.MilestoneRepo.Update(milestone)
}
