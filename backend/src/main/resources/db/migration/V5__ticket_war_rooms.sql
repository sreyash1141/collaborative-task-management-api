ALTER TABLE task ADD COLUMN war_room_id UUID UNIQUE;
ALTER TABLE task ADD COLUMN war_room_opened_at TIMESTAMPTZ;

UPDATE task
SET war_room_id = gen_random_uuid(), war_room_opened_at = CURRENT_TIMESTAMP
WHERE priority = 'HIGH' AND status <> 'DONE';

ALTER TABLE task ADD CONSTRAINT chk_war_room_metadata
CHECK ((war_room_id IS NULL AND war_room_opened_at IS NULL)
    OR (war_room_id IS NOT NULL AND war_room_opened_at IS NOT NULL));
