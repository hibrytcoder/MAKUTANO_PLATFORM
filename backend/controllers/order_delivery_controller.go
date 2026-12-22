package controllers

import (
	"net/http"
	"strings"

	"makutano-sys/services"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

type OrderDeliveryController struct {
	Service *services.OrderDeliveryService
}

func NewOrderDeliveryController(service *services.OrderDeliveryService) *OrderDeliveryController {
	return &OrderDeliveryController{Service: service}
}

func (ctrl *OrderDeliveryController) Prepare(c *gin.Context) {
	userID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Authentication required")
		return
	}

	orderID, err := uuid.Parse(c.Param("orderID"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid order ID")
		return
	}

	var req services.PrepareOrderDeliveryRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid delivery information")
		return
	}

	delivery, err := ctrl.Service.PrepareForUser(orderID, userID, req)
	if err != nil {
		if strings.Contains(err.Error(), "not authorized") ||
			strings.Contains(err.Error(), "not found") {
			errorResponse(c, http.StatusForbidden, err.Error())
			return
		}
		errorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	successResponse(c, http.StatusOK, "Delivery information saved", delivery)
}

func (ctrl *OrderDeliveryController) Get(c *gin.Context) {
	userID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Authentication required")
		return
	}

	orderID, err := uuid.Parse(c.Param("orderID"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid order ID")
		return
	}

	delivery, err := ctrl.Service.GetForUser(orderID, userID)
	if err != nil {
		if strings.Contains(err.Error(), "not authorized") {
			errorResponse(c, http.StatusForbidden, err.Error())
			return
		}
		if strings.Contains(err.Error(), "record not found") {
			errorResponse(c, http.StatusNotFound, "Delivery information not found")
			return
		}
		errorResponse(c, http.StatusInternalServerError, "Could not retrieve delivery information")
		return
	}

	successResponse(c, http.StatusOK, "Delivery information retrieved", delivery)
}

func (ctrl *OrderDeliveryController) Dispatch(c *gin.Context) {
	userID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Authentication required")
		return
	}

	orderID, err := uuid.Parse(c.Param("orderID"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid order ID")
		return
	}

	delivery, err := ctrl.Service.DispatchForUser(orderID, userID)
	if err != nil {
		if strings.Contains(err.Error(), "not authorized") ||
			strings.Contains(err.Error(), "only the assigned") {
			errorResponse(c, http.StatusForbidden, err.Error())
			return
		}
		errorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	successResponse(c, http.StatusOK, "Delivery dispatched successfully", delivery)
}
