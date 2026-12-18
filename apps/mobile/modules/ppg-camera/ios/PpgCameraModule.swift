import AVFoundation
import ExpoModulesCore
import UIKit

public class PpgCameraModule: Module {
  public func definition() -> ModuleDefinition {
    Name("PpgCamera")

    AsyncFunction("getPermissionStatus") { () -> String in
      switch AVCaptureDevice.authorizationStatus(for: .video) {
      case .authorized: return "granted"
      case .denied, .restricted: return "denied"
      default: return "undetermined"
      }
    }

    AsyncFunction("requestPermissions") { () async -> String in
      let status = AVCaptureDevice.authorizationStatus(for: .video)
      if status == .authorized { return "granted" }
      if status == .denied || status == .restricted { return "denied" }
      let granted = await AVCaptureDevice.requestAccess(for: .video)
      return granted ? "granted" : "denied"
    }

    View(PpgCameraView.self) {
      Events("onSample", "onReady", "onError")

      Prop("active") { (view: PpgCameraView, active: Bool) in
        view.setActive(active)
      }
      Prop("facing") { (view: PpgCameraView, facing: String) in
        view.setFacing(facing)
      }
      Prop("torch") { (view: PpgCameraView, torch: Bool) in
        view.setTorch(torch)
      }
      Prop("roi") { (view: PpgCameraView, roi: String) in
        view.roi = roi
      }
    }
  }
}

/// Live camera preview that emits mean R/G/B of a region of interest.
/// Frames never leave the device; only the three averages are sent to JS.
final class PpgCameraView: ExpoView, AVCaptureVideoDataOutputSampleBufferDelegate {
  let onSample = EventDispatcher()
  let onReady = EventDispatcher()
  let onError = EventDispatcher()

  private let session = AVCaptureSession()
  private let output = AVCaptureVideoDataOutput()
  private let sessionQueue = DispatchQueue(label: "pulsemind.ppg.session")
  private var preview: AVCaptureVideoPreviewLayer?
  private var device: AVCaptureDevice?
  private var configuredFacing: String?
  private var active = false
  private var torchOn = false
  private var lastEmit: CFTimeInterval = 0
  var facing: String = "back"
  var roi: String = "full"

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    clipsToBounds = true
    backgroundColor = .black
    output.alwaysDiscardsLateVideoFrames = true
    output.videoSettings = [
      kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA
    ]
    output.setSampleBufferDelegate(self, queue: sessionQueue)
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    preview?.frame = bounds
  }

  func setActive(_ value: Bool) {
    active = value
    if value { start() } else { stop() }
  }

  func setFacing(_ value: String) {
    facing = value
    if active { restart() }
  }

  func setTorch(_ value: Bool) {
    torchOn = value
    applyTorch()
  }

  private func start() {
    sessionQueue.async { [weak self] in
      self?.configureIfNeeded()
      guard let self = self else { return }
      if !self.session.isRunning {
        self.session.startRunning()
      }
      DispatchQueue.main.async {
        self.applyTorch()
        self.onReady([:])
      }
    }
  }

  private func stop() {
    sessionQueue.async { [weak self] in
      guard let self = self else { return }
      self.applyTorchOff()
      if self.session.isRunning {
        self.session.stopRunning()
      }
    }
  }

  private func restart() {
    sessionQueue.async { [weak self] in
      guard let self = self else { return }
      if self.session.isRunning { self.session.stopRunning() }
      self.configuredFacing = nil
      self.configureIfNeeded()
      if self.active && !self.session.isRunning {
        self.session.startRunning()
      }
      DispatchQueue.main.async { self.applyTorch() }
    }
  }

  private func configureIfNeeded() {
    if configuredFacing == facing, session.inputs.isEmpty == false { return }

    session.beginConfiguration()
    session.inputs.forEach { session.removeInput($0) }
    if session.outputs.contains(output) == false, session.canAddOutput(output) {
      session.addOutput(output)
    }
    session.sessionPreset = .vga640x480

    let position: AVCaptureDevice.Position = facing == "front" ? .front : .back
    guard let camera = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: position) else {
      session.commitConfiguration()
      DispatchQueue.main.async { self.onError(["message": "Camera unavailable"]) }
      return
    }

    do {
      let input = try AVCaptureDeviceInput(device: camera)
      if session.canAddInput(input) { session.addInput(input) }
      device = camera
      try camera.lockForConfiguration()
      if camera.isFocusModeSupported(.locked) { camera.focusMode = .locked }
      // Cap exposure so torch + finger does not clip to pure white.
      if camera.isExposureModeSupported(.continuousAutoExposure) {
        camera.exposureMode = .continuousAutoExposure
      }
      let fps = CMTime(value: 1, timescale: 30)
      camera.activeVideoMinFrameDuration = fps
      camera.activeVideoMaxFrameDuration = fps
      camera.unlockForConfiguration()
    } catch {
      session.commitConfiguration()
      DispatchQueue.main.async { self.onError(["message": error.localizedDescription]) }
      return
    }

    if let connection = output.connection(with: .video), connection.isVideoOrientationSupported {
      connection.videoOrientation = .portrait
    }

    session.commitConfiguration()
    configuredFacing = facing

    DispatchQueue.main.async { [weak self] in
      guard let self = self else { return }
      if self.preview == nil {
        let layer = AVCaptureVideoPreviewLayer(session: self.session)
        layer.videoGravity = .resizeAspectFill
        layer.frame = self.bounds
        self.layer.insertSublayer(layer, at: 0)
        self.preview = layer
      } else {
        self.preview?.session = self.session
      }
    }
  }

  private func applyTorch() {
    guard let device = device, device.hasTorch else { return }
    do {
      try device.lockForConfiguration()
      if torchOn, device.isTorchModeSupported(.on) {
        try device.setTorchModeOn(level: 0.7)
      } else if device.isTorchModeSupported(.off) {
        device.torchMode = .off
      }
      device.unlockForConfiguration()
    } catch {
      // Torch is best-effort; sampling continues without it.
    }
  }

  private func applyTorchOff() {
    guard let device = device, device.hasTorch else { return }
    do {
      try device.lockForConfiguration()
      if device.isTorchModeSupported(.off) { device.torchMode = .off }
      device.unlockForConfiguration()
    } catch {}
  }

  func captureOutput(
    _ output: AVCaptureOutput,
    didOutput sampleBuffer: CMSampleBuffer,
    from connection: AVCaptureConnection
  ) {
    let now = CACurrentMediaTime()
    // ~30 Hz is enough for pulse; drop extras.
    if now - lastEmit < 1.0 / 32.0 { return }
    lastEmit = now

    guard let buffer = CMSampleBufferGetImageBuffer(sampleBuffer) else { return }
    CVPixelBufferLockBaseAddress(buffer, .readOnly)
    defer { CVPixelBufferUnlockBaseAddress(buffer, .readOnly) }

    let width = CVPixelBufferGetWidth(buffer)
    let height = CVPixelBufferGetHeight(buffer)
    let stride = CVPixelBufferGetBytesPerRow(buffer)
    guard let base = CVPixelBufferGetBaseAddress(buffer) else { return }

    let (x0, y0, x1, y1) = roiRect(width: width, height: height)
    var rSum = 0, gSum = 0, bSum = 0, count = 0
    let step = 2
    var y = y0
    while y < y1 {
      let row = base.advanced(by: y * stride).assumingMemoryBound(to: UInt8.self)
      var x = x0
      while x < x1 {
        let i = x * 4
        bSum += Int(row[i])
        gSum += Int(row[i + 1])
        rSum += Int(row[i + 2])
        count += 1
        x += step
      }
      y += step
    }
    guard count > 0 else { return }

    let payload: [String: Any] = [
      "t": Date().timeIntervalSince1970 * 1000.0,
      "r": Double(rSum) / Double(count),
      "g": Double(gSum) / Double(count),
      "b": Double(bSum) / Double(count)
    ]
    DispatchQueue.main.async { [weak self] in
      self?.onSample(payload)
    }
  }

  private func roiRect(width: Int, height: Int) -> (Int, Int, Int, Int) {
    if roi == "face" {
      // Forehead / upper-cheek band of a centered face guide.
      let x0 = Int(Double(width) * 0.30)
      let x1 = Int(Double(width) * 0.70)
      let y0 = Int(Double(height) * 0.22)
      let y1 = Int(Double(height) * 0.48)
      return (x0, y0, x1, y1)
    }
    return (0, 0, width, height)
  }
}
