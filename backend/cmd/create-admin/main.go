package main

import (
	"errors"
	"fmt"
	"log"
	"net/mail"
	"os"
	"strings"

	"makutano-sys/config"
	"makutano-sys/models"

	"github.com/joho/godotenv"
	"golang.org/x/crypto/bcrypt"
	"golang.org/x/term"
	"gorm.io/gorm"
)

func readLine(prompt string) (string, error) {
	fmt.Print(prompt)

	var value strings.Builder
	var one [1]byte

	for {
		n, err := os.Stdin.Read(one[:])

		if n == 1 {
			if one[0] == '\n' {
				break
			}
			if one[0] != '\r' {
				value.WriteByte(one[0])
			}
		}

		if err != nil {
			if errors.Is(err, os.ErrClosed) {
				return "", err
			}
			return "", err
		}
	}

	return strings.TrimSpace(value.String()), nil
}

func readPassword(prompt string) (string, error) {
	fmt.Print(prompt)
	password, err := term.ReadPassword(int(os.Stdin.Fd()))
	fmt.Println()
	return string(password), err
}

func createAdmin(db *gorm.DB, fullName, email, phone, password string) error {
	hash, err := bcrypt.GenerateFromPassword(
		[]byte(password),
		bcrypt.DefaultCost,
	)
	if err != nil {
		return fmt.Errorf("password hashing failed: %w", err)
	}

	return db.Transaction(func(tx *gorm.DB) error {
		// Prevent two simultaneous bootstrap commands from creating
		// the first administrator at the same time.
		if err := tx.Exec(
			"SELECT pg_advisory_xact_lock(hashtext('makutano-sys-admin-bootstrap')::bigint)",
		).Error; err != nil {
			return fmt.Errorf("could not acquire bootstrap lock: %w", err)
		}

		var adminCount int64
		if err := tx.Model(&models.User{}).
			Where("role = ?", "admin").
			Count(&adminCount).Error; err != nil {
			return fmt.Errorf("could not check existing administrators: %w", err)
		}

		if adminCount > 0 {
			return errors.New(
				"an administrator already exists; first-admin bootstrap is disabled",
			)
		}

		var duplicateCount int64
		if err := tx.Model(&models.User{}).
			Where("LOWER(email) = ? OR phone = ?", email, phone).
			Count(&duplicateCount).Error; err != nil {
			return fmt.Errorf("could not check existing accounts: %w", err)
		}

		if duplicateCount > 0 {
			return errors.New("that email address or phone number is already registered")
		}

		user := models.User{
			FullName:     fullName,
			Email:        &email,
			Phone:        phone,
			PasswordHash: string(hash),
			Role:         "admin",
		}

		if err := tx.Create(&user).Error; err != nil {
			return fmt.Errorf("administrator account creation failed: %w", err)
		}

		return nil
	})
}

func main() {
	_ = godotenv.Load()

	if os.Getenv("DATABASE_URL") == "" {
		log.Fatal("DATABASE_URL is missing. Check the backend .env file.")
	}

	fmt.Println("\n=== Makutanoni First Administrator Setup ===")

	fullName, err := readLine("Administrator full name: ")
	if err != nil || fullName == "" {
		log.Fatal("A valid full name is required.")
	}

	email, err := readLine("Administrator email: ")
	if err != nil {
		log.Fatal(err)
	}
	email = strings.ToLower(email)

	parsedEmail, err := mail.ParseAddress(email)
	if err != nil || parsedEmail.Address != email {
		log.Fatal("Enter a valid email address.")
	}

	phone, err := readLine("Administrator phone number: ")
	if err != nil || len(phone) < 7 {
		log.Fatal("Enter a valid phone number.")
	}

	password, err := readPassword("Create password (minimum 12 characters): ")
	if err != nil {
		log.Fatal("Could not securely read the password: ", err)
	}

	if len(password) < 12 {
		log.Fatal("Password must contain at least 12 characters.")
	}

	confirmation, err := readPassword("Confirm password: ")
	if err != nil {
		log.Fatal("Could not securely read password confirmation: ", err)
	}

	if password != confirmation {
		log.Fatal("Passwords do not match.")
	}

	_ = confirmation

	config.ConnectDatabase()

	sqlDB, err := config.DB.DB()
	if err != nil {
		log.Fatal("Could not access database connection: ", err)
	}
	defer sqlDB.Close()

	if err := createAdmin(config.DB, fullName, email, phone, password); err != nil {
		log.Fatal(err)
	}

	fmt.Println("\nAdministrator account created successfully.")
	fmt.Println("Role: admin")
	fmt.Println("You can now log in through the Makutanoni homepage.")
	fmt.Println("Your password was stored as a bcrypt hash.")
}
