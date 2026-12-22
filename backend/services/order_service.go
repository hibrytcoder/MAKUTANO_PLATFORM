package services

import (
	"errors"
	"fmt"
	"strings"
	"time"

	"makutano-sys/models"
	"makutano-sys/repositories"

	"github.com/google/uuid"
)

type OrderService struct {
	OrderRepo       *repositories.OrderRepository
	ProductRepo     *repositories.ProductRepository
	SupplierRepo    *repositories.SupplierRepository
	TransportRepo   *repositories.TransportRepository
	TransporterRepo *repositories.TransporterRepository
}

func NewOrderService(
	orderRepo *repositories.OrderRepository,
	productRepo *repositories.ProductRepository,
	supplierRepo *repositories.SupplierRepository,
	transportRepo *repositories.TransportRepository,
	transporterRepo *repositories.TransporterRepository,
) *OrderService {
	return &OrderService{
		OrderRepo:       orderRepo,
		ProductRepo:     productRepo,
		SupplierRepo:    supplierRepo,
		TransportRepo:   transportRepo,
		TransporterRepo: transporterRepo,
	}
}

type OrderItemInput struct {
	ProductID uuid.UUID `json:"product_id" binding:"required"`
	Quantity  int       `json:"quantity" binding:"required,gt=0"`
}

type CreateOrderInput struct {
	DeliverySite       string           `json:"delivery_site" binding:"required"`
	TransportServiceID *uuid.UUID       `json:"transport_service_id"`
	Items              []OrderItemInput `json:"items" binding:"required,min=1,dive"`
}

func (s *OrderService) Create(
	buyerID uuid.UUID,
	input CreateOrderInput,
) (*models.Order, error) {
	if buyerID == uuid.Nil {
		return nil, errors.New("authenticated buyer is required")
	}

	input.DeliverySite = strings.TrimSpace(input.DeliverySite)
	if input.DeliverySite == "" {
		return nil, errors.New("delivery location is required")
	}

	if len(input.Items) == 0 {
		return nil, errors.New("at least one product is required")
	}

	seenProducts := make(map[uuid.UUID]bool)
	orderItems := make([]models.OrderItem, 0, len(input.Items))

	var supplierID uuid.UUID

	for _, requestedItem := range input.Items {
		if requestedItem.ProductID == uuid.Nil {
			return nil, errors.New("invalid product ID")
		}

		if requestedItem.Quantity <= 0 {
			return nil, errors.New("product quantity must be greater than zero")
		}

		if seenProducts[requestedItem.ProductID] {
			return nil, errors.New("duplicate products are not allowed in an order")
		}
		seenProducts[requestedItem.ProductID] = true

		product, err := s.ProductRepo.FindByID(requestedItem.ProductID)
		if err != nil {
			return nil, fmt.Errorf("product %s was not found", requestedItem.ProductID)
		}

		if !product.IsActive {
			return nil, fmt.Errorf("product %s is not available", product.Name)
		}

		if supplierID == uuid.Nil {
			supplierID = product.SupplierID
		} else if supplierID != product.SupplierID {
			return nil, errors.New("all products in one order must belong to the same supplier")
		}

		orderItems = append(orderItems, models.OrderItem{
			ProductID: product.ID,
			Quantity:  requestedItem.Quantity,
		})
	}

	supplier, err := s.SupplierRepo.FindByID(supplierID)
	if err != nil {
		return nil, errors.New("supplier profile not found")
	}

	if !supplier.IsVerified {
		return nil, errors.New("this supplier is not verified and cannot receive orders")
	}

	deliverySite := input.DeliverySite

	order := &models.Order{
		OrderCode:         "ORD-" + strings.ToUpper(uuid.NewString()),
		BuyerID:           buyerID,
		SellerID:          supplierID,
		Status:            "pending_supplier_review",
		AdminReviewStatus: "not_required",
		EscrowStatus:      "awaiting_proforma",
		DeliverySite:      &deliverySite,
	}

	if input.TransportServiceID != nil {
		if *input.TransportServiceID == uuid.Nil {
			return nil, errors.New("invalid transport service ID")
		}

		transportService, err := s.TransportRepo.FindAvailableByID(*input.TransportServiceID)
		if err != nil {
			return nil, errors.New("selected transport service is unavailable")
		}

		if transportService.RateTZS < 0 {
			return nil, errors.New("transport service has an invalid rate")
		}

		transporter, err := s.TransporterRepo.FindByID(transportService.OperatorID)
		if err != nil {
			return nil, errors.New("transport provider profile not found")
		}

		if !transporter.IsVerified {
			return nil, errors.New("selected transport provider is not verified")
		}

		if transportService.RateTZS > 0 {
			order.FleetPayout = transportService.RateTZS
		}

		transporterID := transportService.OperatorID
		transportServiceID := transportService.ID

		order.TransporterID = &transporterID
		order.TransportServiceID = &transportServiceID
	}

	now := time.Now().UTC()

	milestones := []models.OrderMilestone{
		{
			Stage:       "order_placed",
			Label:       "Order placed",
			Completed:   true,
			CompletedAt: &now,
		},
		{
			Stage: "payment_confirmation",
			Label: "Payment confirmation",
		},
		{
			Stage: "escrow_secured",
			Label: "Payment secured in escrow",
		},
		{
			Stage: "order_processing",
			Label: "Order processing",
		},
		{
			Stage: "dispatched",
			Label: "Dispatched",
		},
		{
			Stage: "delivered",
			Label: "Delivered",
		},
	}

	if err := s.OrderRepo.CreateWithReservedStock(order, orderItems, milestones); err != nil {
		return nil, fmt.Errorf("could not create order: %w", err)
	}

	return order, nil
}

func (s *OrderService) GetByID(id uuid.UUID) (*models.Order, error) {
	if id == uuid.Nil {
		return nil, errors.New("invalid order ID")
	}

	return s.OrderRepo.FindByID(id)
}

func (s *OrderService) GetByBuyer(buyerID uuid.UUID) ([]models.Order, error) {
	if buyerID == uuid.Nil {
		return nil, errors.New("invalid buyer ID")
	}

	return s.OrderRepo.FindByBuyer(buyerID)
}

func (s *OrderService) GetBySellerForUser(userID uuid.UUID) ([]models.Order, error) {
	if userID == uuid.Nil {
		return nil, errors.New("invalid authenticated user ID")
	}

	supplier, err := s.SupplierRepo.FindByUserID(userID)
	if err != nil {
		return nil, errors.New("supplier profile not found")
	}

	return s.OrderRepo.FindBySeller(supplier.ID)
}

func (s *OrderService) Update(order *models.Order) error {
	if order == nil || order.ID == uuid.Nil {
		return errors.New("valid order information is required")
	}

	return s.OrderRepo.Update(order)
}

func (s *OrderService) GetByIDForBuyer(
	id uuid.UUID,
	buyerID uuid.UUID,
) (*models.Order, error) {
	if id == uuid.Nil || buyerID == uuid.Nil {
		return nil, errors.New("invalid order or buyer ID")
	}

	return s.OrderRepo.FindByIDAndBuyer(id, buyerID)
}

// DecideOrder allows the owning verified supplier to accept or reject an order.
func (s *OrderService) DecideOrder(
	orderID uuid.UUID,
	userID uuid.UUID,
	decision string,
) error {
	if orderID == uuid.Nil || userID == uuid.Nil {
		return errors.New("valid order and user IDs are required")
	}

	decision = strings.ToLower(strings.TrimSpace(decision))

	if decision != "accepted" && decision != "rejected" {
		return errors.New("decision must be accepted or rejected")
	}

	supplier, err := s.SupplierRepo.FindByUserID(userID)
	if err != nil {
		return errors.New("supplier profile not found")
	}

	if !supplier.IsVerified {
		return errors.New("only verified suppliers can process orders")
	}

	return s.OrderRepo.DecideBySupplier(
		orderID,
		supplier.ID,
		decision,
	)
}

// GetTransportRequests returns requests assigned to the authenticated transporter.
func (s *OrderService) GetTransportRequests(
	userID uuid.UUID,
	transportStatus string,
) ([]models.TransporterOrderRequest, error) {
	if userID == uuid.Nil {
		return nil, errors.New("valid authenticated user ID is required")
	}

	transportStatus = strings.ToLower(strings.TrimSpace(transportStatus))
	if transportStatus != "pending" && transportStatus != "accepted" {
		return nil, errors.New("transport status must be pending or accepted")
	}

	transporter, err := s.TransporterRepo.FindByUserID(userID)
	if err != nil {
		return nil, errors.New("transporter profile not found")
	}

	if !transporter.IsVerified {
		return nil, errors.New("only approved transporters can access transport requests")
	}

	return s.OrderRepo.FindByTransporterID(transporter.ID, transportStatus)
}

// DecideTransportRequest allows an approved transporter to accept or reject an assigned request.
func (s *OrderService) DecideTransportRequest(
	orderID uuid.UUID,
	userID uuid.UUID,
	decision string,
	rejectionReason string,
) error {
	if orderID == uuid.Nil || userID == uuid.Nil {
		return errors.New("valid order and authenticated user IDs are required")
	}

	decision = strings.ToLower(strings.TrimSpace(decision))
	rejectionReason = strings.TrimSpace(rejectionReason)

	if decision != "accepted" && decision != "rejected" {
		return errors.New("decision must be accepted or rejected")
	}

	if decision == "rejected" && rejectionReason == "" {
		return errors.New("a rejection reason is required")
	}

	transporter, err := s.TransporterRepo.FindByUserID(userID)
	if err != nil {
		return errors.New("transporter profile not found")
	}

	if !transporter.IsVerified {
		return errors.New("only approved transporters can decide transport requests")
	}

	return s.OrderRepo.DecideByTransporter(
		orderID,
		transporter.ID,
		decision,
		rejectionReason,
	)
}

type OrderMessagingParticipants struct {
	OrderID       uuid.UUID  `json:"order_id"`
	OrderCode     string     `json:"order_code"`
	BuyerID       uuid.UUID  `json:"buyer_id"`
	SupplierID    uuid.UUID  `json:"supplier_id"`
	TransporterID *uuid.UUID `json:"transporter_id,omitempty"`
}

func (s *OrderService) GetMessagingParticipants(
	orderID uuid.UUID,
	userID uuid.UUID,
) (*OrderMessagingParticipants, error) {
	if orderID == uuid.Nil || userID == uuid.Nil {
		return nil, errors.New("valid order and user IDs are required")
	}

	order, err := s.OrderRepo.FindByID(orderID)
	if err != nil {
		return nil, errors.New("order not found")
	}

	supplier, err := s.SupplierRepo.FindByID(order.SellerID)
	if err != nil {
		return nil, errors.New("supplier profile not found")
	}

	authorized := order.BuyerID == userID || supplier.UserID == userID

	result := &OrderMessagingParticipants{
		OrderID:    order.ID,
		OrderCode:  order.OrderCode,
		BuyerID:    order.BuyerID,
		SupplierID: supplier.UserID,
	}

	if order.TransporterID != nil &&
		(order.TransportStatus == "pending" || order.TransportStatus == "accepted") {

		transporter, err := s.TransporterRepo.FindByID(*order.TransporterID)
		if err != nil {
			return nil, errors.New("transporter profile not found")
		}

		result.TransporterID = &transporter.UserID

		if transporter.UserID == userID {
			authorized = true
		}
	}

	if !authorized {
		return nil, errors.New("you are not authorized to access this order's messaging participants")
	}

	return result, nil
}

// MessagingParticipants contains account IDs, not supplier/transporter profile IDs.
type MessagingParticipants struct {
	OrderID       uuid.UUID  `json:"order_id"`
	OrderCode     string     `json:"order_code"`
	BuyerID       uuid.UUID  `json:"buyer_id"`
	SupplierID    uuid.UUID  `json:"supplier_id"`
	TransporterID *uuid.UUID `json:"transporter_id,omitempty"`
}

// GetMessagingParticipantsForUser returns account IDs only to users assigned to the order.
func (s *OrderService) GetMessagingParticipantsForUser(
	orderID uuid.UUID,
	userID uuid.UUID,
) (*MessagingParticipants, error) {
	if orderID == uuid.Nil || userID == uuid.Nil {
		return nil, errors.New("valid order and user IDs are required")
	}

	order, err := s.OrderRepo.FindByID(orderID)
	if err != nil {
		return nil, errors.New("order not found")
	}

	supplier, err := s.SupplierRepo.FindByID(order.SellerID)
	if err != nil {
		return nil, errors.New("assigned supplier not found")
	}

	result := &MessagingParticipants{
		OrderID:    order.ID,
		OrderCode:  order.OrderCode,
		BuyerID:    order.BuyerID,
		SupplierID: supplier.UserID,
	}

	if order.TransporterID != nil {
		transporter, err := s.TransporterRepo.FindByID(*order.TransporterID)
		if err != nil {
			return nil, errors.New("assigned transporter not found")
		}

		transporterUserID := transporter.UserID
		result.TransporterID = &transporterUserID
	}

	authorized := userID == order.BuyerID ||
		userID == supplier.UserID

	if order.TransporterID != nil && result.TransporterID != nil {
		authorized = authorized || userID == *result.TransporterID
	}

	if !authorized {
		return nil, errors.New("you are not authorized to access this order")
	}

	return result, nil
}
