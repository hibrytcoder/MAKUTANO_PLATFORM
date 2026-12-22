package controllers

import (
	"net/http"

	"github.com/gin-gonic/gin"
)

func successResponse(c *gin.Context, status int, message string, data any) {
	c.JSON(status, gin.H{
		"success": true,
		"message": message,
		"data":    data,
	})
}

func errorResponse(c *gin.Context, status int, message string) {
	c.JSON(status, gin.H{
		"success": false,
		"message": message,
	})
}

func handleError(c *gin.Context, err error) {
	if err != nil {
		errorResponse(c, http.StatusBadRequest, err.Error())
	}
}
