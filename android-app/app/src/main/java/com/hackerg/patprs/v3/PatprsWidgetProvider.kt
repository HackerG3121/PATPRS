/* © 2026 HackerG · PATPRS v3.12.0 · https://github.com/HackerG3121/PATPRS */
package com.hackerg.patprs.v3

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Build
import android.widget.RemoteViews

class PatprsWidgetProvider : AppWidgetProvider() {

    companion object {
        const val KEY_TODAY = "widget_today"
        const val KEY_STREAK = "widget_streak"
        const val KEY_TASKS = "widget_tasks"

        fun updateAll(context: Context) {
            val mgr = AppWidgetManager.getInstance(context)
            val ids = mgr.getAppWidgetIds(ComponentName(context, PatprsWidgetProvider::class.java))
            if (ids != null && ids.isNotEmpty()) {
                for (id in ids) updateWidget(context, mgr, id)
            }
        }

        private fun updateWidget(context: Context, mgr: AppWidgetManager, widgetId: Int) {
            val prefs = context.getSharedPreferences(ReminderReceiver.PREFS_NAME, Context.MODE_PRIVATE)
            val today = prefs.getString(KEY_TODAY, "0m") ?: "0m"
            val streak = prefs.getString(KEY_STREAK, "0d") ?: "0d"
            val tasks = prefs.getString(KEY_TASKS, "0") ?: "0"
            val enabled = prefs.getBoolean(ReminderReceiver.KEY_ENABLED, true)
            val intervalMin = prefs.getInt(ReminderReceiver.KEY_INTERVAL_MIN, 180)
            val intervalLabel = if (!enabled) {
                "OFF"
            } else if (intervalMin % 60 == 0) {
                "Every ${intervalMin / 60}h"
            } else {
                "Every ${intervalMin}m"
            }

            val views = RemoteViews(context.packageName, R.layout.widget_patprs)
            views.setTextViewText(R.id.widget_today_val, today)
            views.setTextViewText(R.id.widget_streak_val, streak)
            views.setTextViewText(R.id.widget_tasks_val, tasks)
            views.setTextViewText(R.id.widget_reminder_lbl, "Check-in: $intervalLabel")

            val piFlags = PendingIntent.FLAG_UPDATE_CURRENT or
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) PendingIntent.FLAG_IMMUTABLE else 0

            val openAppIntent = Intent(context, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            }
            views.setOnClickPendingIntent(
                R.id.widget_root,
                PendingIntent.getActivity(context, 100, openAppIntent, piFlags)
            )

            val quickLogIntent = Intent(context, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
                putExtra("launch_action", "quick_log")
            }
            views.setOnClickPendingIntent(
                R.id.widget_log_btn,
                PendingIntent.getActivity(context, 101, quickLogIntent, piFlags)
            )

            mgr.updateAppWidget(widgetId, views)
        }
    }

    override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
        for (id in appWidgetIds) updateWidget(context, appWidgetManager, id)
    }
}
