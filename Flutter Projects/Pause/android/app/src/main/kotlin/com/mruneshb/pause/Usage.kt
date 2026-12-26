package com.mruneshb.pause

import android.app.AppOpsManager
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Process
import java.util.Calendar

/** Reads how long each app was on screen, using Android's usage-access permission. */
object Usage {
    private const val DAY = 24L * 60 * 60 * 1000

    fun hasAccess(context: Context): Boolean {
        val ops = context.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
        @Suppress("DEPRECATION")
        val mode = ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), context.packageName)
        return mode == AppOpsManager.MODE_ALLOWED
    }

    private fun startOfDay(daysBack: Int): Long = Calendar.getInstance().apply {
        set(Calendar.HOUR_OF_DAY, 0)
        set(Calendar.MINUTE, 0)
        set(Calendar.SECOND, 0)
        set(Calendar.MILLISECOND, 0)
        add(Calendar.DAY_OF_YEAR, -daysBack)
    }.timeInMillis

    /**
     * Milliseconds on screen today for each package, added up from "came to front" and
     * "left the front" events. This is more exact than Android's daily summaries.
     */
    fun todayMillis(context: Context): Map<String, Long> {
        val manager = context.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
        val now = System.currentTimeMillis()
        val events = manager.queryEvents(startOfDay(0), now)
        val opened = HashMap<String, Long>()
        val total = HashMap<String, Long>()
        val event = UsageEvents.Event()
        while (events.hasNextEvent()) {
            events.getNextEvent(event)
            val name = event.packageName ?: continue
            @Suppress("DEPRECATION")
            when (event.eventType) {
                UsageEvents.Event.MOVE_TO_FOREGROUND -> opened[name] = event.timeStamp
                UsageEvents.Event.MOVE_TO_BACKGROUND -> opened.remove(name)?.let { since ->
                    total[name] = (total[name] ?: 0L) + (event.timeStamp - since)
                }
            }
        }
        // Whatever is still on screen counts up to this moment.
        for ((name, since) in opened) total[name] = (total[name] ?: 0L) + (now - since)
        return total
    }

    /** The app's display name, or null for apps that should not be listed (this app, the home screen, system parts). */
    fun appName(context: Context, name: String, home: String?): String? {
        if (name == context.packageName || name == home) return null
        val packages = context.packageManager
        if (packages.getLaunchIntentForPackage(name) == null) return null
        return runCatching { packages.getApplicationLabel(packages.getApplicationInfo(name, 0)).toString() }.getOrNull()
    }

    fun homeApp(context: Context): String? = context.packageManager
        .resolveActivity(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME), PackageManager.MATCH_DEFAULT_ONLY)
        ?.activityInfo?.packageName

    /** One row per app: id, name and minutes for each of the last seven days (today last). */
    fun week(context: Context): List<Map<String, Any>> {
        val manager = context.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
        val weekStart = startOfDay(6)
        val totals = HashMap<String, LongArray>()
        // Earlier days come from Android's daily summaries.
        for (stat in manager.queryUsageStats(UsageStatsManager.INTERVAL_DAILY, weekStart, startOfDay(0))) {
            val index = ((stat.firstTimeStamp - weekStart) / DAY).toInt()
            if (index !in 0..5 || stat.totalTimeInForeground <= 0) continue
            totals.getOrPut(stat.packageName) { LongArray(7) }[index] += stat.totalTimeInForeground
        }
        for ((name, millis) in todayMillis(context)) totals.getOrPut(name) { LongArray(7) }[6] = millis

        val home = homeApp(context)
        val rows = ArrayList<Map<String, Any>>()
        for ((name, days) in totals) {
            val minutes = days.map { (it / 60000).toInt() }
            if (minutes.sum() == 0) continue
            val label = appName(context, name, home) ?: continue
            rows.add(mapOf("id" to name, "name" to label, "week" to minutes))
        }
        return rows
    }
}
