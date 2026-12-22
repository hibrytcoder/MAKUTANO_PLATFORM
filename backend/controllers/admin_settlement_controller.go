package controllers

import (
	"errors"
	"log"
	"net/http"
	"regexp"
	"strings"
	"time"

	"makutano-sys/models"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type settlementHTTPError struct {
	Status  int
	Message string
}

func (e settlementHTTPError) Error() string {
	return e.Message
}

type settlementDestination struct {
	Method   string
	Bank     *string
	Provider *string
	Last4    string
}

type settlementPaymentCheck struct {
	PaymentRail       string     `gorm:"column:payment_rail"`
	Status            string     `gorm:"column:status"`
	Amount            int64      `gorm:"column:amount_tzs"`
	Currency          string     `gorm:"column:currency"`
	ProviderReference *string    `gorm:"column:provider_reference"`
	PaidAt            *time.Time `gorm:"column:paid_at"`
}

type settlementAuthorizationRecord struct {
	ID uuid.UUID `gorm:"type:uuid;primaryKey"`
}

func (settlementAuthorizationRecord) TableName() string {
	return "order_settlement_authorizations"
}

var settlementPhonePattern = regexp.MustCompile(`^(?:\+?255|0)[67][0-9]{8}$`)

func settlementLastFour(value string) string {
	value = strings.TrimSpace(value)
	runes := []rune(value)
	if len(runes) <= 4 {
		return value
	}
	return string(runes[len(runes)-4:])
}

func buildSettlementDestination(method, bank, account, provider, phone *string) (*settlementDestination, error) {
	if method == nil {
		return nil, errors.New("beneficiary settlement method is missing")
	}

	destination := &settlementDestination{
		Method: strings.ToLower(strings.TrimSpace(*method)),
	}

	switch destination.Method {
	case "bank":
		if bank == nil || account == nil ||
			strings.TrimSpace(*bank) == "" ||
			strings.TrimSpace(*account) == "" {
			return nil, errors.New("beneficiary bank destination is incomplete")
		}

		accountValue := strings.TrimSpace(*account)
		if len([]rune(accountValue)) <= 4 {
			return nil, errors.New("bank account number must contain more than four characters")
		}

		bankName := strings.TrimSpace(*bank)
		destination.Bank = &bankName
		destination.Last4 = settlementLastFour(accountValue)

	case "mobile_money":
		if provider == nil || phone == nil ||
			!settlementPhonePattern.MatchString(strings.TrimSpace(*phone)) {
			return nil, errors.New("beneficiary mobile money destination is incomplete or invalid")
		}

		providerKey := strings.ToLower(strings.TrimSpace(*provider))
		providerKey = strings.NewReplacer(" ", "_", "-", "_").Replace(providerKey)

		providers := map[string]string{
			"mpesa":        "mpesa",
			"m_pesa":       "mpesa",
			"mixx_by_yas":  "mixx_by_yas",
			"tigo_pesa":    "mixx_by_yas",
			"airtel_money": "airtel_money",
			"halopesa":     "halopesa",
			"halo_pesa":    "halopesa",
			"azampesa":     "azampesa",
			"azam_pesa":    "azampesa",
		}

		providerName, supported := providers[providerKey]
		if !supported {
			return nil, errors.New("unsupported mobile money provider")
		}

		destination.Provider = &providerName
		destination.Last4 = settlementLastFour(strings.TrimSpace(*phone))

	default:
		return nil, errors.New("beneficiary settlement method must be bank or mobile_money")
	}

	return destination, nil
}
func (ctrl *AdminDashboardController) AuthorizeSettlement(c *gin.Context) {
	adminID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Invalid authenticated administrator")
		return
	}

	orderID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid order ID")
		return
	}

	var authorizationID uuid.UUID
	var totalTransferAmount int64
	var supplierTransferAmount int64
	var transporterTransferAmount int64
	var supplierFee int64
	var transporterFee int64
	var hasTransporter bool

	err = ctrl.DB.Transaction(func(tx *gorm.DB) error {
		var order models.Order

		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			First(&order, "id = ?", orderID).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return settlementHTTPError{http.StatusNotFound, "Order was not found"}
			}
			return err
		}

		if order.EscrowStatus != "pod_pending" {
			return settlementHTTPError{http.StatusConflict, "Order must be awaiting proof-of-delivery review before settlement authorization"}
		}

		if order.DisputeReason != nil && strings.TrimSpace(*order.DisputeReason) != "" {
			return settlementHTTPError{http.StatusConflict, "Disputed orders cannot be authorized for settlement"}
		}

		if order.GrossAmount <= 0 || order.ProformaID == nil {
			return settlementHTTPError{http.StatusUnprocessableEntity, "Order financial information is incomplete"}
		}

		var existing int64
		if err := tx.Table("order_settlement_authorizations").
			Where("order_id = ?", order.ID).
			Count(&existing).Error; err != nil {
			return err
		}
		if existing > 0 {
			return settlementHTTPError{http.StatusConflict, "Settlement has already been authorized for this order"}
		}

		// Confirm the buyer submitted valid proof of delivery.
		var proof models.ProofOfDelivery
		if err := tx.Table("proof_of_delivery").
			Clauses(clause.Locking{Strength: "UPDATE"}).
			Where("order_id = ?", order.ID).
			First(&proof).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return settlementHTTPError{http.StatusUnprocessableEntity, "Buyer proof of delivery is required"}
			}
			return err
		}

		if proof.ConfirmedBy != order.BuyerID {
			return settlementHTTPError{http.StatusUnprocessableEntity, "Proof of delivery was not confirmed by the order buyer"}
		}

		if (proof.PhotoURL == nil || strings.TrimSpace(*proof.PhotoURL) == "") &&
			(proof.SignatureURL == nil || strings.TrimSpace(*proof.SignatureURL) == "") &&
			(proof.Notes == nil || strings.TrimSpace(*proof.Notes) == "") {
			return settlementHTTPError{http.StatusUnprocessableEntity, "Proof of delivery contains no evidence"}
		}

		// Confirm that dispatch was recorded.
		var delivery models.OrderDelivery
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			First(&delivery, "order_id = ?", order.ID).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return settlementHTTPError{http.StatusUnprocessableEntity, "Delivery dispatch record is missing"}
			}
			return err
		}

		if delivery.Status != "dispatched" || delivery.DispatchedAt == nil {
			return settlementHTTPError{http.StatusUnprocessableEntity, "Delivery has not been dispatched"}
		}

		var deliveredMilestones int64
		if err := tx.Table("order_milestones").
			Where("order_id = ? AND stage = ? AND completed = TRUE", order.ID, "delivered").
			Count(&deliveredMilestones).Error; err != nil {
			return err
		}
		if deliveredMilestones == 0 {
			return settlementHTTPError{http.StatusUnprocessableEntity, "Delivered milestone has not been completed"}
		}

		// Verify the paid proforma.
		var invoice models.ProformaInvoice
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			First(&invoice, "id = ?", *order.ProformaID).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return settlementHTTPError{http.StatusUnprocessableEntity, "Linked proforma invoice was not found"}
			}
			return err
		}

		if invoice.Status != "paid" ||
			invoice.BuyerID != order.BuyerID ||
			invoice.SellerID != order.SellerID ||
			invoice.TotalPayable != order.GrossAmount ||
			invoice.MaterialSubtotal <= 0 ||
			invoice.TransportFee != order.FleetPayout ||
			invoice.MaterialSubtotal+invoice.TransportFee != invoice.TotalPayable {
			return settlementHTTPError{http.StatusUnprocessableEntity, "Paid proforma does not reconcile with the order"}
		}

		// Require exactly one successful payment with a provider reference.
		var payments []settlementPaymentCheck
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Table("payments").
			Select("payment_rail::text AS payment_rail, status, amount_tzs, currency, provider_reference, paid_at").
			Where("order_id = ? AND status = ?", order.ID, "succeeded").
			Find(&payments).Error; err != nil {
			return err
		}

		if len(payments) != 1 {
			return settlementHTTPError{http.StatusUnprocessableEntity, "Exactly one successful payment is required"}
		}

		payment := payments[0]
		if order.PaymentRail == nil ||
			payment.PaymentRail != *order.PaymentRail ||
			payment.Amount != order.GrossAmount ||
			payment.Currency != "TZS" ||
			payment.ProviderReference == nil ||
			strings.TrimSpace(*payment.ProviderReference) == "" ||
			payment.PaidAt == nil {
			return settlementHTTPError{http.StatusUnprocessableEntity, "Successful payment details do not reconcile with the order"}
		}

		// Reconcile supplier net payout and commission.
		if order.OwnerFee < 0 ||
			order.SellerPayout <= 0 ||
			order.OwnerFee+order.SellerPayout != invoice.MaterialSubtotal {
			return settlementHTTPError{http.StatusUnprocessableEntity, "Supplier payout and platform fee do not reconcile"}
		}

		var supplier models.SupplierProfile
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			First(&supplier, "id = ?", order.SellerID).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return settlementHTTPError{http.StatusUnprocessableEntity, "Supplier profile was not found"}
			}
			return err
		}

		if !supplier.IsVerified {
			return settlementHTTPError{http.StatusUnprocessableEntity, "Supplier must be verified before settlement"}
		}

		supplierDestination := &settlementDestination{
			Method: "simulation",
		}
		supplierTransferAmount = order.SellerPayout
		supplierFee = order.OwnerFee
		totalTransferAmount = supplierTransferAmount

		// Reconcile freight and transporter net earnings when transport was purchased.
		var transporter models.TransporterProfile
		var transporterDestination *settlementDestination
		var transportInvoice models.TransportInvoice

		if order.FleetPayout > 0 {
			if order.TransporterID == nil || order.TransportStatus != "accepted" {
				return settlementHTTPError{http.StatusUnprocessableEntity, "Accepted transporter assignment is required for freight settlement"}
			}

			if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
				First(&transportInvoice, "order_id = ?", order.ID).Error; err != nil {
				if errors.Is(err, gorm.ErrRecordNotFound) {
					return settlementHTTPError{http.StatusUnprocessableEntity, "Transport invoice is required for freight settlement"}
				}
				return err
			}

			if transportInvoice.Status != "issued" ||
				transportInvoice.TransporterID != *order.TransporterID ||
				transportInvoice.BuyerID != order.BuyerID ||
				order.TransportServiceID == nil ||
				transportInvoice.TransportServiceID != *order.TransportServiceID ||
				transportInvoice.TransportChargeTZS != order.FleetPayout ||
				transportInvoice.TotalPayableTZS != order.FleetPayout ||
				transportInvoice.PlatformFeeTZS < 0 ||
				transportInvoice.TransporterNetEarningsTZS <= 0 ||
				transportInvoice.PlatformFeeTZS+transportInvoice.TransporterNetEarningsTZS != order.FleetPayout {
				return settlementHTTPError{http.StatusUnprocessableEntity, "Transport invoice does not reconcile with the order"}
			}

			if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
				First(&transporter, "id = ?", *order.TransporterID).Error; err != nil {
				if errors.Is(err, gorm.ErrRecordNotFound) {
					return settlementHTTPError{http.StatusUnprocessableEntity, "Transporter profile was not found"}
				}
				return err
			}

			if !transporter.IsVerified {
				return settlementHTTPError{http.StatusUnprocessableEntity, "Transporter must be verified before settlement"}
			}

			transporterFee = transportInvoice.PlatformFeeTZS
			transporterTransferAmount = transportInvoice.TransporterNetEarningsTZS

			if transporterTransferAmount > 0 {
				transporterDestination = &settlementDestination{
					Method: "simulation",
				}
			}

			hasTransporter = true
			totalTransferAmount += transporterTransferAmount
		} else {
			if order.TransporterID != nil {
				return settlementHTTPError{http.StatusUnprocessableEntity, "Transporter is assigned but the order has no freight charge"}
			}

			var unexpectedInvoice int64
			if err := tx.Table("transport_invoices").
				Where("order_id = ?", order.ID).
				Count(&unexpectedInvoice).Error; err != nil {
				return err
			}
			if unexpectedInvoice > 0 {
				return settlementHTTPError{http.StatusUnprocessableEntity, "Unexpected transport invoice exists for an order without freight"}
			}
		}

		if totalTransferAmount <= 0 ||
			totalTransferAmount+supplierFee+transporterFee != order.GrossAmount {
			return settlementHTTPError{http.StatusUnprocessableEntity, "Final settlement amounts do not reconcile with the amount paid"}
		}

		// Read the administrator's name for the audit trail.
		var admin models.User
		if err := tx.First(&admin, "id = ?", adminID).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return settlementHTTPError{http.StatusUnauthorized, "Administrator account was not found"}
			}
			return err
		}

		// Create the authorization record.
		authorization := settlementAuthorizationRecord{}
		if err := tx.Raw(`
INSERT INTO order_settlement_authorizations
(order_id, authorized_by, total_amount_tzs)
VALUES (?, ?, ?)
RETURNING id
`, order.ID, adminID, totalTransferAmount).Scan(&authorization).Error; err != nil {
			return err
		}
		authorizationID = authorization.ID

		// Supplier transfer: save only masked destination information.
		if err := tx.Exec(`
INSERT INTO order_settlement_transfers (
authorization_id, order_id, beneficiary_type,
beneficiary_profile_id, amount_tzs, destination_method,
destination_bank, destination_provider, destination_last4
)
VALUES (?, ?, 'supplier', ?, ?, ?, NULLIF(?, ''), NULLIF(?, ''), NULLIF(?, ''))
`,
			authorizationID,
			order.ID,
			supplier.ID,
			supplierTransferAmount,
			supplierDestination.Method,
			supplierDestination.Bank,
			supplierDestination.Provider,
			supplierDestination.Last4,
		).Error; err != nil {
			return err
		}

		// Create the transporter transfer after validating a positive net payout.
		if hasTransporter && transporterTransferAmount > 0 {
			if err := tx.Exec(`
INSERT INTO order_settlement_transfers (
authorization_id, order_id, beneficiary_type,
beneficiary_profile_id, amount_tzs, destination_method,
destination_bank, destination_provider, destination_last4
)
VALUES (?, ?, 'transporter', ?, ?, ?, NULLIF(?, ''), NULLIF(?, ''), NULLIF(?, ''))
`,
				authorizationID,
				order.ID,
				transporter.ID,
				transporterTransferAmount,
				transporterDestination.Method,
				transporterDestination.Bank,
				transporterDestination.Provider,
				transporterDestination.Last4,
			).Error; err != nil {
				return err
			}
		}

		// Record the authorization in the same transaction.
		metadata := map[string]any{
			"authorization_id":             authorizationID.String(),
			"order_code":                   order.OrderCode,
			"total_amount_tzs":             totalTransferAmount,
			"supplier_profile_id":          supplier.ID.String(),
			"supplier_amount_tzs":          supplierTransferAmount,
			"supplier_platform_fee_tzs":    supplierFee,
			"supplier_destination_method":  supplierDestination.Method,
			"supplier_destination_last4":   supplierDestination.Last4,
			"transporter_amount_tzs":       transporterTransferAmount,
			"transporter_platform_fee_tzs": transporterFee,
			"has_transporter":              hasTransporter,
		}

		if hasTransporter {
			metadata["transporter_profile_id"] = transporter.ID.String()
			if transporterDestination != nil {
				metadata["transporter_destination_method"] = transporterDestination.Method
				metadata["transporter_destination_last4"] = transporterDestination.Last4
			}
		}

		audit := models.AuditLog{
			ActorID:      adminID,
			ActorLabel:   admin.FullName,
			Action:       "settlement_simulated",
			TargetEntity: "order",
			TargetID:     order.ID.String(),
			Metadata:     metadata,
		}

		if err := tx.Create(&audit).Error; err != nil {
			return err
		}

		return nil
	})

	if err != nil {
		var httpErr settlementHTTPError
		if errors.As(err, &httpErr) {
			errorResponse(c, httpErr.Status, httpErr.Message)
			return
		}

		log.Printf("SETTLEMENT AUTHORIZATION DATABASE ERROR: order_id=%s error=%v", orderID, err)
		errorResponse(c, http.StatusInternalServerError, "Could not authorize settlement")
		return
	}

	successResponse(c, http.StatusCreated, "Settlement simulation completed. No real money was transferred and escrow remains held.", gin.H{
		"authorization_id":             authorizationID,
		"order_id":                     orderID,
		"total_amount_tzs":             totalTransferAmount,
		"supplier_amount_tzs":          supplierTransferAmount,
		"transporter_amount_tzs":       transporterTransferAmount,
		"supplier_platform_fee_tzs":    supplierFee,
		"transporter_platform_fee_tzs": transporterFee,
		"transfer_status":              "simulated",
		"escrow_status":                "pod_pending",
		"simulation_only":              true,
	})
}
