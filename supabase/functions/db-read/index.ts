import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import postgres from "https://deno.land/x/postgresjs@v3.4.3/mod.js"

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { connection: { application_name: "db-read" } })

serve(async () => {
  try {
    const jobs = await sql`SELECT * FROM public.scrape_jobs ORDER BY id`
    const items = await sql`SELECT * FROM public.items ORDER BY id`
    const listings = await sql`SELECT id, item_id, platform, price, title FROM public.listings ORDER BY id`
    const cache = await sql`SELECT * FROM public.price_cache ORDER BY item_id`
    return new Response(JSON.stringify({ jobs, items, listings, cache }))
  } catch (err) {
    return new Response(JSON.stringify({ error: err instanceof Error ? err.message : String(err) }), { status: 500 })
  }
})
