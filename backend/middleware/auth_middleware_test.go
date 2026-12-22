package middleware

import (
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"makutano-sys/utils"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
)

func TestAuthMiddleware(t *testing.T) {
	gin.SetMode(gin.TestMode)

	secret := "test-secret-with-at-least-32-bytes-long"
	t.Setenv("JWT_SECRET", secret)

	now := time.Now()

	tests := []struct {
		name       string
		role       string
		subject    string
		expiresAt  *jwt.NumericDate
		signingKey string
		wantStatus int
	}{
		{"valid buyer", "buyer", "550e8400-e29b-41d4-a716-446655440000", jwt.NewNumericDate(now.Add(time.Minute)), secret, http.StatusNoContent},
		{"valid supplier", "supplier", "550e8400-e29b-41d4-a716-446655440000", jwt.NewNumericDate(now.Add(time.Minute)), secret, http.StatusNoContent},
		{"valid transporter", "transporter", "550e8400-e29b-41d4-a716-446655440000", jwt.NewNumericDate(now.Add(time.Minute)), secret, http.StatusNoContent},
		{"valid admin", "admin", "550e8400-e29b-41d4-a716-446655440000", jwt.NewNumericDate(now.Add(time.Minute)), secret, http.StatusNoContent},
		{"expired token", "buyer", "550e8400-e29b-41d4-a716-446655440000", jwt.NewNumericDate(now.Add(-time.Minute)), secret, http.StatusUnauthorized},
		{"invalid signature", "buyer", "550e8400-e29b-41d4-a716-446655440000", jwt.NewNumericDate(now.Add(time.Minute)), "different-secret-with-at-least-32-bytes", http.StatusUnauthorized},
		{"invalid role", "superadmin", "550e8400-e29b-41d4-a716-446655440000", jwt.NewNumericDate(now.Add(time.Minute)), secret, http.StatusUnauthorized},
		{"malformed user ID", "buyer", "not-a-uuid", jwt.NewNumericDate(now.Add(time.Minute)), secret, http.StatusUnauthorized},
		{"missing expiration", "buyer", "550e8400-e29b-41d4-a716-446655440000", nil, secret, http.StatusUnauthorized},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			claims := utils.Claims{
				Role: tt.role,
				RegisteredClaims: jwt.RegisteredClaims{
					Subject:   tt.subject,
					IssuedAt:  jwt.NewNumericDate(now),
					ExpiresAt: tt.expiresAt,
				},
			}

			token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
			tokenString, err := token.SignedString([]byte(tt.signingKey))
			if err != nil {
				t.Fatalf("could not sign test token: %v", err)
			}

			router := gin.New()
			router.GET("/protected", AuthMiddleware(), func(c *gin.Context) {
				c.Status(http.StatusNoContent)
			})

			request := httptest.NewRequest(http.MethodGet, "/protected", nil)
			request.Header.Set("Authorization", "Bearer "+tokenString)

			recorder := httptest.NewRecorder()
			router.ServeHTTP(recorder, request)

			if recorder.Code != tt.wantStatus {
				t.Errorf("expected status %d, got %d; response: %s",
					tt.wantStatus, recorder.Code, recorder.Body.String())
			}
		})
	}
}
