package expo.modules.ppgcamera

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.SurfaceTexture
import android.view.Surface
import android.view.TextureView
import android.view.ViewGroup
import androidx.camera.core.Camera
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageProxy
import androidx.camera.core.Preview
import androidx.camera.core.SurfaceRequest
import androidx.camera.lifecycle.ProcessCameraProvider
import android.os.Handler
import android.os.Looper
import androidx.core.content.ContextCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleOwner
import androidx.lifecycle.LifecycleRegistry
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView
import java.util.concurrent.Executors

class PpgCameraView(context: Context, appContext: AppContext) : ExpoView(context, appContext), LifecycleOwner {
  private val onSample by EventDispatcher()
  private val onReady by EventDispatcher()
  private val onError by EventDispatcher()

  private val textureView = TextureView(context).apply {
    layoutParams = LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
  }
  private var surfaceRequest: SurfaceRequest? = null
  private var previewSurface: Surface? = null

  private val lifecycleRegistry = LifecycleRegistry(this)
  override fun getLifecycle(): Lifecycle = lifecycleRegistry

  private val analysisExecutor = Executors.newSingleThreadExecutor()
  private val mainHandler = Handler(Looper.getMainLooper())
  private var reportedAnalysisError = false
  private var camera: Camera? = null
  private var provider: ProcessCameraProvider? = null
  private var active = false
  private var facing = "back"
  private var torchOn = false
  var roi: String = "full"
  private var lastEmit = 0L

  init {
    addView(textureView)
    textureView.surfaceTextureListener = object : TextureView.SurfaceTextureListener {
      override fun onSurfaceTextureAvailable(surface: SurfaceTexture, width: Int, height: Int) {
        providePreviewSurface()
      }
      override fun onSurfaceTextureSizeChanged(surface: SurfaceTexture, width: Int, height: Int) {}
      override fun onSurfaceTextureDestroyed(surface: SurfaceTexture): Boolean {
        previewSurface?.release()
        previewSurface = null
        return true
      }
      override fun onSurfaceTextureUpdated(surface: SurfaceTexture) {}
    }
    lifecycleRegistry.currentState = Lifecycle.State.CREATED
  }

  override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
    super.onMeasure(widthMeasureSpec, heightMeasureSpec)
    textureView.measure(widthMeasureSpec, heightMeasureSpec)
  }

  override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) {
    // React Native does not lay out native children added with addView.
    textureView.layout(0, 0, right - left, bottom - top)
  }

  private fun providePreviewSurface() {
    val request = surfaceRequest ?: return
    val texture = textureView.surfaceTexture ?: return
    texture.setDefaultBufferSize(request.resolution.width, request.resolution.height)
    previewSurface?.release()
    val surface = Surface(texture)
    previewSurface = surface
    request.provideSurface(surface, ContextCompat.getMainExecutor(context)) {
      surface.release()
      if (previewSurface === surface) previewSurface = null
    }
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    lifecycleRegistry.currentState = Lifecycle.State.STARTED
    if (active) bind()
  }

  override fun onDetachedFromWindow() {
    unbind()
    lifecycleRegistry.currentState = Lifecycle.State.CREATED
    super.onDetachedFromWindow()
  }

  fun setActive(value: Boolean) {
    active = value
    if (value) bind() else unbind()
  }

  fun setFacing(value: String) {
    if (facing == value) return
    facing = value
    if (active) {
      unbind()
      bind()
    }
  }

  fun setTorch(value: Boolean) {
    torchOn = value
    camera?.cameraControl?.enableTorch(value && facing == "back")
  }

  @SuppressLint("UnsafeOptInUsageError")
  private fun bind() {
    val future = ProcessCameraProvider.getInstance(context)
    future.addListener({
      try {
        val cameraProvider = future.get()
        provider = cameraProvider
        cameraProvider.unbindAll()

        val preview = Preview.Builder().build().also { useCase ->
          useCase.setSurfaceProvider { request ->
            surfaceRequest = request
            request.addRequestCancellationListener(ContextCompat.getMainExecutor(context)) {
              if (surfaceRequest === request) surfaceRequest = null
            }
            providePreviewSurface()
          }
        }
        val analysis = ImageAnalysis.Builder()
          .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
          .setOutputImageFormat(ImageAnalysis.OUTPUT_IMAGE_FORMAT_YUV_420_888)
          .build()
        analysis.setAnalyzer(analysisExecutor) { image -> analyze(image) }

        val selector = if (facing == "front") {
          CameraSelector.DEFAULT_FRONT_CAMERA
        } else {
          CameraSelector.DEFAULT_BACK_CAMERA
        }
        camera = cameraProvider.bindToLifecycle(this, selector, preview, analysis)
        camera?.cameraControl?.enableTorch(torchOn && facing == "back")
        lifecycleRegistry.currentState = Lifecycle.State.RESUMED
        reportedAnalysisError = false
        mainHandler.post { onReady(mapOf()) }
      } catch (e: Exception) {
        mainHandler.post { onError(mapOf("message" to (e.message ?: "Camera unavailable"))) }
      }
    }, ContextCompat.getMainExecutor(context))
  }

  private fun unbind() {
    camera?.cameraControl?.enableTorch(false)
    provider?.unbindAll()
    camera = null
  }

  private fun analyze(image: ImageProxy) {
    val now = System.currentTimeMillis()
    if (now - lastEmit < 30) {
      image.close()
      return
    }
    lastEmit = now
    try {
      val yPlane = image.planes[0]
      val uPlane = image.planes[1]
      val vPlane = image.planes[2]
      val yBuf = yPlane.buffer
      val uBuf = uPlane.buffer
      val vBuf = vPlane.buffer
      val yRow = yPlane.rowStride
      val uvRow = uPlane.rowStride
      val uvPix = uPlane.pixelStride
      val width = image.width
      val height = image.height

      val (x0, y0, x1, y1) = roiRect(width, height)
      var rSum = 0.0
      var gSum = 0.0
      var bSum = 0.0
      var count = 0
      val step = 8
      var y = y0
      while (y < y1) {
        var x = x0
        while (x < x1) {
          val yIndex = y * yRow + x
          val uvIndex = (y / 2) * uvRow + (x / 2) * uvPix
          val Y = (yBuf.get(yIndex).toInt() and 0xff)
          val U = (uBuf.get(uvIndex).toInt() and 0xff) - 128
          val V = (vBuf.get(uvIndex).toInt() and 0xff) - 128
          val r = (Y + 1.370705 * V).coerceIn(0.0, 255.0)
          val g = (Y - 0.337633 * U - 0.698001 * V).coerceIn(0.0, 255.0)
          val b = (Y + 1.732446 * U).coerceIn(0.0, 255.0)
          rSum += r
          gSum += g
          bSum += b
          count += 1
          x += step
        }
        y += step
      }
      if (count > 0) {
        val sample = mapOf(
          "t" to now.toDouble(),
          "r" to rSum / count,
          "g" to gSum / count,
          "b" to bSum / count,
        )
        // Expo view events must be delivered on the main thread.
        mainHandler.post { onSample(sample) }
      }
    } catch (e: Exception) {
      if (!reportedAnalysisError) {
        reportedAnalysisError = true
        mainHandler.post { onError(mapOf("message" to (e.message ?: "Could not read camera frames"))) }
      }
    } finally {
      image.close()
    }
  }

  private fun roiRect(width: Int, height: Int): IntArray {
    // Analysis frames arrive in sensor orientation (rotated vs. portrait), so use a
    // centred box: it covers nose and cheeks whichever way the frame is rotated.
    return if (roi == "face") {
      intArrayOf(
        (width * 0.35).toInt(),
        (height * 0.35).toInt(),
        (width * 0.65).toInt(),
        (height * 0.65).toInt(),
      )
    } else {
      intArrayOf(0, 0, width, height)
    }
  }
}
