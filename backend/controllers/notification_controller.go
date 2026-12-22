package controllers

import (
	"errors"
	"gorm.io/gorm"
	"net/http"
	"strconv"

	"makutano-sys/repositories"
	"makutano-sys/services"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

type NotificationController struct {
	Service *services.NotificationService
}

func NewNotificationController(service *services.NotificationService) *NotificationController {
	return &NotificationController{Service: service}
}

func (ctrl *NotificationController) notificationRepository(c *gin.Context) (*repositories.NotificationRepository, bool) {
	if ctrl == nil || ctrl.Service == nil || ctrl.Service.Repo == nil {
		errorResponse(c, http.StatusInternalServerError, "Notification service unavailable")
		return nil, false
	}

	return ctrl.Service.Repo, true
}

func authenticatedNotificationUserID(c *gin.Context) (uuid.UUID, bool) {
	rawUserID, exists := c.Get("userID")
	if !exists {
		errorResponse(c, http.StatusUnauthorized, "Authentication required")
		return uuid.Nil, false
	}

	userIDString, ok := rawUserID.(string)
	if !ok {
		errorResponse(c, http.StatusUnauthorized, "Invalid authenticated user")
		return uuid.Nil, false
	}

	userID, err := uuid.Parse(userIDString)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Invalid authenticated user")
		return uuid.Nil, false
	}

	return userID, true
}

func (ctrl *NotificationController) List(c *gin.Context) {
	userID, ok := authenticatedNotificationUserID(c)
	if !ok {
		return
	}

	repo, available := ctrl.notificationRepository(c)
	if !available {
		return
	}
	limit := 50
	if rawLimit := c.Query("limit"); rawLimit != "" {
		parsedLimit, err := strconv.Atoi(rawLimit)
		if err != nil || parsedLimit < 1 || parsedLimit > 100 {
			errorResponse(c, http.StatusBadRequest, "Limit must be between 1 and 100")
			return
		}
		limit = parsedLimit
	}

	notifications, err := repo.ListByUser(userID, limit)
	if err != nil {
		errorResponse(c, http.StatusInternalServerError, "Unable to retrieve notifications")
		return
	}

	successResponse(c, http.StatusOK, "Notifications retrieved successfully", notifications)
}

func (ctrl *NotificationController) UnreadCount(c *gin.Context) {
	userID, ok := authenticatedNotificationUserID(c)
	if !ok {
		return
	}

	repo, available := ctrl.notificationRepository(c)
	if !available {
		return
	}
	count, err := repo.CountUnread(userID)
	if err != nil {
		errorResponse(c, http.StatusInternalServerError, "Unable to retrieve unread notification count")
		return
	}

	successResponse(c, http.StatusOK, "Unread notification count retrieved successfully", gin.H{
		"unread_count": count,
	})
}

func (ctrl *NotificationController) MarkAsRead(c *gin.Context) {
	userID, ok := authenticatedNotificationUserID(c)
	if !ok {
		return
	}

	repo, available := ctrl.notificationRepository(c)
	if !available {
		return
	}
	notificationID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid notification ID")
		return
	}

	if err := repo.MarkAsRead(notificationID, userID); err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			errorResponse(c, http.StatusNotFound, "Notification not found")
			return
		}

		errorResponse(c, http.StatusInternalServerError, "Unable to mark notification as read")
		return
	}

	successResponse(c, http.StatusOK, "Notification marked as read", nil)
}

func (ctrl *NotificationController) MarkAllAsRead(c *gin.Context) {
	userID, ok := authenticatedNotificationUserID(c)
	if !ok {
		return
	}

	repo, available := ctrl.notificationRepository(c)
	if !available {
		return
	}
	if err := repo.MarkAllAsRead(userID); err != nil {
		errorResponse(c, http.StatusInternalServerError, "Unable to mark notifications as read")
		return
	}

	successResponse(c, http.StatusOK, "All notifications marked as read", nil)
}
