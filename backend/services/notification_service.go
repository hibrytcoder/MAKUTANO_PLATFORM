package services

import (
	"errors"
	"strings"

	"github.com/google/uuid"

	"makutano-sys/models"
	"makutano-sys/repositories"
)

type NotificationService struct {
	Repo     *repositories.NotificationRepository
	UserRepo *repositories.UserRepository
}

func NewNotificationService(
	repo *repositories.NotificationRepository,
	userRepo *repositories.UserRepository,
) *NotificationService {
	return &NotificationService{
		Repo:     repo,
		UserRepo: userRepo,
	}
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

// NotifyAdminsDeliveryConfirmed informs every administrator that buyer
// delivery confirmation is recorded and the order awaits settlement review.
func (s *NotificationService) NotifyAdminsDeliveryConfirmed(
	orderID uuid.UUID,
	orderCode string,
) error {
	if s == nil || s.Repo == nil || s.UserRepo == nil {
		return errors.New("admin notification service is not configured")
	}

	if orderID == uuid.Nil {
		return errors.New("valid order ID is required")
	}

	orderCode = strings.TrimSpace(orderCode)
	if orderCode == "" {
		return errors.New("order code is required")
	}

	admins, err := s.UserRepo.FindAdmins()
	if err != nil {
		return err
	}
	if len(admins) == 0 {
		return errors.New("no administrator accounts were found")
	}

	for _, admin := range admins {
		notification := &models.Notification{
			UserID:           admin.ID,
			OrderID:          &orderID,
			Type:             "awaiting_escrow_settlement",
			Title:            "Delivery confirmed - settlement review required",
			Body:             "The buyer has confirmed delivery for order " + orderCode + ". Review the proof of delivery in the escrow queue and authorize settlement if all checks pass. Funds have not been released.",
			DeduplicationKey: "awaiting_escrow_settlement:" + orderID.String() + ":" + admin.ID.String(),
		}

		if err := s.Repo.Create(notification); err != nil {
			return err
		}
	}

	return nil
}

func (s *NotificationService) NotifyAdminsSupplierApplication(supplier *models.SupplierProfile) error {
	if s == nil || s.Repo == nil || s.UserRepo == nil {
		return errors.New("admin notification service is not configured")
	}
	if supplier == nil || supplier.ID == uuid.Nil {
		return errors.New("valid supplier application is required")
	}

	admins, err := s.UserRepo.FindAdmins()
	if err != nil {
		return err
	}
	if len(admins) == 0 {
		return errors.New("no administrator accounts were found")
	}

	for _, admin := range admins {
		notification := &models.Notification{
			UserID:           admin.ID,
			Type:             "supplier_application_submitted",
			Title:            "New supplier application",
			Body:             "A new supplier application has been submitted by " + supplier.CompanyName + ". Review the application in the admin dashboard.",
			DeduplicationKey: "supplier_application_submitted:" + supplier.ID.String() + ":" + admin.ID.String(),
		}
		if err := s.Repo.Create(notification); err != nil {
			return err
		}
	}
	return nil
}

func (s *NotificationService) NotifyAdminsTransporterApplication(transporter *models.TransporterProfile) error {
	if s == nil || s.Repo == nil || s.UserRepo == nil {
		return errors.New("admin notification service is not configured")
	}
	if transporter == nil || transporter.ID == uuid.Nil {
		return errors.New("valid transporter application is required")
	}

	admins, err := s.UserRepo.FindAdmins()
	if err != nil {
		return err
	}
	if len(admins) == 0 {
		return errors.New("no administrator accounts were found")
	}

	for _, admin := range admins {
		notification := &models.Notification{
			UserID:           admin.ID,
			Type:             "transporter_application_submitted",
			Title:            "New transporter application",
			Body:             "A new transporter application has been submitted by " + transporter.CompanyName + ". Review the application in the admin dashboard.",
			DeduplicationKey: "transporter_application_submitted:" + transporter.ID.String() + ":" + admin.ID.String(),
		}
		if err := s.Repo.Create(notification); err != nil {
			return err
		}
	}
	return nil
}

func (s *NotificationService) NotifyApplicationDecision(userID uuid.UUID, applicationType, companyName, decision, reason string) error {
	if s == nil || s.Repo == nil {
		return errors.New("notification service is not configured")
	}
	if userID == uuid.Nil {
		return errors.New("valid applicant user ID is required")
	}
	applicationType = strings.TrimSpace(applicationType)
	decision = strings.ToLower(strings.TrimSpace(decision))
	if (applicationType != "supplier" && applicationType != "transporter") || (decision != "approved" && decision != "rejected") {
		return errors.New("invalid application decision")
	}
	title := "Application " + decision
	body := "Your " + applicationType + " application for " + companyName + " has been " + decision + "."
	if decision == "approved" {
		body += " Your account privileges have been activated. Please log in again."
	} else if strings.TrimSpace(reason) != "" {
		body += " Reason: " + strings.TrimSpace(reason)
	}
	return s.Repo.ReplaceApplicationDecision(&models.Notification{
		UserID:           userID,
		Type:             applicationType + "_application_" + decision,
		Title:            title,
		Body:             body,
		DeduplicationKey: applicationType + "_application_" + decision + ":" + userID.String(),
	}, applicationType)
}
