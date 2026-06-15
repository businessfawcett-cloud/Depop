import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import postgres from "https://deno.land/x/postgresjs@v3.4.3/mod.js"

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { connection: { application_name: "db-check" } })

serve(async () => {
  try {
    const [info] = await sql`SELECT current_database() as db, current_schema() as schema, version() as ver, inet_server_addr() as server_addr, inet_server_port() as server_port`
    const tablesInInfo = await sql`SELECT table_schema, table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name`
    const tablesInPg = await sql`SELECT schemaname, tablename FROM pg_catalog.pg_tables WHERE schemaname = 'public' ORDER BY tablename`
    const [hasItems] = await sql`SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'items') as info_exists`
    const [hasItemsPg] = await sql`SELECT EXISTS (SELECT 1 FROM pg_catalog.pg_tables WHERE schemaname = 'public' AND tablename = 'items') as pg_exists`
    return new Response(JSON.stringify({ info, tablesInInfo, tablesInPg, hasItems, hasItemsPg }))
  } catch (err) {
    return new Response(JSON.stringify({ error: err instanceof Error ? err.message : String(err) }), { status: 500 })
  }
})
