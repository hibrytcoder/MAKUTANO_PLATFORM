package middleware

import (
	"net/http"
	"os"
	"strings"

	"makutano-sys/utils"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
)

func AuthMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		authHeader := c.GetHeader("Authorization")
		parts := strings.Fields(authHeader)

		if len(parts) != 2 || !strings.EqualFold(parts[0], "Bearer") {
			c.JSON(http.StatusUnauthorized, gin.H{
				"message": "Valid Bearer authorization is required",
			})
			c.Abort()
			return
		}

		secret := os.Getenv("JWT_SECRET")
		if len([]byte(secret)) < 32 {
			c.JSON(http.StatusInternalServerError, gin.H{
				"message": "Authentication service is unavailable",
			})
			c.Abort()
			return
		}

		claims := &utils.Claims{}

		token, err := jwt.ParseWithClaims(
			parts[1],
			claims,
			func(token *jwt.Token) (interface{}, error) {
				if token.Method != jwt.SigningMethodHS256 {
					return nil, jwt.ErrSignatureInvalid
				}
				return []byte(secret), nil
			},
			jwt.WithValidMethods([]string{"HS256"}),
			jwt.WithExpirationRequired(),
			jwt.WithIssuedAt(),
		)

		if err != nil || token == nil || !token.Valid {
			c.JSON(http.StatusUnauthorized, gin.H{
				"message": "Invalid or expired token",
			})
			c.Abort()
			return
		}

		validRole := false
		switch claims.Role {
		case "buyer", "supplier", "transporter", "admin":
			validRole = true
		}

		if !validRole || claims.Subject == "" || claims.IssuedAt == nil {
			c.JSON(http.StatusUnauthorized, gin.H{
				"message": "Invalid or expired token",
			})
			c.Abort()
			return
		}

		userID, err := uuid.Parse(claims.Subject)
		if err != nil || userID == uuid.Nil {
			c.JSON(http.StatusUnauthorized, gin.H{
				"message": "Invalid or expired token",
			})
			c.Abort()
			return
		}

		c.Set("userID", userID.String())
		c.Set("userRole", claims.Role)

		c.Next()
	}
}
