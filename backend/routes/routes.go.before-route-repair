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
	platformFeeRepo := repositories.NewPlatformFeeRepository(db)
	transportInvoiceRepo := repositories.NewTransportInvoiceRepository(db)

	// =====================================
	// 2. INITIALIZE SERVICES
	// =====================================

	authService := services.NewAuthService(userRepo)
	userService := services.NewUserService(userRepo)
	supplierService := services.NewSupplierService(supplierRepo, userRepo)
	transporterService := services.NewTransporterService(transporterRepo, userRepo)
	productService := services.NewProductService(productRepo, supplierRepo, productImageRepo)
	productImageService := services.NewProductImageService(productImageRepo)
	transportService := services.NewTransportService(transportRepo)
	proformaService := services.NewProformaService(proformaRepo, productRepo, supplierRepo, transportRepo, transporterRepo)
	orderService := services.NewOrderService(orderRepo, productRepo, supplierRepo, transportRepo, transporterRepo)
	orderMilestoneService := services.NewOrderMilestoneService(orderMilestoneRepo, orderRepo, supplierRepo, transporterRepo)
	proofService := services.NewProofOfDeliveryService(proofRepo, orderRepo)
	messagingService := services.NewMessagingService(messageRepo, userRepo)
	advertisementService := services.NewAdvertisementService(advertisementRepo)
	auditLogService := services.NewAuditLogService(auditLogRepo)
	platformFeeService := services.NewPlatformFeeService(platformFeeRepo)
	transportInvoiceService := services.NewTransportInvoiceService(transportInvoiceRepo, transporterRepo)

	// =====================================
	// 3. INITIALIZE CONTROLLERS
	// =====================================

	authController := controllers.NewAuthController(authService)
	userController := controllers.NewUserController(userService)
	supplierController := controllers.NewSupplierController(supplierService)
	transporterController := controllers.NewTransporterController(transporterService)
	productController := controllers.NewProductController(productService)
	productImageController := controllers.NewProductImageController(productImageService, productService)
	transportController := controllers.NewTransportController(transportService, transporterService)
	proformaController := controllers.NewProformaController(proformaService)
	orderController := controllers.NewOrderController(orderService)
	orderMilestoneController := controllers.NewOrderMilestoneController(orderMilestoneService)
	proofController := controllers.NewProofOfDeliveryController(proofService)
	messagingController := controllers.NewMessagingController(messagingService, orderService)
	advertisementController := controllers.NewAdvertisementController(advertisementService)
	auditLogController := controllers.NewAuditLogController(auditLogService)
	platformFeeController := controllers.NewPlatformFeeController(platformFeeService)
	adminDashboardController := controllers.NewAdminDashboardController(db)
	transportInvoiceController := controllers.NewTransportInvoiceController(transportInvoiceService)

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
		users.GET("/messaging-recipients", middleware.AuthMiddleware(), userController.GetMessagingRecipients)
		users.GET("/:id", userController.GetByID)
	}

	// =====================================
	// 8. SUPPLIERS
	// =====================================

	suppliers := api.Group("/suppliers")
	{
		suppliers.GET("", supplierController.GetAll)
		suppliers.GET("/admin/applications", middleware.AuthMiddleware(), middleware.RoleMiddleware("admin"), supplierController.GetAdminApplications)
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
		// Public routes
		transporters.GET("", transporterController.GetAll)
		transporters.GET("/admin/applications", middleware.AuthMiddleware(), middleware.RoleMiddleware("admin"), transporterController.GetAdminApplications)
		transporters.GET("/:id", transporterController.GetByID)

		// Authenticated routes
		transporters.GET(
			"/me",
			middleware.AuthMiddleware(),
			transporterController.GetMyApplication,
		)

		transporters.POST(
			"",
			middleware.AuthMiddleware(),
			transporterController.Create,
		)

		// Administrator approval
		transporters.PATCH(
			"/:id/approve",
			middleware.AuthMiddleware(),
			middleware.RoleMiddleware("admin"),
			transporterController.Approve,
		)
	}

	// =====================================
	// 10. PRODUCT IMAGES
	// =====================================

	productImages := api.Group("/product-images")
	{
		productImages.GET("/product/:productID", productImageController.GetByProduct)

		productImages.POST("/upload", middleware.AuthMiddleware(), productImageController.Upload)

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

		// Only verified transporters can view their services
		transports.GET(
			"/my-services",
			middleware.AuthMiddleware(),
			middleware.RoleMiddleware("transporter"),
			transportController.GetMyServices,
		)

		// Only transporters can create services
		transports.POST(
			"",
			middleware.AuthMiddleware(),
			middleware.RoleMiddleware("transporter"),
			transportController.Create,
		)

		// Transporter service listing lifecycle
		transports.PUT("/id/:id", middleware.AuthMiddleware(), middleware.RoleMiddleware("transporter"), transportController.Update)
		transports.PATCH("/id/:id/submit", middleware.AuthMiddleware(), middleware.RoleMiddleware("transporter"), transportController.Submit)
		transports.PATCH("/id/:id/publish", middleware.AuthMiddleware(), middleware.RoleMiddleware("transporter"), transportController.Publish)

		transports.PATCH("/id/:id/availability", middleware.AuthMiddleware(), middleware.RoleMiddleware("transporter"), transportController.SetAvailability)

		// Administrator service listing review
		transports.GET("/pending", middleware.AuthMiddleware(), middleware.RoleMiddleware("admin"), transportController.GetPending)
		transports.PATCH("/id/:id/review", middleware.AuthMiddleware(), middleware.RoleMiddleware("admin"), transportController.Review)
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
		orders.POST("", middleware.RoleMiddleware("buyer"), orderController.Create)
		orders.GET("/id/:id", middleware.RoleMiddleware("buyer"), orderController.GetByID)
		orders.GET("/id/:id/messaging-participants", orderController.GetMessagingParticipants)
		orders.GET("/buyer/me", middleware.RoleMiddleware("buyer"), orderController.GetByBuyer)
		orders.GET("/seller/me", middleware.RoleMiddleware("supplier"), orderController.GetBySeller)
		orders.POST("/id/:id/decision", middleware.RoleMiddleware("supplier"), orderController.Decide)
		orders.GET("/transporter/requests", middleware.RoleMiddleware("transporter"), orderController.GetTransportRequests)
		orders.GET("/transporter/accepted", middleware.RoleMiddleware("transporter"), orderController.GetAcceptedTransportOrders)
		orders.PATCH("/id/:id/transport-decision", middleware.RoleMiddleware("transporter"), orderController.DecideTransportRequest)
	}

	// =====================================
	// TRANSPORT INVOICES - VERIFIED TRANSPORTERS
	transportInvoices := api.Group("/transport-invoices")
	transportInvoices.Use(middleware.AuthMiddleware(), middleware.RoleMiddleware("transporter"))
	{
		transportInvoices.POST("/orders/:orderId", transportInvoiceController.Create)
		transportInvoices.GET("", transportInvoiceController.GetMine)
		transportInvoices.GET("/id/:id", transportInvoiceController.GetByID)
	}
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

		messages.GET("/threads", messagingController.ListThreads)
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

	// ADMIN DASHBOARD - ADMIN ONLY
	adminDashboard := api.Group("/admin/dashboard")
	adminDashboard.Use(
		middleware.AuthMiddleware(),
		middleware.RoleMiddleware("admin"),
	)
	{
		adminDashboard.GET("/overview", adminDashboardController.GetOverview)
		adminDashboard.GET("/escrow", adminDashboardController.GetEscrowQueue)
		adminDashboard.GET("/approved-accounts", adminDashboardController.GetApprovedAccounts)
	}

	// PLATFORM FEE SETTINGS - ADMIN ONLY
	platformFees := api.Group("/platform-fees")
	platformFees.Use(
		middleware.AuthMiddleware(),
		middleware.RoleMiddleware("admin"),
	)
	{
		platformFees.GET("", platformFeeController.Get)
		platformFees.PUT("", platformFeeController.Update)
	}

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
