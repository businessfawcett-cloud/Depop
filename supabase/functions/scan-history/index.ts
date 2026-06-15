import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import postgres from "https://deno.land/x/postgresjs@v3.4.3/mod.js"

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { connection: { application_name: "scan-history" } })

serve(async (req) => {
  const url = new URL(req.url)
  const limit = Math.min(Number(url.searchParams.get("limit")) || 20, 50)

  const rows = await sql`
    SELECT sh.id, sh.item_id, i.brand, i.model, i.category, sh.created_at
    FROM public.scan_history sh
    JOIN public.items i ON i.id = sh.item_id
    ORDER BY sh.created_at DESC
    LIMIT ${limit}
  `

  return new Response(JSON.stringify(rows.map((r: any) => ({
    scanId: String(r.id), itemId: String(r.item_id),
    brand: r.brand, model: r.model, category: r.category,
    scannedAt: r.created_at,
  }))), { headers: { "Content-Type": "application/json" } })
})
