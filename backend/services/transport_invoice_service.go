package services

import (
	"errors"

	"makutano-sys/models"
	"makutano-sys/repositories"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

type TransportInvoiceService struct {
	Repo            *repositories.TransportInvoiceRepository
	TransporterRepo *repositories.TransporterRepository
}

func NewTransportInvoiceService(
	repo *repositories.TransportInvoiceRepository,
	transporterRepo *repositories.TransporterRepository,
) *TransportInvoiceService {
	return &TransportInvoiceService{
		Repo:            repo,
		TransporterRepo: transporterRepo,
	}
}

func (s *TransportInvoiceService) CreateForAcceptedOrder(
	orderID uuid.UUID,
	userID uuid.UUID,
) (*models.TransportInvoice, error) {
	if orderID == uuid.Nil || userID == uuid.Nil {
		return nil, errors.New("valid order and authenticated user are required")
	}

	transporter, err := s.TransporterRepo.FindByUserID(userID)
	if err != nil || transporter == nil || !transporter.IsVerified {
		return nil, errors.New("verified transporter profile not found")
	}

	return s.Repo.CreateForAcceptedOrder(orderID, transporter.ID)
}

func (s *TransportInvoiceService) GetMine(
	userID uuid.UUID,
) ([]models.TransportInvoice, error) {
	if userID == uuid.Nil {
		return nil, errors.New("valid authenticated user is required")
	}

	transporter, err := s.TransporterRepo.FindByUserID(userID)
	if err != nil || transporter == nil || !transporter.IsVerified {
		return nil, errors.New("verified transporter profile not found")
	}

	return s.Repo.FindByTransporterID(transporter.ID)
}

func (s *TransportInvoiceService) GetByID(
	invoiceID uuid.UUID,
	userID uuid.UUID,
) (*models.TransportInvoice, error) {
	if invoiceID == uuid.Nil || userID == uuid.Nil {
		return nil, errors.New("valid invoice and user IDs are required")
	}

	transporter, err := s.TransporterRepo.FindByUserID(userID)
	if err != nil || transporter == nil || !transporter.IsVerified {
		return nil, errors.New("verified transporter profile not found")
	}

	invoice, err := s.Repo.FindByIDAndTransporterID(invoiceID, transporter.ID)
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, errors.New("transport invoice not found")
	}
	if err != nil {
		return nil, err
	}

	return invoice, nil
}
