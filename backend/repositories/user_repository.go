package repositories

import (
	"makutano-sys/models"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

type UserRepository struct {
	DB *gorm.DB
}

func NewUserRepository(db *gorm.DB) *UserRepository {
	return &UserRepository{DB: db}
}

func (r *UserRepository) Create(user *models.User) error {
	return r.DB.Create(user).Error
}

func (r *UserRepository) FindByEmail(email string) (*models.User, error) {
	var user models.User
	err := r.DB.Where("email = ?", email).First(&user).Error
	return &user, err
}

func (r *UserRepository) FindByPhone(phone string) (*models.User, error) {
	var user models.User
	err := r.DB.Where("phone = ?", phone).First(&user).Error
	return &user, err
}

func (r *UserRepository) FindByID(id uuid.UUID) (*models.User, error) {
	var user models.User
	err := r.DB.First(&user, "id = ?", id).Error
	return &user, err
}

func (r *UserRepository) FindAll() ([]models.User, error) {
	var users []models.User
	err := r.DB.Find(&users).Error
	return users, err
}

// FindAdmins returns all administrator accounts.
func (r *UserRepository) FindAdmins() ([]models.User, error) {
	var admins []models.User
	err := r.DB.Where("role = ?", "admin").Order("created_at ASC").Find(&admins).Error
	return admins, err
}

// FindMessagingRecipients returns eligible messaging users without private account fields.
func (r *UserRepository) FindMessagingRecipients(currentUserID uuid.UUID, search string) ([]models.MessageRecipient, error) {
	var recipients []models.MessageRecipient

	query := r.DB.Model(&models.User{}).
		Select("id, full_name, role").
		Where("id <> ?", currentUserID).
		Where("role IN ?", []string{"buyer", "supplier", "transporter"})

	if search != "" {
		query = query.Where("full_name ILIKE ?", "%"+search+"%")
	}

	err := query.Order("full_name ASC").Limit(30).Scan(&recipients).Error
	return recipients, err
}
