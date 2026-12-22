package repositories

import (
	"testing"

	"github.com/google/uuid"
)

func TestConfirmSuccessfulPaymentRequiresProviderReference(t *testing.T) {
	repo := &PaymentRepository{}
	err := repo.ConfirmSuccessfulPayment(
		uuid.New(),
		"   ",
		nil,
		10000,
		"TZS",
	)

	if err == nil || err.Error() != "provider reference is required" {
		t.Fatalf("expected provider reference validation error, got: %v", err)
	}
}

func TestConfirmSuccessfulPaymentRejectsEmptyProviderEventID(t *testing.T) {
	repo := &PaymentRepository{}
	emptyEventID := "   "

	err := repo.ConfirmSuccessfulPayment(
		uuid.New(),
		"PROVIDER-REF-001",
		&emptyEventID,
		10000,
		"TZS",
	)

	if err == nil || err.Error() != "provider event ID cannot be empty" {
		t.Fatalf("expected provider event ID validation error, got: %v", err)
	}
}
