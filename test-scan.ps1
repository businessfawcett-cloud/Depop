param(
  [string]$Brand = "Carhartt",
  [string]$Category = "Jacket",
  [string]$Model = "Detroit Jacket"
)

$anonKey = "sb_publishable_q_e7BTqml09cagD4D1PsQw_t59mJcgB"
$baseUrl = "https://lqwtnjegwgmanmpfxarm.supabase.co/functions/v1"

# Write payload to temp file to avoid PowerShell encoding issues
$payloadPath = "$env:TEMP\scan_payload.json"
@{ brand = $Brand; category = $Category; model = $Model } | ConvertTo-Json -Compress | Set-Content -Path $payloadPath -NoNewline -Encoding ASCII

Write-Host "`n========== DEPOP PRICE SCAN ==========" -ForegroundColor Cyan
Write-Host "Scanning: $Brand $Model`n" -ForegroundColor White
Write-Host "[1/3] Calling lookup-item..." -ForegroundColor Yellow

$response = curl.exe -s --max-time 60 -X POST "$baseUrl/lookup-item" `
  -H "Authorization: Bearer $anonKey" `
  -H "Content-Type: application/json" `
  -d "@$payloadPath"

$result = $response | ConvertFrom-Json

if ($result.error) {
  Write-Host "ERROR: $($result.error)" -ForegroundColor Red
  Remove-Item -LiteralPath $payloadPath -Force -ErrorAction SilentlyContinue
  exit 1
}

Remove-Item -LiteralPath $payloadPath -Force -ErrorAction SilentlyContinue

if ($result.source -eq "cache") {
  Write-Host "[2/3] Cached result found!`n" -ForegroundColor Green
  Write-Host "  Item: $($result.brand) $($result.model)" -ForegroundColor White
  $t = $result.tiers; $lc = $result.listing_count; $sc = $result.sold_count
  Write-Host "  Tiers:" -ForegroundColor White
  Write-Host "    Quick Sale : `$$($t.quick_sale)" -ForegroundColor Green
  Write-Host "    Fair Value : `$$($t.fair_value)" -ForegroundColor Yellow
  Write-Host "    Top Price  : `$$($t.top_price)" -ForegroundColor Red
  Write-Host "  Based on $lc listings" -ForegroundColor Gray
  if ($sc -and $sc -gt 0) { Write-Host "  Sold listings: $sc" -ForegroundColor Magenta }
  if ($result.per_platform) {
    Write-Host "`n  Per platform:" -ForegroundColor Cyan
    $result.per_platform.PSObject.Properties | ForEach-Object {
      Write-Host "    $($_.Name) : count=$($_.Value.count), p25=`$$($_.Value.p25), p50=`$$($_.Value.p50)" -ForegroundColor DarkCyan
    }
  }
  Write-Host "`n  (7-day cache, updated $($result.updated_at))" -ForegroundColor DarkGray
  Write-Host "`n============= SALE QUICK =============" -ForegroundColor Green
  Write-Host "  List under `$$($t.quick_sale) for a quick sale" -ForegroundColor White
  Write-Host "=====================================`n" -ForegroundColor Green
  exit 0
}

$jobId = $result.job_id
Write-Host "[2/3] Scraping started (job #$jobId)" -ForegroundColor Yellow
Write-Host "       Polling for results...`n" -ForegroundColor Gray

$startTime = Get-Date
$timeoutSeconds = 180

while ($true) {
  $elapsed = [int]((Get-Date) - $startTime).TotalSeconds
  if ($elapsed -ge $timeoutSeconds) {
    Write-Host "TIMEOUT after ${timeoutSeconds}s" -ForegroundColor Red
    exit 1
  }

  $jobResp = curl.exe -s --max-time 30 "$baseUrl/job-status?id=$jobId" -H "Authorization: Bearer $anonKey"
  $jobStatus = $jobResp | ConvertFrom-Json

  if ($null -eq $jobStatus -or $null -ne $jobStatus.error) {
    Write-Host "  Poll error: $($jobStatus.error)" -ForegroundColor Red
    Start-Sleep -Seconds 5
    continue
  }

  if ($jobStatus.status -eq "completed") {
    Write-Host "[3/3] Scraping complete! ($elapsed seconds)`n" -ForegroundColor Green
    $t = $jobStatus.tiers; $lc = $jobStatus.listing_count; $sc = $jobStatus.sold_count
    Write-Host "  Item: $($jobStatus.brand) $($jobStatus.model)" -ForegroundColor White
    Write-Host "  Tiers:" -ForegroundColor White
    Write-Host "    Quick Sale : `$$($t.quick_sale)" -ForegroundColor Green
    Write-Host "    Fair Value : `$$($t.fair_value)" -ForegroundColor Yellow
    Write-Host "    Top Price  : `$$($t.top_price)" -ForegroundColor Red
    Write-Host "  Based on $lc listings" -ForegroundColor Gray
    if ($sc -and $sc -gt 0) { Write-Host "  Sold listings: $sc" -ForegroundColor Magenta }
    if ($jobStatus.per_platform) {
      Write-Host "`n  Per platform:" -ForegroundColor Cyan
      $jobStatus.per_platform.PSObject.Properties | ForEach-Object {
        Write-Host "    $($_.Name) : count=$($_.Value.count), p25=`$$($_.Value.p25), p50=`$$($_.Value.p50)" -ForegroundColor DarkCyan
      }
    }
    Write-Host "`n============= SALE QUICK =============" -ForegroundColor Green
    Write-Host "  List under `$$($t.quick_sale) for a quick sale" -ForegroundColor White
    Write-Host "=====================================`n" -ForegroundColor Green
    exit 0
  }

  Write-Host "  Polling... ($elapsed s, status: $($jobStatus.status))" -ForegroundColor DarkGray
  Start-Sleep -Seconds 5
}
