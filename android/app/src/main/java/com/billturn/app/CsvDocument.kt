package com.billturn.app

import android.app.Activity
import android.content.Intent
import android.net.Uri
import com.facebook.react.bridge.*
import java.util.concurrent.Executors

/** Only accepts the destination granted by the current system picker. */
class CsvDocument(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
  private val request = 50319
  private var chooser: Promise? = null
  private var destination: Uri? = null
  private val writer = Executors.newSingleThreadExecutor()
  private val listener = object : BaseActivityEventListener() {
    override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
      if (requestCode != request) return
      synchronized(this@CsvDocument) {
        val result = chooser ?: return
        chooser = null
        val uri = data?.data
        if (resultCode == Activity.RESULT_CANCELED) result.resolve(false)
        else if (resultCode != Activity.RESULT_OK || uri == null || uri.scheme != "content")
          result.reject("CSV_PICK", "Select a writable file and try again.")
        else {
          destination = uri
          result.resolve(true)
        }
      }
    }
  }

  init { context.addActivityEventListener(listener) }
  override fun getName() = "CsvDocument"

  @ReactMethod
  @Synchronized
  fun choose(filename: String, promise: Promise) {
    if (chooser != null || destination != null) {
      promise.reject("CSV_BUSY", "Another export is already open.")
      return
    }
    chooser = promise
    try {
      val pick = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
        addCategory(Intent.CATEGORY_OPENABLE)
        type = "text/csv"
        putExtra(Intent.EXTRA_TITLE, filename)
      }
      requireNotNull(currentActivity).startActivityForResult(pick, request)
    } catch (_: Exception) {
      chooser = null
      promise.reject("CSV_PICK", "Could not open the Android file picker.")
    }
  }

  @ReactMethod
  @Synchronized
  fun complete(csv: String?, promise: Promise) {
    val uri = destination
    destination = null
    if (uri == null) {
      promise.reject("CSV_DEST", "Select a new destination.")
      return
    }
    writer.execute {
      try {
        if (csv != null) {
          requireNotNull(context.contentResolver.openOutputStream(uri,"w")).use { out ->
            out.write(csv.toByteArray(Charsets.UTF_8))
          }
        } else {
          // CREATE_DOCUMENT always gives us a new file. Remove its empty placeholder.
          runCatching { android.provider.DocumentsContract.deleteDocument(context.contentResolver, uri) }
        }
        promise.resolve(null)
      } catch (_: Exception) {
        promise.reject("CSV_WRITE", "Could not save the CSV. Check storage or choose another location.")
      }
    }
  }

  override fun invalidate() {
    context.removeActivityEventListener(listener)
    writer.shutdown()
    super.invalidate()
  }
}
