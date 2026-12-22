package routes

import (
	"makutano-sys/controllers"
	"makutano-sys/middleware"
	"makutano-sys/repositories"
	"makutano-sys/services"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

func SetupRoutes(router *gin.Engine, db *gorm.DB) {

	// =====================================
	// 1. INITIALIZE REPOSITORIES
	// =====================================

	userRepo := repositories.NewUserRepository(db)
	supplierRepo := repositories.NewSupplierRepository(db)
	transporterRepo := repositories.NewTransporterRepository(db)
	productRepo := repositories.NewProductRepository(db)
	productImageRepo := repositories.NewProductImageRepository(db)
	transportRepo := repositories.NewTransportRepository(db)
	proformaRepo := repositories.NewProformaRepository(db)
	orderRepo := repositories.NewOrderRepository(db)
	orderMilestoneRepo := repositories.NewOrderMilestoneRepository(db)
	proofRepo := repositories.NewProofOfDeliveryRepository(db)
	messageRepo := repositories.NewMessageRepository(db)
	advertisementRepo := repositories.NewAdvertisementRepository(db)
	auditLogRepo := repositories.NewAuditLogRepository(db)

	// =====================================
	// 2. INITIALIZE SERVICES
	// =====================================

	authService := services.NewAuthService(userRepo)
	userService := services.NewUserService(userRepo)
	supplierService := services.NewSupplierService(supplierRepo, userRepo)
	transporterService := services.NewTransporterService(transporterRepo)
	productService := services.NewProductService(productRepo, supplierRepo, productImageRepo)
	productImageService := services.NewProductImageService(productImageRepo)
	transportService := services.NewTransportService(transportRepo)
	proformaService := services.NewProformaService(proformaRepo, productRepo, supplierRepo, transportRepo, transporterRepo)
	orderService := services.NewOrderService(orderRepo, proformaRepo, supplierRepo)
	orderMilestoneService := services.NewOrderMilestoneService(orderMilestoneRepo, orderRepo, supplierRepo, transporterRepo)
	proofService := services.NewProofOfDeliveryService(proofRepo, orderRepo)
	messagingService := services.NewMessagingService(messageRepo)
	advertisementService := services.NewAdvertisementService(advertisementRepo)
	auditLogService := services.NewAuditLogService(auditLogRepo)

	// =====================================
	// 3. INITIALIZE CONTROLLERS
	// =====================================

	authController := controllers.NewAuthController(authService)
	userController := controllers.NewUserController(userService)
	supplierController := controllers.NewSupplierController(supplierService)
	transporterController := controllers.NewTransporterController(transporterService)
	productController := controllers.NewProductController(productService)
	productImageController := controllers.NewProductImageController(productImageService)
	transportController := controllers.NewTransportController(transportService)
	proformaController := controllers.NewProformaController(proformaService)
	orderController := controllers.NewOrderController(orderService)
	orderMilestoneController := controllers.NewOrderMilestoneController(orderMilestoneService)
	proofController := controllers.NewProofOfDeliveryController(proofService)
	messagingController := controllers.NewMessagingController(messagingService)
	advertisementController := controllers.NewAdvertisementController(advertisementService)
	auditLogController := controllers.NewAuditLogController(auditLogService)

	// =====================================
	// 4. API ROUTES
	// =====================================

	api := router.Group("/api/v1")

	// =====================================
	// 5. PUBLIC AUTHENTICATION ROUTES
	// =====================================

	auth := api.Group("/auth")
	{
		auth.POST("/register", authController.Register)
		auth.POST("/login", authController.Login)
	}

	// =====================================
	// 6. PUBLIC PRODUCT ROUTES
	// =====================================

	// PRODUCTS
	products := api.Group("/products")
	{
		// Public product browsing
		products.GET("", productController.GetAll)
		products.GET("/search", productController.Search)
		products.GET("/details/:id", productController.GetDetails)
		products.GET("/id/:id", productController.GetByID)
		products.GET("/supplier/:supplierID", productController.GetBySupplier)

		// Only suppliers can manage products
		products.POST(
			"",
			middleware.AuthMiddleware(),
			middleware.RoleMiddleware("supplier"),
			productController.Create,
		)

		products.PUT(
			"/id/:id",
			middleware.AuthMiddleware(),
			middleware.RoleMiddleware("supplier"),
			productController.Update,
		)

		products.DELETE(
			"/id/:id",
			middleware.AuthMiddleware(),
			middleware.RoleMiddleware("supplier"),
			productController.Delete,
		)
	}
	// =====================================
	// 7. USERS - AUTHENTICATED
	// =====================================

	users := api.Group("/users")
	users.Use(middleware.AuthMiddleware())
	{
		users.GET("", userController.GetAll)
		users.GET("/:id", userController.GetByID)
	}

	// =====================================
	// 8. SUPPLIERS
	// =====================================

	suppliers := api.Group("/suppliers")
	{
		suppliers.GET("", supplierController.GetAll)
		suppliers.GET("/me", middleware.AuthMiddleware(), supplierController.GetMyApplication)
		suppliers.GET("/:id", supplierController.GetByID)

		suppliers.POST("", middleware.AuthMiddleware(), supplierController.Create)

		suppliers.PATCH(
			"/:id/approve",
			middleware.AuthMiddleware(),
			middleware.RoleMiddleware("admin"),
			supplierController.Approve,
		)
	}

	// =====================================
	// 9. TRANSPORTERS
	// =====================================

	transporters := api.Group("/transporters")
	{
		transporters.GET("", transporterController.GetAll)
		transporters.GET("/:id", transporterController.GetByID)

		transporters.POST("", middleware.AuthMiddleware(), transporterController.Create)
	}

	// =====================================
	// 10. PRODUCT IMAGES
	// =====================================

	productImages := api.Group("/product-images")
	{
		productImages.GET("/product/:productID", productImageController.GetByProduct)

		productImages.POST("", middleware.AuthMiddleware(), productImageController.Create)
		productImages.DELETE("/id/:id", middleware.AuthMiddleware(), productImageController.Delete)
	}

	// =====================================
	// 11. TRANSPORT SERVICES
	// =====================================

	// TRANSPORT SERVICES
	transports := api.Group("/transport-services")
	{
		// Public browsing
		transports.GET("/available", transportController.GetAvailable)
		transports.GET("/search/by-route", transportController.GetByRoute)
		transports.GET("/id/:id", transportController.GetByID)

		// Only transporters can create services
		transports.POST(
			"",
			middleware.AuthMiddleware(),
			middleware.RoleMiddleware("transporter"),
			transportController.Create,
		)
	}

	// =====================================
	// 12. PROFORMA INVOICES - AUTHENTICATED
	// =====================================

	proformas := api.Group("/proformas")
	proformas.Use(middleware.AuthMiddleware())
	{
		proformas.POST("", proformaController.Create)
		proformas.GET("/id/:id", proformaController.GetByID)
		proformas.GET("/buyer/:buyerID", proformaController.GetByBuyer)
	}

	// =====================================
	// 13. ORDERS - AUTHENTICATED
	// =====================================

	orders := api.Group("/orders")
	orders.Use(middleware.AuthMiddleware())
	{
		orders.POST("", orderController.Create)
		orders.GET("/id/:id", orderController.GetByID)
		orders.GET("/buyer/me", orderController.GetByBuyer)
		orders.GET("/seller/me", orderController.GetBySeller)
	}

	// =====================================
	// 14. ORDER MILESTONES - AUTHENTICATED
	// =====================================

	milestones := api.Group("/order-milestones")
	milestones.Use(middleware.AuthMiddleware())
	{
		milestones.GET("/order/:orderID", orderMilestoneController.GetByOrder)
		milestones.PUT("/id/:id", orderMilestoneController.Update)
	}

	// =====================================
	// 15. PROOF OF DELIVERY - AUTHENTICATED
	// =====================================

	proofs := api.Group("/proof-of-delivery")
	proofs.Use(middleware.AuthMiddleware())
	{
		proofs.POST("", proofController.Create)
		proofs.GET("/order/:orderID", proofController.GetByOrder)
	}

	// =====================================
	// 16. MESSAGING - AUTHENTICATED
	// =====================================

	messages := api.Group("/messages")
	messages.Use(middleware.AuthMiddleware())
	{
		messages.POST("/threads", messagingController.CreateThread)
		messages.POST("", messagingController.SendMessage)
		messages.GET("/thread/:threadID", messagingController.GetMessages)
	}

	// =====================================
	// 17. ADVERTISEMENTS
	// =====================================

	advertisements := api.Group("/advertisements")
	{
		// Public advertisement browsing
		advertisements.GET("/active", advertisementController.GetActive)

		// Authenticated advertisement operations
		advertisements.POST("", middleware.AuthMiddleware(), advertisementController.Create)
		advertisements.GET("", middleware.AuthMiddleware(), advertisementController.GetAll)
		advertisements.GET("/id/:id", middleware.AuthMiddleware(), advertisementController.GetByID)
		advertisements.PUT("/id/:id", middleware.AuthMiddleware(), advertisementController.Update)
	}

	// =====================================
	// 18. AUDIT LOGS - AUTHENTICATED
	// =====================================

	// AUDIT LOGS - ADMIN ONLY
	auditLogs := api.Group("/audit-logs")
	auditLogs.Use(
		middleware.AuthMiddleware(),
		middleware.RoleMiddleware("admin"),
	)
	{
		auditLogs.GET("", auditLogController.GetAll)
		auditLogs.GET("/actor/:actorID", auditLogController.GetByActor)
		auditLogs.GET("/target/:entity/:targetID", auditLogController.GetByTarget)
	}
}
