package database

import (
	"fmt"
	"log"
	"os"

	"github.com/golang-migrate/migrate/v4"
	_ "github.com/golang-migrate/migrate/v4/database/postgres"
	_ "github.com/golang-migrate/migrate/v4/source/file"
)

func RunMigrations(action string) {

	dsn := os.Getenv("DATABASE_URL")

	if dsn == "" {
		log.Fatal("DATABASE_URL is not configured")
	}

	m, err := migrate.New(
		"file://migrations",
		dsn,
	)

	if err != nil {
		log.Fatal("Migration initialization failed:", err)
	}

	defer m.Close()

	switch action {

	case "up":

		err = m.Up()

		if err == migrate.ErrNoChange {
			fmt.Println("Database is already up to date.")
			return
		}

		if err != nil {
			log.Fatal("Migration failed:", err)
		}

		fmt.Println("All pending migrations applied successfully!")

	case "down":

		err = m.Steps(-1)

		if err == migrate.ErrNoChange {
			fmt.Println("No migrations available to roll back.")
			return
		}

		if err != nil {
			log.Fatal("Rollback failed:", err)
		}

		fmt.Println("Latest migration rolled back successfully!")

	case "force15":

		err = m.Force(15)

		if err != nil {
			log.Fatal("Migration recovery failed:", err)
		}

		fmt.Println("Migration state restored to version 15.")

	case "force22":
		err = m.Force(22)
		if err != nil {
			log.Fatal("Migration recovery failed:", err)
		}
		fmt.Println("Migration state restored to version 22.")

	case "version":

		version, dirty, err := m.Version()

		if err != nil {
			log.Fatal("Unable to retrieve migration version:", err)
		}

		fmt.Println("Migration version:", version)
		fmt.Println("Dirty state:", dirty)

	default:

		fmt.Println("Unknown migration command.")
		fmt.Println("Available commands: up, down, version")
	}
}
