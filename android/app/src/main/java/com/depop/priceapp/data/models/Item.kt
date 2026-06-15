package com.depop.priceapp.data.models

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
data class Item(
    val id: String,
    val brand: String,
    val category: String? = null,
    val model: String,
    @SerialName("scan_count")
    val scanCount: Int = 0,
    @SerialName("created_at")
    val createdAt: String? = null
)

@Serializable
data class GemmaResult(
    val brand: String,
    val category: String,
    val model: String,
    val confidence: Double
)
