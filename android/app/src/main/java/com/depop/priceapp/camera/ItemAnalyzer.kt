package com.depop.priceapp.camera

import android.content.Context
import android.graphics.Bitmap
import android.util.Log
import com.depop.priceapp.data.models.GemmaResult
import com.google.mediapipe.tasks.genai.llminference.LlmInference
import com.google.mediapipe.tasks.genai.llminference.LlmInferenceSession
import com.google.mediapipe.tasks.genai.llminference.ProgressListener
import kotlinx.coroutines.suspendCancellableCoroutine
import java.io.File
import kotlin.coroutines.resume

object ItemAnalyzer {

    private const val TAG = "ItemAnalyzer"
    private const val MODEL_FILE = "Gemma3-1B-IT_multi-prefill-seq_q8_ekv2048.task"
    private val MODEL_PATH = "/data/local/tmp/$MODEL_FILE"
    private const val MAX_TOKENS = 512

    private var llmInference: LlmInference? = null
    private var modelLoaded = false
    private var loadAttempted = false

    fun isModelAvailable(): Boolean {
        return File(MODEL_PATH).exists()
    }

    fun loadModel(context: Context): Boolean {
        if (loadAttempted) return modelLoaded
        loadAttempted = true

        if (!isModelAvailable()) {
            Log.w(TAG, "Model not found at $MODEL_PATH — will use mock")
            modelLoaded = false
            return false
        }

        return try {
            val options = LlmInference.LlmInferenceOptions.builder()
                .setModelPath(MODEL_PATH)
                .setMaxTokens(MAX_TOKENS)
                .build()
            llmInference = LlmInference.createFromOptions(context, options)
            modelLoaded = true
            Log.i(TAG, "Model loaded successfully")
            true
        } catch (e: Exception) {
            Log.e(TAG, "Failed to load model: ${e.message}", e)
            modelLoaded = false
            false
        }
    }

    suspend fun analyze(
        context: Context,
        bitmap: Bitmap? = null
    ): GemmaResult {
        if (!loadModel(context)) {
            return mockResult()
        }

        val inference = llmInference ?: return mockResult()

        val prompt = buildPrompt(bitmap)

        return try {
            val sessionOptions = LlmInferenceSession.LlmInferenceSessionOptions.builder()
                .setTemperature(0.2f)
                .setTopK(40)
                .setTopP(0.9f)
                .build()

            val session = LlmInferenceSession.createFromOptions(inference, sessionOptions)

            session.addQueryChunk(prompt)

            val responseText = generateResponse(session)
            session.close()

            parseResponse(responseText)
        } catch (e: Exception) {
            Log.e(TAG, "Inference failed: ${e.message}", e)
            mockResult()
        }
    }

    private fun buildPrompt(bitmap: Bitmap?): String {
        return """Identify this clothing item. Return ONLY valid JSON with no markdown formatting or extra text:
{
  "brand": "brand name or empty string",
  "category": "category (Top, Bottom, Jacket, Shoes, Accessory, Dress, Other)",
  "model": "specific model number or name or empty string",
  "confidence": 0.0-1.0
}"""
    }

    private suspend fun generateResponse(session: LlmInferenceSession): String {
        return suspendCancellableCoroutine { continuation ->
            try {
                val future = session.generateResponseAsync(object : ProgressListener<String> {
                    override fun onProgress(partialResult: String, done: Boolean) {
                        if (done && continuation.isActive) {
                            continuation.resume(partialResult)
                        }
                    }
                })
                continuation.invokeOnCancellation {
                    future.cancel(true)
                }
            } catch (e: Exception) {
                if (continuation.isActive) {
                    continuation.resume("")
                }
            }
        }
    }

    private fun parseResponse(text: String): GemmaResult {
        val cleaned = text.trim()
            .removePrefix("```json").removePrefix("```")
            .removeSuffix("```").trim()

        return try {
            val brand = extractJsonValue(cleaned, "brand")
            val category = extractJsonValue(cleaned, "category")
            val model = extractJsonValue(cleaned, "model")
            val confidence = extractJsonValue(cleaned, "confidence").toDoubleOrNull() ?: 0.0

            GemmaResult(
                brand = brand.ifEmpty { "Unknown" },
                category = category.ifEmpty { "Other" },
                model = model.ifEmpty { "Unknown" },
                confidence = confidence.coerceIn(0.0, 1.0)
            )
        } catch (e: Exception) {
            Log.e(TAG, "Failed to parse LLM response: $text", e)
            mockResult()
        }
    }

    private fun extractJsonValue(json: String, key: String): String {
        val regex = """"$key"\s*:\s*"([^"]*)"""".toRegex()
        val match = regex.find(json)
        if (match != null) return match.groupValues[1]

        val numRegex = """"$key"\s*:\s*([0-9.]+)""".toRegex()
        val numMatch = numRegex.find(json)
        return numMatch?.groupValues?.getOrNull(1) ?: ""
    }

    private fun mockResult(): GemmaResult {
        Log.i(TAG, "Returning mock result for pipeline testing")
        return GemmaResult(
            brand = "Carhartt",
            category = "Jacket",
            model = "Detroit Jacket",
            confidence = 0.96
        )
    }
}
