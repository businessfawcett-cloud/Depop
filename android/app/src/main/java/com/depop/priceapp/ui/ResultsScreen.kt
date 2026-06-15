package com.depop.priceapp.ui

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.navigation.NavController
import com.depop.priceapp.data.Repository
import com.depop.priceapp.data.models.JobStatus
import com.depop.priceapp.data.models.ScanResult
import com.depop.priceapp.data.models.Tiers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ResultsScreen(
    navController: NavController,
    jobId: String? = null,
    itemId: String? = null
) {
    val repository = remember { Repository() }
    val scope = rememberCoroutineScope()

    var jobStatus by remember { mutableStateOf<JobStatus?>(null) }
    var cachedResult by remember { mutableStateOf<ScanResult?>(null) }
    var isLoading by remember { mutableStateOf(true) }
    var error by remember { mutableStateOf<String?>(null) }

    // If we have an itemId, read from cached result
    LaunchedEffect(itemId) {
        if (itemId == null) return@LaunchedEffect
        cachedResult = Repository.getLastCacheResult()
        isLoading = false
    }

    // If we have a jobId, poll
    LaunchedEffect(jobId) {
        if (jobId == null || itemId != null) return@LaunchedEffect
        while (true) {
            try {
                val status = repository.pollJob(jobId)
                jobStatus = status
                if (status.status == "completed" || status.status == "failed") {
                    isLoading = false
                    break
                }
                delay(3000)
            } catch (e: Exception) {
                error = e.message
                isLoading = false
                break
            }
        }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Pricing Results") },
                navigationIcon = {
                    TextButton(onClick = { navController.popBackStack() }) {
                        Text("Back")
                    }
                }
            )
        }
    ) { padding ->
        Column(
            modifier = Modifier.fillMaxSize().padding(padding).padding(16.dp)
        ) {
            when {
                isLoading -> Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        CircularProgressIndicator()
                        Spacer(Modifier.height(16.dp))
                        Text("Gathering market data...")
                    }
                }

                error != null -> Text("Error: $error", color = MaterialTheme.colorScheme.error)

                jobStatus?.status == "failed" -> Text("Failed to gather pricing data. Try again.")

                else -> {
                    val brand = cachedResult?.brand ?: jobStatus?.brand
                    val model = cachedResult?.model ?: jobStatus?.model
                    val category = cachedResult?.category ?: jobStatus?.category
                    val tiers = cachedResult?.tiers ?: jobStatus?.tiers
                    val listingCount = cachedResult?.listing_count ?: jobStatus?.listing_count
                    val soldCount = cachedResult?.sold_count ?: jobStatus?.sold_count
                    val perPlatform = cachedResult?.per_platform ?: jobStatus?.per_platform
                    val updatedAt = cachedResult?.updated_at ?: jobStatus?.updated_at

                    Text(
                        text = "$brand $model",
                        style = MaterialTheme.typography.headlineSmall,
                        fontWeight = FontWeight.Bold
                    )
                    category?.let {
                        Text(text = it, style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }

                    Spacer(Modifier.height(24.dp))

                    tiers?.let { PriceTierCard(it) }

                    Spacer(Modifier.height(12.dp))

                    Row(horizontalArrangement = Arrangement.spacedBy(24.dp)) {
                        listingCount?.let {
                            Text("$it Listings", style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                        if (soldCount != null && soldCount > 0) {
                            Text("$soldCount Sold", style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.tertiary)
                        }
                    }

                    if (perPlatform != null && perPlatform.isNotEmpty()) {
                        Spacer(Modifier.height(16.dp))
                        Text("By Platform", style = MaterialTheme.typography.titleSmall,
                            fontWeight = FontWeight.SemiBold)
                        Spacer(Modifier.height(8.dp))
                        perPlatform.forEach { (name, stats) ->
                            PlatformRow(name, stats.count, stats.p50, stats.p25, stats.p75)
                        }
                    }

                    Spacer(Modifier.height(16.dp))
                    Text(text = "Updated: ${updatedAt?.take(10) ?: "recently"}",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
        }
    }
}

@Composable
private fun PlatformRow(name: String, count: Int, median: Double, p25: Double, p75: Double) {
    Card(
        modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp),
        shape = RoundedCornerShape(8.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(12.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column {
                Text(text = name, style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.SemiBold)
                Text(text = "$count items", style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            Text(text = "$${median.toInt()}", style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.Bold)
        }
    }
}

@Composable
private fun PriceTierCard(tiers: Tiers) {
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        TierRow(label = "Quick Sale", price = tiers.quick_sale,
            description = "Sell fast, fair price",
            color = MaterialTheme.colorScheme.primary)
        TierRow(label = "Fair Value", price = tiers.fair_value,
            description = "Best balance of speed & price",
            color = MaterialTheme.colorScheme.tertiary)
        TierRow(label = "Top Price", price = tiers.top_price,
            description = "Worth waiting for the right buyer",
            color = MaterialTheme.colorScheme.secondary)
    }
}

@Composable
private fun TierRow(label: String, price: Double?, description: String, color: androidx.compose.ui.graphics.Color) {
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(12.dp),
        colors = CardDefaults.cardColors(containerColor = color.copy(alpha = 0.1f))
    ) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(16.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column {
                Text(text = label, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
                Text(text = description, style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            Text(text = price?.let { "$${it.toInt()}" } ?: "—",
                style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold,
                textAlign = TextAlign.End)
        }
    }
}
