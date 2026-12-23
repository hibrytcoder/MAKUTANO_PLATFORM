package routes

import (
	"makutano-sys/controllers"
	"makutano-sys/middleware"
	"makutano-sys/repositories"
	"makutano-sys/services"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

func SetupRoutes(router *gin.Engine, db *gorm.DB, paymentProvider services.PaymentProvider) {

	// =====================================
	// 1. INITIALIZE REPOSITORIES
	// =====================================

	userRepo := repositories.NewUserRepository(db)
	supplierRepo := repositories.NewSupplierRepository(db)
	transporterRepo := repositories.NewTransporterRepository(db)
	accountMiddleware := middleware.DatabaseAccountMiddleware(userRepo, supplierRepo, transporterRepo)
	productRepo := repositories.NewProductRepository(db)
	productImageRepo := repositories.NewProductImageRepository(db)
	transportRepo := repositories.NewTransportRepository(db)
	proformaRepo := repositories.NewProformaRepository(db)
	orderRepo := repositories.NewOrderRepository(db)
	paymentRepo := repositories.NewPaymentRepository(db)
	orderMilestoneRepo := repositories.NewOrderMilestoneRepository(db)
	proofRepo := repositories.NewProofOfDeliveryRepository(db)
	messageRepo := repositories.NewMessageRepository(db)
	advertisementRepo := repositories.NewAdvertisementRepository(db)
	auditLogRepo := repositories.NewAuditLogRepository(db)
	platformFeeRepo := repositories.NewPlatformFeeRepository(db)
	transportInvoiceRepo := repositories.NewTransportInvoiceRepository(db)
	notificationRepo := repositories.NewNotificationRepository(db)
	orderDeliveryRepo := repositories.NewOrderDeliveryRepository(db)

	// =====================================
	// 2. INITIALIZE SERVICES
	// =====================================

	authService := services.NewAuthService(userRepo)
	userService := services.NewUserService(userRepo)
	notificationService := services.NewNotificationService(notificationRepo, userRepo)
	supplierService := services.NewSupplierService(supplierRepo, userRepo, notificationService)
	transporterService := services.NewTransporterService(transporterRepo, userRepo, notificationService)
	productService := services.NewProductService(productRepo, supplierRepo, productImageRepo)
	productImageService := services.NewProductImageService(productImageRepo)
	transportService := services.NewTransportService(transportRepo)
	proformaService := services.NewProformaService(proformaRepo, productRepo, supplierRepo, transportRepo, transporterRepo)
	orderService := services.NewOrderService(orderRepo, productRepo, supplierRepo, transportRepo, transporterRepo)
	paymentService := services.NewPaymentService(paymentRepo, orderRepo, paymentProvider)
	orderMilestoneService := services.NewOrderMilestoneService(orderMilestoneRepo, orderRepo, supplierRepo, transporterRepo)
	messagingService := services.NewMessagingService(messageRepo, userRepo)
	advertisementService := services.NewAdvertisementService(advertisementRepo)
	auditLogService := services.NewAuditLogService(auditLogRepo)
	platformFeeService := services.NewPlatformFeeService(platformFeeRepo)
	transportInvoiceService := services.NewTransportInvoiceService(transportInvoiceRepo, transporterRepo)
	proofService := services.NewProofOfDeliveryService(proofRepo, orderRepo, notificationService)
	orderDeliveryService := services.NewOrderDeliveryService(
		orderDeliveryRepo,
		orderRepo,
		supplierRepo,
		transporterRepo,
		notificationService,
	)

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
	paymentController := controllers.NewPaymentController(paymentService)
	orderMilestoneController := controllers.NewOrderMilestoneController(orderMilestoneService)
	proofController := controllers.NewProofOfDeliveryController(proofService)
	messagingController := controllers.NewMessagingController(messagingService, orderService)
	advertisementController := controllers.NewAdvertisementController(advertisementService)
	auditLogController := controllers.NewAuditLogController(auditLogService)
	platformFeeController := controllers.NewPlatformFeeController(platformFeeService)
	adminDashboardController := controllers.NewAdminDashboardController(db)
	transportInvoiceController := controllers.NewTransportInvoiceController(transportInvoiceService)
	notificationController := controllers.NewNotificationController(notificationService)
	orderDeliveryController := controllers.NewOrderDeliveryController(orderDeliveryService)

	// =====================================
	// 4. API ROUTES
	// =====================================

	api := router.Group("/api/v1")

	notifications := api.Group("/notifications")
	notifications.Use(middleware.AuthMiddleware(), accountMiddleware)
	{
		notifications.GET("", notificationController.List)
		notifications.GET("/unread-count", notificationController.UnreadCount)
		notifications.PATCH("/:id/read", notificationController.MarkAsRead)
		notifications.PATCH("/read-all", notificationController.MarkAllAsRead)
	}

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
			middleware.AuthMiddleware(), accountMiddleware,
			middleware.RoleMiddleware("supplier"),
			productController.Create,
		)

		products.PUT(
			"/id/:id",
			middleware.AuthMiddleware(), accountMiddleware,
			middleware.RoleMiddleware("supplier"),
			productController.Update,
		)

		products.DELETE(
			"/id/:id",
			middleware.AuthMiddleware(), accountMiddleware,
			middleware.RoleMiddleware("supplier"),
			productController.Delete,
		)

		products.PATCH(
			"/id/:id/availability",
			middleware.AuthMiddleware(), accountMiddleware,
			middleware.RoleMiddleware("supplier"),
			productController.UpdateAvailability,
		)
	}
	// =====================================
	// 7. USERS - AUTHENTICATED
	// =====================================

	users := api.Group("/users")
	users.Use(middleware.AuthMiddleware(), accountMiddleware)
	{
		users.GET("", userController.GetAll)
		users.GET("/messaging-recipients", middleware.AuthMiddleware(), accountMiddleware, userController.GetMessagingRecipients)
		users.GET("/:id", userController.GetByID)
	}

	// =====================================
	// 8. SUPPLIERS
	// =====================================

	suppliers := api.Group("/suppliers")
	{
		suppliers.GET("", supplierController.GetAll)
		suppliers.GET("/admin/applications", middleware.AuthMiddleware(), accountMiddleware, middleware.RoleMiddleware("admin"), supplierController.GetAdminApplications)
		suppliers.GET("/me", middleware.AuthMiddleware(), accountMiddleware, supplierController.GetMyApplication)
		suppliers.PATCH("/me/resubmit", middleware.AuthMiddleware(), accountMiddleware, supplierController.Resubmit)
		suppliers.GET("/:id", supplierController.GetByID)

		suppliers.POST("", middleware.AuthMiddleware(), accountMiddleware, supplierController.Create)

		suppliers.PATCH(
			"/:id/approve",
			middleware.AuthMiddleware(), accountMiddleware,
			middleware.RoleMiddleware("admin"),
			supplierController.Approve,
		)

		suppliers.PATCH(
			"/:id/reject",
			middleware.AuthMiddleware(), accountMiddleware,
			middleware.RoleMiddleware("admin"),
			supplierController.Reject,
		)

		// =====================================
	}

	// 9. TRANSPORTERS
	// =====================================

	transporters := api.Group("/transporters")
	{
		// Public routes
		transporters.GET("", transporterController.GetAll)
		transporters.GET("/admin/applications", middleware.AuthMiddleware(), accountMiddleware, middleware.RoleMiddleware("admin"), transporterController.GetAdminApplications)
		transporters.GET("/:id", transporterController.GetByID)

		// Authenticated routes
		transporters.GET(
			"/me",
			middleware.AuthMiddleware(), accountMiddleware,
			transporterController.GetMyApplication,
		)
		transporters.PATCH(
			"/me/resubmit",
			middleware.AuthMiddleware(), accountMiddleware,
			transporterController.Resubmit,
		)

		transporters.POST(
			"",
			middleware.AuthMiddleware(), accountMiddleware,
			transporterController.Create,
		)

		// Administrator approval
		transporters.PATCH(
			"/:id/approve",
			middleware.AuthMiddleware(), accountMiddleware,
			middleware.RoleMiddleware("admin"),
			transporterController.Approve,
		)

		transporters.PATCH(
			"/:id/reject",
			middleware.AuthMiddleware(), accountMiddleware,
			middleware.RoleMiddleware("admin"),
			transporterController.Reject,
		)
	}

	// =====================================
	// 10. PRODUCT IMAGES
	// =====================================

	productImages := api.Group("/product-images")
	{
		productImages.GET("/product/:productID", productImageController.GetByProduct)

		productImages.POST("/upload", middleware.AuthMiddleware(), accountMiddleware, middleware.RoleMiddleware("supplier"), productImageController.Upload)

		productImages.POST("", middleware.AuthMiddleware(), accountMiddleware, middleware.RoleMiddleware("supplier"), productImageController.Create)
		productImages.DELETE("/id/:id", middleware.AuthMiddleware(), accountMiddleware, middleware.RoleMiddleware("supplier"), productImageController.Delete)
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

		// Upload images for authenticated transporters.

		transports.POST(

			"/upload-image",

			middleware.AuthMiddleware(), accountMiddleware,

			middleware.RoleMiddleware("transporter"),

			transportController.UploadImage,
		)

		// Only verified transporters can view their services
		transports.GET(
			"/my-services",
			middleware.AuthMiddleware(), accountMiddleware,
			middleware.RoleMiddleware("transporter"),
			transportController.GetMyServices,
		)

		// Only transporters can create services
		transports.POST(
			"",
			middleware.AuthMiddleware(), accountMiddleware,
			middleware.RoleMiddleware("transporter"),
			transportController.Create,
		)

		// Transporter service listing lifecycle
		transports.PUT("/id/:id", middleware.AuthMiddleware(), accountMiddleware, middleware.RoleMiddleware("transporter"), transportController.Update)
		transports.PATCH("/id/:id/submit", middleware.AuthMiddleware(), accountMiddleware, middleware.RoleMiddleware("transporter"), transportController.Submit)
		transports.PATCH("/id/:id/publish", middleware.AuthMiddleware(), accountMiddleware, middleware.RoleMiddleware("transporter"), transportController.Publish)

		transports.PATCH("/id/:id/availability", middleware.AuthMiddleware(), accountMiddleware, middleware.RoleMiddleware("transporter"), transportController.SetAvailability)

		// Administrator service listing review
		transports.GET("/pending", middleware.AuthMiddleware(), accountMiddleware, middleware.RoleMiddleware("admin"), transportController.GetPending)
		transports.PATCH("/id/:id/review", middleware.AuthMiddleware(), accountMiddleware, middleware.RoleMiddleware("admin"), transportController.Review)
	}

	// =====================================
	// 12. PROFORMA INVOICES - AUTHENTICATED
	// =====================================

	proformas := api.Group("/proformas")
	proformas.Use(middleware.AuthMiddleware(), accountMiddleware)
	{
		proformas.GET("/id/:id", proformaController.GetByID)
		proformas.GET("/id/:id/items", middleware.RoleMiddleware("buyer"), proformaController.GetItems)
		proformas.GET("/buyer/:buyerID", proformaController.GetByBuyer)
		proformas.GET("/supplier/id/:id", middleware.RoleMiddleware("supplier"), proformaController.GetSupplierInvoice)
		proformas.GET("/supplier/id/:id/items", middleware.RoleMiddleware("supplier"), proformaController.GetSupplierInvoiceItems)
		proformas.POST("/supplier/id/:id/send", middleware.RoleMiddleware("supplier"), proformaController.SendInvoice)
	}

	// =====================================
	// 13. ORDERS - AUTHENTICATED
	// =====================================

	// =====================================
	// PAYMENTS
	// =====================================
	api.POST("/payments/webhook", paymentController.Webhook)

	payments := api.Group("/payments")
	payments.Use(middleware.AuthMiddleware(), accountMiddleware, middleware.RoleMiddleware("buyer"))
	{
		payments.POST("/initiate", paymentController.Initiate)
		payments.POST("/test-complete", paymentController.CompleteTest)
	}
	orders := api.Group("/orders")
	orders.Use(middleware.AuthMiddleware(), accountMiddleware)
	{
		orders.POST("", middleware.RoleMiddleware("buyer"), orderController.Create)
		orders.GET("/id/:id", middleware.RoleMiddleware("buyer"), orderController.GetByID)
		orders.GET("/id/:id/messaging-participants", orderController.GetMessagingParticipants)
		orders.GET("/buyer/me", middleware.RoleMiddleware("buyer"), orderController.GetByBuyer)
		orders.GET("/seller/me", middleware.RoleMiddleware("supplier"), orderController.GetBySeller)
		orders.POST("/id/:id/decision", middleware.RoleMiddleware("supplier"), orderController.Decide)
		orders.POST("/id/:id/proforma", middleware.RoleMiddleware("supplier"), proformaController.CreateForAcceptedOrder)
		orders.GET("/transporter/requests", middleware.RoleMiddleware("transporter"), orderController.GetTransportRequests)
		orders.GET("/transporter/accepted", middleware.RoleMiddleware("transporter"), orderController.GetAcceptedTransportOrders)
		orders.PATCH("/id/:id/transport-decision", middleware.RoleMiddleware("transporter"), orderController.DecideTransportRequest)
	}

	// =====================================
	// TRANSPORT INVOICES - VERIFIED TRANSPORTERS
	transportInvoices := api.Group("/transport-invoices")
	transportInvoices.Use(middleware.AuthMiddleware(), accountMiddleware, middleware.RoleMiddleware("transporter"))
	{
		transportInvoices.POST("/orders/:orderId", transportInvoiceController.Create)
		transportInvoices.GET("", transportInvoiceController.GetMine)
		transportInvoices.GET("/id/:id", transportInvoiceController.GetByID)
	}
	// 14. ORDER MILESTONES - AUTHENTICATED
	// =====================================

	milestones := api.Group("/order-milestones")
	milestones.Use(middleware.AuthMiddleware(), accountMiddleware)
	{
		milestones.GET("/order/:orderID", orderMilestoneController.GetByOrder)
		milestones.PUT("/id/:id", orderMilestoneController.Update)
	}

	// =====================================
	// 15. PROOF OF DELIVERY - AUTHENTICATED
	// =====================================

	deliveries := api.Group("/deliveries")
	deliveries.Use(middleware.AuthMiddleware(), accountMiddleware)
	{
		deliveries.POST("/order/:orderID/prepare", orderDeliveryController.Prepare)
		deliveries.GET("/order/:orderID", orderDeliveryController.Get)
		deliveries.POST("/order/:orderID/dispatch", orderDeliveryController.Dispatch)
	}

	proofs := api.Group("/proof-of-delivery")
	proofs.Use(middleware.AuthMiddleware(), accountMiddleware)
	{
		proofs.POST("/order/:orderID", proofController.Create)
		proofs.GET("/order/:orderID", proofController.GetByOrder)
	}

	// =====================================
	// 16. MESSAGING - AUTHENTICATED
	// =====================================

	messages := api.Group("/messages")
	messages.Use(middleware.AuthMiddleware(), accountMiddleware)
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
		advertisements.POST("", middleware.AuthMiddleware(), accountMiddleware, advertisementController.Create)
		advertisements.GET("", middleware.AuthMiddleware(), accountMiddleware, advertisementController.GetAll)
		advertisements.GET("/id/:id", middleware.AuthMiddleware(), accountMiddleware, advertisementController.GetByID)
		advertisements.PUT("/id/:id", middleware.AuthMiddleware(), accountMiddleware, advertisementController.Update)
	}

	// =====================================
	// 18. AUDIT LOGS - AUTHENTICATED
	// =====================================

	// ADMIN DASHBOARD - ADMIN ONLY
	adminDashboard := api.Group("/admin/dashboard")
	adminDashboard.Use(
		middleware.AuthMiddleware(), accountMiddleware,
		middleware.RoleMiddleware("admin"),
	)
	{
		adminDashboard.GET("/overview", adminDashboardController.GetOverview)
		adminDashboard.GET("/activity", adminDashboardController.GetActivity)
		adminDashboard.GET("/escrow", adminDashboardController.GetEscrowQueue)
		adminDashboard.POST("/escrow/:id/authorize-settlement", adminDashboardController.AuthorizeSettlement)
		adminDashboard.GET("/approved-accounts", adminDashboardController.GetApprovedAccounts)
		adminDashboard.GET("/orders/queue", adminDashboardController.GetOrderQueue)
		adminDashboard.POST("/orders/:id/verify", adminDashboardController.VerifyOrder)
		adminDashboard.POST("/orders/:id/forward", adminDashboardController.ForwardOrder)
	}

	// PLATFORM FEE SETTINGS - ADMIN ONLY
	platformFees := api.Group("/platform-fees")
	platformFees.Use(
		middleware.AuthMiddleware(), accountMiddleware,
		middleware.RoleMiddleware("admin"),
	)
	{
		platformFees.GET("", platformFeeController.Get)
		platformFees.PUT("", platformFeeController.Update)
	}

	// AUDIT LOGS - ADMIN ONLY
	auditLogs := api.Group("/audit-logs")
	auditLogs.Use(
		middleware.AuthMiddleware(), accountMiddleware,
		middleware.RoleMiddleware("admin"),
	)
	{
		auditLogs.GET("", auditLogController.GetAll)
		auditLogs.GET("/actor/:actorID", auditLogController.GetByActor)
		auditLogs.GET("/target/:entity/:targetID", auditLogController.GetByTarget)
	}
}
