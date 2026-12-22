package services

import (
	"errors"
	"strings"

	"makutano-sys/models"
	"makutano-sys/repositories"

	"github.com/google/uuid"
)

type MessagingService struct {
	MessageRepo *repositories.MessageRepository
	UserRepo    *repositories.UserRepository
}

func NewMessagingService(
	messageRepo *repositories.MessageRepository,
	userRepo *repositories.UserRepository,
) *MessagingService {
	return &MessagingService{
		MessageRepo: messageRepo,
		UserRepo:    userRepo,
	}
}

func validMessagingPair(firstRole, secondRole string) bool {
	pairs := map[string]bool{
		"buyer:supplier":       true,
		"supplier:buyer":       true,
		"buyer:transporter":    true,
		"transporter:buyer":    true,
		"supplier:transporter": true,
		"transporter:supplier": true,
	}

	return pairs[firstRole+":"+secondRole]
}

func (s *MessagingService) CreateConversation(
	currentUserID, participantID uuid.UUID,
	orderID *uuid.UUID,
) (*models.MessageThread, error) {
	if currentUserID == uuid.Nil || participantID == uuid.Nil {
		return nil, errors.New("valid participant IDs are required")
	}

	if currentUserID == participantID {
		return nil, errors.New("you cannot start a conversation with yourself")
	}

	currentUser, err := s.UserRepo.FindByID(currentUserID)
	if err != nil {
		return nil, errors.New("your user account could not be found")
	}

	participant, err := s.UserRepo.FindByID(participantID)
	if err != nil {
		return nil, errors.New("the selected user could not be found")
	}

	if !validMessagingPair(currentUser.Role, participant.Role) {
		return nil, errors.New("messaging is not available between these account roles")
	}

	channelType := currentUser.AccountType
	if channelType != "b2b" {
		channelType = "b2c"
	}

	return s.MessageRepo.CreateOrGetThread(
		currentUserID,
		participantID,
		channelType,
		orderID,
	)
}

func (s *MessagingService) ListThreads(
	userID uuid.UUID,
) ([]models.ConversationSummary, error) {
	if userID == uuid.Nil {
		return nil, errors.New("invalid user ID")
	}

	return s.MessageRepo.ListThreads(userID)
}

func (s *MessagingService) SendMessage(
	threadID, senderID uuid.UUID,
	body string,
) (*models.Message, error) {
	if threadID == uuid.Nil || senderID == uuid.Nil {
		return nil, errors.New("valid conversation and sender IDs are required")
	}

	body = strings.TrimSpace(body)
	if body == "" {
		return nil, errors.New("message cannot be empty")
	}

	if len(body) > 5000 {
		return nil, errors.New("message cannot exceed 5000 characters")
	}

	isParticipant, err := s.MessageRepo.IsParticipant(threadID, senderID)
	if err != nil {
		return nil, err
	}
	if !isParticipant {
		return nil, errors.New("you are not a participant in this conversation")
	}

	receiver, err := s.MessageRepo.FindOtherParticipant(threadID, senderID)
	if err != nil {
		return nil, errors.New("conversation participant could not be found")
	}

	message := &models.Message{
		ThreadID:   threadID,
		SenderID:   senderID,
		ReceiverID: receiver.ID,
		Body:       body,
		IsRead:     false,
	}

	if err := s.MessageRepo.CreateMessage(message); err != nil {
		return nil, err
	}

	return message, nil
}

func (s *MessagingService) GetMessages(
	threadID, userID uuid.UUID,
) ([]models.Message, error) {
	if threadID == uuid.Nil || userID == uuid.Nil {
		return nil, errors.New("valid conversation and user IDs are required")
	}

	isParticipant, err := s.MessageRepo.IsParticipant(threadID, userID)
	if err != nil {
		return nil, err
	}
	if !isParticipant {
		return nil, errors.New("you are not authorized to view this conversation")
	}

	if err := s.MessageRepo.MarkMessagesRead(threadID, userID); err != nil {
		return nil, err
	}

	return s.MessageRepo.FindMessages(threadID)
}
