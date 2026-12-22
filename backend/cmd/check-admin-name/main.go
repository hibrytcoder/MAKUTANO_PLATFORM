package main

import (
    "fmt"
    "log"

    "github.com/joho/godotenv"
    "makutano-sys/config"
)

func main() {
    _ = godotenv.Load()
    config.ConnectDatabase()

    tx := config.DB.Begin()
    if tx.Error != nil {
        log.Fatal(tx.Error)
    }

    result := tx.Exec(`
        UPDATE users
        SET full_name = ?
        WHERE role = 'admin'
          AND full_name = ?
    `, "Bryson", "Your Preferred Name")

    if result.Error != nil {
        tx.Rollback()
        log.Fatal(result.Error)
    }

    if result.RowsAffected != 1 {
        tx.Rollback()
        log.Fatalf("Expected exactly 1 admin record, found %d. No changes saved.", result.RowsAffected)
    }

    if err := tx.Commit().Error; err != nil {
        log.Fatal(err)
    }

    fmt.Println("Administrator name successfully updated to Bryson.")
}