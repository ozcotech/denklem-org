// Runs the app's own, unchanged files on the Mac and writes their results, one JSON line per question. check.mjs asks
// the website the same questions and compares every number and every text of an amount or a date.

import Foundation

let types: [DisputeType] = [.workerEmployer, .commercial, .consumer, .rent, .partnershipDissolution,
                            .condominium, .neighbor, .agriculturalProduction, .family, .other]

func use(_ language: String) {
    UserDefaults.standard.register(defaults: [AppConstants.UserDefaultsKeys.selectedLanguage: language])
}

func write(_ line: [String: Any]) {
    let data = try! JSONSerialization.data(withJSONObject: line, options: [.sortedKeys, .withoutEscapingSlashes])
    FileHandle.standardOutput.write(data + Data("\n".utf8))
}

/// The amounts as the app shows them, in both languages of the website
func texts(_ amounts: [Double]) -> [String: [String]] {
    var result: [String: [String]] = [:]
    for language in ["tr", "en"] {
        use(language)
        result[language] = amounts.map { LocalizationHelper.formatCurrency($0) }
    }
    return result
}

// MARK: - Mediation Fee

var amounts: [Double] = [0, 0.001, 0.01, 0.1, 1, 99.99, 1_000, 9_999.99, 85_000, 150_000, 149_999.99, 2_500_000,
                         999_999_998.99, 999_999_999, 999_999_999.99, 1_000_000_000]
// Around every limit of the tariffs
for year in TariffYear.allCases {
    for bracket in year.getTariffProtocol().brackets where bracket.limit.isFinite {
        amounts += [bracket.limit - 0.01, bracket.limit, bracket.limit + 0.01, bracket.limit + 12_345.67]
    }
}
// Fixed "random" amounts with kurus
var seed: UInt64 = 2027
for _ in 0..<400 {
    seed = seed &* 6_364_136_223_846_793_005 &+ 1_442_695_040_888_963_407
    let digits = Double((seed >> 40) % 9) + 1
    amounts.append((pow(10, digits) * Double((seed >> 20) & 0xFFFFF) / 1_048_576 * 100).rounded() / 100)
}
amounts = Array(Set(amounts)).sorted()

func ask(_ year: TariffYear, _ type: Int, monetary: Bool, agreed: Bool, parties: Int, amount: Double) {
    let question: [Any] = [year.rawValue, type, monetary ? 1 : 0, agreed ? 1 : 0, parties, amount]
    let requiresAmount = monetary && agreed
    if requiresAmount, amount < ValidationConstants.Amount.minimum {
        return write(["ask": question, "error": true])
    }
    let created = CalculationInput.create(
        disputeType: types[type], calculationType: requiresAmount ? .monetary : .nonMonetary,
        agreementStatus: agreed ? .agreed : .notAgreed, partyCount: agreed ? 2 : parties, tariffYear: year,
        disputeAmount: requiresAmount ? amount : nil
    )
    guard case .success(let input) = created else { return write(["ask": question, "error": true]) }
    let result = TariffCalculator.calculateFee(input: input)
    guard result.isSuccess else { return write(["ask": question, "error": true]) }

    let breakdown = result.mediationFee.calculationBreakdown
    var line: [String: Any] = ["ask": question, "fee": result.amount, "note": result.minimumFeeNote != nil]
    var shown = [result.amount]
    if let total = breakdown.bracketTotal { line["bracketTotal"] = total; shown.append(total) }
    if let minimum = breakdown.minimumFeeThreshold { line["minimumFee"] = minimum; shown.append(minimum) }
    line["steps"] = breakdown.bracketSteps.map { step -> [Any] in
        shown += [step.tierAmount, step.calculatedFee, step.bracketLowerBound]
        return [step.tierAmount, step.rate, step.calculatedFee, step.bracketLowerBound]
    }
    var rates: [String: [String]] = [:]
    for language in ["tr", "en"] {
        use(language)
        rates[language] = breakdown.bracketSteps.map { LocalizationHelper.formatRate($0.rate) }
    }
    line["rates"] = rates
    line["texts"] = texts(shown)
    if !agreed {
        let person = SMMCalculator.calculateSMM(
            input: SMMCalculationInput(amount: result.amount, calculationType: .vatIncludedWithholdingIncluded)
        ).legalPersonResult
        line["receipt"] = [person.brutFee, person.stopaj, person.netFee, person.kdv, person.tahsilEdilecekTutar]
        var receipt: [String: [String]] = [:]
        for language in ["tr", "en"] {
            use(language)
            receipt[language] = [person.formattedBrutFee, person.formattedStopaj, person.receiptNetFee,
                                 person.formattedKdv, person.formattedTahsilEdilecekTutar]
        }
        line["receiptTexts"] = receipt
    }
    write(line)
}

for year in TariffYear.allCases {
    for type in types.indices {
        for amount in amounts { ask(year, type, monetary: true, agreed: true, parties: 2, amount: amount) }
        ask(year, type, monetary: false, agreed: true, parties: 2, amount: 0)
        for monetary in [true, false] {
            for parties in Array(0...14) + [99, 100, 999, 1000, 1001] {
                ask(year, type, monetary: monetary, agreed: false, parties: parties, amount: 0)
            }
        }
    }
}

// MARK: - Time Limits

let calendar = Calendar.current
func number(_ date: Date) -> Int {
    let parts = calendar.dateComponents([.year, .month, .day], from: date)
    return parts.year! * 10000 + parts.month! * 100 + parts.day!
}

let now = calendar.date(bySettingHour: 12, minute: 0, second: 0, of: Date())!
let starts = Array(stride(from: -60, through: 60, by: 1)) + Array(stride(from: -3_600, through: 360, by: 11))
MainActor.assumeIsolated {
    let viewModel = TimeCalculationViewModel()
    for start in starts {
        let day = calendar.date(byAdding: .day, value: start, to: now)!
        viewModel.startDate = day
        let limits = viewModel.limits.map { limit -> [String: Any] in
            let progress = limit.progress(on: now)
            var dates: [String: [String]] = [:]
            for language in ["tr", "en"] {
                use(language)
                dates[language] = [limit.deadline, limit.extendedDeadline].flatMap {
                    [LocalizationHelper.formatDate($0), LocalizationHelper.formatWeekday($0)]
                }
            }
            return ["weeks": [limit.normalWeeks, limit.extendedWeeks],
                    "ends": [number(limit.deadline), number(limit.extendedDeadline)],
                    "progress": [progress.normal, progress.extension], "status": "\(limit.status(on: now))",
                    "types": limit.disputeTypes.map { $0.shortName }, "dates": dates]
        }
        write(["start": number(day), "today": number(now), "limits": limits])
    }
}
