package com.mruneshb.pause

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/** Sends limit warnings, and remembers which ones went out today so none repeats. */
object Notifier {
    private const val CHANNEL = "limits"

    fun notifyOnce(context: Context, key: String, title: String, body: String) {
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (!manager.areNotificationsEnabled()) return

        val store = context.getSharedPreferences("pause_notified", Context.MODE_PRIVATE)
        val today = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
        val sent = if (store.getString("day", null) == today) HashSet(store.getStringSet("keys", emptySet())!!) else HashSet()
        if (!sent.add(key)) return
        store.edit().putString("day", today).putStringSet("keys", sent).apply()

        manager.createNotificationChannel(
            NotificationChannel(CHANNEL, "Limit warnings", NotificationManager.IMPORTANCE_HIGH).apply {
                description = "Sent when you are close to, or past, a daily limit"
            },
        )
        val open = PendingIntent.getActivity(
            context,
            0,
            Intent(context, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
        val notification = Notification.Builder(context, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_pause)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(Notification.BigTextStyle().bigText(body))
            .setContentIntent(open)
            .setAutoCancel(true)
            .build()
        manager.notify(key.hashCode(), notification)
    }
}
