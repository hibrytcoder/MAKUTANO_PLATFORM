package repositories

import (
	"makutano-sys/models"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

type ProductRepository struct {
	DB *gorm.DB
}

func NewProductRepository(db *gorm.DB) *ProductRepository {
	return &ProductRepository{DB: db}
}

func (r *ProductRepository) Create(product *models.Product) error {
	return r.DB.Create(product).Error
}

func (r *ProductRepository) FindByID(id uuid.UUID) (*models.Product, error) {
	var product models.Product
	err := r.DB.First(&product, "id = ?", id).Error
	return &product, err
}

func (r *ProductRepository) FindAll() ([]models.Product, error) {
	var products []models.Product
	err := r.DB.Model(&models.Product{}).
		Joins("JOIN supplier_profiles ON supplier_profiles.id = products.supplier_id").
		Where("products.is_active = ?", true).
		Where("supplier_profiles.is_verified = ?", true).
		Find(&products).Error
	return products, err
}

func (r *ProductRepository) FindBySupplier(supplierID uuid.UUID) ([]models.Product, error) {
	var products []models.Product
	err := r.DB.Where("supplier_id = ?", supplierID).Find(&products).Error
	return products, err
}

func (r *ProductRepository) Update(product *models.Product) error {
	return r.DB.Save(product).Error
}

func (r *ProductRepository) Delete(id uuid.UUID) error {
	return r.DB.Delete(&models.Product{}, "id = ?", id).Error
}

func (r *ProductRepository) FindByIDAndSupplier(
	id uuid.UUID,
	supplierID uuid.UUID,
) (*models.Product, error) {

	var product models.Product

	err := r.DB.Where(
		"id = ? AND supplier_id = ?",
		id,
		supplierID,
	).First(&product).Error

	return &product, err
}

func (r *ProductRepository) FindBySKU(sku string) (*models.Product, error) {
	var product models.Product

	err := r.DB.Where("sku = ?", sku).First(&product).Error

	return &product, err
}

func (r *ProductRepository) SearchProducts(
	keyword string,
	category string,
	minPrice int64,
	maxPrice int64,
	page int,
	limit int,
	sortBy string,
) ([]models.Product, int64, error) {

	var products []models.Product
	var total int64

	query := r.DB.Model(&models.Product{}).
		Joins("JOIN supplier_profiles ON supplier_profiles.id = products.supplier_id").
		Where("products.is_active = ?", true).
		Where("supplier_profiles.is_verified = ?", true)

	// Apply keyword search only when a keyword is provided.
	if keyword != "" {
		search := "%" + keyword + "%"

		query = query.Where(
			"(name ILIKE ? OR sku ILIKE ? OR description ILIKE ?)",
			search, search, search,
		)
	}

	if category != "" {
		query = query.Where("category = ?", category)
	}

	if minPrice > 0 {
		query = query.Where("retail_price_tzs >= ?", minPrice)
	}

	if maxPrice > 0 {
		query = query.Where("retail_price_tzs <= ?", maxPrice)
	}

	if err := query.Count(&total).Error; err != nil {
		return nil, 0, err
	}

	offset := (page - 1) * limit

	var order string

	switch sortBy {
	case "price_asc":
		order = "retail_price_tzs ASC"
	case "price_desc":
		order = "retail_price_tzs DESC"
	case "oldest":
		order = "created_at ASC"
	default:
		order = "created_at DESC"
	}

	err := query.
		Order(order).
		Limit(limit).
		Offset(offset).
		Find(&products).Error

	return products, total, err
}

func (r *ProductRepository) FindPublicByID(id uuid.UUID) (*models.Product, error) {
	var product models.Product
	err := r.DB.Model(&models.Product{}).
		Joins("JOIN supplier_profiles ON supplier_profiles.id = products.supplier_id").
		Where("products.id = ?", id).
		Where("products.is_active = ?", true).
		Where("supplier_profiles.is_verified = ?", true).
		First(&product).Error
	return &product, err
}
