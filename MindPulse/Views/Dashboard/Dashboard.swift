//
//  Dashboard.swift
//  MindPulse
//
//  Created by Gaurav Kumar on 7/13/25.
//
import SwiftUI

struct DashboardView: View {
    @ObservedObject var viewModel: HealthKitViewModel
    @ObservedObject var journalViewModel: JournalingViewModel
    @State private var showStressInfo = false
    
    var body: some View {
        NavigationView {
            ZStack {
                LinearGradient(
                    gradient: Gradient(colors: [Color("AccentColor"), Color.white]),
                    startPoint: .topLeading,
                    endPoint: .bottomTrailing
                )
                .edgesIgnoringSafeArea(.all)
                ScrollView {
                    VStack(alignment: .leading, spacing: 20) {
                        // Daily Affirmation
                        DailyAffirmationCardView()
                        // Quick Actions
                        QuickActionsView()
                        // Health Metrics
                        Group {
                            HStack {
                                MetricCardView(title: "Heart Rate", value: viewModel.heartRate, unit: "BPM", color: .red)
                                MetricCardView(title: "HRV", value: viewModel.hrv, unit: "ms", color: .blue)
                            }
                            
                            HStack {
                                if let steps = viewModel.stepCount {
                                    MetricCardView(title: "Steps", value: steps, unit: "steps", color: .green)
                                }
                                if let calories = viewModel.activeCalories {
                                    MetricCardView(title: "Calories", value: calories, unit: "kcal", color: .pink)
                                }
                            }
                            
                            HStack {
                                MetricCardView(title: "Sleep Duration", value: viewModel.sleepHours, unit: "hrs", color: .purple)
                                if let oxygen = viewModel.bloodOxygen {
                                    MetricCardView(title: "Blood Oxygen", value: oxygen, unit: "%", color: .teal)
                                }
                            }
                            
                            HStack {
                                if let breathRate = viewModel.respiratoryRate {
                                    MetricCardView(title: "Respiratory Rate", value: breathRate, unit: "breaths/min", color: .mint)
                                }
                                MetricCardView(
                                    title: "Stress Score",
                                    value: viewModel.stressScore >= 0 ? Double(viewModel.stressScore) : nil,
                                    unit: "/100",
                                    color: .orange
                                )
                                .onTapGesture {
                                    showStressInfo = true
                                }
                                .sheet(isPresented: $showStressInfo) {
                                    VStack(spacing: 16) {
                                        Text("How is Stress Score Calculated?")
                                            .font(.headline)
                                        
                                        Text("""
                                           Your stress score (out of 100) is calculated using:
                                           - Heart Rate (BPM)
                                           - Heart Rate Variability (HRV)
                                           - Respiratory Rate
                                           - Sleep Duration
                                           
                                           Higher HRV and longer sleep generally reduce your stress score, while elevated heart rate and respiratory rate can increase it.

                                           \(WellnessCopy.stressScoreNote)
                                           """)
                                        .font(.callout)
                                        .padding()
                                        
                                        Button("Close") {
                                            showStressInfo = false
                                        }
                                        .padding()
                                    }
                                    .padding()
                                }
                            }
                            
                        }
                        
                        // Mood Summary
                        if !journalViewModel.recentMoods.isEmpty {
                            MoodSummaryScrollView(moods: journalViewModel.recentMoods)
                        }

                        WellnessDisclaimerFooter()
                    }
                    .padding()
                }
                .navigationTitle("PulseMind")
            }
        }
        .onAppear {
            viewModel.checkAuthorizationNeeded()
            viewModel.startWatchConnectivityBridge()
            journalViewModel.fetchRecentMoods()
        }
        .alert(item: $viewModel.activeAlert) { alertType in
            switch alertType {
            case .requestPermission:
                return Alert(
                    title: Text("Health Access Needed"),
                    message: Text("PulseMind uses Apple Health data (like HRV, sleep, and heart rate) to calculate your stress score. Your data stays private on your device."),
                    dismissButton: .default(Text("Continue")) {
                       viewModel.requestHealthAccess()
                   }
                )
            case .accessDenied:
                return Alert(
                    title: Text("Health Access Denied"),
                    message: Text("You can enable access anytime in Settings → Privacy → Health → PulseMind."),
                    primaryButton: .default(Text("Open Settings")) {
                        if let url = URL(string: UIApplication.openSettingsURLString) {
                            UIApplication.shared.open(url)
                        }
                    },
                    secondaryButton: .cancel(Text("Not Now"))
                )
            }
        }
    }
}



#Preview {
    DashboardView(viewModel: .init(), journalViewModel: .init())
}
