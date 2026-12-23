package controllers

import (
	"errors"
	"image"
	_ "image/jpeg"
	_ "image/png"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strconv"

	"makutano-sys/models"
	"makutano-sys/services"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	_ "golang.org/x/image/webp"
)

type ProductImageController struct {
	Service        *services.ProductImageService
	ProductService *services.ProductService
}

func NewProductImageController(
	service *services.ProductImageService,
	productService *services.ProductService,
) *ProductImageController {
	return &ProductImageController{
		Service:        service,
		ProductService: productService,
	}
}

func (ctrl *ProductImageController) Create(c *gin.Context) {
	var image models.ProductImage

	if err := c.ShouldBindJSON(&image); err != nil {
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

	supplier, err := ctrl.ProductService.GetSupplierByUserID(userID)
	if err != nil {
		errorResponse(c, http.StatusForbidden, "Supplier profile not found")
		return
	}

	if err := ctrl.ProductService.VerifyProductOwnership(image.ProductID, supplier.ID); err != nil {
		errorResponse(c, http.StatusForbidden, err.Error())
		return
	}

	image.ID = uuid.Nil
	image.IsPrimary = false
	image.SortOrder = 0

	if err := ctrl.Service.Create(&image); err != nil {
		errorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	successResponse(c, http.StatusCreated, "Product image added", image)
}

func (ctrl *ProductImageController) Upload(c *gin.Context) {
	const maxFileSize = 5 * 1024 * 1024

	c.Request.Body = http.MaxBytesReader(
		c.Writer,
		c.Request.Body,
		maxFileSize+(1<<20),
	)

	defer func() {

		if c.Request.MultipartForm != nil {

			_ = c.Request.MultipartForm.RemoveAll()

		}

	}()

	if err := c.Request.ParseMultipartForm(maxFileSize); err != nil {
		var maxBytesErr *http.MaxBytesError

		if errors.As(err, &maxBytesErr) {
			errorResponse(c, http.StatusRequestEntityTooLarge, "Upload request exceeds the allowed size")
			return
		}

		errorResponse(c, http.StatusBadRequest, "Invalid multipart upload")
		return
	}

	productID, err := uuid.Parse(c.PostForm("product_id"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid product ID")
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

	supplier, err := ctrl.ProductService.GetSupplierByUserID(userID)
	if err != nil {
		errorResponse(c, http.StatusForbidden, "Supplier profile not found")
		return
	}

	if err := ctrl.ProductService.VerifyProductOwnership(productID, supplier.ID); err != nil {
		errorResponse(c, http.StatusForbidden, err.Error())
		return
	}

	file, _, err := c.Request.FormFile("image")
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Select an image file")
		return
	}
	defer file.Close()

	buffer := make([]byte, 512)
	n, err := file.Read(buffer)
	if err != nil && !errors.Is(err, io.EOF) {
		errorResponse(c, http.StatusBadRequest, "Could not read image")
		return
	}

	contentType := http.DetectContentType(buffer[:n])

	extensions := map[string]string{
		"image/jpeg": ".jpg",
		"image/png":  ".png",
		"image/webp": ".webp",
	}

	extension, allowed := extensions[contentType]
	if !allowed {
		errorResponse(c, http.StatusBadRequest, "Only JPG, PNG and WebP images are allowed")
		return
	}

	if _, err := file.Seek(0, io.SeekStart); err != nil {
		errorResponse(c, http.StatusInternalServerError, "Could not process image")
		return
	}

	expectedFormats := map[string]string{
		"image/jpeg": "jpeg",
		"image/png":  "png",
		"image/webp": "webp",
	}

	config, format, err := image.DecodeConfig(file)
	if err != nil || format != expectedFormats[contentType] {
		errorResponse(c, http.StatusBadRequest, "Invalid or unsupported image file")
		return
	}

	const maxImagePixels int64 = 12_000_000
	if config.Width <= 0 || config.Height <= 0 ||
		int64(config.Width) > maxImagePixels/int64(config.Height) {
		errorResponse(c, http.StatusBadRequest, "Image dimensions exceed the allowed limit")
		return
	}

	if _, err := file.Seek(0, io.SeekStart); err != nil {
		errorResponse(c, http.StatusInternalServerError, "Could not process image")
		return
	}

	if _, _, err := image.Decode(file); err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid or corrupted image file")
		return
	}

	if _, err := file.Seek(0, io.SeekStart); err != nil {
		errorResponse(c, http.StatusInternalServerError, "Could not process image")
		return
	}

	uploadDir := filepath.Join("uploads", "products")
	if err := os.MkdirAll(uploadDir, 0755); err != nil {
		errorResponse(c, http.StatusInternalServerError, "Could not create upload directory")
		return
	}

	filename := uuid.NewString() + extension
	filePath := filepath.Join(uploadDir, filename)

	destination, err := os.OpenFile(
		filePath,
		os.O_WRONLY|os.O_CREATE|os.O_EXCL,
		0644,
	)
	if err != nil {
		errorResponse(c, http.StatusInternalServerError, "Could not save image")
		return
	}

	written, copyErr := io.Copy(destination, io.LimitReader(file, maxFileSize+1))
	closeErr := destination.Close()

	if copyErr != nil || closeErr != nil || written > maxFileSize {
		os.Remove(filePath)
		errorResponse(c, http.StatusBadRequest, "Image upload failed or file exceeds 5 MB")
		return
	}

	images, err := ctrl.Service.GetByProduct(productID)
	if err != nil {
		os.Remove(filePath)
		errorResponse(c, http.StatusInternalServerError, "Could not retrieve product images")
		return
	}

	isPrimary := len(images) == 0
	if value := c.PostForm("is_primary"); value != "" {
		parsed, parseErr := strconv.ParseBool(value)
		if parseErr != nil {
			os.Remove(filePath)
			errorResponse(c, http.StatusBadRequest, "Invalid is_primary value")
			return
		}
		isPrimary = parsed
	}
	image := models.ProductImage{
		ProductID: productID,
		ImageURL:  "/uploads/products/" + filename,
		IsPrimary: isPrimary,
	}

	if err := ctrl.Service.Create(&image); err != nil {
		os.Remove(filePath)
		errorResponse(c, http.StatusInternalServerError, "Could not save product image record")
		return
	}

	successResponse(c, http.StatusCreated, "Product image uploaded successfully", image)
}

func (ctrl *ProductImageController) GetByProduct(c *gin.Context) {
	id, err := uuid.Parse(c.Param("productID"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid product ID")
		return
	}

	images, err := ctrl.Service.GetByProduct(id)
	if err != nil {
		errorResponse(c, http.StatusInternalServerError, err.Error())
		return
	}

	successResponse(c, http.StatusOK, "Product images retrieved", images)
}

func (ctrl *ProductImageController) Delete(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid image ID")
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

	supplier, err := ctrl.ProductService.GetSupplierByUserID(userID)
	if err != nil {
		errorResponse(c, http.StatusForbidden, "Supplier profile not found")
		return
	}

	image, err := ctrl.Service.GetByID(id)
	if err != nil {
		errorResponse(c, http.StatusNotFound, "Product image not found")
		return
	}

	if err := ctrl.ProductService.VerifyProductOwnership(image.ProductID, supplier.ID); err != nil {
		errorResponse(c, http.StatusForbidden, err.Error())
		return
	}

	if err := ctrl.Service.Delete(id); err != nil {
		errorResponse(c, http.StatusInternalServerError, err.Error())
		return
	}

	successResponse(c, http.StatusOK, "Product image deleted", nil)
}
