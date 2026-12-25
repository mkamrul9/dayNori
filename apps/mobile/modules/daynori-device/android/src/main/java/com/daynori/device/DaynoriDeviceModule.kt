package com.daynori.device

import android.app.Activity
import android.app.AlarmManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.speech.RecognizerIntent
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private const val REQUEST_SPEECH = 47110

class SpeechUnavailableException : CodedException("Speech input is not available on this phone.")

/** Android features Expo does not provide: system speech input, exact alarms, and the widget. */
class DaynoriDeviceModule : Module() {
  private var pendingSpeech: Promise? = null

  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("DaynoriDevice")
    Events("onLaunchAction")

    Function("isSpeechAvailable") {
      speechIntent("", null).resolveActivity(context.packageManager) != null
    }

    // Uses Android's own speech screen, so Daynori never records or keeps the audio.
    AsyncFunction("recognizeSpeech") { prompt: String, language: String?, promise: Promise ->
      val activity = appContext.currentActivity ?: throw Exceptions.MissingActivity()
      pendingSpeech?.resolve(null)
      pendingSpeech = promise
      try {
        activity.startActivityForResult(speechIntent(prompt, language), REQUEST_SPEECH)
      } catch (_: android.content.ActivityNotFoundException) {
        pendingSpeech = null
        promise.reject(SpeechUnavailableException())
      }
    }.runOnQueue(Queues.MAIN)

    OnActivityResult { _, payload ->
      if (payload.requestCode == REQUEST_SPEECH) {
        val heard = payload.data
          ?.takeIf { payload.resultCode == Activity.RESULT_OK }
          ?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)
          ?.firstOrNull()
        pendingSpeech?.resolve(heard)
        pendingSpeech = null
      }
    }

    OnCreate {
      NoriLaunch.onRequest = { sendEvent("onLaunchAction") }
    }

    OnDestroy {
      NoriLaunch.onRequest = null
    }

    /** What the widget asked for; answered once. */
    Function("takeLaunchAction") { NoriLaunch.take() }

    /** Height of the status and navigation bars in dp, or null before the window is laid out. */
    Function("getSystemBars") {
      val view = appContext.currentActivity?.window?.decorView
      view?.let(ViewCompat::getRootWindowInsets)?.let { insets ->
        val bars = insets.getInsets(
          WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
        )
        val density = view.resources.displayMetrics.density
        mapOf("top" to bars.top / density, "bottom" to bars.bottom / density)
      }
    }

    Function("canRingExactly") {
      Build.VERSION.SDK_INT < Build.VERSION_CODES.S ||
        (context.getSystemService(Context.ALARM_SERVICE) as AlarmManager).canScheduleExactAlarms()
    }

    AsyncFunction("openExactAlarmSettings") {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        context.startActivity(
          Intent(
            Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,
            Uri.parse("package:${context.packageName}")
          ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        )
      }
    }

    Function("setWidgetSummary") { date: String, left: Int, nextAlarmAt: Double? ->
      NoriWidgetProvider.save(context, date, left, nextAlarmAt?.toLong())
    }

    Function("clearWidget") {
      NoriWidgetProvider.clear(context)
    }
  }

  private fun speechIntent(prompt: String, language: String?) =
    Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
      putExtra(
        RecognizerIntent.EXTRA_LANGUAGE_MODEL,
        RecognizerIntent.LANGUAGE_MODEL_FREE_FORM
      )
      putExtra(RecognizerIntent.EXTRA_PROMPT, prompt)
      putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
      if (language != null) putExtra(RecognizerIntent.EXTRA_LANGUAGE, language)
    }
}
