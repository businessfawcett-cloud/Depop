package com.depop.priceapp.camera

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.util.Log
import java.io.File

object ModelManager {

    private const val TAG = "ModelManager"

    const val MODEL_FILENAME = "Gemma3-1B-IT_multi-prefill-seq_q8_ekv2048.task"
    val MODEL_PATH = "/data/local/tmp/$MODEL_FILENAME"
    const val MODEL_URL = "https://huggingface.co/litert-community/Gemma3-1B-IT/resolve/main/Gemma3-1B-IT_multi-prefill-seq_q8_ekv2048.task"
    const val MODEL_INFO_URL = "https://huggingface.co/litert-community/Gemma3-1B-IT"

    fun isDownloaded(): Boolean {
        return File(MODEL_PATH).exists()
    }

    fun fileSizeBytes(): Long {
        val file = File(MODEL_PATH)
        return if (file.exists()) file.length() else 0
    }

    fun fileSizeMb(): Double {
        return fileSizeBytes() / (1024.0 * 1024.0)
    }

    fun status(): ModelStatus {
        return if (isDownloaded()) {
            ModelStatus.Ready(fileSizeMb())
        } else {
            ModelStatus.NotDownloaded
        }
    }

    fun openDownloadPage(context: Context) {
        try {
            val intent = Intent(Intent.ACTION_VIEW, Uri.parse(MODEL_INFO_URL))
            context.startActivity(intent)
        } catch (e: Exception) {
            Log.e(TAG, "Failed to open browser: ${e.message}")
        }
    }

    fun openDirectDownload(context: Context) {
        try {
            val intent = Intent(Intent.ACTION_VIEW, Uri.parse(MODEL_URL))
            context.startActivity(intent)
        } catch (e: Exception) {
            Log.e(TAG, "Failed to open download URL: ${e.message}")
        }
    }

    fun pushCommand(): String {
        return "adb push $MODEL_FILENAME /data/local/tmp/"
    }

    sealed class ModelStatus {
        data class Ready(val sizeMb: Double) : ModelStatus()
        data object NotDownloaded : ModelStatus()
    }
}
