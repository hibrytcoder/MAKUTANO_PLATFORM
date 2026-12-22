package controllers

import (
	"net/http"
	"strconv"

	"makutano-sys/services"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

type AuditLogController struct {
	Service *services.AuditLogService
}

func NewAuditLogController(service *services.AuditLogService) *AuditLogController {
	return &AuditLogController{Service: service}
}

func (ctrl *AuditLogController) GetAll(c *gin.Context) {
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "100"))

	logs, err := ctrl.Service.GetAll(limit)
	if err != nil {
		errorResponse(c, http.StatusInternalServerError, err.Error())
		return
	}

	successResponse(c, http.StatusOK, "Audit logs retrieved", logs)
}

func (ctrl *AuditLogController) GetByActor(c *gin.Context) {
	id, err := uuid.Parse(c.Param("actorId"))
	if err != nil {
		errorResponse(c, http.StatusBadRequest, "Invalid actor ID")
		return
	}

	logs, err := ctrl.Service.GetByActor(id)
	if err != nil {
		errorResponse(c, http.StatusInternalServerError, err.Error())
		return
	}

	successResponse(c, http.StatusOK, "Actor audit logs retrieved", logs)
}

func (ctrl *AuditLogController) GetByTarget(c *gin.Context) {
	logs, err := ctrl.Service.GetByTarget(
		c.Param("entity"),
		c.Param("targetId"),
	)
	if err != nil {
		errorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	successResponse(c, http.StatusOK, "Target audit logs retrieved", logs)
}
