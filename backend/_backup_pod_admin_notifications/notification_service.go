package services

import (
	"errors"
	"strings"

	"github.com/google/uuid"

	"makutano-sys/models"
	"makutano-sys/repositories"
)

type NotificationService struct {
	Repo *repositories.NotificationRepository
}

func NewNotificationService(
	repo *repositories.NotificationRepository,
) *NotificationService {
	return &NotificationService{Repo: repo}
}

func (s *NotificationService) NotifySupplierEscrowHeld(
	supplierID uuid.UUID,
	orderID uuid.UUID,
	orderCode string,
) error {
	if s == nil || s.Repo == nil {
		return errors.New("notification service is not configured")
	}

	if supplierID == uuid.Nil || orderID == uuid.Nil {
		return errors.New("supplier and order IDs are required")
	}

	orderCode = strings.TrimSpace(orderCode)
	if orderCode == "" {
		return errors.New("order code is required")
	}

	notification := &models.Notification{
		UserID:  supplierID,
		OrderID: &orderID,
		Type:    "escrow_payment_secured",
		Title:   "Payment secured in escrow",
		Body: "Payment for order " + orderCode +
			" has been confirmed as held in escrow. You may now begin preparing the order. Funds will be released according to Makutano's delivery and settlement process.",
		DeduplicationKey: "escrow_payment_secured:" + orderID.String(),
	}

	return s.Repo.Create(notification)
}

// NotifyBuyerDispatched informs the buyer that their order has been dispatched.
func (s *NotificationService) NotifyBuyerDispatched(
	buyerID uuid.UUID,
	orderID uuid.UUID,
	orderCode string,
	trackingReference *string,
) error {
	if s == nil || s.Repo == nil {
		return errors.New("notification service is not configured")
	}

	if buyerID == uuid.Nil || orderID == uuid.Nil {
		return errors.New("buyer and order IDs are required")
	}

	orderCode = strings.TrimSpace(orderCode)
	if orderCode == "" {
		return errors.New("order code is required")
	}

	body := "Order " + orderCode + " has been dispatched."
	if trackingReference != nil && strings.TrimSpace(*trackingReference) != "" {
		body += " Tracking reference: " + strings.TrimSpace(*trackingReference) + "."
	}
	body += " You can track the delivery and confirm receipt when it arrives."

	notification := &models.Notification{
		UserID:           buyerID,
		OrderID:          &orderID,
		Type:             "order_dispatched",
		Title:            "Your order has been dispatched",
		Body:             body,
		DeduplicationKey: "order_dispatched:" + orderID.String(),
	}

	return s.Repo.Create(notification)
}
