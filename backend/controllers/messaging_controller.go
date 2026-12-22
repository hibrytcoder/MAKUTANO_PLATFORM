package controllers

import (
	"net/http"

	"makutano-sys/services"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

type MessagingController struct {
	Service      *services.MessagingService
	OrderService *services.OrderService
}

func NewMessagingController(
	service *services.MessagingService,
	orderService *services.OrderService,
) *MessagingController {
	return &MessagingController{
		Service:      service,
		OrderService: orderService,
	}
}

type createConversationRequest struct {
	ParticipantID uuid.UUID  `json:"participant_id" binding:"required"`
	OrderID       *uuid.UUID `json:"order_id"`
}

type sendMessageRequest struct {
	ThreadID uuid.UUID `json:"thread_id" binding:"required"`
	Body     string    `json:"body" binding:"required"`
}

func authenticatedMessageUser(c *gin.Context) (uuid.UUID, bool) {
	value, exists := c.Get("userID")
	if !exists {
		errorResponse(c, http.StatusUnauthorized, "Authentication required")
		return uuid.Nil, false
	}

	userIDString, ok := value.(string)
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

func (ctrl *MessagingController) CreateThread(c *gin.Context) {
	userID, ok := authenticatedMessageUser(c)
	if !ok {
		return
	}

	var request createConversationRequest
	if err := c.ShouldBindJSON(&request); err != nil {
		errorResponse(c, http.StatusBadRequest, "A valid participant_id is required")
		return
	}

	if request.OrderID != nil {
		if *request.OrderID == uuid.Nil {
			errorResponse(c, http.StatusBadRequest, "Invalid order_id")
			return
		}

		participants, err := ctrl.OrderService.GetMessagingParticipants(
			*request.OrderID,
			userID,
		)
		if err != nil {
			errorResponse(c, http.StatusForbidden, err.Error())
			return
		}

		allowed := request.ParticipantID == participants.BuyerID ||
			request.ParticipantID == participants.SupplierID

		if participants.TransporterID != nil &&
			request.ParticipantID == *participants.TransporterID {
			allowed = true
		}

		if !allowed || request.ParticipantID == userID {
			errorResponse(
				c,
				http.StatusForbidden,
				"The selected user is not an authorized participant in this order",
			)
			return
		}
	}

	thread, err := ctrl.Service.CreateConversation(
		userID,
		request.ParticipantID,
		request.OrderID,
	)
	if err != nil {
		errorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	successResponse(c, http.StatusCreated, "Conversation ready", thread)
}

func (ctrl *MessagingController) ListThreads(c *gin.Context) {
	userID, ok := authenticatedMessageUser(c)
	if !ok {
		return
	}

	threads, err := ctrl.Service.ListThreads(userID)
	if err != nil {
		errorResponse(c, http.StatusInternalServerError, "Could not load conversations")
		return
	}

	successResponse(c, http.StatusOK, "Conversations retrieved", threads)
}

func (ctrl *MessagingController) SendMessage(c *gin.Context) {
	userID, ok := authenticatedMessageUser(c)
	if !ok {
		return
	}

	var request sendMessageRequest
	if err := c.ShouldBindJSON(&request); err != nil {
		errorResponse(c, http.StatusBadRequest, "A valid thread_id and message body are required")
		return
	}

	message, err := ctrl.Service.SendMessage(
		request.ThreadID,
		userID,
		request.Body,
	)
	if err != nil {
		errorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	successResponse(c, http.StatusCreated, "Message sent", message)
}

func (ctrl *MessagingController) GetMessages(c *gin.Context) {
	userID, ok := authenticatedMessageUser(c)
	if !ok {
		return
	}

	threadID, err := uuid.Parse(c.Param("threadID"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid conversation ID")
		return
	}

	messages, err := ctrl.Service.GetMessages(threadID, userID)
	if err != nil {
		errorResponse(c, http.StatusForbidden, err.Error())
		return
	}

	successResponse(c, http.StatusOK, "Messages retrieved", messages)
}
