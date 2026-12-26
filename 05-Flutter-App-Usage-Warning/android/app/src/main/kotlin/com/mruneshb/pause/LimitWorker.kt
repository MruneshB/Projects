package com.mruneshb.pause

import android.content.Context
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.Worker
import androidx.work.WorkerParameters
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale
import java.util.concurrent.TimeUnit

/**
 * Checks the limits about every 15 minutes while the app is closed (the shortest gap Android allows).
 * It reads the limits the Flutter side saved (see AppController._save in lib/state.dart).
 */
class LimitWorker(context: Context, params: WorkerParameters) : Worker(context, params) {
    override fun doWork(): Result {
        val context = applicationContext
        if (!Usage.hasAccess(context)) return Result.success()
        val saved = context.getSharedPreferences("FlutterSharedPreferences", Context.MODE_PRIVATE)
            .getString("flutter.pause.state", null) ?: return Result.success()
        val state = runCatching { JSONObject(saved) }.getOrNull() ?: return Result.success()
        if (state.optBoolean("demo")) return Result.success()

        val settings = state.optJSONObject("settings") ?: JSONObject()
        if (isQuiet(settings)) return Result.success()
        val threshold = settings.optDouble("threshold", 0.8)
        val limits = state.optJSONObject("limits") ?: JSONObject()
        // Extra minutes from "5 more minutes" only count on the day they were given.
        val today = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
        val extras = if (state.optString("day") == today) state.optJSONObject("extras") ?: JSONObject() else JSONObject()

        val home = Usage.homeApp(context)
        var all = 0
        for ((name, millis) in Usage.todayMillis(context)) {
            val label = Usage.appName(context, name, home) ?: continue
            val minutes = (millis / 60000).toInt()
            all += minutes
            if (limits.has(name)) check(name, label, minutes, limits.getInt(name) + extras.optInt(name), threshold)
        }
        val totalLimit = settings.optInt("totalLimit", 0)
        if (totalLimit > 0) check("__total", "All apps", all, totalLimit + extras.optInt("__total"), threshold)
        return Result.success()
    }

    private fun check(id: String, label: String, minutes: Int, limit: Int, threshold: Double) {
        // The keys and wording match warningTitle and warningBody in lib/state.dart.
        if (minutes >= limit) {
            Notifier.notifyOnce(
                applicationContext, "$id:over:$limit", "Time’s up for $label",
                "You have used ${format(minutes)} today. Your limit is ${format(limit)}.",
            )
        } else if (minutes >= limit * threshold) {
            Notifier.notifyOnce(
                applicationContext, "$id:near:$limit", "$label: nearly at your limit",
                "${format(minutes)} used of ${format(limit)}. ${format(limit - minutes)} left.",
            )
        }
    }

    private fun isQuiet(settings: JSONObject): Boolean {
        val start = settings.optInt("quietStart", 22)
        val end = settings.optInt("quietEnd", 7)
        if (!settings.optBoolean("quietOn") || start == end) return false
        val hour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY)
        return if (start < end) hour in start until end else hour >= start || hour < end
    }

    private fun format(minutes: Int): String {
        val hours = minutes / 60
        val rest = minutes % 60
        return if (hours == 0) "${rest}m" else if (rest == 0) "${hours}h" else "${hours}h ${rest}m"
    }

    companion object {
        fun schedule(context: Context) {
            WorkManager.getInstance(context).enqueueUniquePeriodicWork(
                "limit-check",
                ExistingPeriodicWorkPolicy.KEEP,
                PeriodicWorkRequestBuilder<LimitWorker>(15, TimeUnit.MINUTES).build(),
            )
        }
    }
}
