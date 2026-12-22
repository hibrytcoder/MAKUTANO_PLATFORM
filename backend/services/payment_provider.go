package services

import (
	"context"
	"net/http"
)

type ProviderPaymentRequest struct {
	MerchantReference string
	IdempotencyKey    string
	AmountTZS         int64
	Currency          string
	PaymentRail       string
}

type ProviderPaymentResponse struct {
	ProviderReference string
	CheckoutURL       string
	Instructions      string
	Status            string
}

type VerifiedPayment struct {
	MerchantReference string
	ProviderReference string
	ProviderEventID   *string
	AmountTZS         int64
	Currency          string
	Status            string
	FundsHeldInEscrow bool
}

// Every payment provider must implement this interface.
type PaymentProvider interface {
	Code() string

	InitiatePayment(
		ctx context.Context,
		request ProviderPaymentRequest,
	) (*ProviderPaymentResponse, error)

	VerifyWebhook(
		ctx context.Context,
		payload []byte,
		headers http.Header,
	) (*VerifiedPayment, error)
}
