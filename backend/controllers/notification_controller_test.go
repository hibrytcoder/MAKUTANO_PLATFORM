package controllers

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

func notificationTestRequest(
	handler gin.HandlerFunc,
	userID interface{},
	authenticated bool,
) *httptest.ResponseRecorder {
	gin.SetMode(gin.TestMode)

	recorder := httptest.NewRecorder()
	context, _ := gin.CreateTestContext(recorder)
	context.Request = httptest.NewRequest(http.MethodGet, "/notifications", nil)

	if authenticated {
		context.Set("userID", userID)
	}

	handler(context)
	return recorder
}

func TestNotificationControllerNilController(t *testing.T) {
	var controller *NotificationController

	recorder := notificationTestRequest(
		controller.List,
		uuid.New().String(),
		true,
	)

	if recorder.Code != http.StatusInternalServerError {
		t.Fatalf("expected status 500, got %d", recorder.Code)
	}
}

func TestNotificationControllerNilService(t *testing.T) {
	controller := &NotificationController{}

	handlers := []struct {
		name    string
		handler gin.HandlerFunc
	}{
		{"List", controller.List},
		{"UnreadCount", controller.UnreadCount},
		{"MarkAsRead", controller.MarkAsRead},
		{"MarkAllAsRead", controller.MarkAllAsRead},
	}

	for _, test := range handlers {
		t.Run(test.name, func(t *testing.T) {
			recorder := notificationTestRequest(
				test.handler,
				uuid.New().String(),
				true,
			)

			if recorder.Code != http.StatusInternalServerError {
				t.Fatalf("expected status 500, got %d", recorder.Code)
			}
		})
	}
}

func TestNotificationControllerMissingAuthentication(t *testing.T) {
	controller := &NotificationController{}

	recorder := notificationTestRequest(
		controller.List,
		nil,
		false,
	)

	if recorder.Code != http.StatusUnauthorized {
		t.Fatalf("expected status 401, got %d", recorder.Code)
	}
}

func TestNotificationControllerInvalidUserID(t *testing.T) {
	controller := &NotificationController{}

	recorder := notificationTestRequest(
		controller.List,
		"invalid-user-id",
		true,
	)

	if recorder.Code != http.StatusUnauthorized {
		t.Fatalf("expected status 401, got %d", recorder.Code)
	}
}
