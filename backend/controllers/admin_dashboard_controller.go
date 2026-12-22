package controllers

import (
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"gorm.io/gorm"
)

type AdminDashboardController struct {
	DB *gorm.DB
}

func NewAdminDashboardController(db *gorm.DB) *AdminDashboardController {
	return &AdminDashboardController{DB: db}
}

type orderStatusCount struct {
	Status string `json:"status"`
	Count  int64  `json:"count"`
}

type paymentStatusCount struct {
	Status string `json:"status"`
	Count  int64  `json:"count"`
}

type escrowStatusCount struct {
	Status string `json:"status"`
	Count  int64  `json:"count"`
}

func (ctrl *AdminDashboardController) GetOverview(c *gin.Context) {
	var totalOrders int64
	if err := ctrl.DB.Table("orders").Count(&totalOrders).Error; err != nil {
		errorResponse(c, http.StatusInternalServerError, "Could not retrieve order totals")
		return
	}

	var orderStatuses []orderStatusCount
	if err := ctrl.DB.Table("orders").
		Select("status, COUNT(*) AS count").
		Group("status").
		Scan(&orderStatuses).Error; err != nil {
		errorResponse(c, http.StatusInternalServerError, "Could not retrieve order status breakdown")
		return
	}

	var heldEscrow struct {
		Orders int64 `json:"orders"`
		Amount int64 `json:"amount_tzs"`
	}
	if err := ctrl.DB.Table("orders").
		Select("COUNT(*) AS orders, COALESCE(SUM(gross_amount_tzs), 0) AS amount").
		Where("escrow_status = ? AND NOT EXISTS (SELECT 1 FROM order_settlement_authorizations osa WHERE osa.order_id = orders.id)", "held_in_escrow").
		Scan(&heldEscrow).Error; err != nil {
		errorResponse(c, http.StatusInternalServerError, "Could not retrieve held escrow totals")
		return
	}

	var disputedOrders int64
	if err := ctrl.DB.Table("orders").
		Where("escrow_status = ?", "disputed").
		Count(&disputedOrders).Error; err != nil {
		errorResponse(c, http.StatusInternalServerError, "Could not retrieve dispute totals")
		return
	}

	var escrowStatuses []escrowStatusCount
	if err := ctrl.DB.Table("orders").
		Select("escrow_status AS status, COUNT(*) AS count").
		Group("escrow_status").
		Scan(&escrowStatuses).Error; err != nil {
		errorResponse(c, http.StatusInternalServerError, "Could not retrieve escrow status breakdown")
		return
	}

	var paymentStatuses []paymentStatusCount
	if err := ctrl.DB.Table("payments").
		Select("status, COUNT(*) AS count").
		Group("status").
		Scan(&paymentStatuses).Error; err != nil {
		errorResponse(c, http.StatusInternalServerError, "Could not retrieve payment status breakdown")
		return
	}

	var successfulPayments struct {
		Count  int64 `json:"count"`
		Amount int64 `json:"amount_tzs"`
	}
	if err := ctrl.DB.Table("payments").
		Select("COUNT(*) AS count, COALESCE(SUM(amount_tzs), 0) AS amount").
		Where("status = ?", "succeeded").
		Scan(&successfulPayments).Error; err != nil {
		errorResponse(c, http.StatusInternalServerError, "Could not retrieve successful payment totals")
		return
	}

	successResponse(c, http.StatusOK, "Admin dashboard overview retrieved", gin.H{
		"orders": gin.H{
			"total":     totalOrders,
			"by_status": orderStatuses,
		},
		"escrow": gin.H{
			"held_orders":     heldEscrow.Orders,
			"by_status":       escrowStatuses,
			"held_amount_tzs": heldEscrow.Amount,
			"disputed_orders": disputedOrders,
		},
		"payments": gin.H{
			"by_status":             paymentStatuses,
			"successful_count":      successfulPayments.Count,
			"successful_amount_tzs": successfulPayments.Amount,
		},
	})
}

type adminEscrowQueueRow struct {
	ID                string     `json:"id"`
	OrderCode         string     `json:"order_code"`
	InvoiceNumber     *string    `json:"invoice_number"`
	BuyerName         string     `json:"buyer_name"`
	BuyerPhone        string     `json:"buyer_phone"`
	SellerCompany     string     `json:"seller_company"`
	SellerName        string     `json:"seller_name"`
	GrossAmount       int64      `json:"gross_amount_tzs"`
	OwnerFee          int64      `json:"owner_fee_tzs"`
	SellerPayout      int64      `json:"seller_payout_tzs"`
	FleetPayout       int64      `json:"fleet_payout_tzs"`
	EscrowStatus      string     `json:"escrow_status"`
	DisputeReason     *string    `json:"dispute_reason"`
	BuyerConfirmed    bool       `json:"buyer_confirmed"`
	PaymentRail       string     `json:"payment_rail"`
	PaymentReference  *string    `json:"payment_reference"`
	PaymentStatus     *string    `json:"payment_status"`
	PaymentAmount     *int64     `json:"payment_amount_tzs"`
	MerchantReference *string    `json:"merchant_reference"`
	ProviderReference *string    `json:"provider_reference"`
	PaidAt            *time.Time `json:"paid_at"`
	CreatedAt         time.Time  `json:"created_at"`
	ReleasedAt        *time.Time `json:"released_at"`
}

func (ctrl *AdminDashboardController) GetEscrowQueue(c *gin.Context) {
	rows := make([]adminEscrowQueueRow, 0)

	query := `
        SELECT
            o.id,
            o.order_code,
            pi.invoice_number,
            buyer.full_name AS buyer_name,
            buyer.phone AS buyer_phone,
            sp.company_name AS seller_company,
            seller.full_name AS seller_name,
            o.gross_amount_tzs,
            o.owner_fee_tzs,
            o.seller_payout_tzs,
            o.fleet_payout_tzs,
            o.escrow_status::text AS escrow_status,
            o.dispute_reason,
            EXISTS (
                SELECT 1 FROM proof_of_delivery pod
                WHERE pod.order_id = o.id AND pod.confirmed_by = o.buyer_id
            ) AS buyer_confirmed,
            o.payment_rail::text AS payment_rail,
            o.payment_reference,
            latest_payment.status AS payment_status,
            latest_payment.amount_tzs AS payment_amount_tzs,
            latest_payment.merchant_reference,
            latest_payment.provider_reference,
            latest_payment.paid_at,
            o.created_at,
            o.released_at
        FROM orders o
        INNER JOIN users buyer ON buyer.id = o.buyer_id
        INNER JOIN supplier_profiles sp ON sp.id = o.seller_id
        INNER JOIN users seller ON seller.id = sp.user_id
        LEFT JOIN proforma_invoices pi ON pi.id = o.proforma_id
        LEFT JOIN LATERAL (
            SELECT
                p.status,
                p.amount_tzs,
                p.merchant_reference,
                p.provider_reference,
                p.paid_at
            FROM payments p
            WHERE p.order_id = o.id
            ORDER BY p.created_at DESC
            LIMIT 1
        ) latest_payment ON TRUE
        WHERE o.escrow_status IN (?, ?, ?, ?)
          AND NOT EXISTS (
              SELECT 1
              FROM order_settlement_authorizations osa
              WHERE osa.order_id = o.id
          )
        ORDER BY o.created_at DESC
    `

	if err := ctrl.DB.Raw(
		query,
		"held_in_escrow",
		"disputed",
		"released",
		"pod_pending",
	).Scan(&rows).Error; err != nil {
		errorResponse(c, http.StatusInternalServerError, "Could not retrieve escrow queue")
		return
	}

	successResponse(c, http.StatusOK, "Escrow queue retrieved successfully", gin.H{
		"items": rows,
	})
}

type adminApprovedAccount struct {
	ID             string     `json:"id"`
	UserID         string     `json:"user_id"`
	FullName       string     `json:"full_name"`
	Email          string     `json:"email"`
	Phone          string     `json:"phone"`
	AccountType    string     `json:"account_type"`
	CompanyName    string     `json:"company_name"`
	TINNumber      string     `json:"tin_number"`
	Location       string     `json:"location"`
	Region         string     `json:"region"`
	FleetType      string     `json:"fleet_type"`
	CapacityTons   *int       `json:"capacity_tons"`
	VehiclePlate   *string    `json:"vehicle_plate"`
	VerifiedByName string     `json:"verified_by_name"`
	VerifiedAt     *time.Time `json:"verified_at"`
}

func (ctrl *AdminDashboardController) GetApprovedAccounts(c *gin.Context) {
	accounts := make([]adminApprovedAccount, 0)

	query := `
        SELECT
            sp.id::text AS id,
            u.id::text AS user_id,
            u.full_name,
            COALESCE(u.email, '') AS email,
            u.phone,
            'supplier'::text AS account_type,
            sp.company_name,
            sp.tin_number,
            sp.depot_location AS location,
            sp.region,
            ''::text AS fleet_type,
            NULL::integer AS capacity_tons,
            NULL::text AS vehicle_plate,
            COALESCE(verifier.full_name, '') AS verified_by_name,
            sp.verified_at
        FROM supplier_profiles sp
        INNER JOIN users u ON u.id = sp.user_id
        LEFT JOIN users verifier ON verifier.id = sp.verified_by
        WHERE sp.is_verified = TRUE

        UNION ALL

        SELECT
            tp.id::text AS id,
            u.id::text AS user_id,
            u.full_name,
            COALESCE(u.email, '') AS email,
            u.phone,
            'transporter'::text AS account_type,
            tp.company_name,
            tp.tin_number,
            COALESCE(array_to_string(tp.primary_corridors, ', '), '') AS location,
            ''::text AS region,
            tp.fleet_type,
            tp.capacity_tons,
            tp.vehicle_plate,
            COALESCE(verifier.full_name, '') AS verified_by_name,
            tp.verified_at
        FROM transporter_profiles tp
        INNER JOIN users u ON u.id = tp.user_id
        LEFT JOIN users verifier ON verifier.id = tp.verified_by
        WHERE tp.is_verified = TRUE

        ORDER BY verified_at DESC NULLS LAST, full_name ASC
    `

	if err := ctrl.DB.Raw(query).Scan(&accounts).Error; err != nil {
		errorResponse(c, http.StatusInternalServerError, "Could not retrieve approved accounts")
		return
	}

	successResponse(c, http.StatusOK, "Approved accounts retrieved successfully", gin.H{
		"items": accounts,
		"total": len(accounts),
	})
}

// ADMIN ORDER REVIEW QUEUE

type adminOrderQueueRow struct {
	ID                 string                `json:"id"`
	OrderCode          string                `json:"order_code"`
	BuyerName          string                `json:"buyer_name"`
	BuyerPhone         string                `json:"buyer_phone"`
	SupplierCompany    string                `json:"supplier_company"`
	SupplierName       string                `json:"supplier_name"`
	SupplierPhone      string                `json:"supplier_phone"`
	TransporterCompany *string               `json:"transporter_company"`
	TransporterName    *string               `json:"transporter_name"`
	TransporterPhone   *string               `json:"transporter_phone"`
	GrossAmount        int64                 `json:"gross_amount_tzs"`
	OrderStatus        string                `json:"status"`
	TransportStatus    string                `json:"transport_status"`
	AdminReviewStatus  string                `json:"admin_review_status"`
	DeliverySite       *string               `json:"delivery_site"`
	CreatedAt          time.Time             `json:"created_at"`
	AdminVerifiedAt    *time.Time            `json:"admin_verified_at"`
	AdminForwardedAt   *time.Time            `json:"admin_forwarded_at"`
	Items              []adminOrderQueueItem `json:"items"`
}

type adminOrderQueueItem struct {
	OrderID      string `json:"order_id"`
	ProductID    string `json:"product_id"`
	ProductName  string `json:"product_name"`
	SKU          string `json:"sku"`
	Unit         string `json:"unit"`
	Quantity     int    `json:"quantity"`
	UnitPriceTZS int64  `json:"unit_price_tzs"`
	LineTotalTZS int64  `json:"line_total_tzs"`
}

func (ctrl *AdminDashboardController) GetOrderQueue(c *gin.Context) {
	status := c.DefaultQuery("status", "pending")

	allowedStatuses := map[string]bool{
		"pending":   true,
		"verified":  true,
		"forwarded": true,
		"rejected":  true,
		"all":       true,
	}

	if !allowedStatuses[status] {
		errorResponse(c, http.StatusBadRequest, "Invalid order review status")
		return
	}

	rows := make([]adminOrderQueueRow, 0)

	query := `
        SELECT
            o.id::text AS id,
            o.order_code,
            buyer.full_name AS buyer_name,
            buyer.phone AS buyer_phone,
            sp.company_name AS supplier_company,
            supplier.full_name AS supplier_name,
            supplier.phone AS supplier_phone,
            tp.company_name AS transporter_company,
            transporter.full_name AS transporter_name,
            transporter.phone AS transporter_phone,
            o.gross_amount_tzs,
            o.status::text AS status,
            o.transport_status,
            o.admin_review_status,
            o.delivery_site,
            o.created_at,
            o.admin_verified_at,
            o.admin_forwarded_at
        FROM orders o
        INNER JOIN users buyer ON buyer.id = o.buyer_id
        INNER JOIN supplier_profiles sp ON sp.id = o.seller_id
        INNER JOIN users supplier ON supplier.id = sp.user_id
        LEFT JOIN transporter_profiles tp ON tp.id = o.transporter_id
        LEFT JOIN users transporter ON transporter.id = tp.user_id
    `

	if status != "all" {
		query += " WHERE o.admin_review_status = ?"
	}

	query += " ORDER BY o.created_at DESC"

	dbQuery := ctrl.DB.Raw(query)
	if status != "all" {
		dbQuery = ctrl.DB.Raw(query, status)
	}

	if err := dbQuery.Scan(&rows).Error; err != nil {
		ctrl.DB.Logger.Error(c, "Failed to retrieve admin order queue: %v", err)
		errorResponse(c, http.StatusInternalServerError, "Could not retrieve admin order queue")
		return
	}

	orderIDs := make([]string, 0, len(rows))
	for i := range rows {
		rows[i].Items = make([]adminOrderQueueItem, 0)
		orderIDs = append(orderIDs, rows[i].ID)
	}

	if len(orderIDs) > 0 {
		items := make([]adminOrderQueueItem, 0)

		if err := ctrl.DB.Table("order_items").
			Select(`
                order_id::text AS order_id,
                product_id::text AS product_id,
                product_name,
                sku,
                unit,
                quantity,
                unit_price_tzs,
                line_total_tzs
            `).
			Where("order_id IN ?", orderIDs).
			Order("created_at ASC").
			Scan(&items).Error; err != nil {
			errorResponse(c, http.StatusInternalServerError, "Could not retrieve order items")
			return
		}

		itemsByOrder := make(map[string][]adminOrderQueueItem)
		for _, item := range items {
			itemsByOrder[item.OrderID] = append(itemsByOrder[item.OrderID], item)
		}

		for i := range rows {
			rows[i].Items = itemsByOrder[rows[i].ID]
			if rows[i].Items == nil {
				rows[i].Items = make([]adminOrderQueueItem, 0)
			}
		}
	}

	successResponse(c, http.StatusOK, "Admin order queue retrieved successfully", gin.H{
		"items":  rows,
		"total":  len(rows),
		"status": status,
	})
}

func (ctrl *AdminDashboardController) VerifyOrder(c *gin.Context) {
	orderID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid order ID")
		return
	}

	adminID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Invalid admin identity")
		return
	}

	now := time.Now()

	result := ctrl.DB.Table("orders").
		Where("id = ? AND admin_review_status = ?", orderID, "pending").
		Updates(map[string]interface{}{
			"admin_review_status": "verified",
			"admin_verified_by":   adminID,
			"admin_verified_at":   now,
		})

	if result.Error != nil {
		errorResponse(c, http.StatusInternalServerError, "Could not verify order")
		return
	}

	if result.RowsAffected == 0 {
		errorResponse(c, http.StatusConflict, "Order is not pending admin verification")
		return
	}

	successResponse(c, http.StatusOK, "Order verified successfully", gin.H{
		"order_id":            orderID,
		"admin_review_status": "verified",
		"admin_verified_at":   now,
	})
}

func (ctrl *AdminDashboardController) ForwardOrder(c *gin.Context) {
	orderID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid order ID")
		return
	}

	adminID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Invalid admin identity")
		return
	}

	now := time.Now()

	result := ctrl.DB.Table("orders").
		Where("id = ? AND admin_review_status = ?", orderID, "verified").
		Updates(map[string]interface{}{
			"admin_review_status": "forwarded",
			"admin_forwarded_by":  adminID,
			"admin_forwarded_at":  now,
		})

	if result.Error != nil {
		errorResponse(c, http.StatusInternalServerError, "Could not forward order")
		return
	}

	if result.RowsAffected == 0 {
		errorResponse(c, http.StatusConflict, "Order must be verified before forwarding")
		return
	}

	successResponse(c, http.StatusOK, "Order forwarded to supplier and assigned transporter", gin.H{
		"order_id":            orderID,
		"admin_review_status": "forwarded",
		"admin_forwarded_at":  now,
	})
}

type adminActivityPoint struct {
	Date            string `json:"date"`
	GrossEscrowTzs  int64  `json:"gross_escrow_tzs"`
	PlatformFeesTzs int64  `json:"platform_fees_tzs"`
}

func (ctrl *AdminDashboardController) GetActivity(c *gin.Context) {
	days := 30
	switch c.Query("days") {
	case "7":
		days = 7
	case "30":
		days = 30
	case "90":
		days = 90
	}

	points := make([]adminActivityPoint, 0)

	query := `
                WITH date_series AS (
                        SELECT generate_series(
                                (CURRENT_DATE - (?::int - 1))::timestamp,
                                CURRENT_DATE::timestamp,
                                INTERVAL '1 day'
                        )::date AS day
                ),
                daily_activity AS (
                        SELECT
                                p.paid_at::date AS day,
                                COALESCE(SUM(p.amount_tzs), 0) AS gross_escrow_tzs,
                                COALESCE(SUM(o.owner_fee_tzs), 0) AS platform_fees_tzs
                        FROM payments p
                        INNER JOIN orders o ON o.id = p.order_id
                        WHERE p.status = 'succeeded'
                                AND p.paid_at IS NOT NULL
                                AND p.paid_at >= (CURRENT_DATE - (?::int - 1))::timestamp
                                AND p.paid_at < CURRENT_DATE + INTERVAL '1 day'
                        GROUP BY p.paid_at::date
                )
                SELECT
                        TO_CHAR(ds.day, 'YYYY-MM-DD') AS date,
                        COALESCE(da.gross_escrow_tzs, 0) AS gross_escrow_tzs,
                        COALESCE(da.platform_fees_tzs, 0) AS platform_fees_tzs
                FROM date_series ds
                LEFT JOIN daily_activity da ON da.day = ds.day
                ORDER BY ds.day ASC
        `

	if err := ctrl.DB.Raw(query, days, days).Scan(&points).Error; err != nil {
		errorResponse(c, http.StatusInternalServerError, "Could not retrieve historical payment activity")
		return
	}

	successResponse(c, http.StatusOK, "Historical payment activity retrieved", gin.H{
		"days":   days,
		"points": points,
	})
}
