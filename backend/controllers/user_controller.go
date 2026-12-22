package controllers

import (
	"net/http"

	"makutano-sys/services"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

type UserController struct {
	Service *services.UserService
}

func NewUserController(service *services.UserService) *UserController {
	return &UserController{Service: service}
}

func (ctrl *UserController) GetAll(c *gin.Context) {
	users, err := ctrl.Service.GetAll()
	if err != nil {
		errorResponse(c, http.StatusInternalServerError, err.Error())
		return
	}

	successResponse(c, http.StatusOK, "Users retrieved successfully", users)
}

func (ctrl *UserController) GetByID(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid user ID")
		return
	}

	user, err := ctrl.Service.GetByID(id)
	if err != nil {
		errorResponse(c, http.StatusNotFound, "User not found")
		return
	}

	successResponse(c, http.StatusOK, "User retrieved successfully", user)
}

// GetMessagingRecipients returns safe recipient details for the authenticated user.
func (ctrl *UserController) GetMessagingRecipients(c *gin.Context) {
	rawUserID, exists := c.Get("userID")
	if !exists {
		errorResponse(c, http.StatusUnauthorized, "Authentication required")
		return
	}

	userIDString, ok := rawUserID.(string)
	if !ok {
		errorResponse(c, http.StatusUnauthorized, "Invalid authenticated user")
		return
	}

	userID, err := uuid.Parse(userIDString)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Invalid authenticated user")
		return
	}

	search := c.Query("search")

	recipients, err := ctrl.Service.GetMessagingRecipients(userID, search)
	if err != nil {
		errorResponse(c, http.StatusInternalServerError, "Unable to retrieve messaging recipients")
		return
	}

	successResponse(c, http.StatusOK, "Messaging recipients retrieved successfully", recipients)
}
