import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import postgres from "https://deno.land/x/postgresjs@v3.4.3/mod.js"

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { connection: { application_name: "setup" } })

serve(async () => {
  try {
    await sql.begin((sql) => [
      sql`CREATE TABLE IF NOT EXISTS items (id BIGSERIAL PRIMARY KEY, brand TEXT NOT NULL, category TEXT, model TEXT NOT NULL, scan_count INTEGER DEFAULT 0, created_at TIMESTAMPTZ DEFAULT NOW())`,
      sql`CREATE TABLE IF NOT EXISTS listings (id BIGSERIAL PRIMARY KEY, item_id BIGINT NOT NULL REFERENCES items(id), platform TEXT NOT NULL, title TEXT, price NUMERIC, size TEXT, color TEXT, image_url TEXT, url TEXT, seller TEXT, raw_data JSONB, scraped_at TIMESTAMPTZ DEFAULT NOW())`,
      sql`CREATE TABLE IF NOT EXISTS price_cache (item_id BIGINT PRIMARY KEY REFERENCES items(id), quick_sale NUMERIC, fair_value NUMERIC, top_price NUMERIC, listing_count INTEGER, sold_count INTEGER DEFAULT 0, per_platform JSONB, updated_at TIMESTAMPTZ DEFAULT NOW())`,
      sql`ALTER TABLE public.price_cache ADD COLUMN IF NOT EXISTS sold_count INTEGER DEFAULT 0`,
      sql`ALTER TABLE public.price_cache ADD COLUMN IF NOT EXISTS per_platform JSONB`,
      sql`CREATE TABLE IF NOT EXISTS scrape_jobs (id BIGSERIAL PRIMARY KEY, item_id BIGINT NOT NULL REFERENCES items(id), status TEXT NOT NULL CHECK (status IN ('pending', 'running', 'completed', 'failed')), apify_run_id TEXT, created_at TIMESTAMPTZ DEFAULT NOW(), completed_at TIMESTAMPTZ)`,
      sql`ALTER TABLE public.scrape_jobs ADD COLUMN IF NOT EXISTS apify_run_id TEXT`,
      sql`ALTER TABLE public.price_cache ADD COLUMN IF NOT EXISTS sold_count INTEGER DEFAULT 0`,
      sql`ALTER TABLE public.price_cache ADD COLUMN IF NOT EXISTS per_platform JSONB`,
      sql`CREATE TABLE IF NOT EXISTS scan_history (id BIGSERIAL PRIMARY KEY, user_id TEXT, item_id BIGINT NOT NULL REFERENCES items(id), created_at TIMESTAMPTZ DEFAULT NOW())`,
    ])
    const tables = await sql`SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name`
    return new Response(JSON.stringify({ success: true, tables }))
  } catch (err) {
    return new Response(JSON.stringify({ error: err instanceof Error ? err.message : String(err) }), { status: 500 })
  }
})
