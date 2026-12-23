package controllers

import (
	"errors"
	"net/http"

	"makutano-sys/models"
	"makutano-sys/services"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

type SupplierController struct {
	Service *services.SupplierService
}

func NewSupplierController(service *services.SupplierService) *SupplierController {
	return &SupplierController{Service: service}
}

type CreateSupplierRequest struct {
	CompanyName        string  `json:"company_name" binding:"required"`
	TINNumber          string  `json:"tin_number" binding:"required"`
	BRELANumber        string  `json:"brela_number" binding:"required"`
	DepotLocation      string  `json:"depot_location" binding:"required"`
	Region             string  `json:"region" binding:"required"`
	SettlementMethod   *string `json:"settlement_method" binding:"required"`
	SettlementBank     *string `json:"settlement_bank"`
	SettlementAccount  *string `json:"settlement_account"`
	SettlementProvider *string `json:"settlement_provider"`
	SettlementPhone    *string `json:"settlement_phone"`
}

type SupplierApplicationResponse struct {
	ID                 uuid.UUID `json:"id"`
	CompanyName        string    `json:"company_name"`
	TINNumber          string    `json:"tin_number"`
	BRELANumber        string    `json:"brela_number"`
	DepotLocation      string    `json:"depot_location"`
	Region             string    `json:"region"`
	SettlementMethod   *string   `json:"settlement_method"`
	SettlementBank     *string   `json:"settlement_bank"`
	SettlementAccount  *string   `json:"settlement_account"`
	SettlementProvider *string   `json:"settlement_provider"`
	SettlementPhone    *string   `json:"settlement_phone"`
	IsVerified         bool      `json:"is_verified"`
	ApplicationStatus  string    `json:"application_status"`
	RejectionReason    *string   `json:"rejection_reason,omitempty"`
}

type SupplierPublicResponse struct {
	ID                uuid.UUID `json:"id"`
	CompanyName       string    `json:"company_name"`
	DepotLocation     string    `json:"depot_location"`
	Region            string    `json:"region"`
	IsVerified        bool      `json:"is_verified"`
	ApplicationStatus string    `json:"application_status"`
	RejectionReason   *string   `json:"rejection_reason,omitempty"`
}

func toSupplierPublic(s *models.SupplierProfile) SupplierPublicResponse {
	return SupplierPublicResponse{
		ID:                s.ID,
		CompanyName:       s.CompanyName,
		DepotLocation:     s.DepotLocation,
		Region:            s.Region,
		IsVerified:        s.IsVerified,
		ApplicationStatus: s.ApplicationStatus,
		RejectionReason:   s.RejectionReason,
	}
}

func authenticatedUserID(c *gin.Context) (uuid.UUID, error) {
	value, exists := c.Get("userID")
	if !exists {
		return uuid.Nil, errors.New("authenticated user ID is missing")
	}

	subject, ok := value.(string)
	if !ok {
		return uuid.Nil, errors.New("authenticated user ID has an invalid type")
	}

	return uuid.Parse(subject)
}

func (ctrl *SupplierController) Create(c *gin.Context) {
	userID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Invalid authenticated user")
		return
	}

	var request CreateSupplierRequest
	if err := c.ShouldBindJSON(&request); err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid supplier application details")
		return
	}

	supplier := models.SupplierProfile{
		UserID:             userID,
		CompanyName:        request.CompanyName,
		TINNumber:          request.TINNumber,
		BRELANumber:        request.BRELANumber,
		DepotLocation:      request.DepotLocation,
		Region:             request.Region,
		SettlementMethod:   request.SettlementMethod,
		SettlementBank:     request.SettlementBank,
		SettlementAccount:  request.SettlementAccount,
		SettlementProvider: request.SettlementProvider,
		SettlementPhone:    request.SettlementPhone,
	}

	if err := ctrl.Service.Create(&supplier); err != nil {
		errorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	successResponse(
		c,
		http.StatusCreated,
		"Supplier application submitted. Awaiting administrator approval.",
		toSupplierPublic(&supplier),
	)
}

func (ctrl *SupplierController) GetMyApplication(c *gin.Context) {
	userID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Invalid authenticated user")
		return
	}

	supplier, err := ctrl.Service.GetByUserID(userID)
	if err != nil {
		errorResponse(c, http.StatusNotFound, "No supplier application found")
		return
	}

	successResponse(c, http.StatusOK, "Supplier application retrieved", SupplierApplicationResponse{
		ID:                 supplier.ID,
		CompanyName:        supplier.CompanyName,
		TINNumber:          supplier.TINNumber,
		BRELANumber:        supplier.BRELANumber,
		DepotLocation:      supplier.DepotLocation,
		Region:             supplier.Region,
		SettlementMethod:   supplier.SettlementMethod,
		SettlementBank:     supplier.SettlementBank,
		SettlementAccount:  supplier.SettlementAccount,
		SettlementProvider: supplier.SettlementProvider,
		SettlementPhone:    supplier.SettlementPhone,
		IsVerified:         supplier.IsVerified,
		ApplicationStatus:  supplier.ApplicationStatus,
		RejectionReason:    supplier.RejectionReason,
	})
}

func (ctrl *SupplierController) GetAll(c *gin.Context) {
	suppliers, err := ctrl.Service.GetAll()
	if err != nil {
		errorResponse(c, http.StatusInternalServerError, "Unable to retrieve suppliers")
		return
	}

	response := make([]SupplierPublicResponse, 0, len(suppliers))
	for i := range suppliers {
		response = append(response, toSupplierPublic(&suppliers[i]))
	}

	successResponse(c, http.StatusOK, "Suppliers retrieved", response)
}

func (ctrl *SupplierController) GetByID(c *gin.Context) {
	id, err := uuid.Parse(c.Param("id"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid supplier ID")
		return
	}

	supplier, err := ctrl.Service.GetByID(id)
	if err != nil {
		errorResponse(c, http.StatusNotFound, "Supplier not found")
		return
	}

	successResponse(c, http.StatusOK, "Supplier retrieved", toSupplierPublic(supplier))
}

func (ctrl *SupplierController) Approve(c *gin.Context) {
	supplierID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid supplier ID")
		return
	}

	adminID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Invalid administrator identity")
		return
	}

	supplier, err := ctrl.Service.Approve(supplierID, adminID)
	if err != nil {
		errorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	successResponse(
		c,
		http.StatusOK,
		"Supplier approved. The supplier must log in again to receive the updated account role.",
		toSupplierPublic(supplier),
	)
}

type SupplierAdminApplicationResponse struct {
	ID                 uuid.UUID `json:"id"`
	UserID             uuid.UUID `json:"user_id"`
	CompanyName        string    `json:"company_name"`
	TINNumber          string    `json:"tin_number"`
	BRELANumber        string    `json:"brela_number"`
	DepotLocation      string    `json:"depot_location"`
	Region             string    `json:"region"`
	SettlementMethod   *string   `json:"settlement_method"`
	SettlementBank     *string   `json:"settlement_bank"`
	SettlementAccount  *string   `json:"settlement_account"`
	SettlementProvider *string   `json:"settlement_provider"`
	SettlementPhone    *string   `json:"settlement_phone"`
	IsVerified         bool      `json:"is_verified"`
	ApplicationStatus  string    `json:"application_status"`
	RejectionReason    *string   `json:"rejection_reason,omitempty"`
}

func (ctrl *SupplierController) GetAdminApplications(c *gin.Context) {
	suppliers, err := ctrl.Service.GetAll()
	if err != nil {
		errorResponse(c, http.StatusInternalServerError, "Unable to retrieve supplier applications")
		return
	}

	response := make([]SupplierAdminApplicationResponse, 0)

	for _, supplier := range suppliers {
		if supplier.ApplicationStatus != "pending" {
			continue
		}

		response = append(response, SupplierAdminApplicationResponse{
			ID:                 supplier.ID,
			UserID:             supplier.UserID,
			CompanyName:        supplier.CompanyName,
			TINNumber:          supplier.TINNumber,
			BRELANumber:        supplier.BRELANumber,
			DepotLocation:      supplier.DepotLocation,
			Region:             supplier.Region,
			SettlementMethod:   supplier.SettlementMethod,
			SettlementBank:     supplier.SettlementBank,
			SettlementAccount:  supplier.SettlementAccount,
			SettlementProvider: supplier.SettlementProvider,
			SettlementPhone:    supplier.SettlementPhone,
			IsVerified:         supplier.IsVerified,
			ApplicationStatus:  supplier.ApplicationStatus,
			RejectionReason:    supplier.RejectionReason,
		})
	}

	successResponse(c, http.StatusOK, "Pending supplier applications retrieved", response)
}

type RejectSupplierRequest struct {
	Reason string `json:"reason" binding:"required"`
}

func (ctrl *SupplierController) Reject(c *gin.Context) {
	supplierID, err := uuid.Parse(c.Param("id"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid supplier ID")
		return
	}
	adminID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Invalid administrator identity")
		return
	}
	var request RejectSupplierRequest
	if err := c.ShouldBindJSON(&request); err != nil {
		errorResponse(c, http.StatusBadRequest, "A rejection reason is required")
		return
	}
	supplier, err := ctrl.Service.Reject(supplierID, adminID, request.Reason)
	if err != nil {
		errorResponse(c, http.StatusBadRequest, err.Error())
		return
	}
	successResponse(c, http.StatusOK, "Supplier application rejected. The applicant has been notified.", toSupplierPublic(supplier))
}

func (ctrl *SupplierController) Resubmit(c *gin.Context) {
	userID, err := authenticatedUserID(c)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Invalid authenticated user")
		return
	}

	var request CreateSupplierRequest
	if err := c.ShouldBindJSON(&request); err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid supplier application details")
		return
	}

	application := models.SupplierProfile{
		CompanyName:        request.CompanyName,
		TINNumber:          request.TINNumber,
		BRELANumber:        request.BRELANumber,
		DepotLocation:      request.DepotLocation,
		Region:             request.Region,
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

	supplier, err := ctrl.Service.GetByUserID(userID)
	if err != nil {
		errorResponse(c, http.StatusInternalServerError, "Application was resubmitted but could not be retrieved")
		return
	}

	successResponse(c, http.StatusOK, "Supplier application resubmitted. Awaiting administrator approval.", toSupplierPublic(supplier))
}
