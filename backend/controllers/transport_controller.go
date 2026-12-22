package controllers

import (
	"errors"
	"io"
	"net/http"
	"os"
	"path/filepath"

	"makutano-sys/models"
	"makutano-sys/services"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

type TransportController struct {
	Service            *services.TransportService
	TransporterService *services.TransporterService
}

func NewTransportController(
	service *services.TransportService,
	transporterService *services.TransporterService,
) *TransportController {
	return &TransportController{
		Service:            service,
		TransporterService: transporterService,
	}
}

type CreateTransportRequest struct {
	Title             string  `json:"title" binding:"required"`
	VehicleType       string  `json:"vehicle_type" binding:"required"`
	CapacityTons      int     `json:"capacity_tons" binding:"required,gt=0"`
	OriginRegion      string  `json:"origin_region" binding:"required"`
	DestinationRegion string  `json:"destination_region" binding:"required"`
	CorridorLabel     string  `json:"corridor_label" binding:"required"`
	EstimatedTransit  string  `json:"estimated_transit" binding:"required"`
	RateTZS           int64   `json:"rate_tzs" binding:"required,gt=0"`
	ImageURL          *string `json:"image_url"`
	Description       string  `json:"description"`
}

// UploadImage uploads a vehicle image for an approved transporter.
func (ctrl *TransportController) UploadImage(c *gin.Context) {
	const maxFileSize = 5 * 1024 * 1024

	userID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Invalid authenticated user")
		return
	}

	transporter, err := ctrl.TransporterService.GetByUserID(userID)
	if err != nil || transporter == nil || !transporter.IsVerified {
		errorResponse(c, http.StatusForbidden, "Verified transporter profile required")
		return
	}

	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, maxFileSize)

	file, _, err := c.Request.FormFile("image")
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Select an image file (maximum 5 MB)")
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

	uploadDir := filepath.Join("uploads", "transports")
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

	imageURL := "/uploads/transports/" + filename

	successResponse(c, http.StatusCreated, "Transport image uploaded successfully", gin.H{
		"image_url": imageURL,
	})
}
func (ctrl *TransportController) Create(c *gin.Context) {
	// 1. Identify the authenticated user.
	userID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Invalid authenticated user")
		return
	}

	// 2. Retrieve the user's transporter profile.
	transporter, err := ctrl.TransporterService.GetByUserID(userID)
	if err != nil {
		errorResponse(c, http.StatusForbidden, "Transporter profile not found")
		return
	}

	// 3. Only approved transporters can publish services.
	if !transporter.IsVerified {
		errorResponse(c, http.StatusForbidden, "Your transporter application must be approved first")
		return
	}

	// 4. Validate the submitted service information.
	var request CreateTransportRequest

	if err := c.ShouldBindJSON(&request); err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid transport service information: "+err.Error())
		return
	}

	// 5. Build the service using the verified profile ID.
	transport := models.TransportService{
		OperatorID:        transporter.ID,
		Title:             request.Title,
		VehicleType:       request.VehicleType,
		CapacityTons:      request.CapacityTons,
		OriginRegion:      request.OriginRegion,
		DestinationRegion: request.DestinationRegion,
		CorridorLabel:     request.CorridorLabel,
		EstimatedTransit:  request.EstimatedTransit,
		RateTZS:           request.RateTZS,
		ImageURL:          request.ImageURL,
		Description:       request.Description,
		IsAvailable:       false,
	}

	// 6. Save the transport service.
	if err := ctrl.Service.Create(&transport); err != nil {
		errorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	successResponse(
		c,
		http.StatusCreated,
		"Transport service created successfully",
		transport,
	)
}

func (ctrl *TransportController) GetAvailable(c *gin.Context) {
	servicesList, err := ctrl.Service.GetAvailable()
	if err != nil {
		errorResponse(c, http.StatusInternalServerError, err.Error())
		return
	}

	successResponse(c, http.StatusOK, "Available transport services retrieved", servicesList)
}

func (ctrl *TransportController) GetByID(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid transport ID")
		return
	}

	transport, err := ctrl.Service.GetPublishedByID(id)
	if err != nil {
		errorResponse(c, http.StatusNotFound, "Transport service not found")
		return
	}

	successResponse(c, http.StatusOK, "Transport service retrieved", transport)
}

func (ctrl *TransportController) GetByRoute(c *gin.Context) {
	origin := c.Query("origin")
	destination := c.Query("destination")

	servicesList, err := ctrl.Service.GetByRoute(origin, destination)
	if err != nil {
		errorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	successResponse(c, http.StatusOK, "Transport services retrieved", servicesList)
}

func (ctrl *TransportController) GetMyServices(c *gin.Context) {
	// Identify logged-in user.
	userID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Invalid authenticated user")
		return
	}

	// Retrieve transporter profile.
	transporter, err := ctrl.TransporterService.GetByUserID(userID)
	if err != nil {
		errorResponse(c, http.StatusForbidden, "Transporter profile not found")
		return
	}

	// Verify approval.
	if !transporter.IsVerified {
		errorResponse(c, http.StatusForbidden, "Transporter approval required")
		return
	}

	// Retrieve only this transporter's services.
	servicesList, err := ctrl.Service.GetByOperatorID(transporter.ID)
	if err != nil {
		errorResponse(c, http.StatusInternalServerError, err.Error())
		return
	}

	successResponse(
		c,
		http.StatusOK,
		"Your transport services retrieved successfully",
		servicesList,
	)
}

// Update allows a transporter to edit an owned draft or rejected service.
func (ctrl *TransportController) Update(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid transport service ID")
		return
	}

	userID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Invalid authenticated user")
		return
	}

	transporter, err := ctrl.TransporterService.GetByUserID(userID)
	if err != nil || !transporter.IsVerified {
		errorResponse(c, http.StatusForbidden, "Verified transporter profile required")
		return
	}

	var request CreateTransportRequest
	if err := c.ShouldBindJSON(&request); err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid transport service information: "+err.Error())
		return
	}

	transport := &models.TransportService{
		ID:                id,
		OperatorID:        transporter.ID,
		Title:             request.Title,
		VehicleType:       request.VehicleType,
		CapacityTons:      request.CapacityTons,
		OriginRegion:      request.OriginRegion,
		DestinationRegion: request.DestinationRegion,
		CorridorLabel:     request.CorridorLabel,
		EstimatedTransit:  request.EstimatedTransit,
		RateTZS:           request.RateTZS,
		ImageURL:          request.ImageURL,
		Description:       request.Description,
	}

	if err := ctrl.Service.UpdateOwned(transport); err != nil {
		errorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	successResponse(c, http.StatusOK, "Transport service updated successfully", transport)
}

// Submit sends a draft or rejected service to the administrator for review.
func (ctrl *TransportController) Submit(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid transport service ID")
		return
	}

	userID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Invalid authenticated user")
		return
	}

	transporter, err := ctrl.TransporterService.GetByUserID(userID)
	if err != nil || !transporter.IsVerified {
		errorResponse(c, http.StatusForbidden, "Verified transporter profile required")
		return
	}

	if err := ctrl.Service.SubmitOwned(id, transporter.ID); err != nil {
		errorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	successResponse(c, http.StatusOK, "Transport service submitted for approval", gin.H{
		"id":     id,
		"status": "pending_approval",
	})
}

// Publish makes an approved service publicly visible.
func (ctrl *TransportController) Publish(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid transport service ID")
		return
	}

	userID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Invalid authenticated user")
		return
	}

	transporter, err := ctrl.TransporterService.GetByUserID(userID)
	if err != nil || !transporter.IsVerified {
		errorResponse(c, http.StatusForbidden, "Verified transporter profile required")
		return
	}

	if err := ctrl.Service.PublishOwned(id, transporter.ID); err != nil {
		errorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	successResponse(c, http.StatusOK, "Transport service published successfully", gin.H{
		"id":     id,
		"status": "published",
	})
}

// GetPending is restricted to administrators by the route middleware.
func (ctrl *TransportController) GetPending(c *gin.Context) {
	servicesList, err := ctrl.Service.GetPending()
	if err != nil {
		errorResponse(c, http.StatusInternalServerError, err.Error())
		return
	}

	successResponse(c, http.StatusOK, "Pending transport services retrieved", servicesList)
}

type ReviewTransportRequest struct {
	Approved *bool  `json:"approved" binding:"required"`
	Reason   string `json:"reason"`
}

// Review allows an administrator to approve or reject a submitted service.
func (ctrl *TransportController) Review(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid transport service ID")
		return
	}

	adminID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Invalid administrator identity")
		return
	}

	var request ReviewTransportRequest
	if err := c.ShouldBindJSON(&request); err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid review information: "+err.Error())
		return
	}

	if err := ctrl.Service.Review(id, adminID, *request.Approved, request.Reason); err != nil {
		errorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	status := "rejected"
	if *request.Approved {
		status = "approved"
	}

	successResponse(c, http.StatusOK, "Transport service review completed", gin.H{
		"id":     id,
		"status": status,
	})
}

// SetAvailability changes the availability of the authenticated transporter's published service.
type SetTransportAvailabilityRequest struct {
	Available *bool `json:"available" binding:"required"`
}

func (ctrl *TransportController) SetAvailability(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid transport service ID")
		return
	}

	userID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Invalid authenticated user")
		return
	}

	transporter, err := ctrl.TransporterService.GetByUserID(userID)
	if err != nil || !transporter.IsVerified {
		errorResponse(c, http.StatusForbidden, "Verified transporter profile required")
		return
	}

	var request SetTransportAvailabilityRequest
	if err := c.ShouldBindJSON(&request); err != nil {
		errorResponse(c, http.StatusBadRequest, "A valid availability value is required")
		return
	}

	if err := ctrl.Service.SetAvailabilityOwned(id, transporter.ID, *request.Available); err != nil {
		errorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	successResponse(c, http.StatusOK, "Transport service availability updated", gin.H{
		"id":           id,
		"is_available": *request.Available,
	})
}
