package com.depop.priceapp.data.models

import kotlinx.serialization.Serializable

@Serializable
data class ScanResult(
    val source: String,
    val item_id: String? = null,
    val job_id: String? = null,
    val brand: String? = null,
    val category: String? = null,
    val model: String? = null,
    val tiers: Tiers? = null,
    val listing_count: Int? = null,
    val sold_count: Int? = null,
    val per_platform: Map<String, PlatformStats>? = null,
    val updated_at: String? = null,
    val error: String? = null
)

@Serializable
data class Tiers(
    val quick_sale: Double? = null,
    val fair_value: Double? = null,
    val top_price: Double? = null
)

@Serializable
data class PlatformStats(
    val count: Int,
    val p25: Double,
    val p50: Double,
    val p75: Double
)

@Serializable
data class JobStatus(
    val status: String,
    val job_id: String? = null,
    val item_id: String? = null,
    val brand: String? = null,
    val category: String? = null,
    val model: String? = null,
    val tiers: Tiers? = null,
    val listing_count: Int? = null,
    val sold_count: Int? = null,
    val per_platform: Map<String, PlatformStats>? = null,
    val updated_at: String? = null,
    val error: String? = null
)
