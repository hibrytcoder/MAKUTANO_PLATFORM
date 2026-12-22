package middleware

import (
	"net/http"

	"github.com/gin-gonic/gin"
)

func RoleMiddleware(allowedRoles ...string) gin.HandlerFunc {
	return func(c *gin.Context) {

		// Get authenticated user's role
		userRole, exists := c.Get("userRole")

		if !exists {
			c.JSON(http.StatusUnauthorized, gin.H{
				"message": "User role not found",
			})
			c.Abort()
			return
		}

		role, ok := userRole.(string)

		if !ok {
			c.JSON(http.StatusUnauthorized, gin.H{
				"message": "Invalid user role",
			})
			c.Abort()
			return
		}

		// Check whether the role is allowed
		for _, allowedRole := range allowedRoles {
			if role == allowedRole {
				c.Next()
				return
			}
		}

		// Reject unauthorized roles
		c.JSON(http.StatusForbidden, gin.H{
			"message": "You do not have permission to access this resource",
		})

		c.Abort()
	}
}
