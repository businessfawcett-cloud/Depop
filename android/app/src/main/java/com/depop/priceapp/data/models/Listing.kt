package com.depop.priceapp.data.models

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
data class Listing(
    val id: String,
    @SerialName("item_id")
    val itemId: String,
    val platform: String,
    val title: String? = null,
    val price: Double? = null,
    val size: String? = null,
    val color: String? = null,
    @SerialName("image_url")
    val imageUrl: String? = null,
    val url: String? = null,
    val seller: String? = null,
    @SerialName("scraped_at")
    val scrapedAt: String? = null
)
