-- Items table: stores unique brand + model combinations
CREATE TABLE IF NOT EXISTS items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  brand TEXT NOT NULL,
  category TEXT,
  model TEXT NOT NULL,
  scan_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_items_brand_model ON items(brand, model);

-- Listings table: individual sold/active listings from scrapers
CREATE TABLE IF NOT EXISTS listings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id UUID NOT NULL REFERENCES items(id) ON DELETE CASCADE,
  platform TEXT NOT NULL,
  title TEXT,
  price DECIMAL,
  size TEXT,
  color TEXT,
  image_url TEXT,
  url TEXT,
  seller TEXT,
  raw_data JSONB,
  scraped_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_listings_item_id ON listings(item_id);

-- Price cache: pre-computed percentile pricing tiers per item
CREATE TABLE IF NOT EXISTS price_cache (
  item_id UUID PRIMARY KEY REFERENCES items(id) ON DELETE CASCADE,
  quick_sale DECIMAL,
  fair_value DECIMAL,
  top_price DECIMAL,
  listing_count INTEGER DEFAULT 0,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Scrape jobs: dedup queue for async scraping
CREATE TABLE IF NOT EXISTS scrape_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id UUID NOT NULL REFERENCES items(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'completed', 'failed')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_scrape_jobs_item_status ON scrape_jobs(item_id, status);

-- Scan history: user's past scans (user_id nullable for anonymous scans)
CREATE TABLE IF NOT EXISTS scan_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID,
  item_id UUID NOT NULL REFERENCES items(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_scan_history_user ON scan_history(user_id);
