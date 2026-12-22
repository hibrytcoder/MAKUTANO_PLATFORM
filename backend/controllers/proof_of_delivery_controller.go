package controllers

import (
	"net/http"
	"strings"

	"makutano-sys/services"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

type ProofOfDeliveryController struct {
	Service *services.ProofOfDeliveryService
}

func NewProofOfDeliveryController(
	service *services.ProofOfDeliveryService,
) *ProofOfDeliveryController {
	return &ProofOfDeliveryController{Service: service}
}

type CreateProofOfDeliveryRequest struct {
	SignatureURL *string `json:"signature_url"`
	PhotoURL     *string `json:"photo_url"`
	Notes        *string `json:"notes"`
}

func (ctrl *ProofOfDeliveryController) Create(c *gin.Context) {
	buyerID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Authentication required")
		return
	}

	var req CreateProofOfDeliveryRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid delivery evidence")
		return
	}

	orderID, err := uuid.Parse(c.Param("orderID"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid order ID")
		return
	}

	proof, err := ctrl.Service.CreateForBuyer(
		orderID,
		buyerID,
		req.SignatureURL,
		req.PhotoURL,
		req.Notes,
	)
	if err != nil {
		if strings.Contains(err.Error(), "not authorized") ||
			strings.Contains(err.Error(), "not found") {
			errorResponse(c, http.StatusNotFound, err.Error())
			return
		}

		if strings.Contains(err.Error(), "database") ||
			strings.Contains(err.Error(), "SQLSTATE") {
			errorResponse(c, http.StatusInternalServerError, "Could not record delivery confirmation")
			return
		}

		errorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	successResponse(c, http.StatusCreated, "Proof of delivery recorded", proof)
}

func (ctrl *ProofOfDeliveryController) GetByOrder(c *gin.Context) {
	buyerID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Authentication required")
		return
	}

	orderID, err := uuid.Parse(c.Param("orderID"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid order ID")
		return
	}

	proof, err := ctrl.Service.GetByOrderForBuyer(orderID, buyerID)
	if err != nil {
		if strings.Contains(err.Error(), "not authorized") ||
			strings.Contains(err.Error(), "not found") {
			errorResponse(c, http.StatusNotFound, err.Error())
			return
		}

		errorResponse(c, http.StatusInternalServerError, "Could not retrieve delivery confirmation")
		return
	}

	successResponse(c, http.StatusOK, "Proof of delivery retrieved", proof)
}
