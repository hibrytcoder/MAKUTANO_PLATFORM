package services

import (
	"errors"
	"strings"
	"time"

	"makutano-sys/models"
	"makutano-sys/repositories"

	"github.com/google/uuid"
)

type PrepareOrderDeliveryRequest struct {
	DeliveryMethod    string     `json:"delivery_method"`
	DriverName        *string    `json:"driver_name"`
	DriverPhone       *string    `json:"driver_phone"`
	VehiclePlate      *string    `json:"vehicle_plate"`
	TrackingReference *string    `json:"tracking_reference"`
	EstimatedArrival  *time.Time `json:"estimated_arrival"`
	DeliveryNotes     *string    `json:"delivery_notes"`
}

type OrderDeliveryService struct {
	DeliveryRepo    *repositories.OrderDeliveryRepository
	OrderRepo       *repositories.OrderRepository
	SupplierRepo    *repositories.SupplierRepository
	TransporterRepo *repositories.TransporterRepository
	NotificationSvc *NotificationService
}

func NewOrderDeliveryService(
	deliveryRepo *repositories.OrderDeliveryRepository,
	orderRepo *repositories.OrderRepository,
	supplierRepo *repositories.SupplierRepository,
	transporterRepo *repositories.TransporterRepository,
	notificationSvc *NotificationService,
) *OrderDeliveryService {
	return &OrderDeliveryService{
		DeliveryRepo:    deliveryRepo,
		OrderRepo:       orderRepo,
		SupplierRepo:    supplierRepo,
		TransporterRepo: transporterRepo,
		NotificationSvc: notificationSvc,
	}
}

func (s *OrderDeliveryService) authorizeDeliveryActor(
	order *models.Order,
	userID uuid.UUID,
) (bool, bool, error) {
	if order == nil || userID == uuid.Nil {
		return false, false, errors.New("valid order and user are required")
	}

	supplier, supplierErr := s.SupplierRepo.FindByUserID(userID)
	if supplierErr == nil && supplier.ID == order.SellerID {
		if !supplier.IsVerified {
			return false, false, errors.New("supplier account must be verified")
		}
		return true, false, nil
	}

	if order.TransporterID != nil {
		transporter, transporterErr := s.TransporterRepo.FindByUserID(userID)
		if transporterErr == nil && transporter.ID == *order.TransporterID {
			if !transporter.IsVerified {
				return false, false, errors.New("transporter account must be verified")
			}
			if order.TransportStatus != "accepted" {
				return false, false, errors.New("transporter must accept the delivery request first")
			}
			return false, true, nil
		}
	}

	return false, false, errors.New("only the assigned supplier or transporter can manage this delivery")
}

func (s *OrderDeliveryService) PrepareForUser(
	orderID uuid.UUID,
	userID uuid.UUID,
	request PrepareOrderDeliveryRequest,
) (*models.OrderDelivery, error) {
	if orderID == uuid.Nil || userID == uuid.Nil {
		return nil, errors.New("valid order and user IDs are required")
	}

	method := strings.TrimSpace(request.DeliveryMethod)
	if method == "" || len(method) > 40 {
		return nil, errors.New("delivery method is required and must not exceed 40 characters")
	}

	order, err := s.OrderRepo.FindByID(orderID)
	if err != nil {
		return nil, err
	}

	_, _, err = s.authorizeDeliveryActor(order, userID)
	if err != nil {
		return nil, err
	}

	if order.Status != "accepted" &&
		order.Status != "awaiting_payment" &&
		order.Status != "processing" {
		return nil, errors.New("supplier must accept the order before delivery preparation")
	}

	if order.EscrowStatus != "held_in_escrow" {
		return nil, errors.New("payment must be secured in escrow before delivery preparation")
	}

	delivery := &models.OrderDelivery{
		OrderID:           orderID,
		SubmittedBy:       userID,
		DeliveryMethod:    method,
		DriverName:        request.DriverName,
		DriverPhone:       request.DriverPhone,
		VehiclePlate:      request.VehiclePlate,
		TrackingReference: request.TrackingReference,
		EstimatedArrival:  request.EstimatedArrival,
		DeliveryNotes:     request.DeliveryNotes,
		Status:            "prepared",
	}

	if err := s.DeliveryRepo.Prepare(delivery); err != nil {
		return nil, err
	}

	return delivery, nil
}

func (s *OrderDeliveryService) GetForUser(
	orderID uuid.UUID,
	userID uuid.UUID,
) (*models.OrderDelivery, error) {
	if orderID == uuid.Nil || userID == uuid.Nil {
		return nil, errors.New("valid order and user IDs are required")
	}

	order, err := s.OrderRepo.FindByID(orderID)
	if err != nil {
		return nil, err
	}

	authorized := order.BuyerID == userID
	if !authorized {
		_, _, authErr := s.authorizeDeliveryActor(order, userID)
		authorized = authErr == nil
	}

	if !authorized {
		return nil, errors.New("you are not authorized to view this delivery")
	}

	return s.DeliveryRepo.FindByOrder(orderID)
}

func (s *OrderDeliveryService) DispatchForUser(
	orderID uuid.UUID,
	userID uuid.UUID,
) (*models.OrderDelivery, error) {
	if orderID == uuid.Nil || userID == uuid.Nil {
		return nil, errors.New("valid order and user IDs are required")
	}

	order, err := s.OrderRepo.FindByID(orderID)
	if err != nil {
		return nil, err
	}

	isSupplier, isTransporter, err := s.authorizeDeliveryActor(order, userID)
	if err != nil {
		return nil, err
	}

	if order.TransporterID != nil && !isTransporter {
		return nil, errors.New("only the assigned transporter can dispatch this delivery")
	}

	if order.TransporterID == nil && !isSupplier {
		return nil, errors.New("only the assigned supplier can dispatch this delivery")
	}

	delivery, err := s.DeliveryRepo.Dispatch(orderID)
	if err != nil {
		return nil, err
	}

	if s.NotificationSvc != nil {
		_ = s.NotificationSvc.NotifyBuyerDispatched(
			order.BuyerID,
			orderID,
			order.OrderCode,
			delivery.TrackingReference,
		)
	}

	return delivery, nil
}
