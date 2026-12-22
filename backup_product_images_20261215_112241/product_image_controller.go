package controllers

import (
	"net/http"

	"makutano-sys/models"
	"makutano-sys/services"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

type ProductImageController struct {
	Service *services.ProductImageService
}

func NewProductImageController(service *services.ProductImageService) *ProductImageController {
	return &ProductImageController{Service: service}
}

func (ctrl *ProductImageController) Create(c *gin.Context) {
	var image models.ProductImage

	if err := c.ShouldBindJSON(&image); err != nil {
		errorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	if err := ctrl.Service.Create(&image); err != nil {
		errorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	successResponse(c, http.StatusCreated, "Product image added", image)
}

func (ctrl *ProductImageController) GetByProduct(c *gin.Context) {
	id, err := uuid.Parse(c.Param("productId"))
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

	if err := ctrl.Service.Delete(id); err != nil {
		errorResponse(c, http.StatusInternalServerError, err.Error())
		return
	}

	successResponse(c, http.StatusOK, "Product image deleted", nil)
}
