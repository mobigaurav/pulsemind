package expo.modules.ppgcamera

import android.Manifest
import android.content.pm.PackageManager
import androidx.core.content.ContextCompat
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class PpgCameraModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("PpgCamera")

    AsyncFunction("getPermissionStatus") {
      statusString()
    }

    AsyncFunction("requestPermissions") { promise: Promise ->
      val activity = appContext.currentActivity
      if (activity == null) {
        promise.resolve(statusString())
        return@AsyncFunction
      }
      val granted = ContextCompat.checkSelfPermission(
        activity,
        Manifest.permission.CAMERA,
      ) == PackageManager.PERMISSION_GRANTED
      if (granted) {
        promise.resolve("granted")
      } else {
        activity.requestPermissions(arrayOf(Manifest.permission.CAMERA), 7142)
        // The JS side re-reads status after the system dialog; resolve current.
        promise.resolve(statusString())
      }
    }

    View(PpgCameraView::class) {
      Events("onSample", "onReady", "onError")

      Prop("active") { view: PpgCameraView, active: Boolean ->
        view.setActive(active)
      }
      Prop("facing") { view: PpgCameraView, facing: String ->
        view.setFacing(facing)
      }
      Prop("torch") { view: PpgCameraView, torch: Boolean ->
        view.setTorch(torch)
      }
      Prop("roi") { view: PpgCameraView, roi: String ->
        view.roi = roi
      }
    }
  }

  private fun statusString(): String {
    val ctx = appContext.reactContext ?: return "undetermined"
    return if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.CAMERA)
      == PackageManager.PERMISSION_GRANTED
    ) "granted" else "denied"
  }
}
