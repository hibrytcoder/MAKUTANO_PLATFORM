package services

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"net/http"
	"testing"
)

func TestMockPaymentProviderVerifyWebhook(t *testing.T) {
	secret := []byte("0123456789abcdef0123456789abcdef")
	provider := &MockPaymentProvider{secret: secret}

	tests := []struct {
		name   string
		escrow bool
	}{
		{"payment without escrow", false},
		{"payment with explicit escrow confirmation", true},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			payload := []byte(`{
                "event_id":"event-001",
                "merchant_reference":"PAY-001",
                "provider_reference":"MOCK-001",
                "amount_tzs":50000,
                "currency":"TZS",
                "status":"succeeded",
                "funds_held_in_escrow":` + map[bool]string{true: "true", false: "false"}[tt.escrow] + `
            }`)

			mac := hmac.New(sha256.New, secret)
			mac.Write(payload)

			headers := http.Header{}
			headers.Set(MockPaymentSignatureHeader, hex.EncodeToString(mac.Sum(nil)))

			verified, err := provider.VerifyWebhook(t.Context(), payload, headers)
			if err != nil {
				t.Fatalf("expected valid webhook, got error: %v", err)
			}

			if verified.FundsHeldInEscrow != tt.escrow {
				t.Fatalf("expected escrow=%v, got %v", tt.escrow, verified.FundsHeldInEscrow)
			}
		})
	}
}

func TestMockPaymentProviderRejectsInvalidSignature(t *testing.T) {
	provider := &MockPaymentProvider{
		secret: []byte("0123456789abcdef0123456789abcdef"),
	}

	payload := []byte(`{"event_id":"event-001"}`)
	headers := http.Header{}
	headers.Set(MockPaymentSignatureHeader, "invalid-signature")

	_, err := provider.VerifyWebhook(t.Context(), payload, headers)
	if err == nil {
		t.Fatal("expected invalid signature to be rejected")
	}
}

func TestMockProviderRequiresDevelopmentEnvironment(t *testing.T) {
	t.Setenv("APP_ENV", "production")
	t.Setenv("PAYMENT_PROVIDER", "mock")
	t.Setenv("MOCK_PAYMENT_WEBHOOK_SECRET", "0123456789abcdef0123456789abcdef")

	_, err := NewPaymentProviderFromEnv()
	if err == nil {
		t.Fatal("expected mock provider to be rejected outside development")
	}
}
