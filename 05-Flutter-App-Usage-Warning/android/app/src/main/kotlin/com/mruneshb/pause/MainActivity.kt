package com.mruneshb.pause

import android.Manifest
import android.content.Intent
import android.os.Build
import android.provider.Settings
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

/** Connects the Flutter screens to Android: usage figures, settings page and notifications. */
class MainActivity : FlutterActivity() {
    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "pause/usage").setMethodCallHandler { call, result ->
            when (call.method) {
                "hasAccess" -> result.success(Usage.hasAccess(this))
                "openAccessSettings" -> {
                    startActivity(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS))
                    result.success(null)
                }
                "askToNotify" -> {
                    if (Build.VERSION.SDK_INT >= 33) requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 1)
                    result.success(null)
                }
                "usage" -> Thread {
                    // Reading a week of usage can take a moment, so it stays off the screen's thread.
                    val rows = runCatching { Usage.week(this) }
                    runOnUiThread {
                        rows.fold({ result.success(it) }, { result.error("usage", it.message, null) })
                    }
                }.start()
                "notifyOnce" -> {
                    Notifier.notifyOnce(
                        this,
                        call.argument<String>("key") ?: "",
                        call.argument<String>("title") ?: "",
                        call.argument<String>("body") ?: "",
                    )
                    result.success(null)
                }
                else -> result.notImplemented()
            }
        }
        LimitWorker.schedule(this)
    }
}
