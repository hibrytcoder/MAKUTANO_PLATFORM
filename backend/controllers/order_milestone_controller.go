package controllers

import (
	"net/http"
	"strings"

	"makutano-sys/services"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

type OrderMilestoneController struct {
	Service *services.OrderMilestoneService
}

func NewOrderMilestoneController(service *services.OrderMilestoneService) *OrderMilestoneController {
	return &OrderMilestoneController{Service: service}
}

type UpdateMilestoneRequest struct {
	LocationNote *string `json:"location_note"`
	Completed    bool    `json:"completed"`
}

// GetByOrder returns milestones only to users participating in the order.
func (ctrl *OrderMilestoneController) GetByOrder(c *gin.Context) {
	userID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, err.Error())
		return
	}

	orderID, err := uuid.Parse(c.Param("orderID"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid order ID")
		return
	}

	milestones, err := ctrl.Service.GetByOrderForUser(orderID, userID)
	if err != nil {
		if strings.Contains(err.Error(), "not authorized") {
			errorResponse(c, http.StatusForbidden, err.Error())
			return
		}
		errorResponse(c, http.StatusNotFound, err.Error())
		return
	}

	successResponse(c, http.StatusOK, "Order milestones retrieved", milestones)
}

// Update allows only the assigned supplier or transporter to update progress.
func (ctrl *OrderMilestoneController) Update(c *gin.Context) {
	userID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, err.Error())
		return
	}

	milestoneID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid milestone ID")
		return
	}

	var request UpdateMilestoneRequest
	if err := c.ShouldBindJSON(&request); err != nil {
		errorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	if request.LocationNote != nil {
		note := strings.TrimSpace(*request.LocationNote)
		if len(note) > 500 {
			errorResponse(c, http.StatusBadRequest, "Location note cannot exceed 500 characters")
			return
		}
		request.LocationNote = &note
	}

	err = ctrl.Service.UpdateForUser(
		milestoneID,
		userID,
		request.LocationNote,
		request.Completed,
	)
	if err != nil {
		if strings.Contains(err.Error(), "not authorized") {
			errorResponse(c, http.StatusForbidden, err.Error())
			return
		}
		errorResponse(c, http.StatusNotFound, err.Error())
		return
	}

	successResponse(c, http.StatusOK, "Milestone updated", gin.H{
		"id":            milestoneID,
		"location_note": request.LocationNote,
		"completed":     request.Completed,
	})
}
