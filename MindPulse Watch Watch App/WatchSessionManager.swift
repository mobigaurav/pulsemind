//
//  WatchSessionManager.swift
//  MindPulse Watch Watch App
//
//  Created by Gaurav Kumar on 7/18/25.
//

import WatchConnectivity

class WatchSessionManager: NSObject, WCSessionDelegate, ObservableObject {
    static let shared = WatchSessionManager()

    private override init() {
        super.init()
        activate()
    }

    private func activate() {
        guard WCSession.isSupported() else { return }
        let session = WCSession.default
        session.delegate = self
        session.activate()
    }

    /// Sends the latest readings to the iPhone. `oxygen` is percent (0-100).
    /// Only heart rate and HRV are required; the rest are included when known.
    func sendHealthData(heartRate: Double,
                        hrv: Double,
                        oxygen: Double?,
                        respiratoryRate: Double?) {
        guard WCSession.default.activationState == .activated else { return }

        var data: [String: Any] = [
            "heartRate": heartRate,
            "hrv": hrv
        ]
        if let oxygen = oxygen { data["oxygen"] = oxygen }
        if let respiratoryRate = respiratoryRate { data["respiratoryRate"] = respiratoryRate }

        if WCSession.default.isReachable {
            WCSession.default.sendMessage(data, replyHandler: nil, errorHandler: { error in
                print("Error sending health data: \(error)")
            })
        } else {
            // Latest-value-wins; delivered when the iPhone app next launches.
            do {
                try WCSession.default.updateApplicationContext(data)
            } catch {
                print("Error updating application context: \(error)")
            }
        }
    }

    func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {
        print("Watch session activated: \(activationState.rawValue)")
    }
}
