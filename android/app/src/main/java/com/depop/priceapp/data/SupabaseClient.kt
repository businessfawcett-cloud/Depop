package com.depop.priceapp.data

import com.depop.priceapp.BuildConfig
import io.github.jan.supabase.createSupabaseClient
import io.github.jan.supabase.postgrest.Postgrest

object SupabaseClient {
    private const val SUPABASE_URL = "https://lqwtnjegwgmanmpfxarm.supabase.co"
    private const val SUPABASE_KEY = "sb_publishable_q_e7BTqml09cagD4D1PsQw_t59mJcgB"

    val client = createSupabaseClient(
        supabaseUrl = SUPABASE_URL,
        supabaseKey = SUPABASE_KEY
    ) {
        install(Postgrest)
    }
}
