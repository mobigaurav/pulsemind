//
//  WatchSessionManager.swift
//  MindPulse
//
//  Created by Gaurav Kumar on 7/13/25.
//

import WatchConnectivity

class WatchSessionManager: NSObject, WCSessionDelegate, ObservableObject {
    static let shared = WatchSessionManager()
    private override init() { super.init() }

    /// Always invoked on the main queue. `oxygen` is percent (0-100),
    /// `respiratoryRate` is breaths/min. Both are optional because the Watch
    /// only sends the values it actually has.
    var healthDataHandler: ((_ hr: Double, _ hrv: Double,
                             _ oxygen: Double?, _ respiratoryRate: Double?) -> Void)?

    func activate() {
        guard WCSession.isSupported() else { return }
        let session = WCSession.default
        session.delegate = self
        session.activate()
    }

    func sendMoodToiPhone(_ mood: String) {
        if WCSession.default.isReachable {
            WCSession.default.sendMessage(["mood": mood], replyHandler: nil)
        }
    }

    // MARK: WCSessionDelegate
    func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {
        // Pick up the last context the Watch sent while the phone app was not running.
        if activationState == .activated, !session.receivedApplicationContext.isEmpty {
            handle(payload: session.receivedApplicationContext)
        }
    }

    func sessionDidBecomeInactive(_ session: WCSession) { }

    func sessionDidDeactivate(_ session: WCSession) {
        // Required after the user switches to a different paired Watch.
        session.activate()
    }

    func session(_ session: WCSession, didReceiveMessage message: [String : Any]) {
        handle(payload: message)
    }

    func session(_ session: WCSession, didReceiveApplicationContext applicationContext: [String : Any]) {
        handle(payload: applicationContext)
    }

    func session(_ session: WCSession, didReceiveUserInfo userInfo: [String : Any] = [:]) {
        handle(payload: userInfo)
    }

    // MARK: Payload handling
    private func handle(payload: [String: Any]) {
        // WatchConnectivity delivers on a background queue. Core Data's
        // viewContext and our @Published state must only be touched on main.
        DispatchQueue.main.async { [weak self] in
            if let mood = payload["mood"] as? String {
                JournalManager.shared.saveMoodOnlyEntry(mood)
            }

            if let hr = payload["heartRate"] as? Double,
               let hrv = payload["hrv"] as? Double {
                let oxygen = payload["oxygen"] as? Double
                let respiratoryRate = payload["respiratoryRate"] as? Double
                self?.healthDataHandler?(hr, hrv, oxygen, respiratoryRate)
            }
        }
    }
}

extension Notification.Name {
    static let watchDataUpdated = Notification.Name("watchDataUpdated")
}
