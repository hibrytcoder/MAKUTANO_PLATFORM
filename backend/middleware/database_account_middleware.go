package middleware

import (
	"errors"
	"net/http"

	"makutano-sys/repositories"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"gorm.io/gorm"
)

func DatabaseAccountMiddleware(
	userRepo *repositories.UserRepository,
	supplierRepo *repositories.SupplierRepository,
	transporterRepo *repositories.TransporterRepository,
) gin.HandlerFunc {
	return func(c *gin.Context) {
		userID, err := uuid.Parse(c.GetString("userID"))
		if err != nil {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{
				"message": "Invalid authenticated user",
			})
			return
		}

		user, err := userRepo.FindByID(userID)
		if err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{
					"message": "Account no longer exists",
				})
				return
			}

			c.AbortWithStatusJSON(http.StatusInternalServerError, gin.H{
				"message": "Could not verify account",
			})
			return
		}

		switch user.Role {
		case "buyer", "admin":
		// These roles do not require supplier/transporter approval.

		case "supplier":
			profile, err := supplierRepo.FindByUserID(userID)
			if err != nil {
				if errors.Is(err, gorm.ErrRecordNotFound) {
					c.AbortWithStatusJSON(http.StatusForbidden, gin.H{
						"message": "Supplier application has not been approved",
					})
					return
				}

				c.AbortWithStatusJSON(http.StatusInternalServerError, gin.H{
					"message": "Could not verify supplier approval",
				})
				return
			}

			if !profile.IsVerified {
				c.AbortWithStatusJSON(http.StatusForbidden, gin.H{
					"message": "Supplier account is awaiting approval",
				})
				return
			}

		case "transporter":
			profile, err := transporterRepo.FindByUserID(userID)
			if err != nil {
				if errors.Is(err, gorm.ErrRecordNotFound) {
					c.AbortWithStatusJSON(http.StatusForbidden, gin.H{
						"message": "Transporter application has not been approved",
					})
					return
				}

				c.AbortWithStatusJSON(http.StatusInternalServerError, gin.H{
					"message": "Could not verify transporter approval",
				})
				return
			}

			if !profile.IsVerified {
				c.AbortWithStatusJSON(http.StatusForbidden, gin.H{
					"message": "Transporter account is awaiting approval",
				})
				return
			}

		default:
			c.AbortWithStatusJSON(http.StatusForbidden, gin.H{
				"message": "Account role is not authorized",
			})
			return
		}

		// Always use the current database role, not the JWT role.
		c.Set("userRole", user.Role)

		c.Next()
	}
}
