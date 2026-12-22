package repositories

import (
	"errors"

	"makutano-sys/models"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

type MessageRepository struct {
	DB *gorm.DB
}

func NewMessageRepository(db *gorm.DB) *MessageRepository {
	return &MessageRepository{DB: db}
}

func (r *MessageRepository) CreateOrGetThread(
	firstID, secondID uuid.UUID,
	channelType string,
	orderID *uuid.UUID,
) (*models.MessageThread, error) {
	var thread models.MessageThread

	err := r.DB.Transaction(func(tx *gorm.DB) error {
		query := tx.Table("message_threads AS t").
			Select("t.*").
			Joins("JOIN message_thread_participants p1 ON p1.thread_id = t.id").
			Joins("JOIN message_thread_participants p2 ON p2.thread_id = t.id").
			Where("p1.user_id = ? AND p2.user_id = ?", firstID, secondID)

		if orderID == nil {
			query = query.Where("t.order_id IS NULL")
		} else {
			query = query.Where("t.order_id = ?", *orderID)
		}

		err := query.First(&thread).Error
		if err == nil {
			return nil
		}
		if !errors.Is(err, gorm.ErrRecordNotFound) {
			return err
		}

		thread = models.MessageThread{
			BuyerID:     firstID,
			SellerID:    secondID,
			OrderID:     orderID,
			ChannelType: channelType,
		}

		if err := tx.Create(&thread).Error; err != nil {
			return err
		}

		participants := []models.MessageThreadParticipant{
			{ThreadID: thread.ID, UserID: firstID},
			{ThreadID: thread.ID, UserID: secondID},
		}

		return tx.Create(&participants).Error
	})

	return &thread, err
}

func (r *MessageRepository) IsParticipant(threadID, userID uuid.UUID) (bool, error) {
	var count int64
	err := r.DB.Model(&models.MessageThreadParticipant{}).
		Where("thread_id = ? AND user_id = ?", threadID, userID).
		Count(&count).Error

	return count > 0, err
}

func (r *MessageRepository) FindOtherParticipant(threadID, userID uuid.UUID) (*models.User, error) {
	var user models.User

	err := r.DB.Table("users").
		Joins("JOIN message_thread_participants p ON p.user_id = users.id").
		Where("p.thread_id = ? AND p.user_id <> ?", threadID, userID).
		First(&user).Error

	return &user, err
}

func (r *MessageRepository) CreateMessage(message *models.Message) error {
	return r.DB.Create(message).Error
}

func (r *MessageRepository) FindMessages(threadID uuid.UUID) ([]models.Message, error) {
	var messages []models.Message

	err := r.DB.Where("thread_id = ?", threadID).
		Order("sent_at ASC").
		Find(&messages).Error

	return messages, err
}

func (r *MessageRepository) MarkMessagesRead(threadID, userID uuid.UUID) error {
	return r.DB.Model(&models.Message{}).
		Where("thread_id = ? AND receiver_id = ? AND is_read = false", threadID, userID).
		Update("is_read", true).Error
}

func (r *MessageRepository) ListThreads(userID uuid.UUID) ([]models.ConversationSummary, error) {
	var threadIDs []uuid.UUID

	err := r.DB.Model(&models.MessageThreadParticipant{}).
		Where("user_id = ?", userID).
		Pluck("thread_id", &threadIDs).Error

	if err != nil {
		return nil, err
	}

	summaries := make([]models.ConversationSummary, 0, len(threadIDs))

	for _, threadID := range threadIDs {
		thread, err := r.FindThreadByID(threadID)
		if err != nil {
			return nil, err
		}

		other, err := r.FindOtherParticipant(threadID, userID)
		if err != nil {
			return nil, err
		}

		summary := models.ConversationSummary{
			ID: thread.ID,
			OtherParticipant: models.MessageParticipantUser{
				ID:       other.ID,
				FullName: other.FullName,
				Role:     other.Role,
			},
			CreatedAt: thread.CreatedAt,
		}

		var latest models.Message
		err = r.DB.Where("thread_id = ?", threadID).
			Order("sent_at DESC").
			First(&latest).Error

		if err == nil {
			summary.LastMessage = &latest
		} else if !errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, err
		}

		if err := r.DB.Model(&models.Message{}).
			Where("thread_id = ? AND receiver_id = ? AND is_read = false", threadID, userID).
			Count(&summary.UnreadCount).Error; err != nil {
			return nil, err
		}

		summaries = append(summaries, summary)
	}

	return summaries, nil
}

func (r *MessageRepository) FindThreadByID(id uuid.UUID) (*models.MessageThread, error) {
	var thread models.MessageThread
	err := r.DB.First(&thread, "id = ?", id).Error
	return &thread, err
}
