-- ── PLAYER PROFILES (free, universal player registration) ─────────────
-- Phase 1 of the Membership Management System. This is deliberately a different concept
-- from the existing paid `members` table (monthly/quarterly/annual, discount-granting) —
-- that stays untouched. Every player who registers gets these extra fields on their
-- existing `customers` row instead of a brand new parallel table, since `customers` is
-- already the one place a person's identity lives (and is already what `members` and
-- `reservations` link to via customer_id) — this avoids ending up with two different
-- "who is this person" records that can drift out of sync.
ALTER TABLE customers ADD COLUMN nickname TEXT;
ALTER TABLE customers ADD COLUMN nickname_status TEXT NOT NULL DEFAULT 'none'
  CHECK(nickname_status IN ('none','pending','approved','rejected'));
ALTER TABLE customers ADD COLUMN birthday TEXT;
ALTER TABLE customers ADD COLUMN emergency_contact_name TEXT;
ALTER TABLE customers ADD COLUMN emergency_contact_number TEXT;
ALTER TABLE customers ADD COLUMN profile_picture TEXT; -- base64 data URL, same pattern as attendance clock-in photos
ALTER TABLE customers ADD COLUMN player_code TEXT;
ALTER TABLE customers ADD COLUMN status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','inactive'));
ALTER TABLE customers ADD COLUMN date_registered TEXT;

-- Backfill player_code + date_registered for every customer that already exists (paid
-- members included — they're players too), using the same rowid-ordered sequential-code
-- style as generateMemberCode(), just with a distinct "-P-" infix so the two code families
-- are never visually confused with each other.
UPDATE customers
SET player_code = '316-P-' || printf('%06d', (
      SELECT COUNT(*) FROM customers c2
      WHERE c2.branch_id = customers.branch_id AND c2.rowid <= customers.rowid
    )),
    date_registered = COALESCE(date_registered, created_at);

-- A nickname only has to be unique once it's actually approved and shown publicly —
-- two pending requests are allowed to collide (resolved by whoever approves first), so the
-- uniqueness constraint is scoped to nickname_status = 'approved'. Case-insensitive so
-- "Ace" and "ace" can't both go public.
CREATE UNIQUE INDEX IF NOT EXISTS idx_customers_nickname_approved
  ON customers(nickname COLLATE NOCASE) WHERE nickname_status = 'approved';

-- Lets Open Play check-in optionally link a registration to a real player profile instead
-- of (or alongside) the free-text player_name it already collects — nullable, so every
-- existing walk-in-by-name flow keeps working exactly as before for anyone not yet
-- registered as a player.
ALTER TABLE open_play_registrations ADD COLUMN customer_id TEXT REFERENCES customers(id);
