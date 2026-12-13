package com.billturn.app

import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.*
import com.facebook.react.uimanager.ViewManager
import java.io.File
import java.security.MessageDigest
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

class UpdatePackage : ReactPackage {
  override fun createNativeModules(context: ReactApplicationContext) = listOf<NativeModule>(UpdateInstaller(context), CsvDocument(context))
  override fun createViewManagers(context: ReactApplicationContext) = emptyList<ViewManager<*, *>>()
}

class UpdateInstaller(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
  private val worker = Executors.newSingleThreadExecutor()
  private val busy = AtomicBoolean()
  override fun getName() = "UpdateInstaller"
  override fun getConstants() = mutableMapOf<String, Any>("version" to BuildConfig.VERSION_NAME)

  @ReactMethod
  fun scheduleChecks(enabled: Boolean, promise: Promise) {
    try {
      ReleaseCheckJob.configure(context, enabled)
      promise.resolve(null)
    } catch (e: Exception) { promise.reject("UPDATE_JOB", "Could not change update reminders", e) }
  }

  @ReactMethod
  @Suppress("DEPRECATION")
  fun install(version: String, digest: String, promise: Promise) {
    if (!busy.compareAndSet(false, true)) {
      promise.reject("BUSY", "Already verifying")
      return
    }
    worker.execute {
      try {
        require(Regex("""\d+\.\d+\.\d+""").matches(version))
        val file = File(context.cacheDir, "releases/BillTurn-$version.apk")
        require(file.length() in 1L..150000000L)
        val sha = MessageDigest.getInstance("SHA-256")
        file.inputStream().buffered().use { input ->
          val buffer = ByteArray(65536)
          while (true) {
            val count = input.read(buffer)
            if (count < 0) break
            sha.update(buffer, 0, count)
          }
        }
        require(sha.digest().joinToString("") { "%02x".format(it) } == digest)
        val pm = context.packageManager
        val installed = pm.getPackageInfo(context.packageName, PackageManager.GET_SIGNATURES)
        val apk = requireNotNull(pm.getPackageArchiveInfo(file.path, PackageManager.GET_SIGNATURES))
        require(apk.packageName == context.packageName && apk.versionName == version && apk.versionCode > installed.versionCode)
        val signatures = requireNotNull(installed.signatures)
        require(signatures.isNotEmpty() && signatures.contentEquals(apk.signatures))
        val uri = FileProvider.getUriForFile(context, context.packageName + ".updates", file)
        context.runOnUiQueueThread {
          try {
            val host = requireNotNull(currentActivity)
            if (Build.VERSION.SDK_INT >= 26 && !pm.canRequestPackageInstalls()) {
              host.startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + context.packageName)))
              promise.resolve("permission")
            } else {
              host.startActivity(Intent(Intent.ACTION_VIEW).setDataAndType(uri, "application/vnd.android.package-archive")
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION))
              promise.resolve("installer")
            }
          } catch (e: Exception) {
            promise.reject("INSTALL", e)
          } finally { busy.set(false) }
        }
      } catch (e: Exception) {
        busy.set(false)
        promise.reject("VERIFY", e)
      }
    }
  }
}
