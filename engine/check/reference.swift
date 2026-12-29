// Runs the app's own, unchanged files on the Mac and writes their results, one JSON line per question. check.mjs asks
// the website the same questions and compares every number and every text. Argument: the language (tr or en).

import Foundation

let language = CommandLine.arguments[1]
/// Amounts as the visitor types them in this language, "2.500.000,5" or "2,500,000.5" (instead of Substitutes.swift)
let typed = NumberFormatter()
typed.numberStyle = .decimal
typed.maximumFractionDigits = 3
typed.locale = Locale(identifier: language == "tr" ? "tr_TR" : "en_US")
func typedText(_ amount: Double) -> String { typed.string(from: NSNumber(value: amount))! }

var output = Data()
func write(_ line: Object) { output.append(Data((line.json + "\n").utf8)) }

// MARK: - Amounts

var amounts: [Double] = [0, 0.001, 0.01, 0.1, 1, 99.99, 1_000, 9_999.99, 85_000, 150_000, 149_999.99, 2_500_000,
                         999_999_998.99, 999_999_999, 999_999_999.99, 1_000_000_000]
// Around every limit of the tariffs
for year in TariffYear.allCases {
    for bracket in year.getTariffProtocol().brackets where bracket.limit.isFinite {
        amounts += [bracket.limit - 0.01, bracket.limit, bracket.limit + 0.01, bracket.limit + 12_345.67]
    }
}
// Fixed "random" numbers: the same in every run
var seed: UInt64 = 2027
func random(_ count: Int) -> Int {
    seed = seed &* 6_364_136_223_846_793_005 &+ 1_442_695_040_888_963_407
    return Int((seed >> 33) % UInt64(count))
}
func randomAmount() -> Double {
    (pow(10, Double(random(9) + 1)) * Double(random(1_048_576)) / 1_048_576 * 100).rounded() / 100
}
amounts += (0..<400).map { _ in randomAmount() }
amounts = Array(Set(amounts)).sorted()
let empty = Double.nan

// MARK: - Questions

enum Step { case set(Int, Double), tap, edit }

/// Every amount of the answers, to compare its text
var shown = Set<Double>()
func collect(_ value: JSONValue) {
    if let object = value as? Object { object.pairs.forEach { collect($0.1) } }
    if let list = value as? [JSONValue] { list.forEach(collect) }
    if let amount = value as? Double, amount.isFinite { shown.insert(amount) }
}

/// `fees`: what the calculators of the app say without the view models and Forms.swift, by the name in the result
@MainActor func ask(_ screen: Int, _ steps: [Step], everyStep: Bool = false, fees: Object? = nil) {
    guard let form = makeForm(screen) else { fatalError("No form \(screen)") }
    var states: [JSONValue] = []
    for (i, step) in steps.enumerated() {
        switch step {
        case .set(let field, let value): form.set(field, value)
        case .tap: if form.canCalculate { form.calculate() } else { form.markMissingAnswers() }
        case .edit: form.hideResult()
        }
        guard everyStep || i == steps.count - 1 else { continue }
        let state = form.state
        collect(state)
        states.append(state)
    }
    let asked = steps.map { step -> JSONValue in
        switch step {
        case .set(let field, let value): return [field, value] as [JSONValue]
        case .tap: return "tap"
        case .edit: return "edit"
        }
    }
    write(["screen": screen, "steps": asked, "states": states, "fees": fees])
}

/// The net fee of a receipt is written from the shown amounts (SMMPersonResult.receiptNetFee)
var receipts: [JSONValue] = []
func addReceipt(_ person: SMMPersonResult) {
    receipts.append([person.brutFee, person.stopaj, person.receiptNetFee] as [JSONValue])
}

let mediationTypes: [DisputeType] = [.workerEmployer, .commercial, .consumer, .rent, .partnershipDissolution,
                                     .condominium, .neighbor, .agriculturalProduction, .family, .other]

func mediationFee(_ year: TariffYear, _ type: DisputeType, amount: Double?, parties: Int?) -> Object? {
    guard case .success(let input) = CalculationInput.create(
        disputeType: type, calculationType: amount == nil ? .nonMonetary : .monetary,
        agreementStatus: parties == nil ? .agreed : .notAgreed, partyCount: parties ?? 2, tariffYear: year, disputeAmount: amount
    ) else { return nil }
    let result = TariffCalculator.calculateFee(input: input)
    guard result.isSuccess else { return nil }
    // The receipt of the details without an agreement
    if parties != nil {
        addReceipt(SMMCalculator.calculateSMM(
            input: SMMCalculationInput(amount: result.amount, calculationType: .vatIncludedWithholdingIncluded)).legalPersonResult)
    }
    let breakdown = result.mediationFee.calculationBreakdown
    return ["fee": result.amount, "bracketTotal": breakdown.bracketTotal, "minimumFee": breakdown.minimumFeeThreshold]
}

@MainActor func askMediation() {
    for year in TariffYear.allCases {
        for (i, type) in mediationTypes.enumerated() {
            for amount in amounts {
                let isAccepted = amount >= ValidationConstants.Amount.minimum
                ask(0, [.set(0, Double(year.rawValue)), .set(3, Double(i)), .set(5, amount), .tap],
                    fees: isAccepted ? mediationFee(year, type, amount: amount, parties: nil) : nil)
            }
            ask(0, [.set(0, Double(year.rawValue)), .set(1, 0), .set(3, Double(i)), .tap],
                fees: mediationFee(year, type, amount: nil, parties: nil))
            for isMonetary in [1.0, 0] {
                for parties in Array(year.partyCountLimits.lowerBound...14) + [99, 100, 999, 1000] {
                    ask(0, [.set(0, Double(year.rawValue)), .set(1, isMonetary), .set(2, 0), .set(3, Double(i)),
                            .set(4, Double(parties)), .tap],
                        fees: mediationFee(year, type, amount: nil, parties: parties))
                }
            }
        }
    }
}

@MainActor func askTenancy() {
    let some = amounts.filter { $0 >= 0.01 && $0 <= 999_999_999 }
    func pairs(_ check: (Double?, Double?) -> Void) {
        for amount in some { check(amount, nil); check(nil, amount); check(amount, some[random(some.count)]) }
    }
    func steps(_ year: Int, _ mode: Double, _ eviction: Double?, _ determination: Double?) -> [Step] {
        [.set(1, mode), .set(0, Double(year))] + (eviction.map { [.set(2, 1), .set(4, $0)] } ?? [])
            + (determination.map { [.set(3, 1), .set(5, $0)] } ?? []) + [.tap]
    }
    for year in TariffYear.allCases {
        pairs { eviction, determination in
            let result = TenancyCalculator.calculateMediationFee(tariffYear: year, evictionAmount: eviction, determinationAmount: determination)
            ask(1, steps(year.rawValue, 0, eviction, determination),
                fees: ["fee": result.totalFee, "separateFee": result.differingSeparateFees?.total,
                       "separateEviction": result.differingSeparateFees?.eviction,
                       "separateDetermination": result.differingSeparateFees?.determination])
        }
    }
    for year in AttorneyFeeTariffYear.allCases {
        pairs { eviction, determination in
            let result = TenancyCalculator.calculateAttorneyFee(tariffYear: year, evictionAmount: eviction, determinationAmount: determination)
            ask(1, steps(year.rawValue, 1, eviction, determination),
                fees: ["fee": result.fee, "evictionFee": result.evictionFee, "determinationFee": result.determinationFee,
                       "evictionAmount": eviction, "determinationAmount": determination])
        }
    }
}

@MainActor func askConsumer() {
    for year in TariffYear.allCases {
        let tariff = year.getTariffProtocol()
        for payer in 0...2 {
            for amount in amounts {
                let fees: Object? = amount < 0.01 || amount > 999_999_999 ? nil : [
                    "fee": tariff.calculateAgreementFee(disputeType: DisputeConstants.DisputeTypeKeys.consumer, amount: amount, partyCount: 2),
                    "governmentPayment": tariff.getHourlyRate(for: DisputeConstants.DisputeTypeKeys.consumer) * 2]
                ask(2, [.set(0, Double(year.rawValue)), .set(1, Double(payer)), .set(2, amount), .tap], fees: fees)
            }
            // The number of parties changes no amount
            for parties in Array(year.partyCountLimits.lowerBound...14) + [99, 1000] {
                for amount in [5_000.0, 500_000] {
                    let isAsked = payer != 2
                    ask(2, [.set(0, Double(year.rawValue)), .set(1, Double(payer)), .set(3, Double(parties)), .set(2, amount), .tap],
                        fees: ["fee": tariff.calculateAgreementFee(disputeType: DisputeConstants.DisputeTypeKeys.consumer, amount: amount, partyCount: 2),
                               "governmentPayment": tariff.getHourlyRate(for: DisputeConstants.DisputeTypeKeys.consumer) * 2,
                               "parties": isAsked ? parties : nil])
                }
            }
        }
    }
}

@MainActor func askReinstatement() {
    let some = amounts.filter { $0 >= 0.01 && $0 <= 300_000_000 }
    for year in TariffYear.allCases {
        for amount in some {
            let idleWage = some[random(some.count)], otherRights = random(2) == 0 ? nil : some[random(some.count)]
            let result = ReinstatementCalculator.calculateAgreed(tariffYear: year, partyCount: 2, nonReinstatementCompensation: amount,
                                                                 idlePeriodWage: idleWage, otherRights: otherRights)
            ask(3, [.set(0, Double(year.rawValue)), .set(1, 1), .set(3, amount), .set(4, idleWage), .set(5, otherRights ?? empty), .tap],
                fees: ["fee": result.totalFee, "compensation": amount, "idleWage": idleWage, "otherRights": otherRights])
        }
        for parties in year.partyCountLimits {
            let result = ReinstatementCalculator.calculateNotAgreed(tariffYear: year, partyCount: parties)
            ask(3, [.set(0, Double(year.rawValue)), .set(1, 0), .set(2, Double(parties)), .tap],
                fees: ["fee": result.totalFee, "partyCount": parties])
        }
    }
}

@MainActor func askSerial() {
    for year in TariffYear.allCases {
        for (value, type) in [(1.0, SerialDisputesConstants.DisputeType.commercial), (0, .nonCommercial)] {
            for files in 1...1000 {
                let result = SerialDisputesCalculator.calculate(disputeType: type, fileCount: files, tariffYear: year)
                ask(4, [.set(0, Double(year.rawValue)), .set(1, value), .set(2, Double(files)), .tap],
                    fees: ["fee": result.totalFee, "feePerFile": result.feePerFile, "files": files])
            }
        }
    }
}


@MainActor func askSMM() {
    let types: [(Double, Double, SMMCalculationType)] = [
        (1, 1, .vatIncludedWithholdingIncluded), (1, 0, .vatIncludedWithholdingExcluded),
        (0, 1, .vatExcludedWithholdingIncluded), (0, 0, .vatExcludedWithholdingExcluded)]
    for (vat, withholding, type) in types {
        for amount in amounts {
            let result = SMMCalculator.calculateSMM(input: SMMCalculationInput(amount: amount, calculationType: type))
            let isAccepted = ValidationConstants.validateSMMAmount(amount).isValid && result.isSuccess
            ask(5, [.set(1, vat), .set(2, withholding), .set(3, amount), .tap], fees: isAccepted ? ["amount": amount] : nil)
            guard isAccepted else { continue }
            addReceipt(result.realPersonResult)
            addReceipt(result.legalPersonResult)
        }
    }
}

@MainActor func askAttorney() {
    for year in AttorneyFeeTariffYear.allCases {
        func fees(_ isMonetary: Bool, _ hasAgreement: Bool, _ amount: Double?, _ court: AttorneyFeeConstants.CourtType?) -> Object {
            let result = AttorneyFeeCalculator.calculate(input: AttorneyFeeInput(
                isMonetary: isMonetary, hasAgreement: hasAgreement, agreementAmount: amount, courtType: court, tariffYear: year.rawValue))
            return ["fee": result.fee, "thirdPartFee": result.breakdown.thirdPartFee, "bonus": result.breakdown.bonusAmount]
        }
        for agreement in [1.0, 0] {
            for amount in amounts {
                let isAccepted = amount >= AttorneyFeeConstants.minimumAmount && amount <= AttorneyFeeConstants.maximumAmount
                ask(6, [.set(0, Double(year.rawValue)), .set(2, agreement), .set(4, amount), .tap],
                    fees: isAccepted ? fees(true, agreement == 1, amount, nil) : nil)
            }
        }
        for (i, court) in AttorneyFeeViewModel().availableCourtTypes.enumerated() {
            ask(6, [.set(0, Double(year.rawValue)), .set(1, 0), .set(2, 1), .set(3, Double(i)), .tap], fees: fees(false, true, nil, court))
        }
        ask(6, [.set(0, Double(year.rawValue)), .set(1, 0), .set(2, 0), .tap])
    }
}

/// Long walks through every form with random answers, taps and corrections: the whole state after every step
@MainActor func walk() {
    let years = [2023.0, 2024, 2025, 2026, 2027, 2028]
    /// How many choices each field has; -1: an amount, -2: a number of people or files
    let fields: [[Int]] = [[2, 2, 10, -2, -1], [2, 1, 1, -1, -1], [3, -1, -2], [2, -2, -1, -1, -1], [2, -2], [2, 2, -1], [2, 2, 4, -1]]
    for (screen, choices) in fields.enumerated() {
        for _ in 0..<60 {
            let steps = (0..<50).map { _ -> Step in
                switch random(10) {
                case 0...3: return .tap
                case 4: return .edit
                case 5: return .set(0, years[random(years.count)])
                default:
                    let field = random(choices.count)
                    switch choices[field] {
                    case -1: return .set(field + 1, random(6) == 0 ? empty : amounts[random(amounts.count)])
                    case -2: return .set(field + 1, random(6) == 0 ? empty : Double([1, 2, 3, 12, 999, 1000, 1001, 5000][random(8)]))
                    default: return .set(field + 1, Double(random(choices[field])))
                    }
                }
            }
            ask(screen, steps, everyStep: true)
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

@MainActor func askTimeLimits() {
    let viewModel = TimeCalculationViewModel()
    for start in Array(stride(from: -60, through: 60, by: 1)) + Array(stride(from: -3_600, through: 360, by: 11)) {
        let day = calendar.date(byAdding: .day, value: start, to: now)!
        viewModel.startDate = day
        let limits = viewModel.limits.map { limit -> JSONValue in
            let progress = limit.progress(on: now)
            let dates = [limit.deadline, limit.extendedDeadline].flatMap {
                [LocalizationHelper.formatDate($0), LocalizationHelper.formatWeekday($0)]
            }
            return ["weeks": [limit.normalWeeks, limit.extendedWeeks] as [JSONValue],
                    "ends": [number(limit.deadline), number(limit.extendedDeadline)] as [JSONValue],
                    "progress": [progress.normal, progress.extension] as [JSONValue], "status": "\(limit.status(on: now))",
                    "types": limit.disputeTypes.map { $0.shortName as JSONValue }, "dates": dates.map { $0 as JSONValue }] as Object
        }
        write(["start": number(day), "limits": limits])
    }
}

// MARK: - Run

MainActor.assumeIsolated {
    precondition(LocaleManager.shared.currentLanguage.rawValue == language)
    write(["language": language, "today": number(now)])
    askMediation()
    askTenancy()
    askConsumer()
    askReinstatement()
    askSerial()
    askSMM()
    askAttorney()
    walk()
    askTimeLimits()
    write(["amounts": shown.sorted().map { [$0, LocalizationHelper.formatCurrency($0)] as [JSONValue] as JSONValue }])
    write(["rates": [0.01, 0.015, 0.02, 0.025, 0.03, 0.035, 0.04, 0.05, 0.06, 0.08, 0.1, 0.12, 0.16,
                      0.0175, 0.0275, 0.045, 0.055, 0.065, 0.07, TariffConstants.stampDutyRate * 10]
        .map { [$0, LocalizationHelper.formatRate($0)] as [JSONValue] as JSONValue }])
    write(["receipts": receipts])
}
FileHandle.standardOutput.write(output)
