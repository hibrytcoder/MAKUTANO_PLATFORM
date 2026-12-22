package models

import (
	"time"

	"github.com/google/uuid"
)

type TransporterOrderRequest struct {
	OrderID               uuid.UUID              `json:"order_id"`
	OrderCode             string                 `json:"order_code"`
	CreatedAt             time.Time              `json:"created_at"`
	DeliverySite          *string                `json:"delivery_site"`
	TransportStatus       string                 `json:"transport_status"`
	CustomerName          string                 `json:"customer_name"`
	CustomerPhone         *string                `json:"customer_phone,omitempty"`
	TransportServiceTitle *string                `json:"transport_service_title"`
	VehicleType           *string                `json:"vehicle_type"`
	OriginRegion          *string                `json:"origin_region"`
	DestinationRegion     *string                `json:"destination_region"`
	CorridorLabel         *string                `json:"corridor_label"`
	EstimatedTransit      *string                `json:"estimated_transit"`
	CargoItems            []TransporterCargoItem `json:"cargo_items"`
}

type TransporterCargoItem struct {
	ProductName string `json:"product_name"`
	SKU         string `json:"sku"`
	Unit        string `json:"unit"`
	Quantity    int    `json:"quantity"`
}
