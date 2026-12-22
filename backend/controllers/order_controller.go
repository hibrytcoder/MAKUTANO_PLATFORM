package controllers

import (
	"net/http"

	"makutano-sys/services"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

type OrderController struct {
	Service *services.OrderService
}

func NewOrderController(service *services.OrderService) *OrderController {
	return &OrderController{Service: service}
}

type CreateOrderRequest struct {
	DeliverySite       string                    `json:"delivery_site" binding:"required"`
	TransportServiceID *uuid.UUID                `json:"transport_service_id"`
	Items              []services.OrderItemInput `json:"items" binding:"required,min=1,dive"`
}

func (ctrl *OrderController) Create(c *gin.Context) {
	buyerID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Authentication required")
		return
	}

	var request CreateOrderRequest

	if err := c.ShouldBindJSON(&request); err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid order request")
		return
	}

	order, err := ctrl.Service.Create(
		buyerID,
		services.CreateOrderInput{
			DeliverySite:       request.DeliverySite,
			TransportServiceID: request.TransportServiceID,
			Items:              request.Items,
		},
	)
	if err != nil {
		errorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	successResponse(c, http.StatusCreated, "Order placed successfully and awaiting supplier review", order)
}

func (ctrl *OrderController) GetByID(c *gin.Context) {
	buyerID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Authentication required")
		return
	}

	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid order ID")
		return
	}

	order, err := ctrl.Service.GetByIDForBuyer(id, buyerID)
	if err != nil {
		errorResponse(c, http.StatusNotFound, "Order not found")
		return
	}

	successResponse(c, http.StatusOK, "Order retrieved successfully", order)
}

func (ctrl *OrderController) GetByBuyer(c *gin.Context) {
	buyerID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Authentication required")
		return
	}

	orders, err := ctrl.Service.GetByBuyer(buyerID)
	if err != nil {
		errorResponse(c, http.StatusInternalServerError, "Could not retrieve orders")
		return
	}

	successResponse(c, http.StatusOK, "Buyer orders retrieved successfully", orders)
}

func (ctrl *OrderController) GetBySeller(c *gin.Context) {
	userID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Authentication required")
		return
	}

	orders, err := ctrl.Service.GetBySellerForUser(userID)
	if err != nil {
		errorResponse(c, http.StatusForbidden, err.Error())
		return
	}

	successResponse(c, http.StatusOK, "Seller orders retrieved successfully", orders)
}

// Decide allows the authenticated supplier to accept or reject an order.
func (ctrl *OrderController) Decide(c *gin.Context) {
	userID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Authentication required")
		return
	}

	orderID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid order ID")
		return
	}

	var request struct {
		Decision string `json:"decision" binding:"required"`
	}

	if err := c.ShouldBindJSON(&request); err != nil {
		errorResponse(c, http.StatusBadRequest, "A valid decision is required")
		return
	}

	if err := ctrl.Service.DecideOrder(orderID, userID, request.Decision); err != nil {
		errorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	successResponse(c, http.StatusOK, "Order decision processed successfully", gin.H{
		"order_id": orderID,
		"status":   request.Decision,
	})
}

// GetTransportRequests returns pending transport requests for the authenticated transporter.
func (ctrl *OrderController) GetTransportRequests(c *gin.Context) {
	userID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Authentication required")
		return
	}

	orders, err := ctrl.Service.GetTransportRequests(userID, "pending")
	if err != nil {
		errorResponse(c, http.StatusForbidden, err.Error())
		return
	}

	successResponse(c, http.StatusOK, "Incoming transport requests retrieved successfully", orders)
}

// GetAcceptedTransportOrders returns accepted assignments for the authenticated transporter.
func (ctrl *OrderController) GetAcceptedTransportOrders(c *gin.Context) {
	userID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Authentication required")
		return
	}

	orders, err := ctrl.Service.GetTransportRequests(userID, "accepted")
	if err != nil {
		errorResponse(c, http.StatusForbidden, err.Error())
		return
	}

	successResponse(c, http.StatusOK, "Accepted transport assignments retrieved successfully", orders)
}

// DecideTransportRequest accepts or rejects an assigned transport request.
func (ctrl *OrderController) DecideTransportRequest(c *gin.Context) {
	userID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Authentication required")
		return
	}

	orderID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid order ID")
		return
	}

	var request struct {
		Decision        string `json:"decision" binding:"required"`
		RejectionReason string `json:"rejection_reason"`
	}

	if err := c.ShouldBindJSON(&request); err != nil {
		errorResponse(c, http.StatusBadRequest, "A valid transport decision is required")
		return
	}

	if err := ctrl.Service.DecideTransportRequest(
		orderID,
		userID,
		request.Decision,
		request.RejectionReason,
	); err != nil {
		errorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	successResponse(c, http.StatusOK, "Transport decision processed successfully", gin.H{
		"order_id":         orderID,
		"transport_status": request.Decision,
	})
}

func (ctrl *OrderController) GetMessagingParticipants(c *gin.Context) {
	userID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Authentication required")
		return
	}

	orderID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid order ID")
		return
	}

	participants, err := ctrl.Service.GetMessagingParticipants(orderID, userID)
	if err != nil {
		if err.Error() == "you are not authorized to access this order's messaging participants" {
			errorResponse(c, http.StatusForbidden, "You are not authorized to access this order")
			return
		}

		errorResponse(c, http.StatusNotFound, "Order messaging participants not found")
		return
	}

	successResponse(c, http.StatusOK, "Order messaging participants retrieved successfully", participants)
}
