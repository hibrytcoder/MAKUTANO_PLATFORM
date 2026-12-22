package controllers

import (
	"net/http"

	"makutano-sys/services"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

type ProformaController struct {
	Service *services.ProformaService
}

func NewProformaController(service *services.ProformaService) *ProformaController {
	return &ProformaController{Service: service}
}

type CreateProformaItemRequest struct {
	ProductID uuid.UUID `json:"product_id" binding:"required"`
	Quantity  int       `json:"quantity" binding:"required,gt=0"`
}

type CreateProformaRequest struct {
	DeliverySite       string                      `json:"delivery_site" binding:"required"`
	TransportServiceID *uuid.UUID                  `json:"transport_service_id"`
	Items              []CreateProformaItemRequest `json:"items" binding:"required,min=1,dive"`
}

func (ctrl *ProformaController) Create(c *gin.Context) {
	buyerID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Invalid authenticated user")
		return
	}

	var req CreateProformaRequest

	if err := c.ShouldBindJSON(&req); err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid proforma request")
		return
	}

	items := make([]services.ProformaItemInput, 0, len(req.Items))

	for _, item := range req.Items {
		items = append(items, services.ProformaItemInput{
			ProductID: item.ProductID,
			Quantity:  item.Quantity,
		})
	}

	invoice, err := ctrl.Service.Create(services.CreateProformaInput{
		BuyerID:            buyerID,
		DeliverySite:       req.DeliverySite,
		TransportServiceID: req.TransportServiceID,
		Items:              items,
	})

	if err != nil {
		errorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	successResponse(
		c,
		http.StatusCreated,
		"Proforma invoice created successfully",
		invoice,
	)
}

func (ctrl *ProformaController) GetByID(c *gin.Context) {
	buyerID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Invalid authenticated user")
		return
	}

	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid invoice ID")
		return
	}

	invoice, err := ctrl.Service.GetByIDForBuyer(id, buyerID)
	if err != nil {
		errorResponse(c, http.StatusNotFound, "Invoice not found")
		return
	}

	successResponse(c, http.StatusOK, "Invoice retrieved", invoice)
}

func (ctrl *ProformaController) GetByBuyer(c *gin.Context) {
	buyerID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Invalid authenticated user")
		return
	}

	invoices, err := ctrl.Service.GetByBuyer(buyerID)
	if err != nil {
		errorResponse(c, http.StatusInternalServerError, "Could not retrieve buyer invoices")
		return
	}

	successResponse(c, http.StatusOK, "Buyer invoices retrieved", invoices)
}

func (ctrl *ProformaController) GetItems(c *gin.Context) {
	buyerID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Invalid authenticated user")
		return
	}

	invoiceID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid invoice ID")
		return
	}

	items, err := ctrl.Service.GetItemsForBuyer(invoiceID, buyerID)
	if err != nil {
		errorResponse(c, http.StatusNotFound, "Invoice not found")
		return
	}

	successResponse(c, http.StatusOK, "Invoice items retrieved", items)
}

// CreateForAcceptedOrder issues a proforma for an accepted supplier order.
func (ctrl *ProformaController) CreateForAcceptedOrder(c *gin.Context) {
	userID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Invalid authenticated user")
		return
	}

	orderID, err := uuid.Parse(c.Param("id"))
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
		"Proforma invoice issued successfully",
		invoice,
	)
}

// GetSupplierInvoice allows a supplier to review their own invoice.
func (ctrl *ProformaController) GetSupplierInvoice(c *gin.Context) {
	userID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Invalid authenticated user")
		return
	}

	invoiceID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid invoice ID")
		return
	}

	invoice, err := ctrl.Service.GetSupplierInvoice(invoiceID, userID)
	if err != nil {
		errorResponse(c, http.StatusNotFound, "Invoice not found for this supplier")
		return
	}

	successResponse(c, http.StatusOK, "Supplier invoice retrieved", invoice)
}

// GetSupplierInvoiceItems retrieves items after verifying supplier ownership.
func (ctrl *ProformaController) GetSupplierInvoiceItems(c *gin.Context) {
	userID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Invalid authenticated user")
		return
	}

	invoiceID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid invoice ID")
		return
	}

	items, err := ctrl.Service.GetSupplierInvoiceItems(invoiceID, userID)
	if err != nil {
		errorResponse(c, http.StatusNotFound, "Invoice items not found")
		return
	}

	successResponse(c, http.StatusOK, "Supplier invoice items retrieved", items)
}

// SendInvoice explicitly sends a reviewed draft invoice to the buyer.
func (ctrl *ProformaController) SendInvoice(c *gin.Context) {
	userID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Invalid authenticated user")
		return
	}

	invoiceID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid invoice ID")
		return
	}

	if err := ctrl.Service.SendInvoice(invoiceID, userID); err != nil {
		errorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	successResponse(c, http.StatusOK, "Invoice sent to buyer successfully", nil)
}
