import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import postgres from "https://deno.land/x/postgresjs@v3.4.3/mod.js"

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { connection: { application_name: "manage" } })

serve(async (req) => {
  const url = new URL(req.url)
  const action = url.searchParams.get("action")

  try {
    if (action === "reset-job") {
      await sql`UPDATE public.scrape_jobs SET status = 'failed', completed_at = NOW() WHERE status = 'running' AND completed_at IS NULL`
      return new Response(JSON.stringify({ success: true, message: "stuck jobs reset" }))
    }
    if (action === "clean-all") {
      await sql`DELETE FROM public.scan_history`
      await sql`DELETE FROM public.price_cache`
      await sql`DELETE FROM public.listings`
      await sql`DELETE FROM public.scrape_jobs`
      await sql`DELETE FROM public.items`
      return new Response(JSON.stringify({ success: true, message: "all data cleaned" }))
    }
    if (action === "migrate") {
      await sql`ALTER TABLE public.price_cache ADD COLUMN IF NOT EXISTS sold_count INTEGER DEFAULT 0`
      await sql`ALTER TABLE public.price_cache ADD COLUMN IF NOT EXISTS per_platform JSONB`
      return new Response(JSON.stringify({ success: true, message: "columns added" }))
    }
    if (action === "seed") {
      const items: Array<{ brand: string; category: string; model: string }> = [
        { brand: "Carhartt", category: "Jackets", model: "Detroit Jacket" },
        { brand: "Levi's", category: "Jeans", model: "501 Original" },
        { brand: "Nike", category: "Sneakers", model: "Air Force 1" },
        { brand: "Patagonia", category: "Fleece", model: "Better Sweater" },
      ]
      const mockListings: Record<string, Array<{ platform: string; price: number; title: string }>> = {
        "Carhartt Detroit Jacket": [
          { platform: "depop", price: 50, title: "90s Carhartt Jacket Black" },
          { platform: "depop", price: 85, title: "Carhartt Detroit Jacket Brown" },
          { platform: "depop", price: 90, title: "Carhartt C61 Jacket Size XL" },
          { platform: "depop", price: 100, title: "Carhartt J141 Black Hooded" },
          { platform: "depop", price: 75, title: "Vintage Carhartt Arctic Lined" },
          { platform: "depop", price: 99, title: "Carhartt Brown Jacket" },
          { platform: "depop", price: 165, title: "Vintage Carhartt Detroit Jacket" },
          { platform: "depop", price: 80, title: "Blanket Lined Carhartt Detroit" },
          { platform: "depop", price: 180, title: "Vintage Tan Carhartt Detroit" },
          { platform: "depop", price: 70, title: "Grey Carhartt Detroit Jacket" },
          { platform: "vinted", price: 65, title: "Carhartt Detroit Work Jacket" },
          { platform: "vinted", price: 95, title: "Vintage Carhartt Detroit Jacket" },
          { platform: "mercari", price: 120, title: "Carhartt Detroit Jacket Blue" },
          { platform: "mercari", price: 110, title: "Carhartt J97 Detroit Jacket" },
        ],
        "Levi's 501 Original": [
          { platform: "depop", price: 35, title: "Levi's 501 Jeans Vintage" },
          { platform: "depop", price: 45, title: "Levi's 501 Original Jean" },
          { platform: "depop", price: 50, title: "Vintage Levi's 501 Button Fly" },
          { platform: "depop", price: 40, title: "Levi's 501 High Rise" },
          { platform: "depop", price: 55, title: "Levi's 501 XX Selvedge" },
          { platform: "depop", price: 65, title: "Levi's 501 Original Shrink" },
          { platform: "depop", price: 30, title: "Levi's 501 Mid Thigh" },
          { platform: "vinted", price: 38, title: "Levi's 501 Original Jeans" },
          { platform: "vinted", price: 48, title: "Levi's 501 Vintage Blue" },
          { platform: "vinted", price: 42, title: "Levi's 501 Straight Leg" },
          { platform: "mercari", price: 50, title: "Levi's 501 Original Fit" },
          { platform: "mercari", price: 35, title: "Levi's 501 Button Fly" },
        ],
        "Nike Air Force 1": [
          { platform: "depop", price: 70, title: "Nike Air Force 1 White" },
          { platform: "depop", price: 85, title: "Nike AF1 Triple White" },
          { platform: "depop", price: 95, title: "Nike Air Force 1 07" },
          { platform: "depop", price: 65, title: "Nike Air Force 1 Low" },
          { platform: "depop", price: 110, title: "Nike AF1 Skeleton" },
          { platform: "depop", price: 80, title: "Nike Air Force 1 Wheat" },
          { platform: "depop", price: 75, title: "Nike AF1 All White" },
          { platform: "vinted", price: 60, title: "Nike Air Force 1 White" },
          { platform: "vinted", price: 78, title: "Nike AF1 Low White" },
          { platform: "mercari", price: 90, title: "Nike Air Force 1 07 White" },
          { platform: "mercari", price: 55, title: "Nike AF1 Used Good Cond" },
          { platform: "poshmark", price: 85, title: "Nike Air Force 1 Low" },
        ],
        "Patagonia Better Sweater": [
          { platform: "depop", price: 60, title: "Patagonia Better Sweater Fleece" },
          { platform: "depop", price: 75, title: "Patagonia Better Sweater Navy" },
          { platform: "depop", price: 90, title: "Patagonia Better Sweater 1/4 Zip" },
          { platform: "depop", price: 55, title: "Patagonia Better Sweater Vest" },
          { platform: "depop", price: 80, title: "Patagonia Better Sweater Grey" },
          { platform: "depop", price: 100, title: "Patagonia Better Sweater Fleece Jacket" },
          { platform: "depop", price: 70, title: "Patagonia Better Sweater Green" },
          { platform: "vinted", price: 65, title: "Patagonia Better Sweater" },
          { platform: "vinted", price: 85, title: "Patagonia Better Sweater Zip" },
          { platform: "mercari", price: 95, title: "Patagonia Better Sweater Jacket" },
          { platform: "poshmark", price: 78, title: "Patagonia Better Sweater Fleece" },
        ],
      }

      const names = items.map((i) => `${i.brand} ${i.model}`)
      const itemIds: number[] = []

      for (const item of items) {
        const [inserted] = await sql`INSERT INTO public.items (brand, category, model, scan_count) VALUES (${item.brand}, ${item.category}, ${item.model}, ${Math.floor(Math.random() * 10) + 1}) RETURNING id`
        const itemId = Number(inserted.id)
        itemIds.push(itemId)
        const name = `${item.brand} ${item.model}`
        const listings = mockListings[name] || []

        for (const l of listings) {
          await sql`INSERT INTO public.listings (item_id, platform, title, price) VALUES (${itemId}, ${l.platform}, ${l.title}, ${l.price})`
        }

        const prices = listings.map((l) => l.price).sort((a, b) => a - b)
        const n = prices.length
        const p25 = prices[Math.floor(n * 0.25)]
        const p50 = prices[Math.floor(n * 0.5)]
        const p75 = prices[Math.floor(n * 0.75)]

        const byPlatform: Record<string, number[]> = {}
        for (const l of listings) {
          if (!byPlatform[l.platform]) byPlatform[l.platform] = []
          byPlatform[l.platform].push(l.price)
        }
        const pp: Record<string, any> = {}
        for (const [plat, ps] of Object.entries(byPlatform)) {
          const s = ps.sort((a, b) => a - b)
          pp[plat] = { count: s.length, p25: s[Math.floor(s.length * 0.25)], p50: s[Math.floor(s.length * 0.5)], p75: s[Math.floor(s.length * 0.75)] }
        }

        await sql`INSERT INTO public.price_cache (item_id, quick_sale, fair_value, top_price, listing_count, sold_count, per_platform, updated_at) VALUES (${itemId}, ${p25}, ${p50}, ${p75}, ${n}, 0, ${sql.json(pp)}, NOW())`

        const h1 = Math.floor(Math.random() * 72) + 1
        const h2 = Math.floor(Math.random() * 48) + 1
        await sql`INSERT INTO public.scan_history (item_id, created_at) VALUES (${itemId}, NOW() - INTERVAL '1 hour' * ${h1})`
        await sql`INSERT INTO public.scan_history (item_id, created_at) VALUES (${itemId}, NOW() - INTERVAL '1 hour' * ${h2})`
      }

      return new Response(JSON.stringify({ success: true, items: itemIds }))
    }
    if (action === "status") {
      const jobs = await sql`SELECT * FROM public.scrape_jobs ORDER BY id`
      const items = await sql`SELECT * FROM public.items ORDER BY id`
      const listings = await sql`SELECT count(*) as c FROM public.listings`
      const cache = await sql`SELECT * FROM public.price_cache`
      return new Response(JSON.stringify({ jobs, items, listings: listings[0].c, cache }))
    }
    return new Response(JSON.stringify({ error: "unknown action" }), { status: 400 })
  } catch (err) {
    return new Response(JSON.stringify({ error: err instanceof Error ? err.message : String(err) }), { status: 500 })
  }
})
