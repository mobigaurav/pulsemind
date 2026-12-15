//
//  WellnessDisclaimer.swift
//  MindPulse
//
//  Shared wellness disclaimer + crisis copy. Wording mirrors Arogya AI
//  (specs/REGULATORY.md and apps/mobile/src/calm/CrisisNote.tsx) so both apps
//  stay in sync.
//

import SwiftUI

enum WellnessCopy {
    static let disclaimer =
        "PulseMind provides general wellness and educational information based on data you share with it. It is not a medical device, does not diagnose or treat any condition, and is not a substitute for advice from a qualified healthcare professional."

    static let disclaimerShort =
        "General wellness information only. Not a medical device and not medical advice."

    static let stressScoreNote =
        "Your stress score is an estimate from heart rate, HRV and other signals. It is not a diagnosis. Talk to a healthcare professional about any health concern."

    static let crisis =
        "If this is an emergency, go to the nearest emergency room or call your local emergency number. If you are in crisis, contact local crisis or emergency services. PulseMind cannot help in an emergency."
}

/// One-line footer, safe to place under any health-derived number.
struct WellnessDisclaimerFooter: View {
    var body: some View {
        Text(WellnessCopy.disclaimerShort)
            .font(.caption)
            .foregroundColor(.secondary)
            .multilineTextAlignment(.center)
            .frame(maxWidth: .infinity)
            .padding(.horizontal)
            .accessibilityLabel(WellnessCopy.disclaimerShort)
    }
}

/// Card shown when a user picks a low mood in the journal.
struct CrisisSupportNote: View {
    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("In a crisis?")
                .font(.subheadline.bold())
                .foregroundColor(Color(red: 0.69, green: 0.25, blue: 0.24))
            Text(WellnessCopy.crisis)
                .font(.footnote)
                .foregroundColor(.secondary)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding()
        .background(Color(red: 0.97, green: 0.92, blue: 0.92))
        .cornerRadius(12)
    }
}

/// Full text, used in Settings > Important information.
struct WellnessDisclaimerDetailView: View {
    var body: some View {
        List {
            Section(header: Text("About PulseMind")) {
                Text(WellnessCopy.disclaimer)
                    .font(.callout)
            }
            Section(header: Text("Your stress score")) {
                Text(WellnessCopy.stressScoreNote)
                    .font(.callout)
            }
            Section(header: Text("In an emergency")) {
                Text(WellnessCopy.crisis)
                    .font(.callout)
            }
        }
        .navigationTitle("Important information")
        .navigationBarTitleDisplayMode(.inline)
    }
}

#Preview {
    VStack(spacing: 16) {
        WellnessDisclaimerFooter()
        CrisisSupportNote()
    }
    .padding()
}
