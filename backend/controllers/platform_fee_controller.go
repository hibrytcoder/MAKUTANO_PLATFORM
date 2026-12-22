package controllers

import (
	"net/http"

	"makutano-sys/services"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

type PlatformFeeController struct {
	Service *services.PlatformFeeService
}

func NewPlatformFeeController(service *services.PlatformFeeService) *PlatformFeeController {
	return &PlatformFeeController{Service: service}
}

func (ctrl *PlatformFeeController) Get(c *gin.Context) {
	setting, err := ctrl.Service.Get()
	if err != nil {
		errorResponse(c, http.StatusInternalServerError, "Could not retrieve platform fee setting")
		return
	}

	successResponse(c, http.StatusOK, "Platform fee setting retrieved", gin.H{
		"percentage": float64(setting.FeeBasisPoints) / 100,
		"updated_at": setting.UpdatedAt,
	})
}

func (ctrl *PlatformFeeController) Update(c *gin.Context) {
	userValue, exists := c.Get("userID")
	if !exists {
		errorResponse(c, http.StatusUnauthorized, "Authentication required")
		return
	}

	userID, ok := userValue.(uuid.UUID)
	if !ok || userID == uuid.Nil {
		errorResponse(c, http.StatusUnauthorized, "Invalid authenticated user")
		return
	}

	var input struct {
		Percentage float64 `json:"percentage" binding:"required"`
	}

	if err := c.ShouldBindJSON(&input); err != nil {
		errorResponse(c, http.StatusBadRequest, "A valid percentage is required")
		return
	}

	if err := ctrl.Service.Update(input.Percentage, userID); err != nil {
		errorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	setting, err := ctrl.Service.Get()
	if err != nil {
		errorResponse(c, http.StatusInternalServerError, "Fee was updated but could not be retrieved")
		return
	}

	successResponse(c, http.StatusOK, "Platform fee updated successfully", gin.H{
		"percentage": float64(setting.FeeBasisPoints) / 100,
		"updated_at": setting.UpdatedAt,
	})
}
