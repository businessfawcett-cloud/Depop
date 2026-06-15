import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import postgres from "https://deno.land/x/postgresjs@v3.4.3/mod.js"

const DB_URL = Deno.env.get("SUPABASE_DB_URL")!
const APIFY_TOKEN = Deno.env.get("APIFY_API_TOKEN")!
const APIFY_ACTOR_ID = "brilliant_gum~reseller-market-scraper"
const sql = postgres(DB_URL, { connection: { application_name: "job-status" } })

function percentile(sorted: number[], p: number) {
  const idx = Math.floor(sorted.length * p)
  return sorted[Math.min(idx, sorted.length - 1)]
}

function computePlatformBreakdown(listings: any[]) {
  const byPlatform: Record<string, number[]> = {}
  const soldByPlatform: Record<string, number[]> = {}

  for (const l of listings) {
    const plat = (l.platform || "depop").toLowerCase()
    const isSold = l.isSold === true || l.soldPrice != null
    const price = Number(isSold ? l.soldPrice : l.price)
    if (isNaN(price)) continue

    if (!byPlatform[plat]) byPlatform[plat] = []
    byPlatform[plat].push(price)
    if (isSold) {
      if (!soldByPlatform[plat]) soldByPlatform[plat] = []
      soldByPlatform[plat].push(price)
    }
  }

  const perPlatform: Record<string, any> = {}
  let soldCount = 0
  const allSold: number[] = []

  for (const [plat, prices] of Object.entries(byPlatform)) {
    const sorted = prices.sort((a, b) => a - b)
    const n = sorted.length
    perPlatform[plat] = {
      count: n, p25: percentile(sorted, 0.25), p50: percentile(sorted, 0.5), p75: percentile(sorted, 0.75),
    }
  }
  for (const [plat, prices] of Object.entries(soldByPlatform)) {
    const sorted = prices.sort((a, b) => a - b)
    const n = sorted.length
    soldCount += n
    allSold.push(...sorted)
    perPlatform[`${plat}_sold`] = {
      count: n, p25: percentile(sorted, 0.25), p50: percentile(sorted, 0.5), p75: percentile(sorted, 0.75),
    }
  }

  return { perPlatform, soldCount, allSold: allSold.sort((a, b) => a - b) }
}

function buildResponse(cacheInfo: any, itemInfo: any) {
  const resp: any = {
    status: "completed", item_id: itemInfo?.id, brand: itemInfo?.brand,
    category: itemInfo?.category, model: itemInfo?.model,
    tiers: {
      quick_sale: cacheInfo.quick_sale,
      fair_value: cacheInfo.fair_value,
      top_price: cacheInfo.top_price,
    },
    listing_count: cacheInfo.listing_count,
    sold_count: cacheInfo.sold_count,
    updated_at: cacheInfo.updated_at,
  }
  if (cacheInfo.per_platform) {
    const pp = typeof cacheInfo.per_platform === 'string' ? JSON.parse(cacheInfo.per_platform) : cacheInfo.per_platform
    resp.per_platform = pp
  }
  return resp
}

async function processApifyResults(jobId: number, itemId: number, runId: string) {
  const datasetRes = await fetch(`https://api.apify.com/v2/acts/${APIFY_ACTOR_ID}/runs/${runId}/dataset?format=json`, { headers: { "Authorization": `Bearer ${APIFY_TOKEN}` } })
  if (!datasetRes.ok) return
  const listings = await datasetRes.json()
  if (!Array.isArray(listings) || listings.length === 0) return

  const rows = listings.filter((l: any) => (l.soldPrice || l.price) && !isNaN(Number(l.soldPrice || l.price)))
  if (rows.length === 0) return

  for (const l of rows) {
    await sql`INSERT INTO public.listings (item_id, platform, title, price, size, image_url, url, seller, raw_data) VALUES (${itemId}, ${l.platform || "depop"}, ${l.title || null}, ${Number(l.soldPrice || l.price)}, ${l.size || null}, ${l.image || null}, ${l.url || null}, ${l.seller || null}, ${sql.json(l)})`.catch(() => {})
  }

  const allPrices = rows.map((l: any) => Number(l.soldPrice || l.price)).sort((a: number, b: number) => a - b)
  const n = allPrices.length
  const p25 = percentile(allPrices, 0.25)
  const p50 = percentile(allPrices, 0.5)
  const p75 = percentile(allPrices, 0.75)

  const { perPlatform, soldCount } = computePlatformBreakdown(rows)

  await sql`INSERT INTO public.price_cache (item_id, quick_sale, fair_value, top_price, listing_count, sold_count, per_platform, updated_at) VALUES (${itemId}, ${p25}, ${p50}, ${p75}, ${n}, ${soldCount}, ${sql.json(perPlatform)}, NOW()) ON CONFLICT (item_id) DO UPDATE SET quick_sale = ${p25}, fair_value = ${p50}, top_price = ${p75}, listing_count = ${n}, sold_count = ${soldCount}, per_platform = ${sql.json(perPlatform)}, updated_at = NOW()`
  await sql`UPDATE public.scrape_jobs SET status = 'completed', completed_at = NOW() WHERE id = ${jobId}`
}

serve(async (req) => {
  const url = new URL(req.url)
  const jobId = url.searchParams.get("id")
  if (!jobId) return new Response(JSON.stringify({ error: "job id is required" }), { status: 400 })

  const [job] = await sql`
    SELECT sj.*, row_to_json(i.*) as items, row_to_json(pc.*) as price_cache
    FROM public.scrape_jobs sj
    LEFT JOIN public.items i ON i.id = sj.item_id
    LEFT JOIN public.price_cache pc ON pc.item_id = sj.item_id
    WHERE sj.id = ${jobId} LIMIT 1
  `
  if (!job) return new Response(JSON.stringify({ error: "job not found" }), { status: 404 })

  const itemInfo = typeof job.items === 'string' ? JSON.parse(job.items) : job.items
  const cacheInfo = typeof job.price_cache === 'string' ? JSON.parse(job.price_cache) : job.price_cache

  if (job.status === "completed" && cacheInfo) {
    return new Response(JSON.stringify(buildResponse(cacheInfo, itemInfo)), { headers: { "Content-Type": "application/json" } })
  }

  if (job.status === "running" && job.apify_run_id) {
    const statusRes = await fetch(`https://api.apify.com/v2/acts/${APIFY_ACTOR_ID}/runs/${job.apify_run_id}`, { headers: { "Authorization": `Bearer ${APIFY_TOKEN}` } })
    if (statusRes.ok) {
      const statusData = await statusRes.json()
      const runStatus = statusData?.data?.status

      if (runStatus === "SUCCEEDED") {
        await processApifyResults(Number(job.id), Number(job.item_id), job.apify_run_id)
        const [updated] = await sql`
          SELECT sj.*, row_to_json(i.*) as items, row_to_json(pc.*) as price_cache
          FROM public.scrape_jobs sj
          LEFT JOIN public.items i ON i.id = sj.item_id
          LEFT JOIN public.price_cache pc ON pc.item_id = sj.item_id
          WHERE sj.id = ${jobId} LIMIT 1
        `
        const c = typeof updated.price_cache === 'string' ? JSON.parse(updated.price_cache) : updated.price_cache
        const it = typeof updated.items === 'string' ? JSON.parse(updated.items) : updated.items
        return new Response(JSON.stringify(buildResponse(c, it)), { headers: { "Content-Type": "application/json" } })
      }

      if (["FAILED", "ABORTED", "TIMED-OUT"].includes(runStatus)) {
        await sql`UPDATE public.scrape_jobs SET status = 'failed', completed_at = NOW() WHERE id = ${job.id}`
        return new Response(JSON.stringify({ status: "failed", job_id: job.id }), { headers: { "Content-Type": "application/json" } })
      }

      return new Response(JSON.stringify({ status: "running", job_id: job.id, apify_status: runStatus }), { headers: { "Content-Type": "application/json" } })
    }
  }

  return new Response(JSON.stringify({ status: job.status, job_id: job.id }), { headers: { "Content-Type": "application/json" } })
})
