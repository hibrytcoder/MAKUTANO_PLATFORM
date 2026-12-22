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

type ProofOfDeliveryService struct {
	ProofRepo           *repositories.ProofOfDeliveryRepository
	OrderRepo           *repositories.OrderRepository
	NotificationService *NotificationService
}

func NewProofOfDeliveryService(
	proofRepo *repositories.ProofOfDeliveryRepository,
	orderRepo *repositories.OrderRepository,
	notificationService *NotificationService,
) *ProofOfDeliveryService {
	return &ProofOfDeliveryService{
		ProofRepo:           proofRepo,
		OrderRepo:           orderRepo,
		NotificationService: notificationService,
	}
}

func (s *ProofOfDeliveryService) ValidateEvidence(
	proof *models.ProofOfDelivery,
) error {
	if proof == nil {
		return errors.New("proof of delivery information is required")
	}

	if (proof.PhotoURL == nil || strings.TrimSpace(*proof.PhotoURL) == "") &&
		(proof.SignatureURL == nil || strings.TrimSpace(*proof.SignatureURL) == "") &&
		(proof.Notes == nil || strings.TrimSpace(*proof.Notes) == "") {
		return errors.New("at least one delivery evidence item is required")
	}

	return nil
}

// CreateForBuyer records delivery evidence for the authenticated buyer.
func (s *ProofOfDeliveryService) CreateForBuyer(
	orderID uuid.UUID,
	buyerID uuid.UUID,
	signatureURL *string,
	photoURL *string,
	notes *string,
) (*models.ProofOfDelivery, error) {
	if orderID == uuid.Nil || buyerID == uuid.Nil {
		return nil, errors.New("valid order and buyer IDs are required")
	}

	order, err := s.OrderRepo.FindByIDAndBuyer(orderID, buyerID)
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, errors.New("order not found or you are not authorized")
	}
	if err != nil {
		return nil, err
	}

	if order.EscrowStatus != "pod_pending" {
		return nil, errors.New("delivery cannot be confirmed before payment and dispatch workflow reaches delivery confirmation")
	}

	proof := &models.ProofOfDelivery{
		OrderID:      orderID,
		ConfirmedBy:  buyerID,
		SignatureURL: signatureURL,
		PhotoURL:     photoURL,
		Notes:        notes,
		ConfirmedAt:  time.Now().UTC(),
	}

	if err := s.ValidateEvidence(proof); err != nil {
		return nil, err
	}

	if err := s.ProofRepo.CreateWithDeliveredMilestone(proof); err != nil {

		return nil, err

	}

	// Notify administrators after the POD transaction succeeds.

	// Notification failure must not undo a recorded delivery confirmation.

	if s.NotificationService != nil {

		if err := s.NotificationService.NotifyAdminsDeliveryConfirmed(

			orderID,

			order.OrderCode,
		); err != nil {

			log.Printf("Could not notify admins about delivery confirmation for order %s: %v", orderID, err)

		}

	}
	return proof, nil
}

// GetByOrderForBuyer restricts POD access to the buyer who owns the order.
func (s *ProofOfDeliveryService) GetByOrderForBuyer(
	orderID uuid.UUID,
	buyerID uuid.UUID,
) (*models.ProofOfDelivery, error) {
	if orderID == uuid.Nil || buyerID == uuid.Nil {
		return nil, errors.New("valid order and buyer IDs are required")
	}

	_, err := s.OrderRepo.FindByIDAndBuyer(orderID, buyerID)
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, errors.New("order not found or you are not authorized")
	}
	if err != nil {
		return nil, err
	}

	return s.ProofRepo.FindByOrder(orderID)
}
