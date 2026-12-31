/* © 2026 HackerG · PATPRS v3.12.0 · https://github.com/HackerG3121/PATPRS */
package com.hackerg.patprs.v3

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.os.Build
import androidx.core.app.NotificationCompat

class ReminderReceiver : BroadcastReceiver() {

    companion object {
        const val CHANNEL_ID = "patprs_checkin_reminders"
        const val NOTIFICATION_ID = 3101
        const val ACTION_CHECKIN = "com.hackerg.patprs.v3.ACTION_CHECKIN"
        const val PREFS_NAME = "patprs_prefs"
        const val KEY_ENABLED = "reminder_enabled"
        const val KEY_INTERVAL_MIN = "reminder_interval_min"

        fun ensureChannel(context: Context) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
                if (nm.getNotificationChannel(CHANNEL_ID) == null) {
                    val channel = NotificationChannel(
                        CHANNEL_ID,
                        "Activity Check-In Reminders",
                        NotificationManager.IMPORTANCE_DEFAULT
                    ).apply {
                        description = "Periodic reminders asking for your current activity log"
                    }
                    nm.createNotificationChannel(channel)
                }
            }
        }

        fun schedule(context: Context, enabled: Boolean, intervalMinutes: Int) {
            val safeMin = intervalMinutes.coerceIn(15, 720)
            context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE).edit()
                .putBoolean(KEY_ENABLED, enabled)
                .putInt(KEY_INTERVAL_MIN, safeMin)
                .apply()

            val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
            val intent = Intent(context, ReminderReceiver::class.java).apply { action = ACTION_CHECKIN }
            val flags = PendingIntent.FLAG_UPDATE_CURRENT or
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PendingIntent.FLAG_IMMUTABLE else 0
            val pi = PendingIntent.getBroadcast(context, NOTIFICATION_ID, intent, flags)

            am.cancel(pi)
            if (!enabled) {
                PatprsWidgetProvider.updateAll(context)
                return
            }

            val intervalMs = safeMin * 60_000L
            val triggerAt = System.currentTimeMillis() + intervalMs
            am.setInexactRepeating(AlarmManager.RTC_WAKEUP, triggerAt, intervalMs, pi)
            PatprsWidgetProvider.updateAll(context)
        }

        fun showNotification(context: Context, intervalMinutes: Int, isTest: Boolean = false) {
            ensureChannel(context)
            val openIntent = Intent(context, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
                putExtra("launch_action", "quick_log")
            }
            val flags = PendingIntent.FLAG_UPDATE_CURRENT or
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PendingIntent.FLAG_IMMUTABLE else 0
            val contentPi = PendingIntent.getActivity(context, 42, openIntent, flags)

            val label = if (intervalMinutes % 60 == 0) {
                "${intervalMinutes / 60}h"
            } else {
                "${intervalMinutes}m"
            }
            val title = if (isTest) "PATPRS Reminder (Test)" else "What are you working on?"
            val body = if (isTest) {
                "Your check-in reminder is active (every $label). Tap to log your current activity!"
            } else {
                "It’s been $label — tap to log your current activity in PATPRS."
            }

            val notification = NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_stat_patprs)
                .setColor(Color.parseColor("#10b981"))
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(NotificationCompat.BigTextStyle().bigText(body))
                .setPriority(NotificationCompat.PRIORITY_DEFAULT)
                .setAutoCancel(true)
                .setContentIntent(contentPi)
                .build()

            val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            try {
                nm.notify(NOTIFICATION_ID, notification)
            } catch (_: SecurityException) {
                // POST_NOTIFICATIONS not yet granted on Android 13+
            }
        }
    }

    override fun onReceive(context: Context, intent: Intent) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val enabled = prefs.getBoolean(KEY_ENABLED, true)
        val intervalMin = prefs.getInt(KEY_INTERVAL_MIN, 180)

        when (intent.action) {
            Intent.ACTION_BOOT_COMPLETED -> {
                if (enabled) schedule(context, true, intervalMin)
            }
            ACTION_CHECKIN -> {
                if (enabled) showNotification(context, intervalMin, isTest = false)
            }
        }
    }
}
