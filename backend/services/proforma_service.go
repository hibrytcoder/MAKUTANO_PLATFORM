package services

import (
	"errors"
	"strings"
	"time"

	"makutano-sys/models"
	"makutano-sys/repositories"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

const maxInt64 = int64(1<<63 - 1)

type ProformaItemInput struct {
	ProductID uuid.UUID
	Quantity  int
}

type CreateProformaInput struct {
	BuyerID            uuid.UUID
	DeliverySite       string
	TransportServiceID *uuid.UUID
	Items              []ProformaItemInput
}

type ProformaService struct {
	Repo            *repositories.ProformaRepository
	ProductRepo     *repositories.ProductRepository
	SupplierRepo    *repositories.SupplierRepository
	TransportRepo   *repositories.TransportRepository
	TransporterRepo *repositories.TransporterRepository
}

func NewProformaService(
	repo *repositories.ProformaRepository,
	productRepo *repositories.ProductRepository,
	supplierRepo *repositories.SupplierRepository,
	transportRepo *repositories.TransportRepository,
	transporterRepo *repositories.TransporterRepository,
) *ProformaService {
	return &ProformaService{
		Repo:            repo,
		ProductRepo:     productRepo,
		SupplierRepo:    supplierRepo,
		TransportRepo:   transportRepo,
		TransporterRepo: transporterRepo,
	}
}

func (s *ProformaService) Create(
	input CreateProformaInput,
) (*models.ProformaInvoice, error) {

	if input.BuyerID == uuid.Nil {
		return nil, errors.New("authenticated buyer is required")
	}

	input.DeliverySite = strings.TrimSpace(input.DeliverySite)
	if input.DeliverySite == "" {
		return nil, errors.New("delivery site is required")
	}

	if len(input.Items) == 0 {
		return nil, errors.New("at least one product is required")
	}

	var sellerID uuid.UUID
	var subtotal int64
	lineItems := make([]models.ProformaLineItem, 0, len(input.Items))

	for _, requested := range input.Items {
		if requested.ProductID == uuid.Nil {
			return nil, errors.New("invalid product ID")
		}

		if requested.Quantity <= 0 {
			return nil, errors.New("product quantity must be greater than zero")
		}

		product, err := s.ProductRepo.FindByID(requested.ProductID)
		if err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return nil, errors.New("one of the requested products does not exist")
			}
			return nil, errors.New("could not retrieve requested product")
		}

		if !product.IsActive {
			return nil, errors.New("one of the requested products is inactive")
		}

		if requested.Quantity > product.StockCount {
			return nil, errors.New("requested quantity exceeds available stock")
		}

		if sellerID == uuid.Nil {
			sellerID = product.SupplierID
		} else if sellerID != product.SupplierID {
			return nil, errors.New("all invoice products must belong to the same supplier")
		}

		unitPrice := product.RetailPriceTZS
		if requested.Quantity >= product.B2BMOQ {
			unitPrice = product.B2BPriceTZS
		}

		if unitPrice <= 0 {
			return nil, errors.New("invalid product price")
		}

		quantity := int64(requested.Quantity)
		if unitPrice > maxInt64/quantity {
			return nil, errors.New("product line total exceeds allowed amount")
		}

		lineTotal := unitPrice * quantity

		if subtotal > maxInt64-lineTotal {
			return nil, errors.New("invoice subtotal exceeds allowed amount")
		}

		subtotal += lineTotal

		lineItems = append(lineItems, models.ProformaLineItem{
			ProductID:   product.ID,
			Description: product.Name,
			Quantity:    requested.Quantity,
			UnitPrice:   unitPrice,
			LineTotal:   lineTotal,
		})
	}

	supplier, err := s.SupplierRepo.FindByID(sellerID)
	if err != nil {
		return nil, errors.New("supplier profile could not be found")
	}

	if !supplier.IsVerified {
		return nil, errors.New("supplier is not verified")
	}

	var transporterID *uuid.UUID
	var transportServiceID *uuid.UUID
	var transportFee int64

	if input.TransportServiceID != nil {
		if *input.TransportServiceID == uuid.Nil {
			return nil, errors.New("invalid transport service ID")
		}

		transport, err := s.TransportRepo.FindAvailableByID(
			*input.TransportServiceID,
		)
		if err != nil {
			return nil, errors.New("selected transport service is unavailable")
		}

		transporter, err := s.TransporterRepo.FindByID(transport.OperatorID)
		if err != nil {
			return nil, errors.New("transporter profile could not be found")
		}

		if !transporter.IsVerified {
			return nil, errors.New("transporter is not verified")
		}

		if transport.RateTZS < 0 {
			return nil, errors.New("invalid transport rate")
		}

		transportFee = transport.RateTZS
		transporterID = &transporter.ID
		serviceID := transport.ID
		transportServiceID = &serviceID
	}

	if subtotal > maxInt64-transportFee {
		return nil, errors.New("invoice total exceeds allowed amount")
	}

	total := subtotal + transportFee
	if total <= 0 {
		return nil, errors.New("invoice total must be greater than zero")
	}

	invoice := &models.ProformaInvoice{
		InvoiceNumber:      "PF-" + uuid.NewString(),
		BuyerID:            input.BuyerID,
		SellerID:           sellerID,
		TransporterID:      transporterID,
		TransportServiceID: transportServiceID,
		DeliverySite:       input.DeliverySite,
		MaterialSubtotal:   subtotal,
		TransportFee:       transportFee,
		PlatformFee:        0,
		TotalPayable:       total,
		Status:             "awaiting_payment",
		IssuedAt:           time.Now(),
	}

	if err := s.Repo.CreateWithItems(invoice, lineItems); err != nil {
		return nil, errors.New("could not create proforma invoice")
	}

	return invoice, nil
}

func (s *ProformaService) GetByID(id uuid.UUID) (*models.ProformaInvoice, error) {
	return s.Repo.FindByID(id)
}

func (s *ProformaService) GetByBuyer(
	buyerID uuid.UUID,
) ([]models.ProformaInvoice, error) {
	return s.Repo.FindByBuyer(buyerID)
}

func (s *ProformaService) GetItems(
	invoiceID uuid.UUID,
) ([]models.ProformaLineItem, error) {
	return s.Repo.FindItems(invoiceID)
}

func (s *ProformaService) GetByIDForBuyer(
	id uuid.UUID,
	buyerID uuid.UUID,
) (*models.ProformaInvoice, error) {
	return s.Repo.FindByIDAndBuyer(id, buyerID)
}

func (s *ProformaService) GetItemsForBuyer(
	invoiceID uuid.UUID,
	buyerID uuid.UUID,
) ([]models.ProformaLineItem, error) {
	_, err := s.Repo.FindByIDAndBuyer(invoiceID, buyerID)
	if err != nil {
		return nil, err
	}

	return s.Repo.FindItems(invoiceID)
}

// CreateForAcceptedOrder allows a verified supplier to issue an invoice
// for an accepted order belonging to their supplier profile.
func (s *ProformaService) CreateForAcceptedOrder(
	orderID uuid.UUID,
	userID uuid.UUID,
) (*models.ProformaInvoice, error) {
	if orderID == uuid.Nil || userID == uuid.Nil {
		return nil, errors.New("valid order and authenticated supplier are required")
	}

	supplier, err := s.SupplierRepo.FindByUserID(userID)
	if err != nil {
		return nil, errors.New("supplier profile could not be found")
	}

	if !supplier.IsVerified {
		return nil, errors.New("supplier account is not verified")
	}

	return s.Repo.CreateForAcceptedOrder(orderID, supplier.ID)
}

// GetSupplierInvoice retrieves an invoice belonging to the authenticated supplier.
func (s *ProformaService) GetSupplierInvoice(
	invoiceID uuid.UUID,
	userID uuid.UUID,
) (*models.ProformaInvoice, error) {
	supplier, err := s.SupplierRepo.FindByUserID(userID)
	if err != nil {
		return nil, errors.New("supplier profile could not be found")
	}

	if !supplier.IsVerified {
		return nil, errors.New("supplier account is not verified")
	}

	return s.Repo.FindByIDAndSupplier(invoiceID, supplier.ID)
}

// GetSupplierInvoiceItems verifies ownership before returning invoice items.
func (s *ProformaService) GetSupplierInvoiceItems(
	invoiceID uuid.UUID,
	userID uuid.UUID,
) ([]models.ProformaLineItem, error) {
	supplier, err := s.SupplierRepo.FindByUserID(userID)
	if err != nil {
		return nil, errors.New("supplier profile could not be found")
	}

	if !supplier.IsVerified {
		return nil, errors.New("supplier account is not verified")
	}

	if _, err := s.Repo.FindByIDAndSupplier(invoiceID, supplier.ID); err != nil {
		return nil, err
	}

	return s.Repo.FindItems(invoiceID)
}

// SendInvoice explicitly sends a supplier's draft invoice to its buyer.
func (s *ProformaService) SendInvoice(
	invoiceID uuid.UUID,
	userID uuid.UUID,
) error {
	if invoiceID == uuid.Nil || userID == uuid.Nil {
		return errors.New("valid invoice and authenticated supplier are required")
	}

	supplier, err := s.SupplierRepo.FindByUserID(userID)
	if err != nil {
		return errors.New("supplier profile could not be found")
	}

	if !supplier.IsVerified {
		return errors.New("supplier account is not verified")
	}

	return s.Repo.SendToBuyer(invoiceID, supplier.ID)
}
