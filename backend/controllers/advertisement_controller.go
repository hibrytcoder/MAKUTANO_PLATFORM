package controllers

import (
	"net/http"

	"makutano-sys/models"
	"makutano-sys/services"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

type AdvertisementController struct {
	Service *services.AdvertisementService
}

func NewAdvertisementController(service *services.AdvertisementService) *AdvertisementController {
	return &AdvertisementController{Service: service}
}

func (ctrl *AdvertisementController) Create(c *gin.Context) {
	var advertisement models.AdBanner

	if err := c.ShouldBindJSON(&advertisement); err != nil {
		errorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	if err := ctrl.Service.Create(&advertisement); err != nil {
		errorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	successResponse(c, http.StatusCreated, "Advertisement created", advertisement)
}

func (ctrl *AdvertisementController) GetActive(c *gin.Context) {
	advertisements, err := ctrl.Service.GetActive()
	if err != nil {
		errorResponse(c, http.StatusInternalServerError, err.Error())
		return
	}

	successResponse(c, http.StatusOK, "Active advertisements retrieved", advertisements)
}

func (ctrl *AdvertisementController) GetAll(c *gin.Context) {
	advertisements, err := ctrl.Service.GetAll()
	if err != nil {
		errorResponse(c, http.StatusInternalServerError, err.Error())
		return
	}

	successResponse(c, http.StatusOK, "Advertisements retrieved", advertisements)
}

func (ctrl *AdvertisementController) GetByID(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid advertisement ID")
		return
	}

	advertisement, err := ctrl.Service.GetByID(id)
	if err != nil {
		errorResponse(c, http.StatusNotFound, "Advertisement not found")
		return
	}

	successResponse(c, http.StatusOK, "Advertisement retrieved", advertisement)
}

func (ctrl *AdvertisementController) Update(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid advertisement ID")
		return
	}

	var advertisement models.AdBanner
	if err := c.ShouldBindJSON(&advertisement); err != nil {
		errorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	advertisement.ID = id

	if err := ctrl.Service.Update(&advertisement); err != nil {
		errorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	successResponse(c, http.StatusOK, "Advertisement updated", advertisement)
}
