package controllers

import "testing"

func settlementString(value string) *string {
	return &value
}

func TestBuildSettlementDestination(t *testing.T) {
	tests := []struct {
		name         string
		method       *string
		bank         *string
		account      *string
		provider     *string
		phone        *string
		wantErr      bool
		wantMethod   string
		wantLast4    string
		wantBank     string
		wantProvider string
	}{
		{
			name:       "valid bank destination",
			method:     settlementString("bank"),
			bank:       settlementString("CRDB"),
			account:    settlementString("123456789012"),
			wantMethod: "bank",
			wantLast4:  "9012",
			wantBank:   "CRDB",
		},
		{
			name:    "reject short bank account",
			method:  settlementString("bank"),
			bank:    settlementString("CRDB"),
			account: settlementString("1234"),
			wantErr: true,
		},
		{
			name:    "reject missing bank account",
			method:  settlementString("bank"),
			bank:    settlementString("CRDB"),
			wantErr: true,
		},
		{
			name:         "valid M-Pesa destination",
			method:       settlementString("mobile_money"),
			provider:     settlementString("M-Pesa"),
			phone:        settlementString("0712345678"),
			wantMethod:   "mobile_money",
			wantLast4:    "5678",
			wantProvider: "mpesa",
		},
		{
			name:         "valid Mixx by Yas destination",
			method:       settlementString("mobile_money"),
			provider:     settlementString("Tigo Pesa"),
			phone:        settlementString("+255712345678"),
			wantMethod:   "mobile_money",
			wantLast4:    "5678",
			wantProvider: "mixx_by_yas",
		},
		{
			name:     "reject unsupported provider",
			method:   settlementString("mobile_money"),
			provider: settlementString("unknown_provider"),
			phone:    settlementString("0712345678"),
			wantErr:  true,
		},
		{
			name:     "reject invalid Tanzania phone",
			method:   settlementString("mobile_money"),
			provider: settlementString("mpesa"),
			phone:    settlementString("0812345678"),
			wantErr:  true,
		},
		{
			name:    "reject missing method",
			wantErr: true,
		},
		{
			name:    "reject unsupported method",
			method:  settlementString("cash"),
			wantErr: true,
		},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			destination, err := buildSettlementDestination(
				test.method,
				test.bank,
				test.account,
				test.provider,
				test.phone,
			)

			if test.wantErr {
				if err == nil {
					t.Fatal("expected an error, got nil")
				}
				return
			}

			if err != nil {
				t.Fatalf("unexpected error: %v", err)
			}

			if destination.Method != test.wantMethod {
				t.Errorf("method = %q, want %q", destination.Method, test.wantMethod)
			}

			if destination.Last4 != test.wantLast4 {
				t.Errorf("last4 = %q, want %q", destination.Last4, test.wantLast4)
			}

			if test.wantBank != "" {
				if destination.Bank == nil || *destination.Bank != test.wantBank {
					t.Errorf("bank = %v, want %q", destination.Bank, test.wantBank)
				}
			}

			if test.wantProvider != "" {
				if destination.Provider == nil || *destination.Provider != test.wantProvider {
					t.Errorf("provider = %v, want %q", destination.Provider, test.wantProvider)
				}
			}
		})
	}
}
