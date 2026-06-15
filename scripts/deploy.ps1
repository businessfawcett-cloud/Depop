Write-Host "=== Depop Price App - Supabase Edge Function Deploy ===" -ForegroundColor Cyan
Write-Host ""

$projectDir = "D:\Depop\supabase"
$functionsDir = "$projectDir\functions"

# Step 1: Link project
Write-Host "[1/4] Linking Supabase project..." -ForegroundColor Yellow
Set-Location $projectDir
supabase link --project-id lqwtnjegwgmanmpfxarm

if ($LASTEXITCODE -ne 0) {
    Write-Host "Failed to link project. You may need to run: supabase login first" -ForegroundColor Red
    exit 1
}

# Step 2: Deploy lookup-item
Write-Host "[2/4] Deploying lookup-item function..." -ForegroundColor Yellow
Set-Location $projectDir
supabase functions deploy lookup-item

if ($LASTEXITCODE -ne 0) {
    Write-Host "Failed to deploy lookup-item function" -ForegroundColor Red
    exit 1
}

# Step 3: Deploy job-status
Write-Host "[3/4] Deploying job-status function..." -ForegroundColor Yellow
Set-Location $projectDir
supabase functions deploy job-status

if ($LASTEXITCODE -ne 0) {
    Write-Host "Failed to deploy job-status function" -ForegroundColor Red
    exit 1
}

# Step 4: Set env vars
Write-Host "[4/4] Setting APIFY_API_TOKEN environment variable..." -ForegroundColor Yellow
supabase secrets set APIFY_API_TOKEN="your_apify_api_token_here"

Write-Host ""
Write-Host "=== Deployment Complete ===" -ForegroundColor Green
Write-Host ""
Write-Host "Test with:" -ForegroundColor Cyan
Write-Host 'curl -X POST https://lqwtnjegwgmanmpfxarm.supabase.co/functions/v1/lookup-item -H "Authorization: Bearer sb_publishable_q_e7BTqml09cagD4D1PsQw_t59mJcgB" -H "Content-Type: application/json" -d "{\"brand\": \"Carhartt\", \"category\": \"Jacket\", \"model\": \"Detroit Jacket\"}"' -ForegroundColor Gray
