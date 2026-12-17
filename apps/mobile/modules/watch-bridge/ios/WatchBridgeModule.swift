import ExpoModulesCore
import WatchConnectivity

/// Receives the same WatchConnectivity payloads the 2.x iPhone app handled:
/// heartRate, hrv (ms SDNN), optional oxygen percent, optional respiratory rate.
public class WatchBridgeModule: Module {
  public func definition() -> ModuleDefinition {
    Name("WatchBridge")

    Events("onReading")

    OnCreate {
      WatchBridgeSession.shared.onReading = { [weak self] payload in
        self?.sendEvent("onReading", payload)
      }
      WatchBridgeSession.shared.activate()
    }

    Function("start") {
      WatchBridgeSession.shared.activate()
    }

    AsyncFunction("getLastReading") { () -> [String: Any]? in
      WatchBridgeSession.shared.lastReading
    }
  }
}

final class WatchBridgeSession: NSObject, WCSessionDelegate {
  static let shared = WatchBridgeSession()

  var onReading: (([String: Any]) -> Void)?
  private(set) var lastReading: [String: Any]?

  func activate() {
    guard WCSession.isSupported() else { return }
    let session = WCSession.default
    session.delegate = self
    session.activate()
  }

  func session(
    _ session: WCSession,
    activationDidCompleteWith activationState: WCSessionActivationState,
    error: Error?
  ) {
    if activationState == .activated, !session.receivedApplicationContext.isEmpty {
      handle(session.receivedApplicationContext)
    }
  }

  func sessionDidBecomeInactive(_ session: WCSession) {}

  func sessionDidDeactivate(_ session: WCSession) {
    session.activate()
  }

  func session(_ session: WCSession, didReceiveMessage message: [String: Any]) {
    handle(message)
  }

  func session(_ session: WCSession, didReceiveApplicationContext applicationContext: [String: Any]) {
    handle(applicationContext)
  }

  func session(_ session: WCSession, didReceiveUserInfo userInfo: [String: Any] = [:]) {
    handle(userInfo)
  }

  private func handle(_ payload: [String: Any]) {
    guard let heartRate = double(payload["heartRate"]), let hrv = double(payload["hrv"]) else { return }
    var reading: [String: Any] = [
      "heartRate": heartRate,
      "hrv": hrv,
      "at": Date().timeIntervalSince1970 * 1000,
    ]
    if let oxygen = double(payload["oxygen"]) { reading["oxygen"] = oxygen }
    if let respiratoryRate = double(payload["respiratoryRate"]) {
      reading["respiratoryRate"] = respiratoryRate
    }
    lastReading = reading
    DispatchQueue.main.async { [weak self] in
      self?.onReading?(reading)
    }
  }

  private func double(_ value: Any?) -> Double? {
    if let number = value as? Double { return number }
    if let number = value as? Int { return Double(number) }
    if let number = value as? NSNumber { return number.doubleValue }
    return nil
  }
}
