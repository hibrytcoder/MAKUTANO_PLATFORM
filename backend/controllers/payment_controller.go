package controllers

import (
	"context"
	"errors"
	"io"
	"net/http"
	"strings"
	"time"

	"makutano-sys/services"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"gorm.io/gorm"
)

type PaymentController struct {
	Service *services.PaymentService
}

func NewPaymentController(service *services.PaymentService) *PaymentController {
	return &PaymentController{Service: service}
}

type InitiatePaymentRequest struct {
	InvoiceID   uuid.UUID `json:"invoice_id" binding:"required"`
	PaymentRail string    `json:"payment_rail" binding:"required"`
}

type InitiatePaymentResponse struct {
	PaymentID         uuid.UUID `json:"payment_id"`
	InvoiceID         uuid.UUID `json:"invoice_id"`
	OrderID           uuid.UUID `json:"order_id"`
	MerchantReference string    `json:"merchant_reference"`
	ProviderReference string    `json:"provider_reference"`
	PaymentRail       string    `json:"payment_rail"`
	AmountTZS         int64     `json:"amount_tzs"`
	Currency          string    `json:"currency"`
	Status            string    `json:"status"`
	CheckoutURL       string    `json:"checkout_url,omitempty"`
	Instructions      string    `json:"instructions,omitempty"`
}

func (ctrl *PaymentController) Initiate(c *gin.Context) {
	buyerID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Invalid authenticated user")
		return
	}

	var req InitiatePaymentRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid payment request")
		return
	}

	ctx, cancel := context.WithTimeout(c.Request.Context(), 30*time.Second)
	defer cancel()

	payment, providerResponse, err := ctrl.Service.InitiatePayment(
		ctx,
		buyerID,
		req.InvoiceID,
		req.PaymentRail,
	)
	if err != nil {
		if strings.Contains(err.Error(), "not configured") {
			errorResponse(c, http.StatusServiceUnavailable, "Payment provider is not configured")
			return
		}

		if errors.Is(err, gorm.ErrRecordNotFound) {
			errorResponse(c, http.StatusNotFound, "Invoice not found")
			return
		}

		if strings.Contains(err.Error(), "already exists") {
			errorResponse(c, http.StatusConflict, err.Error())
			return
		}

		errorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	response := InitiatePaymentResponse{
		PaymentID:         payment.ID,
		InvoiceID:         req.InvoiceID,
		OrderID:           payment.OrderID,
		MerchantReference: payment.MerchantReference,
		PaymentRail:       payment.PaymentRail,
		AmountTZS:         payment.Amount,
		Currency:          payment.Currency,
		Status:            payment.Status,
	}

	if payment.ProviderReference != nil {
		response.ProviderReference = *payment.ProviderReference
	}

	if providerResponse != nil {
		response.CheckoutURL = providerResponse.CheckoutURL
		response.Instructions = providerResponse.Instructions
	}

	successResponse(
		c,
		http.StatusCreated,
		"Payment initiated successfully",
		response,
	)
}

func (ctrl *PaymentController) CompleteTest(c *gin.Context) {
	buyerID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Invalid authenticated user")
		return
	}

	var req InitiatePaymentRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid payment request")
		return
	}

	ctx, cancel := context.WithTimeout(c.Request.Context(), 30*time.Second)
	defer cancel()

	payment, err := ctrl.Service.CompleteTestPayment(
		ctx,
		buyerID,
		req.InvoiceID,
		req.PaymentRail,
	)
	if err != nil {
		if strings.Contains(err.Error(), "disabled") ||
			strings.Contains(err.Error(), "requires the configured mock") {
			errorResponse(c, http.StatusForbidden, err.Error())
			return
		}

		if errors.Is(err, gorm.ErrRecordNotFound) {
			errorResponse(c, http.StatusNotFound, "Invoice or payment not found")
			return
		}

		if strings.Contains(err.Error(), "already exists") {
			errorResponse(c, http.StatusConflict, err.Error())
			return
		}

		errorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	response := InitiatePaymentResponse{
		PaymentID:         payment.ID,
		InvoiceID:         req.InvoiceID,
		OrderID:           payment.OrderID,
		MerchantReference: payment.MerchantReference,
		PaymentRail:       payment.PaymentRail,
		AmountTZS:         payment.Amount,
		Currency:          payment.Currency,
		Status:            payment.Status,
	}

	if payment.ProviderReference != nil {
		response.ProviderReference = *payment.ProviderReference
	}

	successResponse(c, http.StatusOK, "TEST PAYMENT COMPLETED — funds held in escrow", response)
}
func (ctrl *PaymentController) Webhook(c *gin.Context) {
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, 1<<20)

	payload, err := io.ReadAll(c.Request.Body)
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid webhook payload")
		return
	}

	ctx, cancel := context.WithTimeout(c.Request.Context(), 30*time.Second)
	defer cancel()

	if err := ctrl.Service.ProcessWebhook(ctx, payload, c.Request.Header); err != nil {
		if strings.Contains(err.Error(), "not configured") {
			errorResponse(c, http.StatusServiceUnavailable, "Payment provider is not configured")
			return
		}

		errorResponse(c, http.StatusBadRequest, "Payment webhook could not be verified or processed")
		return
	}

	successResponse(c, http.StatusOK, "Payment notification processed", nil)
}
