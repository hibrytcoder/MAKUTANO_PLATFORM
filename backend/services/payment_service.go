package services

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"

	"makutano-sys/models"
	"makutano-sys/repositories"
)

type PaymentService struct {
	PaymentRepo *repositories.PaymentRepository
	OrderRepo   *repositories.OrderRepository
	Provider    PaymentProvider
}

func NewPaymentService(
	paymentRepo *repositories.PaymentRepository,
	orderRepo *repositories.OrderRepository,
	provider PaymentProvider,
) *PaymentService {
	return &PaymentService{
		PaymentRepo: paymentRepo,
		OrderRepo:   orderRepo,
		Provider:    provider,
	}
}

func (s *PaymentService) InitiatePayment(
	ctx context.Context,
	buyerID uuid.UUID,
	invoiceID uuid.UUID,
	paymentRail string,
) (*models.Payment, *ProviderPaymentResponse, error) {
	if buyerID == uuid.Nil || invoiceID == uuid.Nil {
		return nil, nil, errors.New("buyer ID and invoice ID are required")
	}

	if s.Provider == nil {
		return nil, nil, errors.New("payment provider is not configured")
	}

	if s.PaymentRepo == nil {
		return nil, nil, errors.New("payment repository is not configured")
	}

	paymentRail = strings.TrimSpace(paymentRail)

	if paymentRail != "mobile_money" && paymentRail != "bank_transfer" {
		return nil, nil, errors.New("unsupported payment rail")
	}

	providerCode := strings.TrimSpace(s.Provider.Code())
	if len(providerCode) < 2 || len(providerCode) > 50 {
		return nil, nil, errors.New("invalid payment provider code")
	}

	now := time.Now().UTC()

	payment := &models.Payment{
		ProviderCode:      providerCode,
		MerchantReference: "PAY-" + uuid.NewString(),
		IdempotencyKey:    "PAYMENT-" + uuid.NewString(),
		Currency:          "TZS",
		Status:            "pending",
		CreatedAt:         now,
		UpdatedAt:         now,
	}

	// The repository verifies invoice ownership, locks the invoice
	// and order, assigns the authoritative amount, and creates the
	// payment attempt in one transaction.
	if err := s.PaymentRepo.CreateForInvoice(
		invoiceID,
		buyerID,
		paymentRail,
		payment,
	); err != nil {
		return nil, nil, err
	}

	providerResponse, err := s.Provider.InitiatePayment(ctx, ProviderPaymentRequest{
		MerchantReference: payment.MerchantReference,
		IdempotencyKey:    payment.IdempotencyKey,
		AmountTZS:         payment.Amount,
		Currency:          payment.Currency,
		PaymentRail:       payment.PaymentRail,
	})

	if err != nil {
		payment.Status = "failed"
		payment.FailureCode = stringPointer("provider_initiation_failed")
		payment.FailureMessage = stringPointer(err.Error())
		payment.UpdatedAt = time.Now().UTC()

		if updateErr := s.PaymentRepo.Update(payment); updateErr != nil {
			return payment, nil, fmt.Errorf(
				"payment initiation failed: %v; recording failure also failed: %w",
				err,
				updateErr,
			)
		}

		return payment, nil, fmt.Errorf("payment initiation failed: %w", err)
	}

	if providerResponse == nil ||
		strings.TrimSpace(providerResponse.ProviderReference) == "" {
		payment.Status = "failed"
		payment.FailureCode = stringPointer("invalid_provider_response")
		payment.FailureMessage = stringPointer("Payment provider returned an invalid response")
		payment.UpdatedAt = time.Now().UTC()

		if updateErr := s.PaymentRepo.Update(payment); updateErr != nil {
			return payment, nil, fmt.Errorf(
				"payment provider returned an invalid response; recording failure failed: %w",
				updateErr,
			)
		}

		return payment, nil, errors.New("payment provider returned an invalid response")
	}

	providerReference := strings.TrimSpace(providerResponse.ProviderReference)
	payment.ProviderReference = &providerReference
	payment.Status = "processing"
	payment.UpdatedAt = time.Now().UTC()

	if err := s.PaymentRepo.Update(payment); err != nil {
		return payment, providerResponse, err
	}

	return payment, providerResponse, nil
}
func (s *PaymentService) confirmVerifiedPayment(
	paymentID uuid.UUID,
	verified *VerifiedPayment,
) error {
	if verified == nil {
		return errors.New("valid payment confirmation is required")
	}

	if strings.TrimSpace(verified.Status) != "succeeded" {
		return errors.New("provider has not confirmed successful payment")
	}

	if strings.TrimSpace(verified.MerchantReference) == "" ||
		strings.TrimSpace(verified.ProviderReference) == "" {
		return errors.New("valid payment confirmation is required")
	}

	payment, err := s.PaymentRepo.FindByID(paymentID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return errors.New("payment not found")
		}
		return err
	}

	if payment.MerchantReference != verified.MerchantReference {
		return errors.New("payment merchant reference does not match")
	}

	if payment.ProviderCode != strings.TrimSpace(s.Provider.Code()) {
		return errors.New("payment provider does not match")
	}

	if err := s.PaymentRepo.ConfirmSuccessfulPayment(
		payment.ID,
		verified.ProviderReference,
		verified.ProviderEventID,
		verified.AmountTZS,
		verified.Currency,
	); err != nil {
		return err
	}

	if verified.FundsHeldInEscrow {
		return s.PaymentRepo.ConfirmEscrowHeld(payment.ID)
	}

	return nil
}

func (s *PaymentService) CompleteTestPayment(
	ctx context.Context,
	buyerID uuid.UUID,
	invoiceID uuid.UUID,
	paymentRail string,
) (*models.Payment, error) {
	if strings.ToLower(strings.TrimSpace(os.Getenv("APP_ENV"))) != "development" ||
		strings.ToLower(strings.TrimSpace(os.Getenv("PAYMENT_TEST_MODE"))) != "true" {
		return nil, errors.New("test payment mode is disabled")
	}

	if s.Provider == nil || s.Provider.Code() != "mock" {
		return nil, errors.New("test payment requires the configured mock provider")
	}

	payment, _, err := s.InitiatePayment(ctx, buyerID, invoiceID, paymentRail)
	if err != nil {
		return nil, err
	}

	if payment.ProviderReference == nil || strings.TrimSpace(*payment.ProviderReference) == "" {
		return nil, errors.New("mock provider did not return a payment reference")
	}

	eventID := "TEST-" + uuid.NewString()

	verified := &VerifiedPayment{
		MerchantReference: payment.MerchantReference,
		ProviderReference: *payment.ProviderReference,
		ProviderEventID:   &eventID,
		AmountTZS:         payment.Amount,
		Currency:          payment.Currency,
		Status:            "succeeded",
		FundsHeldInEscrow: true,
	}

	if err := s.confirmVerifiedPayment(payment.ID, verified); err != nil {
		return nil, err
	}

	return s.PaymentRepo.FindByID(payment.ID)
}
func stringPointer(value string) *string {
	return &value
}

func (s *PaymentService) ProcessWebhook(
	ctx context.Context,
	payload []byte,
	headers http.Header,
) error {
	if s.Provider == nil {
		return errors.New("payment provider is not configured")
	}

	verified, err := s.Provider.VerifyWebhook(ctx, payload, headers)
	if err != nil {
		return fmt.Errorf("provider webhook verification failed: %w", err)
	}

	if verified == nil {
		return errors.New("valid payment confirmation is required")
	}

	if strings.TrimSpace(verified.Status) != "succeeded" {
		return errors.New("provider has not confirmed successful payment")
	}

	if strings.TrimSpace(verified.MerchantReference) == "" {
		return errors.New("payment attempt not found")
	}

	payment, err := s.PaymentRepo.FindByMerchantReference(
		verified.MerchantReference,
	)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return errors.New("payment attempt not found")
		}
		return err
	}

	if payment.ProviderCode != strings.TrimSpace(s.Provider.Code()) {
		return errors.New("payment provider does not match")
	}

	return s.confirmVerifiedPayment(payment.ID, verified)
}
