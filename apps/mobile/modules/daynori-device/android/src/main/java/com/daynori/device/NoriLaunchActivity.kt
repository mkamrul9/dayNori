package com.daynori.device

import android.app.Activity
import android.os.Bundle

/** The last thing the widget asked for, kept until the app is ready to act on it. */
internal object NoriLaunch {
  @Volatile private var pending: String? = null
  @Volatile var onRequest: (() -> Unit)? = null

  fun request(action: String) {
    pending = action
    onRequest?.invoke()
  }

  @Synchronized
  fun take(): String? = pending.also { pending = null }
}

/**
 * Notes a widget tap, then opens the app. Android can hand a tap to a reused screen before
 * JavaScript is listening, so the request cannot travel as an extra on the main activity.
 */
class NoriLaunchActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    intent.action
      ?.removePrefix(ACTION_PREFIX)
      ?.takeIf { it == "write" || it == "talk" }
      ?.let(NoriLaunch::request)
    packageManager.getLaunchIntentForPackage(packageName)?.let(::startActivity)
    finish()
  }

  companion object {
    const val ACTION_PREFIX = "com.daynori.device.NORI_"
  }
}
