package repositories

import (
	"errors"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"

	"makutano-sys/models"
)

type NotificationRepository struct {
	DB *gorm.DB
}

func NewNotificationRepository(db *gorm.DB) *NotificationRepository {
	return &NotificationRepository{DB: db}
}
func (r *NotificationRepository) validateDB() error {
	if r == nil || r.DB == nil {
		return errors.New("notification database unavailable")
	}
	return nil
}

func (r *NotificationRepository) Create(notification *models.Notification) error {
	if err := r.validateDB(); err != nil {
		return err
	}

	return r.DB.Clauses(clause.OnConflict{
		Columns:   []clause.Column{{Name: "deduplication_key"}},
		DoNothing: true,
	}).Create(notification).Error
}

func (r *NotificationRepository) ListByUser(
	userID uuid.UUID,
	limit int,
) ([]models.Notification, error) {
	if err := r.validateDB(); err != nil {
		return nil, err
	}

	if limit <= 0 || limit > 100 {
		limit = 50
	}

	var notifications []models.Notification

	err := r.DB.
		Where("user_id = ?", userID).
		Order("created_at DESC").
		Limit(limit).
		Find(&notifications).Error

	return notifications, err
}

func (r *NotificationRepository) CountUnread(userID uuid.UUID) (int64, error) {
	if err := r.validateDB(); err != nil {
		return 0, err
	}

	var count int64

	err := r.DB.Model(&models.Notification{}).
		Where("user_id = ? AND read_at IS NULL", userID).
		Count(&count).Error

	return count, err
}

func (r *NotificationRepository) MarkAsRead(
	notificationID uuid.UUID,
	userID uuid.UUID,
) error {
	if err := r.validateDB(); err != nil {
		return err
	}

	now := time.Now().UTC()

	result := r.DB.Model(&models.Notification{}).
		Where(
			"id = ? AND user_id = ? AND read_at IS NULL",
			notificationID,
			userID,
		).
		Update("read_at", now)

	if result.Error != nil {
		return result.Error
	}
	if result.RowsAffected == 0 {
		return gorm.ErrRecordNotFound
	}

	return nil
}

func (r *NotificationRepository) MarkAllAsRead(userID uuid.UUID) error {
	if err := r.validateDB(); err != nil {
		return err
	}

	now := time.Now().UTC()

	return r.DB.Model(&models.Notification{}).
		Where("user_id = ? AND read_at IS NULL", userID).
		Update("read_at", now).Error
}

// ReplaceApplicationDecision keeps only the latest application decision
// notification for this user and application type.
func (r *NotificationRepository) ReplaceApplicationDecision(
	notification *models.Notification,
	applicationType string,
) error {
	if err := r.validateDB(); err != nil {
		return err
	}
	if notification == nil {
		return errors.New("notification is required")
	}

	approvedType := applicationType + "_application_approved"
	rejectedType := applicationType + "_application_rejected"

	return r.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Where(
			"user_id = ? AND type IN ?",
			notification.UserID,
			[]string{approvedType, rejectedType},
		).Delete(&models.Notification{}).Error; err != nil {
			return err
		}

		return tx.Create(notification).Error
	})
}
