package com.depop.priceapp.data.models

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
data class PriceCache(
    @SerialName("item_id")
    val itemId: String,
    @SerialName("quick_sale")
    val quickSale: Double? = null,
    @SerialName("fair_value")
    val fairValue: Double? = null,
    @SerialName("top_price")
    val topPrice: Double? = null,
    @SerialName("listing_count")
    val listingCount: Int = 0,
    @SerialName("updated_at")
    val updatedAt: String? = null
)
