package controllers

import (
	"net/http"

	"makutano-sys/services"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

type TransportInvoiceController struct {
	Service *services.TransportInvoiceService
}

func NewTransportInvoiceController(
	service *services.TransportInvoiceService,
) *TransportInvoiceController {
	return &TransportInvoiceController{Service: service}
}

func (ctrl *TransportInvoiceController) Create(c *gin.Context) {
	userID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Authentication required")
		return
	}

	orderID, err := uuid.Parse(c.Param("orderId"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid order ID")
		return
	}

	invoice, err := ctrl.Service.CreateForAcceptedOrder(orderID, userID)
	if err != nil {
		errorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	successResponse(
		c,
		http.StatusCreated,
		"Transport invoice issued successfully",
		invoice,
	)
}

func (ctrl *TransportInvoiceController) GetMine(c *gin.Context) {
	userID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Authentication required")
		return
	}

	invoices, err := ctrl.Service.GetMine(userID)
	if err != nil {
		errorResponse(c, http.StatusForbidden, err.Error())
		return
	}

	successResponse(c, http.StatusOK, "Transport invoices retrieved", invoices)
}

func (ctrl *TransportInvoiceController) GetByID(c *gin.Context) {
	userID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Authentication required")
		return
	}

	invoiceID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid invoice ID")
		return
	}

	invoice, err := ctrl.Service.GetByID(invoiceID, userID)
	if err != nil {
		errorResponse(c, http.StatusNotFound, "Transport invoice not found")
		return
	}

	successResponse(c, http.StatusOK, "Transport invoice retrieved", invoice)
}
