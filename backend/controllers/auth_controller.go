package controllers

import (
	"net/http"
	"strings"

	"makutano-sys/utils"

	"makutano-sys/models"
	"makutano-sys/services"

	"github.com/gin-gonic/gin"
)

type AuthController struct {
	AuthService *services.AuthService
}

func NewAuthController(service *services.AuthService) *AuthController {
	return &AuthController{AuthService: service}
}

type RegisterRequest struct {
	FullName string `json:"full_name" binding:"required"`
	Email    string `json:"email"`
	Phone    string `json:"phone" binding:"required"`
	Password string `json:"password" binding:"required,min=8"`
}

type LoginRequest struct {
	Identifier string `json:"identifier"`
	Email      string `json:"email"`
	Phone      string `json:"phone"`
	Password   string `json:"password" binding:"required"`
}

// Safe response: never expose PasswordHash.
func userResponse(user *models.User) gin.H {
	return gin.H{
		"id":        user.ID,
		"full_name": user.FullName,
		"email":     user.Email,
		"phone":     user.Phone,
		"role":      user.Role,
	}
}

func (ctrl *AuthController) Register(c *gin.Context) {
	var req RegisterRequest

	if err := c.ShouldBindJSON(&req); err != nil {
		errorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	var email *string

	if strings.TrimSpace(req.Email) != "" {
		cleanEmail := strings.TrimSpace(req.Email)
		email = &cleanEmail
	}

	user := &models.User{
		FullName: req.FullName,
		Email:    email,
		Phone:    req.Phone,
		Role:     "buyer",
	}

	if err := ctrl.AuthService.Register(user, req.Password); err != nil {
		errorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	successResponse(
		c,
		http.StatusCreated,
		"Account registered successfully",
		userResponse(user),
	)
}

func (ctrl *AuthController) Login(c *gin.Context) {
	var req LoginRequest

	if err := c.ShouldBindJSON(&req); err != nil {
		errorResponse(c, http.StatusBadRequest, err.Error())
		return
	}

	identifier := strings.TrimSpace(req.Identifier)

	if identifier == "" {
		identifier = strings.TrimSpace(req.Email)
	}

	if identifier == "" {
		identifier = strings.TrimSpace(req.Phone)
	}

	if identifier == "" {
		errorResponse(c, http.StatusBadRequest, "Email or phone number is required")
		return
	}

	user, err := ctrl.AuthService.Login(identifier, req.Password)
	if err != nil {
		errorResponse(c, http.StatusUnauthorized, "Invalid email/phone or password")
		return
	}

	token, err := utils.GenerateToken(user)
	if err != nil {
		errorResponse(c, http.StatusInternalServerError, "Could not generate access token")
		return
	}

	successResponse(c, http.StatusOK, "Login successful", gin.H{
		"user":         userResponse(user),
		"access_token": token,
		"token_type":   "Bearer",
		"expires_in":   900,
	})
}
