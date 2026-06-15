import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import postgres from "https://deno.land/x/postgresjs@v3.4.3/mod.js"

const DB_URL = Deno.env.get("SUPABASE_DB_URL")!
const APIFY_TOKEN = Deno.env.get("APIFY_API_TOKEN")!

const sql = postgres(DB_URL, { connection: { application_name: "lookup-item" } })
const APIFY_ACTOR_ID = "brilliant_gum~reseller-market-scraper"

const PLATFORMS = ["depop", "vinted", "mercari"]

function buildCacheResponse(cache: any, item: any) {
  const resp: any = {
    source: "cache", item_id: item.id, brand: item.brand, category: item.category, model: item.model,
    tiers: { quick_sale: cache.quick_sale, fair_value: cache.fair_value, top_price: cache.top_price },
    listing_count: cache.listing_count, sold_count: cache.sold_count, updated_at: cache.updated_at,
  }
  if (cache.per_platform) {
    const pp = typeof cache.per_platform === 'string' ? JSON.parse(cache.per_platform) : cache.per_platform
    resp.per_platform = pp
  }
  return resp
}

serve(async (req) => {
  try {
    const { brand, category, model } = await req.json()
    if (!brand || !model) {
      return new Response(JSON.stringify({ error: "brand and model are required" }), { status: 400 })
    }

    let [item] = await sql`SELECT * FROM public.items WHERE brand = ${brand} AND model = ${model} LIMIT 1`
    if (!item) {
      const [newItem] = await sql`INSERT INTO public.items (brand, category, model) VALUES (${brand}, ${category || null}, ${model}) RETURNING *`
      item = newItem
    }

    await sql`UPDATE public.items SET scan_count = ${(item.scan_count || 0) + 1} WHERE id = ${item.id}`

    const [cache] = await sql`SELECT * FROM public.price_cache WHERE item_id = ${item.id} LIMIT 1`
    if (cache) {
      const age = Date.now() - new Date(cache.updated_at).getTime()
      if (age < 7 * 24 * 60 * 60 * 1000) {
        await sql`INSERT INTO public.scan_history (item_id) VALUES (${item.id})`
        return new Response(JSON.stringify(buildCacheResponse(cache, item)), { headers: { "Content-Type": "application/json" } })
      }
    }

    const [activeJob] = await sql`SELECT * FROM public.scrape_jobs WHERE item_id = ${item.id} AND status = 'running' LIMIT 1`
    if (activeJob) {
      return new Response(JSON.stringify({ source: "pending", item_id: item.id, job_id: activeJob.id }), { headers: { "Content-Type": "application/json" } })
    }

    const apifyRes = await fetch(`https://api.apify.com/v2/acts/${APIFY_ACTOR_ID}/runs`, {
      method: "POST", headers: { "Content-Type": "application/json", "Authorization": `Bearer ${APIFY_TOKEN}` },
      body: JSON.stringify({
        searchQuery: `${brand} ${model}`,
        platforms: PLATFORMS,
        mode: "active",
        maxResultsPerPlatform: 30,
        maxTotalChargeUsd: 2.0,
        useApifyProxy: true,
        proxyCountry: "US",
      }),
    })
    const apifyData = await apifyRes.json()
    const apifyRunId = apifyData?.data?.id
    if (!apifyRunId) {
      return new Response(JSON.stringify({ error: "apify run failed to start", detail: apifyData }), { status: 500 })
    }

    const [job] = await sql`INSERT INTO public.scrape_jobs (item_id, status, apify_run_id) VALUES (${item.id}, 'running', ${apifyRunId}) RETURNING *`
    if (!job) {
      return new Response(JSON.stringify({ error: "failed to create job" }), { status: 500 })
    }

    return new Response(JSON.stringify({ source: "scraping", item_id: item.id, job_id: job.id, platforms: PLATFORMS }), { headers: { "Content-Type": "application/json" } })
  } catch (err) {
    return new Response(JSON.stringify({ error: err instanceof Error ? err.message : String(err) }), { status: 500, headers: { "Content-Type": "application/json" } })
  }
})
