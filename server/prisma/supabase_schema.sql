-- Supabase (PostgreSQL) Schema for Super Admin & Instagram Analytics Dashboard
-- Run this in Supabase SQL Editor if migrating from local SQLite to Supabase.

CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY,
  platform TEXT NOT NULL,
  external_id TEXT NOT NULL,
  name TEXT NOT NULL,
  handle TEXT,
  avatar_url TEXT,
  status TEXT NOT NULL DEFAULT 'NOT_CONNECTED',
  last_error TEXT,
  last_error_code TEXT,
  last_error_message TEXT,
  last_error_at TIMESTAMPTZ,
  last_synced_at TIMESTAMPTZ,
  total_posts INTEGER NOT NULL DEFAULT 0,
  subscribers_or_followers INTEGER NOT NULL DEFAULT 0,
  total_views_or_reach BIGINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(platform, external_id)
);

CREATE TABLE IF NOT EXISTS daily_snapshots (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  subscribers_or_followers INTEGER NOT NULL DEFAULT 0,
  total_views_or_reach BIGINT NOT NULL DEFAULT 0,
  total_posts INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(account_id, date)
);

CREATE TABLE IF NOT EXISTS items (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  external_id TEXT NOT NULL,
  title TEXT NOT NULL,
  thumbnail_url TEXT,
  permalink TEXT,
  media_type TEXT,
  published_at TIMESTAMPTZ NOT NULL,
  views BIGINT NOT NULL DEFAULT 0,
  likes INTEGER NOT NULL DEFAULT 0,
  comments INTEGER NOT NULL DEFAULT 0,
  watch_time_minutes INTEGER NOT NULL DEFAULT 0,
  shares INTEGER,
  saves INTEGER,
  reach BIGINT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(account_id, external_id)
);

CREATE INDEX IF NOT EXISTS idx_items_account_published ON items(account_id, published_at DESC);

CREATE TABLE IF NOT EXISTS item_daily_stats (
  id TEXT PRIMARY KEY,
  item_id TEXT NOT NULL REFERENCES items(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  views BIGINT NOT NULL DEFAULT 0,
  likes INTEGER NOT NULL DEFAULT 0,
  watch_time_minutes INTEGER NOT NULL DEFAULT 0,
  reach BIGINT,
  UNIQUE(item_id, date)
);

CREATE TABLE IF NOT EXISTS collection_logs (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  items_synced INTEGER NOT NULL DEFAULT 0,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable Row Level Security (RLS) for Supabase security
ALTER TABLE accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE items ENABLE ROW LEVEL SECURITY;
ALTER TABLE item_daily_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE collection_logs ENABLE ROW LEVEL SECURITY;
