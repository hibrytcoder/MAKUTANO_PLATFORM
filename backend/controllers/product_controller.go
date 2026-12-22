package controllers

import (
	"errors"
	"net/http"

	"makutano-sys/models"
	"makutano-sys/services"
	"strconv"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"gorm.io/gorm"
)

type ProductController struct {
	Service *services.ProductService
}

func NewProductController(service *services.ProductService) *ProductController {
	return &ProductController{Service: service}
}

// Only fields that a supplier is allowed to submit.
type CreateProductRequest struct {
	SKU            string  `json:"sku" binding:"required"`
	Name           string  `json:"name" binding:"required"`
	Description    *string `json:"description"`
	Category       string  `json:"category" binding:"required"`
	Subcategory    string  `json:"subcategory" binding:"required"`
	Unit           string  `json:"unit" binding:"required"`
	RetailPriceTZS int64   `json:"retail_price_tzs" binding:"required"`
	B2BPriceTZS    int64   `json:"b2b_price_tzs" binding:"required"`
	B2BMOQ         int     `json:"b2b_moq"`
	StockCount     int     `json:"stock_count"`
	DepotLocation  string  `json:"depot_location" binding:"required"`
}

func (ctrl *ProductController) Create(c *gin.Context) {
	var req CreateProductRequest

	if err := c.ShouldBindJSON(&req); err != nil {
		errorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	// Get authenticated user ID from JWT middleware.
	userIDValue, exists := c.Get("userID")
	if !exists {
		errorResponse(c, http.StatusUnauthorized, "User authentication required")
		return
	}

	userIDString, ok := userIDValue.(string)
	if !ok {
		errorResponse(c, http.StatusUnauthorized, "Invalid user ID")
		return
	}

	userID, err := uuid.Parse(userIDString)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Invalid user ID")
		return
	}

	// Find the supplier profile belonging to this user.
	supplier, err := ctrl.Service.GetSupplierByUserID(userID)
	if err != nil {
		errorResponse(c, http.StatusForbidden, "Supplier profile not found")
		return
	}

	// Build product using trusted supplier information.
	product := models.Product{
		SupplierID:     supplier.ID,
		SKU:            req.SKU,
		Name:           req.Name,
		Description:    req.Description,
		Category:       req.Category,
		Subcategory:    req.Subcategory,
		Unit:           req.Unit,
		RetailPriceTZS: req.RetailPriceTZS,
		B2BPriceTZS:    req.B2BPriceTZS,
		B2BMOQ:         req.B2BMOQ,
		StockCount:     req.StockCount,
		DepotLocation:  req.DepotLocation,
	}

	if err := ctrl.Service.Create(&product); err != nil {
		errorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	successResponse(c, http.StatusCreated, "Product created successfully", product)
}

func (ctrl *ProductController) GetAll(c *gin.Context) {
	products, err := ctrl.Service.GetAll()
	if err != nil {
		errorResponse(c, http.StatusInternalServerError, err.Error())
		return
	}

	successResponse(c, http.StatusOK, "Products retrieved", products)
}

func (ctrl *ProductController) GetByID(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid product ID")
		return
	}

	product, err := ctrl.Service.GetByID(id)
	if err != nil {
		errorResponse(c, http.StatusNotFound, "Product not found")
		return
	}

	successResponse(c, http.StatusOK, "Product retrieved", product)
}

func (ctrl *ProductController) GetBySupplier(c *gin.Context) {
	id, err := uuid.Parse(c.Param("supplierID"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid supplier ID")
		return
	}

	products, err := ctrl.Service.GetBySupplier(id)
	if err != nil {
		errorResponse(c, http.StatusInternalServerError, err.Error())
		return
	}

	successResponse(c, http.StatusOK, "Supplier products retrieved", products)
}

//new updated functions

func (ctrl *ProductController) Update(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid product ID")
		return
	}

	var product models.Product

	if err := c.ShouldBindJSON(&product); err != nil {
		errorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	// Get authenticated user ID.
	userIDValue, exists := c.Get("userID")
	if !exists {
		errorResponse(c, http.StatusUnauthorized, "Authentication required")
		return
	}

	userIDString, ok := userIDValue.(string)
	if !ok {
		errorResponse(c, http.StatusUnauthorized, "Invalid user ID")
		return
	}

	userID, err := uuid.Parse(userIDString)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Invalid user ID")
		return
	}

	// Find the supplier profile of the logged-in user.
	supplier, err := ctrl.Service.GetSupplierByUserID(userID)
	if err != nil {
		errorResponse(c, http.StatusForbidden, "Supplier profile not found")
		return
	}

	product.ID = id

	// Update only if this supplier owns the product.
	if err := ctrl.Service.UpdateForSupplier(&product, supplier.ID); err != nil {
		errorResponse(c, http.StatusForbidden, err.Error())
		return
	}

	successResponse(c, http.StatusOK, "Product updated successfully", product)
}

type ProductAvailabilityRequest struct {
	Available bool `json:"available"`
}

func (ctrl *ProductController) UpdateAvailability(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid product ID")
		return
	}

	var req ProductAvailabilityRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		errorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	userValue, exists := c.Get("userID")
	if !exists {
		errorResponse(c, http.StatusUnauthorized, "Authentication required")
		return
	}

	userIDString, ok := userValue.(string)
	if !ok {
		errorResponse(c, http.StatusUnauthorized, "Invalid user ID")
		return
	}

	userID, err := uuid.Parse(userIDString)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Invalid user ID")
		return
	}

	supplier, err := ctrl.Service.GetSupplierByUserID(userID)
	if err != nil {
		errorResponse(c, http.StatusForbidden, "Supplier profile not found")
		return
	}

	if err := ctrl.Service.SetAvailabilityForSupplier(id, supplier.ID, req.Available); err != nil {
		errorResponse(c, http.StatusForbidden, err.Error())
		return
	}

	successResponse(c, http.StatusOK, "Product availability updated", gin.H{
		"product_id": id,
		"available":  req.Available,
	})
}

func (ctrl *ProductController) Delete(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid product ID")
		return
	}

	// Get authenticated user ID.
	userIDValue, exists := c.Get("userID")
	if !exists {
		errorResponse(c, http.StatusUnauthorized, "Authentication required")
		return
	}

	userIDString, ok := userIDValue.(string)
	if !ok {
		errorResponse(c, http.StatusUnauthorized, "Invalid user ID")
		return
	}

	userID, err := uuid.Parse(userIDString)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Invalid user ID")
		return
	}

	// Find the supplier profile.
	supplier, err := ctrl.Service.GetSupplierByUserID(userID)
	if err != nil {
		errorResponse(c, http.StatusForbidden, "Supplier profile not found")
		return
	}

	// Delete only if the supplier owns the product.
	if err := ctrl.Service.DeleteForSupplier(id, supplier.ID); err != nil {
		errorResponse(c, http.StatusForbidden, err.Error())
		return
	}

	successResponse(c, http.StatusOK, "Product deleted successfully", nil)
}

func (ctrl *ProductController) Search(c *gin.Context) {
	keyword := c.Query("keyword")
	category := c.Query("category")
	sortBy := c.DefaultQuery("sort_by", "newest")

	minPrice, err := strconv.ParseInt(c.DefaultQuery("min_price", "0"), 10, 64)
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid minimum price")
		return
	}

	maxPrice, err := strconv.ParseInt(c.DefaultQuery("max_price", "0"), 10, 64)
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid maximum price")
		return
	}

	page, err := strconv.Atoi(c.DefaultQuery("page", "1"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid page number")
		return
	}

	limit, err := strconv.Atoi(c.DefaultQuery("limit", "10"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid page limit")
		return
	}

	if page < 1 {
		page = 1
	}

	if limit < 1 {
		limit = 10
	}

	if limit > 100 {
		limit = 100
	}

	products, total, err := ctrl.Service.SearchProductsWithSuppliers(
		keyword,
		category,
		minPrice,
		maxPrice,
		page,
		limit,
		sortBy,
	)

	if err != nil {
		errorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	totalPages := int((total + int64(limit) - 1) / int64(limit))

	successResponse(c, http.StatusOK, "Products search results", gin.H{
		"products": products,
		"pagination": gin.H{
			"total":       total,
			"page":        page,
			"limit":       limit,
			"total_pages": totalPages,
		},
		"filters": gin.H{
			"keyword":   keyword,
			"category":  category,
			"min_price": minPrice,
			"max_price": maxPrice,
			"sort_by":   sortBy,
		},
	})
}

// GetDetails returns an active product with public supplier information and images.
func (ctrl *ProductController) GetDetails(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid product ID")
		return
	}

	details, err := ctrl.Service.GetDetails(id)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			errorResponse(c, http.StatusNotFound, "Product not found")
			return
		}

		errorResponse(c, http.StatusInternalServerError, "Could not retrieve product details")
		return
	}

	successResponse(c, http.StatusOK, "Product details retrieved successfully", details)
}
