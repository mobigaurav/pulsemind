//
//  HealthKitViewModel.swift
//  MindPulse
//
//  Created by Gaurav Kumar on 7/13/25.
//

import Foundation
import HealthKit
import CoreData
import SwiftUI

extension HealthAlertType: Identifiable {
    var id: Int {
        switch self {
        case .requestPermission: return 1
        case .accessDenied: return 2
        }
    }
}


enum HealthAlertType {
    case requestPermission
    case accessDenied
}

class HealthKitViewModel: ObservableObject {
    @Published var stressScore: Int = -1
    @Published var heartRate: Double?
    @Published var hrv: Double?
    @Published var sleepHours: Double?
    @Published var stressHistory: [DailyStress] = []
    //@Published var isAuthorized: Bool = false
    @Published var isDenied: Bool = false
    @Published var showHealthPermissionAlert: Bool = false
    @Published var showDeniedNotice: Bool = false
    @Published var bloodOxygen: Double?
    @Published var respiratoryRate: Double?
    @Published var stepCount: Double?
    @Published var activeCalories: Double?
    
    @Published var activeAlert: HealthAlertType? = nil
    @AppStorage("hasRequestedHealthKit") private var hasRequestedHealthKit: Bool = false
    @AppStorage("isAuthorized") private var isAuthorized: Bool = false
    
    private let context = CoreDataManager.shared.container.viewContext
    
    private var observersStarted = false

    func checkAuthorizationNeeded() {
        if isAuthorized {
            loadData()
            setupObservers()
        } else {
            if !hasRequestedHealthKit {
                print(">>> Requesting HealthKit authorization")
                activeAlert = .requestPermission
            }
        }
      }
    
    func setupObservers() {
        // Observer queries live for the lifetime of the process; start them once.
        guard !observersStarted else { return }
        observersStarted = true

        // Steps
        if let stepsType = HKObjectType.quantityType(forIdentifier: .stepCount) {
            HealthKitManager.shared.observeSample(type: stepsType) {
                HealthKitManager.shared.fetchTodayStepCount { steps in
                    self.stepCount = steps
                }
            }
        }

        // Active energy
        if let kcalType = HKObjectType.quantityType(forIdentifier: .activeEnergyBurned) {
            HealthKitManager.shared.observeSample(type: kcalType) {
                HealthKitManager.shared.fetchTodayActiveEnergy { kcal in
                    self.activeCalories = kcal
                }
            }
        }

        // Heart rate
        if let hrType = HKObjectType.quantityType(forIdentifier: .heartRate) {
            HealthKitManager.shared.observeSample(type: hrType) {
                self.fetchHeartRate()
            }
        }

        // HRV
        if let hrvType = HKObjectType.quantityType(forIdentifier: .heartRateVariabilitySDNN) {
            HealthKitManager.shared.observeSample(type: hrvType) {
                self.fetchHRV()
            }
        }

        // Blood oxygen
        if let oxygenType = HKObjectType.quantityType(forIdentifier: .oxygenSaturation) {
            HealthKitManager.shared.observeSample(type: oxygenType) {
                self.fetchBloodOxygen()
            }
        }

        // Respiratory rate
        if let respType = HKObjectType.quantityType(forIdentifier: .respiratoryRate) {
            HealthKitManager.shared.observeSample(type: respType) {
                self.fetchRespiratoryRate()
            }
        }
    }


    func requestHealthAccess() {
        HealthKitManager.shared.requestAuthorization { [weak self] success in
            if success {
                self?.loadData()
                self?.isAuthorized = true
                self?.setupObservers()
            }else {
                self?.activeAlert = .accessDenied
            }
            
            self?.hasRequestedHealthKit = true
        }
    }
    
    
    func simulateStressHistory() {
        let today = Date()
        stressHistory = (0..<7).map { i in
            let randomScore = Int.random(in: 30...95)
            let date = Calendar.current.date(byAdding: .day, value: -i, to: today)!
            return DailyStress(date: date, score: randomScore)
        }.reversed()
    }
    
    func saveMoodOnlyEntry(_ mood: String) {
        let context = CoreDataManager.shared.container.viewContext
        let entry = JournalEntry(context: context)
        entry.id = UUID()
        entry.date = Date()
        entry.text = ""
        entry.mood = mood
        CoreDataManager.shared.saveContext()
    }
    
    func saveStressScoreIfNew() {
        guard stressScore >= 0 else { return }

        let today = Calendar.current.startOfDay(for: Date())

        // One record per day. Update it as better data arrives instead of
        // freezing the first (often partial) reading of the day.
        let request: NSFetchRequest<StressRecord> = StressRecord.fetchRequest()
        request.predicate = NSPredicate(format: "date == %@", today as NSDate)

        let record = (try? context.fetch(request))?.first ?? StressRecord(context: context)
        record.date = today
        record.score = Int32(stressScore)
        CoreDataManager.shared.saveContext()
    }

    func loadData() {
        fetchHeartRate()
        fetchHRV()
        fetchSleep()
        fetchBloodOxygen()
        fetchRespiratoryRate()
        fetchSteps()
        fetchActiveCalories()
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) {
               self.calculateStressScore()
               self.fetchStressHistory()   // loads for trends view
           }
    }
    
    private func fetchSteps() {
        HealthKitManager.shared.fetchTodayStepCount { steps in
            self.stepCount = steps
        }
    }

    private func fetchActiveCalories() {
        HealthKitManager.shared.fetchTodayActiveEnergy { calories in
            self.activeCalories = calories
        }
    }
    
    func calculateStressScore() {
        stressScore = StressScoreEngine.computeStressScore(
            hrv: self.hrv,
            restingHR: self.heartRate,
            sleepHours: self.sleepHours,
            sleepDate: self.sleepHours != nil ? Date() : nil,
            respiratoryRate: self.respiratoryRate,
            bloodOxygen: self.bloodOxygen
        )
        saveStressScoreIfNew()
        fetchStressHistory() // update chart
    }
    
    private func fetchBloodOxygen() {
        guard let type = HKQuantityType.quantityType(forIdentifier: .oxygenSaturation) else { return }
        HealthKitManager.shared.fetchLatestSample(of: type) { (sample: HKQuantitySample?) in
            DispatchQueue.main.async {
                // HealthKit returns a 0-1 fraction; the app stores percent (0-100).
                self.bloodOxygen = sample.map { $0.quantity.doubleValue(for: .percent()) * 100.0 }
            }
        }
    }
    

    private func fetchRespiratoryRate() {
        guard let type = HKQuantityType.quantityType(forIdentifier: .respiratoryRate) else { return }
        HealthKitManager.shared.fetchLatestSample(of: type) { (sample: HKQuantitySample?) in
            DispatchQueue.main.async {
                self.respiratoryRate = sample?.quantity.doubleValue(for: .count().unitDivided(by: .minute()))
            }
        }
    }
    
    func fetchStressHistory() {
        let request: NSFetchRequest<StressRecord> = StressRecord.fetchRequest()
        request.sortDescriptors = [NSSortDescriptor(key: "date", ascending: true)]

        // The Trends chart is "Last 7 Days".
        let calendar = Calendar.current
        if let since = calendar.date(byAdding: .day, value: -6, to: calendar.startOfDay(for: Date())) {
            request.predicate = NSPredicate(format: "date >= %@", since as NSDate)
        }

        if let records = try? context.fetch(request) {
            stressHistory = records.map {
                DailyStress(date: $0.date, score: Int($0.score))
            }
        }
    }

    func startWatchConnectivityBridge() {
        // Called on the main queue. Sleep always comes from the iPhone's own
        // HealthKit store (the Watch syncs sleep to it), never from the Watch
        // payload. The score is computed here so there is only one formula.
        WatchSessionManager.shared.healthDataHandler = { [weak self] hr, hrv, oxygen, respiratoryRate in
            guard let self = self else { return }
            self.heartRate = hr
            self.hrv = hrv
            if let oxygen = oxygen { self.bloodOxygen = oxygen }
            if let respiratoryRate = respiratoryRate { self.respiratoryRate = respiratoryRate }
            self.calculateStressScore()
        }
    }

    private func fetchHeartRate() {
        guard let type = HKQuantityType.quantityType(forIdentifier: .heartRate) else { return }
        HealthKitManager.shared.fetchLatestSample(of: type) { (sample: HKQuantitySample?) in
            DispatchQueue.main.async {
                self.heartRate = sample?.quantity.doubleValue(for: HKUnit.count().unitDivided(by: .minute()))
            }
        }
    }

    private func fetchHRV() {
        guard let type = HKQuantityType.quantityType(forIdentifier: .heartRateVariabilitySDNN) else { return }
        HealthKitManager.shared.fetchLatestSample(of: type) { (sample: HKQuantitySample?) in
            DispatchQueue.main.async {
                self.hrv = sample?.quantity.doubleValue(for: .secondUnit(with: .milli))
            }
        }
    }

    private func fetchSleep() {
        HealthKitManager.shared.fetchLastNightSleepHours { hours in
            self.sleepHours = hours
        }
    }
}

