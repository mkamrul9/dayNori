package com.daynori.device

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.text.format.DateFormat
import android.view.View
import android.widget.RemoteViews
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * A bar on the home screen that opens Nori ready to type or to listen.
 *
 * It holds only a count and a time. Titles stay in the encrypted database, because a home
 * screen can be seen by anyone holding the phone.
 */
class NoriWidgetProvider : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    ids.forEach { manager.updateAppWidget(it, render(context)) }
  }

  companion object {
    const val EXTRA_ACTION = "daynori.launchAction"
    private const val PREFS = "daynori_widget"

    fun save(context: Context, date: String, left: Int, nextAlarmAt: Long?) {
      context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
        .putString("date", date)
        .putInt("left", left)
        .putLong("nextAlarmAt", nextAlarmAt ?: 0L)
        .apply()
      refresh(context)
    }

    fun clear(context: Context) {
      context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().clear().apply()
      refresh(context)
    }

    private fun refresh(context: Context) {
      val manager = AppWidgetManager.getInstance(context) ?: return
      val ids = manager.getAppWidgetIds(ComponentName(context, NoriWidgetProvider::class.java))
      ids.forEach { manager.updateAppWidget(it, render(context)) }
    }

    private fun render(context: Context): RemoteViews {
      val views = RemoteViews(context.packageName, R.layout.daynori_nori_widget)
      views.setOnClickPendingIntent(R.id.daynori_widget_write, open(context, "write", 1))
      views.setOnClickPendingIntent(R.id.daynori_widget_talk, open(context, "talk", 2))
      val summary = summary(context)
      views.setTextViewText(R.id.daynori_widget_summary, summary)
      views.setViewVisibility(
        R.id.daynori_widget_summary,
        if (summary.isEmpty()) View.GONE else View.VISIBLE
      )
      return views
    }

    /** Yesterday's count would be wrong today, so an old summary is left out. */
    private fun summary(context: Context): String {
      val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
      val parts = mutableListOf<String>()
      val today = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
      val left = prefs.getInt("left", 0)
      if (prefs.getString("date", null) == today && left > 0) {
        parts += context.resources.getQuantityString(R.plurals.daynori_widget_left, left, left)
      }
      val nextAlarmAt = prefs.getLong("nextAlarmAt", 0L)
      val untilAlarm = nextAlarmAt - System.currentTimeMillis()
      if (untilAlarm in 1..DAY_MS) {
        val time = DateFormat.getTimeFormat(context).format(Date(nextAlarmAt))
        parts += context.getString(R.string.daynori_widget_alarm, time)
      }
      return parts.joinToString(" · ")
    }

    private const val DAY_MS = 24 * 60 * 60 * 1000L

    private fun open(context: Context, action: String, requestCode: Int): PendingIntent {
      val intent = Intent(context, NoriLaunchActivity::class.java)
        .setAction(NoriLaunchActivity.ACTION_PREFIX + action)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      return PendingIntent.getActivity(
        context,
        requestCode,
        intent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      )
    }
  }
}
