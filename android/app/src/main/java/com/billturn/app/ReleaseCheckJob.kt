package com.billturn.app

import android.app.*
import android.app.job.*
import android.content.*
import android.os.Build
import androidx.core.app.NotificationCompat
import org.json.JSONObject
import java.net.URL
import java.util.concurrent.Executors
import java.util.concurrent.Future
import javax.net.ssl.HttpsURLConnection

class ReleaseCheckJob : JobService() {
  companion object {
    private const val ID = 49017
    private const val CHANNEL = "app-updates"
    private const val REPO = "CraftoGamerz/BillTurn"
    private val worker = Executors.newSingleThreadExecutor()
    @Volatile var foreground = false

    fun configure(context: Context, enabled: Boolean) {
      val jobs = context.getSystemService(JobScheduler::class.java)
      context.getSharedPreferences(CHANNEL, 0).edit().putBoolean("enabled", enabled).apply()
      if (!enabled) {
        jobs.cancel(ID)
        context.getSystemService(NotificationManager::class.java).cancel(ID)
      } else if (jobs.getPendingJob(ID) == null) {
        val job = JobInfo.Builder(ID, ComponentName(context, ReleaseCheckJob::class.java))
          .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
          .setPersisted(true).setPeriodic(86_400_000L).build()
        check(jobs.schedule(job) == JobScheduler.RESULT_SUCCESS)
      }
    }
  }

  private var task: Future<*>? = null
  @Volatile private var current: JobParameters? = null
  override fun onStartJob(params: JobParameters): Boolean {
    val prefs = getSharedPreferences(CHANNEL, 0)
    val manager = getSystemService(NotificationManager::class.java)
    if (foreground || !prefs.getBoolean("enabled", false) || !manager.areNotificationsEnabled()) return false
    current = params
    task = worker.submit {
      try {
        val version = latest() ?: return@submit
        if (prefs.getString("sent", "") == version || current !== params || foreground ||
            !prefs.getBoolean("enabled", false) || !manager.areNotificationsEnabled()) return@submit
        if (Build.VERSION.SDK_INT >= 26) {
          manager.createNotificationChannel(NotificationChannel(CHANNEL, "App updates", NotificationManager.IMPORTANCE_DEFAULT))
          if (manager.getNotificationChannel(CHANNEL).importance == NotificationManager.IMPORTANCE_NONE) return@submit
        }
        val open = PendingIntent.getActivity(this, ID, Intent(this, MainActivity::class.java),
          PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val alert = NotificationCompat.Builder(this, CHANNEL)
          .setSmallIcon(R.drawable.ic_billturn_notification)
          .setContentTitle("BillTurn $version is available")
          .setContentText("See what’s new and update BillTurn.")
          .setContentIntent(open).setAutoCancel(true).build()
        if (current === params && !foreground && prefs.getBoolean("enabled",false)) {
          manager.notify(ID, alert)
          prefs.edit().putString("sent", version).apply()
        }
      } catch (_: Exception) {
        // A later periodic run can retry offline or rate-limited checks.
      } finally {
        if (current === params) jobFinished(params, false)
      }
    }
    return true
  }

  override fun onStopJob(params: JobParameters): Boolean {
    current = null
    task?.cancel(true)
    return false
  }

  private fun latest(): String? {
    val connection = URL("https://api.github.com/repos/$REPO/releases/latest").openConnection() as HttpsURLConnection
    val release = try {
      connection.connectTimeout = 10000
      connection.readTimeout = 10000
      connection.instanceFollowRedirects = false
      connection.setRequestProperty("User-Agent", "BillTurn-Android")
      if (connection.responseCode != 200) return null
      JSONObject(connection.inputStream.bufferedReader().use { it.readText() })
    } finally { connection.disconnect() }
    if (release.optBoolean("draft") || release.optBoolean("prerelease")) return null
    val tag = release.getString("tag_name")
    if (!Regex("""v(0|[1-9][0-9]{0,7})(\.(0|[1-9][0-9]{0,7})){2}""").matches(tag)) return null
    val version = tag.drop(1)
    val candidate = version.split('.').map { it.toInt() }
    val installed = BuildConfig.VERSION_NAME.split('.').map { it.toInt() }
    val difference = candidate.indices.firstOrNull { candidate[it] != installed[it] } ?: return null
    if (candidate[difference] < installed[difference]) return null
    val name = "BillTurn-$tag.apk"
    val assets = release.getJSONArray("assets")
    for (i in 0 until assets.length()) {
      val file = assets.getJSONObject(i)
      if (file.optString("name") == name && file.optString("state") == "uploaded" &&
          file.optLong("size") in 1L..150000000L &&
          file.optString("browser_download_url") == "https://github.com/$REPO/releases/download/$tag/$name" &&
          Regex("sha256:[a-f0-9]{64}").matches(file.optString("digest"))) return version
    }
    return null
  }
}
