//
//  HealthKitManager.swift
//  MindPulse
//
//  Created by Gaurav Kumar on 7/13/25.
//

import HealthKit

extension HealthKitManager {
    func fetchTodayStepCount(completion: @escaping (Double) -> Void) {
        guard let type = HKQuantityType.quantityType(forIdentifier: .stepCount) else { return }
        fetchSumForToday(of: type, unit: .count(), completion: completion)
    }
    
    func fetchTodayActiveEnergy(completion: @escaping (Double) -> Void) {
        guard let type = HKQuantityType.quantityType(forIdentifier: .activeEnergyBurned) else { return }
        fetchSumForToday(of: type, unit: .kilocalorie(), completion: completion)
    }
    
    private func fetchSumForToday(of type: HKQuantityType, unit: HKUnit, completion: @escaping (Double) -> Void) {
        let calendar = Calendar.current
        let startOfDay = calendar.startOfDay(for: Date())
        let predicate = HKQuery.predicateForSamples(withStart: startOfDay, end: Date(), options: .strictStartDate)
        
        let query = HKStatisticsQuery(quantityType: type, quantitySamplePredicate: predicate, options: .cumulativeSum) { _, result, _ in
            let value = result?.sumQuantity()?.doubleValue(for: unit) ?? 0
            DispatchQueue.main.async {
                completion(value)
            }
        }
        healthStore.execute(query)
    }
    
    /// Total time asleep for "last night": from 6 pm yesterday to now, merging
    /// overlapping samples (Watch + iPhone can both write sleep) and ignoring
    /// in-bed / awake segments. Returns hours, or nil when there is no data.
    func fetchLastNightSleepHours(completion: @escaping (Double?) -> Void) {
        guard let type = HKCategoryType.categoryType(forIdentifier: .sleepAnalysis) else {
            completion(nil)
            return
        }
        let calendar = Calendar.current
        let startOfToday = calendar.startOfDay(for: Date())
        let windowStart = calendar.date(byAdding: .hour, value: -6, to: startOfToday) ?? startOfToday
        let predicate = HKQuery.predicateForSamples(withStart: windowStart, end: Date(), options: [])

        let query = HKSampleQuery(sampleType: type, predicate: predicate, limit: HKObjectQueryNoLimit, sortDescriptors: nil) { _, samples, _ in
            let asleepValues: Set<Int> = [
                HKCategoryValueSleepAnalysis.asleepUnspecified.rawValue,
                HKCategoryValueSleepAnalysis.asleepCore.rawValue,
                HKCategoryValueSleepAnalysis.asleepDeep.rawValue,
                HKCategoryValueSleepAnalysis.asleepREM.rawValue
            ]
            let intervals = (samples as? [HKCategorySample] ?? [])
                .filter { asleepValues.contains($0.value) }
                .map { ($0.startDate, $0.endDate) }
                .sorted { $0.0 < $1.0 }

            // Merge overlapping intervals so nothing is double counted.
            var merged: [(Date, Date)] = []
            for interval in intervals {
                if let last = merged.last, interval.0 <= last.1 {
                    merged[merged.count - 1].1 = max(last.1, interval.1)
                } else {
                    merged.append(interval)
                }
            }
            let seconds = merged.reduce(0.0) { $0 + $1.1.timeIntervalSince($1.0) }
            DispatchQueue.main.async {
                completion(seconds > 0 ? seconds / 3600.0 : nil)
            }
        }
        healthStore.execute(query)
    }

    func observeSample(type: HKSampleType, updateHandler: @escaping () -> Void) {
        let query = HKObserverQuery(sampleType: type, predicate: nil) { _, completionHandler, error in
            // HealthKit requires the completion handler to be called, otherwise
            // background delivery is throttled and eventually stops.
            defer { completionHandler() }
            if let error = error {
                print("Observer error: \(error.localizedDescription)")
                return
            }
            DispatchQueue.main.async {
                updateHandler()
            }
        }
        healthStore.execute(query)
        healthStore.enableBackgroundDelivery(for: type, frequency: .immediate) { success, error in
            if !success {
                print("Failed enabling background delivery: \(String(describing: error))")
            }
        }
    }

}


final class HealthKitManager {
    static let shared = HealthKitManager()
    private let healthStore = HKHealthStore()
    
    private init() {}

    let readTypes: Set<HKSampleType> = Set([
        HKObjectType.quantityType(forIdentifier: .heartRate),
        HKObjectType.quantityType(forIdentifier: .heartRateVariabilitySDNN),
        HKObjectType.categoryType(forIdentifier: .sleepAnalysis),
        HKObjectType.quantityType(forIdentifier: .respiratoryRate),
        HKObjectType.quantityType(forIdentifier: .oxygenSaturation),
        HKObjectType.quantityType(forIdentifier: .stepCount),
        HKObjectType.quantityType(forIdentifier: .activeEnergyBurned)
    ].compactMap { $0 })

    func requestAuthorization(completion: @escaping (Bool) -> Void) {
        healthStore.requestAuthorization(toShare: nil, read: readTypes) { success, _ in
            DispatchQueue.main.async {
                completion(success)
            }
        }
    }
    
    func fetchLatestSample<T: HKSample>(of type: HKSampleType, completion: @escaping (T?) -> Void) {
        let sortDescriptor = NSSortDescriptor(key: HKSampleSortIdentifierEndDate, ascending: false)
        let query = HKSampleQuery(sampleType: type, predicate: nil, limit: 1, sortDescriptors: [sortDescriptor]) { _, samples, _ in
            completion(samples?.first as? T)
        }
        healthStore.execute(query)
    }
}

