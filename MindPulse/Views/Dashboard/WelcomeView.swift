//
//  WelcomeView.swift
//  MindPulse
//
//  Created by Gaurav Kumar on 8/19/25.
//

import SwiftUI

struct WelcomeView: View {
    @EnvironmentObject var appState: AppStateViewModel
    @EnvironmentObject var authViewModel: AuthViewModel
    
    var body: some View {
        ZStack {
            LinearGradient(
                gradient: Gradient(colors: [Color("AccentColor"), .white]),
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            )
            .ignoresSafeArea()

            VStack(spacing: 24) {
                Spacer()
                
                Image("pulsemind")
                    .resizable()
                    .scaledToFit()
                    .frame(width: 120, height: 120)
                    .shadow(radius: 10)
                
                Text("Welcome to PulseMind")
                    .font(.largeTitle)
                    .fontWeight(.bold)
                    .multilineTextAlignment(.center)
                    .padding(.horizontal)
                    .foregroundColor(.primary)
                
                Text("Your personal wellness companion for stress, heart rate, and mindfulness.")
                    .font(.body)
                    .multilineTextAlignment(.center)
                    .foregroundColor(.secondary)
                    .padding(.horizontal)

                Spacer()
                
                VStack(spacing: 12) {
                    Button(action: {
                        appState.isGuest = true
                        appState.evaluateLaunchDestination()
                    }) {
                        Text("Get Started")
                            .fontWeight(.semibold)
                            .frame(maxWidth: .infinity)
                            .padding()
                            .background(Color.accentColor)
                            .foregroundColor(.white)
                            .cornerRadius(12)
                    }

                    Text("No account needed. Your journal and scores stay on this device.")
                        .font(.footnote)
                        .foregroundColor(.secondary)
                        .multilineTextAlignment(.center)

                    WellnessDisclaimerFooter()
                        .padding(.top, 4)
                }
                .padding(.horizontal)

                Spacer()
            }
            .padding()
        }
    }
}



#Preview {
    WelcomeView()
}
