CREATE TABLE message_thread_participants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    thread_id UUID NOT NULL REFERENCES message_threads(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(thread_id, user_id)
);

-- Preserve access to every existing buyer-supplier conversation.
INSERT INTO message_thread_participants (thread_id, user_id)
SELECT id, buyer_id FROM message_threads
UNION
SELECT id, seller_id FROM message_threads;

CREATE INDEX idx_message_participants_user
    ON message_thread_participants(user_id, thread_id);

CREATE INDEX idx_messages_receiver_unread
    ON messages(receiver_id, thread_id)
    WHERE is_read = false;
