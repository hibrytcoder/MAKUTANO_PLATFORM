package controllers

import (
	"errors"
	"net/http"

	"github.com/lib/pq"
	"makutano-sys/models"
	"makutano-sys/services"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

type TransporterController struct {
	Service *services.TransporterService
}

func NewTransporterController(service *services.TransporterService) *TransporterController {
	return &TransporterController{Service: service}
}

func (ctrl *TransporterController) Create(c *gin.Context) {
	userID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Invalid authenticated user")
		return
	}

	var request struct {
		CompanyName        string   `json:"company_name" binding:"required"`
		TINNumber          string   `json:"tin_number" binding:"required"`
		FleetType          string   `json:"fleet_type" binding:"required"`
		CapacityTons       int      `json:"capacity_tons" binding:"required,gt=0"`
		PrimaryCorridors   []string `json:"primary_corridors" binding:"required,min=1"`
		VehiclePlate       *string  `json:"vehicle_plate"`
		SettlementMethod   *string  `json:"settlement_method" binding:"required"`
		SettlementBank     *string  `json:"settlement_bank"`
		SettlementAccount  *string  `json:"settlement_account"`
		SettlementProvider *string  `json:"settlement_provider"`
		SettlementPhone    *string  `json:"settlement_phone"`
	}

	if err := c.ShouldBindJSON(&request); err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid transporter application details")
		return
	}

	transporter := models.TransporterProfile{
		UserID:             userID,
		CompanyName:        request.CompanyName,
		TINNumber:          request.TINNumber,
		FleetType:          request.FleetType,
		CapacityTons:       request.CapacityTons,
		PrimaryCorridors:   pq.StringArray(request.PrimaryCorridors),
		VehiclePlate:       request.VehiclePlate,
		SettlementBank:     request.SettlementBank,
		SettlementAccount:  request.SettlementAccount,
		SettlementProvider: request.SettlementProvider,
		SettlementPhone:    request.SettlementPhone,
		SettlementMethod:   request.SettlementMethod}

	if err := ctrl.Service.Create(&transporter); err != nil {
		errorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	successResponse(
		c,
		http.StatusCreated,
		"Transporter application submitted. Awaiting administrator approval.",
		transporter,
	)
}

func (ctrl *TransporterController) GetMyApplication(c *gin.Context) {
	userID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Invalid authenticated user")
		return
	}

	transporter, err := ctrl.Service.GetByUserID(userID)
	if err != nil {
		errorResponse(c, http.StatusNotFound, "No transporter application found")
		return
	}

	successResponse(c, http.StatusOK, "Transporter application retrieved", transporter)
}

type TransporterPublicResponse struct {
	ID                uuid.UUID `json:"id"`
	CompanyName       string    `json:"company_name"`
	FleetType         string    `json:"fleet_type"`
	CapacityTons      int       `json:"capacity_tons"`
	PrimaryCorridors  []string  `json:"primary_corridors"`
	IsVerified        bool      `json:"is_verified"`
	ApplicationStatus string    `json:"application_status"`
	RejectionReason   *string   `json:"rejection_reason,omitempty"`
}

func (ctrl *TransporterController) GetAll(c *gin.Context) {
	transporters, err := ctrl.Service.GetAll()
	if err != nil {
		errorResponse(c, http.StatusInternalServerError, "Unable to retrieve transporters")
		return
	}

	response := make([]TransporterPublicResponse, 0)

	for _, transporter := range transporters {
		if !transporter.IsVerified {
			continue
		}

		response = append(response, TransporterPublicResponse{
			ID:                transporter.ID,
			CompanyName:       transporter.CompanyName,
			FleetType:         transporter.FleetType,
			CapacityTons:      transporter.CapacityTons,
			PrimaryCorridors:  []string(transporter.PrimaryCorridors),
			IsVerified:        transporter.IsVerified,
			ApplicationStatus: transporter.ApplicationStatus,
			RejectionReason:   transporter.RejectionReason,
		})
	}

	successResponse(c, http.StatusOK, "Verified transporters retrieved", response)
}

func (ctrl *TransporterController) GetByID(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid transporter ID")
		return
	}

	transporter, err := ctrl.Service.GetByID(id)
	if err != nil || !transporter.IsVerified {
		errorResponse(c, http.StatusNotFound, "Transporter not found")
		return
	}

	response := TransporterPublicResponse{
		ID:                transporter.ID,
		CompanyName:       transporter.CompanyName,
		FleetType:         transporter.FleetType,
		CapacityTons:      transporter.CapacityTons,
		PrimaryCorridors:  []string(transporter.PrimaryCorridors),
		IsVerified:        transporter.IsVerified,
		ApplicationStatus: transporter.ApplicationStatus,
		RejectionReason:   transporter.RejectionReason,
	}

	successResponse(c, http.StatusOK, "Transporter retrieved", response)
}
func (ctrl *TransporterController) Approve(c *gin.Context) {
	transporterID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid transporter ID")
		return
	}

	adminID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Invalid administrator identity")
		return
	}

	transporter, err := ctrl.Service.Approve(transporterID, adminID)
	if err != nil {
		errorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	successResponse(
		c,
		http.StatusOK,
		"Transporter approved. The transporter must log in again to receive the updated account role.",
		transporter,
	)
}

// Reuses the authentication helper from supplier_controller.go.
var _ = errors.New

type TransporterAdminApplicationResponse struct {
	ID                 uuid.UUID `json:"id"`
	UserID             uuid.UUID `json:"user_id"`
	CompanyName        string    `json:"company_name"`
	TINNumber          string    `json:"tin_number"`
	FleetType          string    `json:"fleet_type"`
	CapacityTons       int       `json:"capacity_tons"`
	PrimaryCorridors   []string  `json:"primary_corridors"`
	VehiclePlate       *string   `json:"vehicle_plate"`
	SettlementMethod   *string   `json:"settlement_method"`
	SettlementBank     *string   `json:"settlement_bank"`
	SettlementAccount  *string   `json:"settlement_account"`
	SettlementProvider *string   `json:"settlement_provider"`
	SettlementPhone    *string   `json:"settlement_phone"`
	IsVerified         bool      `json:"is_verified"`
	ApplicationStatus  string    `json:"application_status"`
	RejectionReason    *string   `json:"rejection_reason,omitempty"`
}

func (ctrl *TransporterController) GetAdminApplications(c *gin.Context) {
	transporters, err := ctrl.Service.GetAll()
	if err != nil {
		errorResponse(c, http.StatusInternalServerError, "Unable to retrieve transporter applications")
		return
	}

	response := make([]TransporterAdminApplicationResponse, 0)

	for _, transporter := range transporters {
		if transporter.ApplicationStatus != "pending" {
			continue
		}

		response = append(response, TransporterAdminApplicationResponse{
			ID:                 transporter.ID,
			UserID:             transporter.UserID,
			CompanyName:        transporter.CompanyName,
			TINNumber:          transporter.TINNumber,
			FleetType:          transporter.FleetType,
			CapacityTons:       transporter.CapacityTons,
			PrimaryCorridors:   []string(transporter.PrimaryCorridors),
			VehiclePlate:       transporter.VehiclePlate,
			SettlementMethod:   transporter.SettlementMethod,
			SettlementBank:     transporter.SettlementBank,
			SettlementAccount:  transporter.SettlementAccount,
			SettlementProvider: transporter.SettlementProvider,
			SettlementPhone:    transporter.SettlementPhone,
			IsVerified:         transporter.IsVerified,
			ApplicationStatus:  transporter.ApplicationStatus,
			RejectionReason:    transporter.RejectionReason,
		})
	}

	successResponse(c, http.StatusOK, "Pending transporter applications retrieved", response)
}

type RejectTransporterRequest struct {
	Reason string `json:"reason" binding:"required"`
}

func (ctrl *TransporterController) Reject(c *gin.Context) {
	transporterID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid transporter ID")
		return
	}

	adminID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Invalid administrator identity")
		return
	}

	var request RejectTransporterRequest
	if err := c.ShouldBindJSON(&request); err != nil {
		errorResponse(c, http.StatusBadRequest, "A rejection reason is required")
		return
	}

	transporter, err := ctrl.Service.Reject(transporterID, adminID, request.Reason)
	if err != nil {
		errorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	successResponse(c, http.StatusOK, "Transporter application rejected. The applicant has been notified.", transporter)
}

func (ctrl *TransporterController) Resubmit(c *gin.Context) {
	userID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Invalid authenticated user")
		return
	}

	var request struct {
		CompanyName        string   `json:"company_name" binding:"required"`
		TINNumber          string   `json:"tin_number" binding:"required"`
		FleetType          string   `json:"fleet_type" binding:"required"`
		CapacityTons       int      `json:"capacity_tons" binding:"required,gt=0"`
		PrimaryCorridors   []string `json:"primary_corridors" binding:"required,min=1"`
		VehiclePlate       *string  `json:"vehicle_plate"`
		SettlementMethod   *string  `json:"settlement_method" binding:"required"`
		SettlementBank     *string  `json:"settlement_bank"`
		SettlementAccount  *string  `json:"settlement_account"`
		SettlementProvider *string  `json:"settlement_provider"`
		SettlementPhone    *string  `json:"settlement_phone"`
	}

	if err := c.ShouldBindJSON(&request); err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid transporter application details")
		return
	}

	application := models.TransporterProfile{
		CompanyName:        request.CompanyName,
		TINNumber:          request.TINNumber,
		FleetType:          request.FleetType,
		CapacityTons:       request.CapacityTons,
		PrimaryCorridors:   pq.StringArray(request.PrimaryCorridors),
		VehiclePlate:       request.VehiclePlate,
		SettlementMethod:   request.SettlementMethod,
		SettlementBank:     request.SettlementBank,
		SettlementAccount:  request.SettlementAccount,
		SettlementProvider: request.SettlementProvider,
		SettlementPhone:    request.SettlementPhone,
	}

	if err := ctrl.Service.ResubmitByUserID(userID, &application); err != nil {
		errorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	transporter, err := ctrl.Service.GetByUserID(userID)
	if err != nil {
		errorResponse(c, http.StatusInternalServerError, "Application was resubmitted but could not be retrieved")
		return
	}

	successResponse(c, http.StatusOK, "Transporter application resubmitted. Awaiting administrator approval.", transporter)
}
