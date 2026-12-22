package main

import (
	"log"
	"os"
	"time"

	"makutano-sys/config"
	"makutano-sys/database"
	"makutano-sys/routes"
	"makutano-sys/services"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
	"github.com/joho/godotenv"
)

func main() {

	// Load environment variables
	err := godotenv.Load()

	if err != nil {
		log.Println("Warning: .env file not found")
	}

	// Handle migration commands
	if len(os.Args) > 1 && os.Args[1] == "migrate" {

		if len(os.Args) < 3 {
			log.Fatal("Usage: go run . migrate [up|down|version]")
		}

		database.RunMigrations(os.Args[2])
		return
	}

	// Initialize the configured payment provider.
	paymentProvider, providerErr := services.NewPaymentProviderFromEnv()
	if providerErr != nil {
		log.Fatalf("Payment provider configuration error: %v", providerErr)
	}

	// Connect to PostgreSQL.
	config.ConnectDatabase()

	// Initialize Gin
	router := gin.Default()
	router.Static("/uploads", "./uploads")

	// Configure CORS
	router.Use(cors.New(cors.Config{
		AllowOrigins: []string{
    "http://localhost:3000",
    "https://makutano-frontend.onrender.com",
},

		AllowMethods: []string{
			"GET",
			"POST",
			"PUT",
			"PATCH",
			"DELETE",
			"OPTIONS",
		},

		AllowHeaders: []string{
			"Origin",
			"Content-Type",
			"Authorization",
		},

		AllowCredentials: true,
		MaxAge:           12 * time.Hour,
	}))

	// Health endpoint
	router.GET("/health", func(c *gin.Context) {
		c.JSON(200, gin.H{
			"message": "Makutanoni backend is running",
			"status":  "success",
		})
	})

	// Register application routes
	routes.SetupRoutes(router, config.DB, paymentProvider)

	// Start server
	port := os.Getenv("PORT")

	if port == "" {
		port = "8080"
	}

	log.Println("Makutanoni server running on port:", port)

	if err := router.Run(":" + port); err != nil {
		log.Fatal(err)
	}
}
