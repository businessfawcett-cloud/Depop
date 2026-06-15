package com.depop.priceapp.data

import com.depop.priceapp.data.models.GemmaResult
import com.depop.priceapp.data.models.JobStatus
import com.depop.priceapp.data.models.ScanResult
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import java.net.HttpURLConnection
import java.net.URL

data class ScanHistoryEntry(
    val scanId: String,
    val itemId: String,
    val brand: String,
    val model: String,
    val category: String?,
    val scannedAt: String
)

class Repository {
    companion object {
        @Volatile private var lastCacheResult: ScanResult? = null
        fun setLastCacheResult(result: ScanResult?) { lastCacheResult = result }
        fun getLastCacheResult(): ScanResult? = lastCacheResult
    }

    private val json = Json { ignoreUnknownKeys = true }
    private val anonKey = "sb_publishable_q_e7BTqml09cagD4D1PsQw_t59mJcgB"
    private val edgeUrl = "https://lqwtnjegwgmanmpfxarm.supabase.co/functions/v1"

    private fun edgeGet(path: String): String {
        val url = URL("$edgeUrl/$path")
        val conn = url.openConnection() as HttpURLConnection
        conn.requestMethod = "GET"
        conn.setRequestProperty("Authorization", "Bearer $anonKey")
        conn.connect()
        return try {
            if (conn.responseCode == 200) conn.inputStream.bufferedReader().readText()
            else """{"error": "HTTP ${conn.responseCode}"}"""
        } finally {
            conn.disconnect()
        }
    }

    private fun edgePost(path: String, body: String): String {
        val url = URL("$edgeUrl/$path")
        val conn = url.openConnection() as HttpURLConnection
        conn.requestMethod = "POST"
        conn.setRequestProperty("Content-Type", "application/json")
        conn.setRequestProperty("Authorization", "Bearer $anonKey")
        conn.doOutput = true
        conn.outputStream.write(body.toByteArray())
        return try {
            if (conn.responseCode == 200) conn.inputStream.bufferedReader().readText()
            else conn.errorStream?.bufferedReader()?.readText() ?: """{"error": "HTTP ${conn.responseCode}"}"""
        } finally {
            conn.disconnect()
        }
    }

    suspend fun lookupItem(gemmaResult: GemmaResult): ScanResult = withContext(Dispatchers.IO) {
        val body = json.encodeToString(GemmaResult.serializer(), gemmaResult)
        val response = edgePost("lookup-item", body)
        val result = json.decodeFromString(ScanResult.serializer(), response)
        if (result.source == "cache") setLastCacheResult(result)
        result
    }

    suspend fun pollJob(jobId: String): JobStatus = withContext(Dispatchers.IO) {
        val response = edgeGet("job-status?id=$jobId")
        json.decodeFromString(JobStatus.serializer(), response)
    }

    suspend fun getScanHistory(limit: Int = 20): List<ScanHistoryEntry> = withContext(Dispatchers.IO) {
        val response = edgeGet("scan-history?limit=$limit")
        try {
            json.decodeFromString<List<ScanHistoryEntry>>(response)
        } catch (e: Exception) {
            emptyList()
        }
    }
}
