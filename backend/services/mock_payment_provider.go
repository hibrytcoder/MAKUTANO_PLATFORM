package services

import (
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"strings"

	"github.com/google/uuid"
)

const MockPaymentSignatureHeader = "X-Mock-Signature"

type MockPaymentProvider struct {
	secret []byte
}

type mockWebhookPayload struct {
	EventID           string `json:"event_id"`
	MerchantReference string `json:"merchant_reference"`
	ProviderReference string `json:"provider_reference"`
	AmountTZS         int64  `json:"amount_tzs"`
	Currency          string `json:"currency"`
	Status            string `json:"status"`
	FundsHeldInEscrow bool   `json:"funds_held_in_escrow"`
}

func NewPaymentProviderFromEnv() (PaymentProvider, error) {
	environment := strings.ToLower(strings.TrimSpace(os.Getenv("APP_ENV")))
	provider := strings.ToLower(strings.TrimSpace(os.Getenv("PAYMENT_PROVIDER")))

	if provider == "" || provider == "none" {
		return nil, nil
	}

	if provider != "mock" {
		return nil, fmt.Errorf("unsupported PAYMENT_PROVIDER %q; production payment providers are not configured", provider)
	}

	if environment != "development" {
		return nil, errors.New("MOCK payment provider is permitted only when APP_ENV=development")
	}

	secret := os.Getenv("MOCK_PAYMENT_WEBHOOK_SECRET")
	if len([]byte(secret)) < 32 {
		return nil, errors.New("MOCK_PAYMENT_WEBHOOK_SECRET must contain at least 32 bytes")
	}

	return &MockPaymentProvider{secret: []byte(secret)}, nil
}

func (p *MockPaymentProvider) Code() string {
	return "mock"
}

func (p *MockPaymentProvider) InitiatePayment(
	ctx context.Context,
	request ProviderPaymentRequest,
) (*ProviderPaymentResponse, error) {
	if p == nil || len(p.secret) < 32 {
		return nil, errors.New("mock payment provider is not configured")
	}
	if strings.TrimSpace(request.MerchantReference) == "" ||
		request.AmountTZS <= 0 ||
		strings.ToUpper(strings.TrimSpace(request.Currency)) != "TZS" {
		return nil, errors.New("invalid mock payment request")
	}

	return &ProviderPaymentResponse{
		ProviderReference: "MOCK-" + uuid.NewString(),
		Status:            "processing",
		Instructions: "MOCK SIMULATION ONLY — no money has been transferred. " +
			"Submit a signed mock webhook to simulate payment confirmation. " +
			"Escrow is marked held only when the signed event explicitly sets funds_held_in_escrow=true.",
	}, nil
}

func (p *MockPaymentProvider) VerifyWebhook(
	ctx context.Context,
	payload []byte,
	headers http.Header,
) (*VerifiedPayment, error) {
	if p == nil || len(p.secret) < 32 {
		return nil, errors.New("mock payment provider is not configured")
	}
	if len(payload) == 0 || len(payload) > 1024*1024 {
		return nil, errors.New("invalid mock webhook payload size")
	}

	signature := strings.TrimSpace(headers.Get(MockPaymentSignatureHeader))
	signatureBytes, err := hex.DecodeString(signature)
	if err != nil || len(signatureBytes) != sha256.Size {
		return nil, errors.New("invalid mock webhook signature")
	}

	mac := hmac.New(sha256.New, p.secret)
	_, _ = mac.Write(payload)
	if !hmac.Equal(signatureBytes, mac.Sum(nil)) {
		return nil, errors.New("mock webhook signature verification failed")
	}

	var event mockWebhookPayload
	decoder := json.NewDecoder(bytes.NewReader(payload))
	decoder.DisallowUnknownFields()

	if err := decoder.Decode(&event); err != nil {
		return nil, fmt.Errorf("invalid mock webhook JSON: %w", err)
	}

	var trailing any
	if err := decoder.Decode(&trailing); err != io.EOF {
		return nil, errors.New("mock webhook must contain exactly one JSON object")
	}

	event.EventID = strings.TrimSpace(event.EventID)
	event.MerchantReference = strings.TrimSpace(event.MerchantReference)
	event.ProviderReference = strings.TrimSpace(event.ProviderReference)
	event.Currency = strings.ToUpper(strings.TrimSpace(event.Currency))
	event.Status = strings.ToLower(strings.TrimSpace(event.Status))

	if event.EventID == "" ||
		event.MerchantReference == "" ||
		event.ProviderReference == "" ||
		event.AmountTZS <= 0 ||
		event.Currency != "TZS" {
		return nil, errors.New("mock webhook is missing valid payment details")
	}

	if event.Status != "succeeded" {
		return nil, errors.New("mock webhook status must be succeeded")
	}

	return &VerifiedPayment{
		MerchantReference: event.MerchantReference,
		ProviderReference: event.ProviderReference,
		ProviderEventID:   &event.EventID,
		AmountTZS:         event.AmountTZS,
		Currency:          event.Currency,
		Status:            event.Status,
		FundsHeldInEscrow: event.FundsHeldInEscrow,
	}, nil
}
