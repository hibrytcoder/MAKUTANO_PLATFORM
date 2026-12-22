package repositories

import (
	"testing"

	"github.com/google/uuid"
	"makutano-sys/models"
)

func TestNotificationRepositoryNilDatabase(t *testing.T) {
	var nilRepo *NotificationRepository

	repoWithNilDB := &NotificationRepository{}

	notification := &models.Notification{}
	notificationID := uuid.New()
	userID := uuid.New()

	tests := []struct {
		name string
		run  func(*NotificationRepository) error
	}{
		{
			name: "Create",
			run: func(r *NotificationRepository) error {
				return r.Create(notification)
			},
		},
		{
			name: "ListByUser",
			run: func(r *NotificationRepository) error {
				_, err := r.ListByUser(userID, 50)
				return err
			},
		},
		{
			name: "CountUnread",
			run: func(r *NotificationRepository) error {
				_, err := r.CountUnread(userID)
				return err
			},
		},
		{
			name: "MarkAsRead",
			run: func(r *NotificationRepository) error {
				return r.MarkAsRead(notificationID, userID)
			},
		},
		{
			name: "MarkAllAsRead",
			run: func(r *NotificationRepository) error {
				return r.MarkAllAsRead(userID)
			},
		},
	}

	repositories := []struct {
		name string
		repo *NotificationRepository
	}{
		{"NilRepository", nilRepo},
		{"NilDatabase", repoWithNilDB},
	}

	for _, repository := range repositories {
		for _, test := range tests {
			t.Run(repository.name+"/"+test.name, func(t *testing.T) {
				if err := test.run(repository.repo); err == nil {
					t.Fatal("expected database unavailable error, got nil")
				}
			})
		}
	}
}
