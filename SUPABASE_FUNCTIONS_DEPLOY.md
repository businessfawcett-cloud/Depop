# Supabase Edge Functions Deployment

## Prerequisites

1. **Supabase CLI** installed (`npm install -g supabase@2.105.0`)
2. **Apify API token** - get from https://console.apify.com/settings/integrations
3. **Supabase project URL** and **service role key** from your Supabase dashboard

## Step 1: Set Environment Variables

Export Apify API token (replace with your actual token):

```bash
export APIFY_API_TOKEN="your_apify_api_token_here"

# In production, add to Supabase dashboard:
# Settings > API > Environment variables > APIFY_API_TOKEN
```

## Step 2: Deploy Edge Functions

Navigate to the `D:\Depop\supabase\functions` directory:

```bash
cd D:\Depop\supabase

supabase functions deploy lookup-item --path ./functions/lookup-item
supabase functions deploy job-status --path ./functions/job-status
```

This creates:
- `https://lqwtnjegwgmanmpfxarm.supabase.co/functions/v1/lookup-item`
- `https://lqwtnjegwgmanmpfxarm.supabase.co/functions/v1/job-status`

## Step 3: Verify Deployment

Test the functions via curl:

```bash
# Test the lookup-item endpoint
curl -X POST \
  https://lqwtnjegwgmanmpfxarm.supabase.co/functions/v1/lookup-item \
  -H "Authorization: Bearer sb_publishable_q_e7BTqml09cagD4D1PsQw_t59mJcgB" \
  -H "Content-Type: application/json" \
  -d '{"brand": "Carhartt", "category": "Jacket", "model": "Detroit Jacket"}'
```

## What Happens

1. **Request** - Android app sends brand/category/model from Gemma 3n
2. **Find/Create** - Supabase finds/creates `items` record
3. **Cache Check** - If fresh price cache (< 7 days), returns immediately
4. **Scrape Job** - If cache miss, creates `scrape_jobs` record
5. **Trigger Apify** - Background function fires Reseller Market Scraper
6. **Poll Results** - Client polls `/job-status/:id` until complete
7. **Update Cache** - Stores listings and calculates 25th/50th/75th percentiles
8. **Return** - Android app shows pricing tiers

## Android Integration

In `SupabaseClient.kt`:

```kotlin
// Edge function URLs
val lookupItemUrl = "https://lqwtnjegwgmanmpfxarm.supabase.co/functions/v1/lookup-item"
val jobStatusUrl = "https://lqwtnjegwgmanmpfxarm.supabase.co/functions/v1/job-status"

// For production, these should come from your BuildConfig
private const val SUPABASE_URL = "https://lqwtnjegwgmanmpfxarm.supabase.co"
private const val SUPABASE_KEY = "sb_publishable_q_e7BTqml09cagD4D1PsQw_t59mJcgB"
```

## Testing the Full Pipeline (Mock Gemma Response)

1. Open Android Studio project (`D:\Depop\android`)
2. Run on emulator/device
3. Take a photo (CameraScreen)
4. **Mock**: ItemAnalyzer returns:
   ```json
   {"brand": "Carhartt", "category": "Jacket", "model": "Detroit Jacket", "confidence": 0.96}
   ```
5. **Result**: Edge function processes → returns "scraping" with job_id
6. **Poll**: ResultsScreen polls job status
7. **View**: Three pricing tiers + listing count

## Troubleshooting

### Function deployment fails
```bash
# Check that your project is linked
supabase link --project-id lqwtnjegwgmanmpfxarm
```

### APIFY_API_TOKEN not working
Verify token is correct and has permissions:
- Go to https://console.apify.com/settings/integrations
- Copy the API token
- Ensure it has access to the Reseller Market Scraper actor

### CORS issues
Edge functions have CORS enabled for localhost:3000 by default.
```bash
# Add additional origins if needed
supabase functions deploy lookup-item --add-allowed-origins https://localhost:3000
```

## Project Structure

```
supabase/
├── functions/
│   ├── lookup-item/
│   │   └── index.ts          # POST /lookup-item
│   └── job-status/
│       └── index.ts          # GET /job-status?id=...
├── migrations/
│   └── 001_create_tables.sql # Table schema
```

## Monitoring

1. **Database**: Check `scrape_jobs` table for stuck jobs (clear if needed)
2. **Functions**: View logs in Supabase dashboard
3. **Apify**: Monitor usage in Apify dashboard, budget warnings at $5

## Scaling Considerations

- **Dedup**: `scrape_jobs` table prevents multiple identical scrapes
- **TTL**: 7-day price cache reduces unnecessary API calls
- **Queue**: Async scraping prevents UI from freezing
- **Polling**: 3-second interval balances responsiveness with resource usage

This setup should give you a production-ready MVP that:
✅ Identifies items via Gemma 3n (on-device)
✅ Returns accurate pricing via cached + fresh scraped data
✅ Scales without exploding costs
✅ Provides full transparency on pricing sources

Ready for your feedback on any deployment issues!
