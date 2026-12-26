-- Imported subscriptions are unconfirmed until the same authenticated owner proves endpoint and keys.
ALTER TABLE push_devices ADD COLUMN migration_confirmed INTEGER NOT NULL DEFAULT 0 CHECK(migration_confirmed IN (0,1));
