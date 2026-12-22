package config

import (
	"log"
	"os"

	"gorm.io/driver/postgres"
	"gorm.io/gorm"
)

var DB *gorm.DB

func ConnectDatabase() {
	dsn := os.Getenv("DATABASE_URL")

	if dsn == "" {
		log.Fatal("DATABASE_URL is not configured")
	}

	db, err := gorm.Open(postgres.Open(dsn), &gorm.Config{})
	if err != nil {
		log.Fatal("Failed to connect to PostgreSQL: ", err)
	}

	sqlDB, err := db.DB()
	if err != nil {
		log.Fatal("Failed to access database connection: ", err)
	}

	if err := sqlDB.Ping(); err != nil {
		log.Fatal("PostgreSQL is not responding: ", err)
	}

	

	DB = db

		var dbName, dbUser string

		if err := db.Raw(`
			SELECT current_database(), current_user
		`).Row().Scan(&dbName, &dbUser); err != nil {
			log.Fatal("Failed to identify connected database: ", err)
		}

		log.Println("Successfully connected to PostgreSQL!")
		log.Println("Connected database:", dbName)
		log.Println("Connected database user:", dbUser)
}
