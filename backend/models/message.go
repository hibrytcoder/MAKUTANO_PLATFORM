package models

import (
    "time"

    "github.com/google/uuid"
)

type MessageThread struct {
    ID          uuid.UUID  `gorm:"type:uuid;primaryKey;default:gen_random_uuid()" json:"id"`
    BuyerID     uuid.UUID  `gorm:"type:uuid;not null" json:"buyer_id"`
    SellerID    uuid.UUID  `gorm:"type:uuid;not null" json:"seller_id"`
    ProductID   *uuid.UUID `gorm:"type:uuid" json:"product_id"`
    OrderID     *uuid.UUID `gorm:"type:uuid" json:"order_id"`
    ChannelType string     `gorm:"type:account_scope;not null" json:"channel_type"`
    CreatedAt   time.Time  `json:"created_at"`
}

type MessageThreadParticipant struct {
    ID       uuid.UUID `gorm:"type:uuid;primaryKey;default:gen_random_uuid()" json:"id"`
    ThreadID uuid.UUID `gorm:"type:uuid;not null" json:"thread_id"`
    UserID   uuid.UUID `gorm:"type:uuid;not null" json:"user_id"`
    JoinedAt time.Time `json:"joined_at"`
}

type Message struct {
    ID         uuid.UUID `gorm:"type:uuid;primaryKey;default:gen_random_uuid()" json:"id"`
    ThreadID   uuid.UUID `gorm:"type:uuid;not null" json:"thread_id"`
    SenderID   uuid.UUID `gorm:"type:uuid;not null" json:"sender_id"`
    ReceiverID uuid.UUID `gorm:"type:uuid;not null" json:"receiver_id"`
    Body       string    `gorm:"not null" json:"body"`
    IsRead     bool      `gorm:"not null;default:false" json:"is_read"`
    SentAt     time.Time `json:"sent_at"`
}

type CreateConversationRequest struct {
    ParticipantID uuid.UUID `json:"participant_id" binding:"required"`
}

type MessageParticipantUser struct {
    ID       uuid.UUID `json:"id"`
    FullName string    `json:"full_name"`
    Role     string    `json:"role"`
}

type ConversationSummary struct {
    ID              uuid.UUID             `json:"id"`
    OtherParticipant MessageParticipantUser `json:"other_participant"`
    LastMessage     *Message              `json:"last_message"`
    UnreadCount     int64                 `json:"unread_count"`
    CreatedAt       time.Time             `json:"created_at"`
}
