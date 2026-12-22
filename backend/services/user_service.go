package services

import (
	"errors"

	"makutano-sys/models"
	"makutano-sys/repositories"

	"github.com/google/uuid"
)

type UserService struct {
	UserRepo *repositories.UserRepository
}

func NewUserService(repo *repositories.UserRepository) *UserService {
	return &UserService{UserRepo: repo}
}

func (s *UserService) GetByID(id uuid.UUID) (*models.User, error) {
	if id == uuid.Nil {
		return nil, errors.New("invalid user ID")
	}

	return s.UserRepo.FindByID(id)
}

func (s *UserService) GetByEmail(email string) (*models.User, error) {
	if email == "" {
		return nil, errors.New("email is required")
	}

	return s.UserRepo.FindByEmail(email)
}

func (s *UserService) GetAll() ([]models.User, error) {
	return s.UserRepo.FindAll()
}

// GetMessagingRecipients returns users eligible for a new conversation.
func (s *UserService) GetMessagingRecipients(currentUserID uuid.UUID, search string) ([]models.MessageRecipient, error) {
	if currentUserID == uuid.Nil {
		return nil, errors.New("invalid user ID")
	}

	return s.UserRepo.FindMessagingRecipients(currentUserID, search)
}
