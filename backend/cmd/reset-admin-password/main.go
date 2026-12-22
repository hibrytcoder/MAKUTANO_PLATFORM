package main

import (
	"errors"
	"fmt"
	"log"
	"os"

	"makutano-sys/config"
	"makutano-sys/models"

	"github.com/joho/godotenv"
	"golang.org/x/crypto/bcrypt"
	"golang.org/x/term"
	"gorm.io/gorm"
)

const adminEmail = "admin@Makutanoni.co.tz"

func main() {
	_ = godotenv.Load()

	if os.Getenv("DATABASE_URL") == "" {
		log.Fatal("DATABASE_URL is not configured.")
	}

	config.ConnectDatabase()

	sqlDB, err := config.DB.DB()
	if err != nil {
		log.Fatal("Could not access database: ", err)
	}
	defer sqlDB.Close()

	var user models.User

	err = config.DB.
		Where("LOWER(email) = ? AND role = ?", adminEmail, "admin").
		First(&user).Error

	if errors.Is(err, gorm.ErrRecordNotFound) {
		log.Fatal("The specified administrator account was not found.")
	}
	if err != nil {
		log.Fatal("Could not find administrator: ", err)
	}

	fmt.Println("\n=== Makutanoni Administrator Password Reset ===")
	fmt.Println("Account:", adminEmail)

	fmt.Print("Enter new password (minimum 12 characters): ")
	password, err := term.ReadPassword(int(os.Stdin.Fd()))
	fmt.Println()
	if err != nil {
		log.Fatal("Could not read password securely.")
	}

	fmt.Print("Confirm new password: ")
	confirmation, err := term.ReadPassword(int(os.Stdin.Fd()))
	fmt.Println()
	if err != nil {
		log.Fatal("Could not read confirmation securely.")
	}

	if len(password) < 12 || len(password) > 72 {
		log.Fatal("Password must contain between 12 and 72 bytes.")
	}

	if string(password) != string(confirmation) {
		log.Fatal("Passwords do not match.")
	}

	hash, err := bcrypt.GenerateFromPassword(password, bcrypt.DefaultCost)
	if err != nil {
		log.Fatal("Password hashing failed: ", err)
	}

	result := config.DB.Model(&user).Update("password_hash", string(hash))
	if result.Error != nil {
		log.Fatal("Password update failed: ", result.Error)
	}

	if result.RowsAffected != 1 {
		log.Fatal("Expected exactly one administrator account to be updated.")
	}

	fmt.Println("\nAdministrator password reset successfully.")
	fmt.Println("The account email and role remain unchanged.")
}
