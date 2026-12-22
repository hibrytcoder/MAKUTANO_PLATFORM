package services

import (
	"errors"
	"strings"

	"makutano-sys/models"
	"makutano-sys/repositories"

	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

type AuthService struct {
	UserRepo *repositories.UserRepository
}

func NewAuthService(userRepo *repositories.UserRepository) *AuthService {
	return &AuthService{
		UserRepo: userRepo,
	}
}

func (s *AuthService) Register(user *models.User, password string) error {
	user.FullName = strings.TrimSpace(user.FullName)
	user.Phone = strings.TrimSpace(user.Phone)

	if user.FullName == "" || user.Phone == "" || password == "" {
		return errors.New("full name, phone and password are required")
	}

	if user.Email != nil {
		email := strings.TrimSpace(*user.Email)
		user.Email = &email

		if email == "" {
			user.Email = nil
		} else {
			_, err := s.UserRepo.FindByEmail(email)
			if err == nil {
				return errors.New("email already registered")
			}
			if !errors.Is(err, gorm.ErrRecordNotFound) {
				return err
			}
		}
	}

	_, err := s.UserRepo.FindByPhone(user.Phone)
	if err == nil {
		return errors.New("phone number already registered")
	}
	if !errors.Is(err, gorm.ErrRecordNotFound) {
		return err
	}

	hashedPassword, err := bcrypt.GenerateFromPassword(
		[]byte(password),
		bcrypt.DefaultCost,
	)
	if err != nil {
		return err
	}

	user.PasswordHash = string(hashedPassword)

	return s.UserRepo.Create(user)
}

func (s *AuthService) VerifyPassword(
	user *models.User,
	password string,
) error {
	return bcrypt.CompareHashAndPassword(
		[]byte(user.PasswordHash),
		[]byte(password),
	)
}


func (s *AuthService) Login(identifier, password string) (*models.User, error) {
    identifier = strings.TrimSpace(identifier)

    if identifier == "" || password == "" {
        return nil, errors.New("phone/email and password are required")
    }

    var user *models.User
    var err error

    if strings.Contains(identifier, "@") {
        user, err = s.UserRepo.FindByEmail(identifier)
    } else {
        user, err = s.UserRepo.FindByPhone(identifier)
    }

    if err != nil {
        return nil, errors.New("invalid credentials")
    }

    if err := s.VerifyPassword(user, password); err != nil {
        return nil, errors.New("invalid credentials")
    }

    return user, nil
}