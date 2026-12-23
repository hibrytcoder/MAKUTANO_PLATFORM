package repositories

import (
	"fmt"
	"sort"
	"strings"

	"github.com/google/uuid"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"

	"makutano-sys/models"
)

type OrderRepository struct {
	DB *gorm.DB
}

func NewOrderRepository(db *gorm.DB) *OrderRepository {
	return &OrderRepository{DB: db}
}

// CreateWithMilestones saves the order and its initial milestones
// atomically. If any insert fails, PostgreSQL rolls everything back.
func (r *OrderRepository) CreateWithMilestones(
	order *models.Order,
	milestones []models.OrderMilestone,
) error {
	return r.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(order).Error; err != nil {
			return err
		}

		for i := range milestones {
			milestones[i].OrderID = order.ID
		}

		if len(milestones) > 0 {
			if err := tx.Create(&milestones).Error; err != nil {
				return err
			}
		}

		return nil
	})
}

func (r *OrderRepository) Create(order *models.Order) error {
	return r.DB.Create(order).Error
}

func (r *OrderRepository) FindByID(id uuid.UUID) (*models.Order, error) {
	var order models.Order
	err := r.DB.First(&order, "id = ?", id).Error
	return &order, err
}

func (r *OrderRepository) FindByBuyer(buyerID uuid.UUID) ([]models.Order, error) {
	var orders []models.Order
	err := r.DB.Where("buyer_id = ?", buyerID).Find(&orders).Error
	return orders, err
}

func (r *OrderRepository) FindBySeller(sellerID uuid.UUID) ([]models.Order, error) {
	var orders []models.Order

	err := r.DB.Model(&models.Order{}).
		Select(`orders.*, buyer.full_name AS buyer_name,
                COALESCE((SELECT string_agg(oi.product_name, ', ' ORDER BY oi.created_at)
                          FROM order_items oi
                          WHERE oi.order_id = orders.id), '') AS product_names`).
		Joins("INNER JOIN users AS buyer ON buyer.id = orders.buyer_id").
		Where("orders.seller_id = ?", sellerID).
		Find(&orders).Error

	return orders, err
}

func (r *OrderRepository) Update(order *models.Order) error {
	return r.DB.Save(order).Error
}

func (r *OrderRepository) FindByIDAndBuyer(
	id uuid.UUID,
	buyerID uuid.UUID,
) (*models.Order, error) {
	var order models.Order

	err := r.DB.Where(
		"id = ? AND buyer_id = ?",
		id,
		buyerID,
	).First(&order).Error

	return &order, err
}

// CreateWithItemsAndMilestones saves an order, its items,
// and its milestones in one database transaction.
func (r *OrderRepository) CreateWithItemsAndMilestones(
	order *models.Order,
	items []models.OrderItem,
	milestones []models.OrderMilestone,
) error {
	return r.DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(order).Error; err != nil {
			return err
		}

		for i := range items {
			items[i].OrderID = order.ID
		}

		if len(items) > 0 {
			if err := tx.Create(&items).Error; err != nil {
				return err
			}
		}

		for i := range milestones {
			milestones[i].OrderID = order.ID
		}

		if len(milestones) > 0 {
			if err := tx.Create(&milestones).Error; err != nil {
				return err
			}
		}

		return nil
	})
}

// CreateWithReservedStock creates an order, calculates authoritative prices,
// reserves stock, and saves all records in one atomic transaction.
func (r *OrderRepository) CreateWithReservedStock(
	order *models.Order,
	items []models.OrderItem,
	milestones []models.OrderMilestone,
) error {
	if order == nil {
		return fmt.Errorf("order information is required")
	}

	if len(items) == 0 {
		return fmt.Errorf("at least one order item is required")
	}

	if order.SellerID == uuid.Nil || order.BuyerID == uuid.Nil {
		return fmt.Errorf("buyer and supplier information are required")
	}

	if order.FleetPayout < 0 {
		return fmt.Errorf("transport charge cannot be negative")
	}

	quantities := make(map[uuid.UUID]int)
	itemIndexes := make(map[uuid.UUID]int)
	productIDs := make([]uuid.UUID, 0, len(items))

	for i, item := range items {
		if item.ProductID == uuid.Nil {
			return fmt.Errorf("invalid product ID")
		}

		if item.Quantity <= 0 {
			return fmt.Errorf("product quantity must be greater than zero")
		}

		if _, exists := quantities[item.ProductID]; exists {
			return fmt.Errorf("duplicate products are not allowed in an order")
		}

		quantities[item.ProductID] = item.Quantity
		itemIndexes[item.ProductID] = i
		productIDs = append(productIDs, item.ProductID)
	}

	sort.Slice(productIDs, func(i, j int) bool {
		return productIDs[i].String() < productIDs[j].String()
	})

	return r.DB.Transaction(func(tx *gorm.DB) error {
		var materialSubtotal int64
		maxInt64 := int64(^uint64(0) >> 1)

		for _, productID := range productIDs {
			var product models.Product

			err := tx.Clauses(clause.Locking{
				Strength: "UPDATE",
			}).First(&product, "id = ?", productID).Error

			if err != nil {
				return fmt.Errorf("could not load product %s: %w", productID, err)
			}

			if !product.IsActive {
				return fmt.Errorf("product %s is not available", product.Name)
			}

			if product.SupplierID != order.SellerID {
				return fmt.Errorf("all products must belong to the same supplier")
			}

			quantity := quantities[productID]

			if product.StockCount-product.ReservedStock < quantity {
				return fmt.Errorf("insufficient available stock for product %s", product.Name)
			}

			if product.B2BMOQ <= 0 {
				return fmt.Errorf("product %s has an invalid wholesale minimum quantity", product.Name)
			}

			unitPrice := product.RetailPriceTZS
			if quantity >= product.B2BMOQ {
				unitPrice = product.B2BPriceTZS
			}

			if unitPrice <= 0 {
				return fmt.Errorf("product %s has an invalid price", product.Name)
			}

			if unitPrice > maxInt64/int64(quantity) {
				return fmt.Errorf("order amount is too large for product %s", product.Name)
			}

			lineTotal := unitPrice * int64(quantity)

			if materialSubtotal > maxInt64-lineTotal {
				return fmt.Errorf("order material subtotal exceeds the supported amount")
			}

			materialSubtotal += lineTotal

			index := itemIndexes[productID]
			items[index].ProductName = product.Name
			items[index].SKU = product.SKU
			items[index].Unit = product.Unit
			items[index].UnitPriceTZS = unitPrice
			items[index].LineTotalTZS = lineTotal

			result := tx.Model(&models.Product{}).
				Where(
					"id = ? AND is_active = ? AND stock_count - reserved_stock >= ?",
					productID,
					true,
					quantity,
				).
				Update(
					"reserved_stock",
					gorm.Expr("reserved_stock + ?", quantity),
				)

			if result.Error != nil {
				return result.Error
			}

			if result.RowsAffected != 1 {
				return fmt.Errorf("stock reservation failed for product %s", product.Name)
			}
		}

		if materialSubtotal > maxInt64-order.FleetPayout {
			return fmt.Errorf("order total exceeds the supported amount")
		}

		order.SellerPayout = materialSubtotal
		order.OwnerFee = 0
		order.GrossAmount = materialSubtotal + order.FleetPayout

		if order.GrossAmount <= 0 {
			return fmt.Errorf("order total must be greater than zero")
		}

		if err := tx.Create(order).Error; err != nil {
			return err
		}

		for i := range items {
			items[i].OrderID = order.ID
		}

		if err := tx.Create(&items).Error; err != nil {
			return err
		}

		for i := range milestones {
			milestones[i].OrderID = order.ID
		}

		if len(milestones) > 0 {
			if err := tx.Create(&milestones).Error; err != nil {
				return err
			}
		}

		return nil
	})
}

// DecideBySupplier accepts or rejects a pending order.
// Rejection releases reserved stock in the same transaction.
func (r *OrderRepository) DecideBySupplier(
	orderID uuid.UUID,
	supplierID uuid.UUID,
	decision string,
) error {
	if orderID == uuid.Nil || supplierID == uuid.Nil {
		return fmt.Errorf("valid order and supplier IDs are required")
	}
	if decision != "accepted" && decision != "rejected" {
		return fmt.Errorf("invalid supplier decision")
	}

	return r.DB.Transaction(func(tx *gorm.DB) error {
		var order models.Order

		err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			First(&order, "id = ?", orderID).Error
		if err != nil {
			return fmt.Errorf("order not found: %w", err)
		}

		if order.SellerID != supplierID {
			return fmt.Errorf("you are not authorized to decide this order")
		}
		if order.AdminReviewStatus != "forwarded" && order.AdminReviewStatus != "not_required" {
			return fmt.Errorf("this order is not eligible for processing")
		}
		if order.Status != "pending_supplier_review" {
			return fmt.Errorf("this order has already been processed")
		}

		if decision == "rejected" {
			var items []models.OrderItem

			if err := tx.Where("order_id = ?", orderID).Find(&items).Error; err != nil {
				return err
			}
			if len(items) == 0 {
				return fmt.Errorf("order has no items to release")
			}

			sort.Slice(items, func(i, j int) bool {
				return items[i].ProductID.String() < items[j].ProductID.String()
			})

			for _, item := range items {
				var product models.Product

				err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
					First(&product, "id = ?", item.ProductID).Error
				if err != nil {
					return fmt.Errorf("could not lock product %s: %w", item.ProductID, err)
				}

				result := tx.Model(&models.Product{}).
					Where("id = ? AND reserved_stock >= ?", item.ProductID, item.Quantity).
					Update("reserved_stock", gorm.Expr("reserved_stock - ?", item.Quantity))

				if result.Error != nil {
					return result.Error
				}
				if result.RowsAffected != 1 {
					return fmt.Errorf("reserved stock is insufficient for product %s", product.Name)
				}
			}

			result := tx.Model(&models.Order{}).
				Where("id = ? AND seller_id = ? AND status = ?",
					orderID, supplierID, "pending_supplier_review").
				Update("status", "rejected")

			if result.Error != nil {
				return result.Error
			}
			if result.RowsAffected != 1 {
				return fmt.Errorf("order rejection could not be completed")
			}

			return nil
		}
		transportStatus := "not_required"
		if order.TransporterID != nil {
			transportStatus = "pending"
		}

		result := tx.Model(&models.Order{}).
			Where("id = ? AND seller_id = ? AND status = ?",
				orderID, supplierID, "pending_supplier_review").
			Updates(map[string]interface{}{
				"status":           "accepted",
				"transport_status": transportStatus,
			})

		if result.Error != nil {
			return result.Error
		}
		if result.RowsAffected != 1 {
			return fmt.Errorf("order acceptance could not be completed")
		}
		return nil
	})
}

// FindByTransporterID returns restricted order details for an approved transporter.
func (r *OrderRepository) FindByTransporterID(
	transporterID uuid.UUID,
	transportStatus string,
) ([]models.TransporterOrderRequest, error) {
	if transporterID == uuid.Nil {
		return nil, fmt.Errorf("valid transporter ID is required")
	}

	if transportStatus != "pending" && transportStatus != "accepted" {
		return nil, fmt.Errorf("invalid transport status")
	}

	orders := make([]models.TransporterOrderRequest, 0)

	err := r.DB.Raw(`
        SELECT
            o.id AS order_id,
            o.order_code,
            o.created_at,
            o.delivery_site,
            o.transport_status,
            u.full_name AS customer_name,
            CASE
                WHEN o.transport_status = 'accepted' THEN u.phone
                ELSE NULL
            END AS customer_phone,
            ts.title AS transport_service_title,
            ts.vehicle_type,
            ts.origin_region,
            ts.destination_region,
            ts.corridor_label,
            ts.estimated_transit
        FROM orders o
        INNER JOIN users u ON u.id = o.buyer_id
        LEFT JOIN transport_services ts ON ts.id = o.transport_service_id
        WHERE o.transporter_id = ?
          AND o.transport_status = ?

        ORDER BY o.created_at DESC
    `, transporterID, transportStatus).Scan(&orders).Error

	if err != nil {
		return nil, fmt.Errorf("could not retrieve transporter orders: %w", err)
	}

	if len(orders) == 0 {
		return orders, nil
	}

	orderIDs := make([]uuid.UUID, 0, len(orders))
	orderIndex := make(map[uuid.UUID]int, len(orders))

	for i := range orders {
		orders[i].CargoItems = make([]models.TransporterCargoItem, 0)
		orderIDs = append(orderIDs, orders[i].OrderID)
		orderIndex[orders[i].OrderID] = i
	}

	var cargoItems []struct {
		OrderID     uuid.UUID `gorm:"column:order_id"`
		ProductName string    `gorm:"column:product_name"`
		SKU         string    `gorm:"column:sku"`
		Unit        string    `gorm:"column:unit"`
		Quantity    int       `gorm:"column:quantity"`
	}

	err = r.DB.Table("order_items").
		Select("order_id, product_name, sku, unit, quantity").
		Where("order_id IN ?", orderIDs).
		Order("created_at ASC").
		Scan(&cargoItems).Error

	if err != nil {
		return nil, fmt.Errorf("could not retrieve transporter cargo details: %w", err)
	}

	for _, item := range cargoItems {
		index, exists := orderIndex[item.OrderID]
		if !exists {
			continue
		}

		orders[index].CargoItems = append(
			orders[index].CargoItems,
			models.TransporterCargoItem{
				ProductName: item.ProductName,
				SKU:         item.SKU,
				Unit:        item.Unit,
				Quantity:    item.Quantity,
			},
		)
	}

	return orders, nil
}

// DecideByTransporter accepts or rejects an assigned transport request.
func (r *OrderRepository) DecideByTransporter(
	orderID uuid.UUID,
	transporterID uuid.UUID,
	decision string,
	rejectionReason string,
) error {
	if orderID == uuid.Nil || transporterID == uuid.Nil {
		return fmt.Errorf("valid order and transporter IDs are required")
	}

	if decision != "accepted" && decision != "rejected" {
		return fmt.Errorf("invalid transport decision")
	}

	if decision == "rejected" && strings.TrimSpace(rejectionReason) == "" {
		return fmt.Errorf("a rejection reason is required")
	}

	return r.DB.Transaction(func(tx *gorm.DB) error {
		var order models.Order

		err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			First(&order, "id = ?", orderID).Error
		if err != nil {
			return fmt.Errorf("order not found: %w", err)
		}

		if order.TransporterID == nil || *order.TransporterID != transporterID {
			return fmt.Errorf("you are not authorized to decide this transport request")
		}
		if order.AdminReviewStatus != "forwarded" && order.AdminReviewStatus != "not_required" {
			return fmt.Errorf("this order is not eligible for processing")
		}

		if order.TransportStatus != "pending" {
			return fmt.Errorf("this transport request has already been processed")
		}

		updates := map[string]interface{}{
			"transport_status":      decision,
			"transport_decision_at": gorm.Expr("NOW()"),
		}

		if decision == "rejected" {
			updates["transport_rejection_reason"] = strings.TrimSpace(rejectionReason)
		}

		result := tx.Model(&models.Order{}).
			Where("id = ? AND transporter_id = ? AND transport_status = ?",
				orderID, transporterID, "pending").
			Updates(updates)

		if result.Error != nil {
			return result.Error
		}

		if result.RowsAffected != 1 {
			return fmt.Errorf("transport decision could not be completed")
		}

		return nil
	})
}
