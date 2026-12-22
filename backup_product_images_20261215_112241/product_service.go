package services

import (
	"errors"

	"github.com/google/uuid"
	"gorm.io/gorm"
	"makutano-sys/models"
	"makutano-sys/repositories"
	"strings"
)

type ProductDetails struct {
	Product  models.Product        `json:"product"`
	Supplier SupplierPublicDetails `json:"supplier"`
	Images   []models.ProductImage `json:"images"`
}

type SupplierPublicDetails struct {
	ID            uuid.UUID `json:"id"`
	CompanyName   string    `json:"company_name"`
	DepotLocation string    `json:"depot_location"`
	Region        string    `json:"region"`
	IsVerified    bool      `json:"is_verified"`
}

type ProductService struct {
	ProductRepo      *repositories.ProductRepository
	SupplierRepo     *repositories.SupplierRepository
	ProductImageRepo *repositories.ProductImageRepository
}

func NewProductService(
	productRepo *repositories.ProductRepository,
	supplierRepo *repositories.SupplierRepository,
	productImageRepo *repositories.ProductImageRepository,
) *ProductService {
	return &ProductService{
		ProductRepo:      productRepo,
		SupplierRepo:     supplierRepo,
		ProductImageRepo: productImageRepo,
	}
}
func validateProduct(product *models.Product) error {
	if product == nil {
		return errors.New("product information is required")
	}

	if strings.TrimSpace(product.SKU) == "" {
		return errors.New("product SKU is required")
	}

	if strings.TrimSpace(product.Name) == "" {
		return errors.New("product name is required")
	}

	if strings.TrimSpace(product.Category) == "" {
		return errors.New("product category is required")
	}

	if strings.TrimSpace(product.Subcategory) == "" {
		return errors.New("product subcategory is required")
	}

	if strings.TrimSpace(product.Unit) == "" {
		return errors.New("product unit is required")
	}

	if product.RetailPriceTZS <= 0 {
		return errors.New("retail price must be greater than zero")
	}

	if product.B2BPriceTZS <= 0 {
		return errors.New("B2B price must be greater than zero")
	}

	if product.B2BMOQ < 1 {
		return errors.New("B2B minimum order quantity must be at least 1")
	}

	if product.StockCount < 0 {
		return errors.New("stock count cannot be negative")
	}

	if strings.TrimSpace(product.DepotLocation) == "" {
		return errors.New("depot location is required")
	}

	return nil
}

func (s *ProductService) GetSupplierByUserID(userID uuid.UUID) (*models.SupplierProfile, error) {
	if userID == uuid.Nil {
		return nil, errors.New("invalid user ID")
	}

	return s.SupplierRepo.FindByUserID(userID)
}

func (s *ProductService) Create(product *models.Product) error {
	if product == nil {
		return errors.New("product information is required")
	}

	if err := validateProduct(product); err != nil {
		return err
	}

	exists, err := s.CheckSKUExists(product.SKU)
	if err != nil {
		return err
	}

	if exists {
		return errors.New("this SKU is already registered")
	}

	return s.ProductRepo.Create(product)
}

func (s *ProductService) GetByID(id uuid.UUID) (*models.Product, error) {
	if id == uuid.Nil {
		return nil, errors.New("invalid product ID")
	}

	return s.ProductRepo.FindByID(id)
}

func (s *ProductService) GetDetails(id uuid.UUID) (*ProductDetails, error) {
	if id == uuid.Nil {
		return nil, errors.New("invalid product ID")
	}

	product, err := s.ProductRepo.FindByID(id)
	if err != nil {
		return nil, err
	}

	if !product.IsActive {
		return nil, gorm.ErrRecordNotFound
	}

	supplier, err := s.SupplierRepo.FindByID(product.SupplierID)
	if err != nil {
		return nil, err
	}

	images, err := s.ProductImageRepo.FindByProduct(product.ID)
	if err != nil {
		return nil, err
	}

	if images == nil {
		images = []models.ProductImage{}
	}

	return &ProductDetails{
		Product: *product,
		Supplier: SupplierPublicDetails{
			ID:            supplier.ID,
			CompanyName:   supplier.CompanyName,
			DepotLocation: supplier.DepotLocation,
			Region:        supplier.Region,
			IsVerified:    supplier.IsVerified,
		},
		Images: images,
	}, nil
}
func (s *ProductService) GetAll() ([]models.Product, error) {
	return s.ProductRepo.FindAll()
}

func (s *ProductService) GetBySupplier(supplierID uuid.UUID) ([]models.Product, error) {
	if supplierID == uuid.Nil {
		return nil, errors.New("invalid supplier ID")
	}

	return s.ProductRepo.FindBySupplier(supplierID)
}

func (s *ProductService) Update(product *models.Product) error {
	if product == nil || product.ID == uuid.Nil {
		return errors.New("valid product information is required")
	}

	return s.ProductRepo.Update(product)
}

//Update supplier is here

func (s *ProductService) UpdateForSupplier(
	product *models.Product,
	supplierID uuid.UUID,
) error {

	if product == nil || product.ID == uuid.Nil || supplierID == uuid.Nil {
		return errors.New("valid product and supplier IDs are required")
	}

	// Find the product belonging to this supplier.
	existing, err := s.ProductRepo.FindByIDAndSupplier(
		product.ID,
		supplierID,
	)
	if err != nil {
		return errors.New("product not found or you do not own this product")
	}

	// Update only permitted fields.
	existing.SKU = product.SKU
	existing.Name = product.Name
	existing.Description = product.Description
	existing.Category = product.Category
	existing.Subcategory = product.Subcategory
	existing.Unit = product.Unit
	existing.RetailPriceTZS = product.RetailPriceTZS
	existing.B2BPriceTZS = product.B2BPriceTZS
	existing.B2BMOQ = product.B2BMOQ
	existing.StockCount = product.StockCount
	existing.DepotLocation = product.DepotLocation

	if err := validateProduct(product); err != nil {
		return err
	}

	return s.ProductRepo.Update(existing)
}

func (s *ProductService) Delete(id uuid.UUID) error {
	if id == uuid.Nil {
		return errors.New("invalid product ID")
	}

	return s.ProductRepo.Delete(id)
}

func (s *ProductService) DeleteForSupplier(
	productID uuid.UUID,
	supplierID uuid.UUID,
) error {

	if productID == uuid.Nil || supplierID == uuid.Nil {
		return errors.New("valid product and supplier IDs are required")
	}

	// Check whether this supplier owns the product.
	_, err := s.ProductRepo.FindByIDAndSupplier(
		productID,
		supplierID,
	)

	if err != nil {
		return errors.New("product not found or you do not own this product")
	}

	return s.ProductRepo.Delete(productID)
}

func (s *ProductService) CheckSKUExists(sku string) (bool, error) {
	_, err := s.ProductRepo.FindBySKU(sku)

	if err == nil {
		return true, nil
	}

	if errors.Is(err, gorm.ErrRecordNotFound) {
		return false, nil
	}

	return false, err
}



func (s *ProductService) SearchProducts(
    keyword string,
    category string,
    minPrice int64,
    maxPrice int64,
    page int,
    limit int,
    sortBy string,
) ([]models.Product, int64, error) {

    keyword = strings.TrimSpace(keyword)
    category = strings.TrimSpace(category)
    sortBy = strings.TrimSpace(sortBy)

    if len(keyword) > 100 {
        return nil, 0, errors.New("search keyword is too long")
    }

    if minPrice < 0 || maxPrice < 0 {
        return nil, 0, errors.New("prices cannot be negative")
    }

    if maxPrice > 0 && minPrice > maxPrice {
        return nil, 0, errors.New("minimum price cannot exceed maximum price")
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

    if sortBy == "" {
        sortBy = "newest"
    }

    allowedSorts := map[string]bool{
        "price_asc":  true,
        "price_desc": true,
        "newest":     true,
        "oldest":     true,
    }

    if !allowedSorts[sortBy] {
        return nil, 0, errors.New("invalid sort option")
    }

    return s.ProductRepo.SearchProducts(
        keyword,
        category,
        minPrice,
        maxPrice,
        page,
        limit,
        sortBy,
    )
}
