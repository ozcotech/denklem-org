// The functions the page can call. They pass the answers of the form to the calculation of the app and return its
// result as JSON. No calculation here.

// MARK: - Output

/// The last answer, as UTF-8. The page reads it before its next call.
nonisolated(unsafe) private var output = UnsafeMutableBufferPointer<UInt8>.allocate(capacity: 0)

/// Keeps the text for the page and returns its length
private func answer(_ json: String) -> Int32 {
    let bytes = Array(json.utf8)
    output.deallocate()
    output = .allocate(capacity: bytes.count)
    _ = output.initialize(from: bytes)
    return Int32(bytes.count)
}

@_expose(wasm, "output_address")
@_cdecl("output_address")
public func outputAddress() -> UnsafeRawPointer? {
    UnsafeRawPointer(output.baseAddress)
}

private func json(_ text: String?) -> String { text.map { "\"\($0)\"" } ?? "null" }

private func json(_ number: Double?) -> String {
    // The last bracket has no upper limit
    guard let number, number.isFinite else { return "null" }
    return "\(number)"
}

// MARK: - Tariff Years

@_expose(wasm, "tariff_years")
@_cdecl("tariff_years")
public func tariffYears() -> Int32 {
    let years = TariffYear.allCases.map { "\($0.rawValue)" }.joined(separator: ",")
    return answer("{\"years\":[\(years)],\"current\":\(TariffYear.current.rawValue)}")
}

// MARK: - Mediation Fee

/// The dispute types in the order of the app's menu (MediationFeeViewModel.availableDisputeTypes)
private let disputeTypes: [DisputeType] = [
    .workerEmployer, .commercial, .consumer, .rent, .partnershipDissolution,
    .condominium, .neighbor, .agriculturalProduction, .family, .other
]

@_expose(wasm, "dispute_types")
@_cdecl("dispute_types")
public func disputeTypeNames() -> Int32 {
    answer("[" + disputeTypes.map { "\"\($0.shortName)\"" }.joined(separator: ",") + "]")
}

/// The same steps as `MediationFeeViewModel.calculate()`, after it has read the typed numbers
@_expose(wasm, "mediation_fee")
@_cdecl("mediation_fee")
public func mediationFee(year: Int32, disputeType: Int32, isMonetary: Int32, hasAgreement: Int32,
                         partyCount: Int32, amount: Double) -> Int32 {
    guard let tariffYear = TariffYear(rawValue: Int(year)), disputeTypes.indices.contains(Int(disputeType)) else {
        return answer("{\"error\":\"\(LocalizationKeys.ErrorMessage.calculationFailed)\"}")
    }
    let hasAgreement = hasAgreement != 0
    let requiresAmount = isMonetary != 0 && hasAgreement

    if requiresAmount, !(amount >= ValidationConstants.Amount.minimum) {
        return answer("{\"error\":\"\(LocalizationKeys.Validation.invalidAmount)\"}")
    }

    let inputResult = CalculationInput.create(
        disputeType: disputeTypes[Int(disputeType)],
        calculationType: requiresAmount ? .monetary : .nonMonetary,
        agreementStatus: hasAgreement ? .agreed : .notAgreed,
        partyCount: hasAgreement ? ValidationConstants.PartyCount.minimum : Int(partyCount),
        tariffYear: tariffYear,
        disputeAmount: requiresAmount ? amount : nil
    )

    let input: CalculationInput
    switch inputResult {
    case .success(let validInput):
        input = validInput
    case .failure(let validation):
        return answer("{\"error\":\"\(validation.errorMessage ?? LocalizationKeys.ErrorMessage.calculationFailed)\"}")
    }

    let result = TariffCalculator.calculateFee(input: input)
    guard result.isSuccess else {
        return answer("{\"error\":\"\(result.errorMessage ?? LocalizationKeys.ErrorMessage.calculationFailed)\"}")
    }

    let breakdown = result.mediationFee.calculationBreakdown
    let steps = breakdown.bracketSteps.map {
        "{\"tierAmount\":\(json($0.tierAmount)),\"rate\":\(json($0.rate)),\"fee\":\(json($0.calculatedFee)),"
            + "\"limit\":\(json($0.bracketLimit)),\"from\":\(json($0.bracketLowerBound))}"
    }
    // The receipt of the details screen (MediationFeeResultSheet): only without an agreement
    var receipt = "null"
    if !hasAgreement {
        let smm = SMMCalculator.calculateSMM(
            input: SMMCalculationInput(amount: result.amount, calculationType: .vatIncludedWithholdingIncluded)
        ).legalPersonResult
        receipt = "{\"gross\":\(json(smm.brutFee)),\"withholding\":\(json(smm.stopaj)),\"net\":\(json(smm.netFee)),"
            + "\"vat\":\(json(smm.kdv)),\"total\":\(json(smm.tahsilEdilecekTutar))}"
    }
    return answer("{\"fee\":\(json(result.amount)),\"steps\":[\(steps.joined(separator: ","))],"
        + "\"bracketTotal\":\(json(breakdown.bracketTotal)),\"minimumFee\":\(json(breakdown.minimumFeeThreshold)),"
        + "\"minimumFeeNote\":\(json(result.minimumFeeNote)),\"noAgreementNote\":\(json(result.noAgreementFeeNote)),"
        + "\"receipt\":\(receipt)}")
}

// MARK: - Time Limits

/// Days as numbers like 20261227, so that no time zone can move them
private var calendar: Calendar { Calendar.current }

private func date(_ day: Int32) -> Date? {
    let day = Int(day)
    return calendar.date(from: DateComponents(year: day / 10000, month: day / 100 % 100, day: day % 100, hour: 12))
}

private func number(_ date: Date) -> Int {
    let parts = calendar.dateComponents([.year, .month, .day], from: date)
    return (parts.year ?? 0) * 10000 + (parts.month ?? 0) * 100 + (parts.day ?? 0)
}

/// The page calls it before everything else: the current tariff year and the days that are left depend on it
@_expose(wasm, "set_today")
@_cdecl("set_today")
public func setToday(_ day: Int32) {
    if let today = date(day) { Date.today = today }
}

/// One entry per time limit, for the day of the assignment
@_expose(wasm, "time_limits")
@_cdecl("time_limits")
public func timeLimits(start: Int32) -> Int32 {
    guard let start = date(start) else { return answer("[]") }
    let today = Date()
    let limits = MainActor.assumeIsolated {
        let viewModel = TimeCalculationViewModel()
        viewModel.startDate = start
        return viewModel.limits
    }
    let entries = limits.map { limit in
        let progress = limit.progress(on: today)
        let types = limit.disputeTypes.map {
            "{\"name\":\(json($0.shortName)),\"fullName\":\(json($0.timeLimitName)),\"law\":\(json($0.timeLimitBasis))}"
        }
        return "{\"title\":\(json(limit.title)),\"weeks\":\(limit.normalWeeks),\"extendedWeeks\":\(limit.extendedWeeks),"
            + "\"deadline\":\(number(limit.deadline)),\"extendedDeadline\":\(number(limit.extendedDeadline)),"
            + "\"status\":\(status(limit.status(on: today))),\"daysPassed\":\(limit.daysPassed(on: today)),"
            + "\"progress\":\(json(progress.normal)),\"extensionProgress\":\(json(progress.extension)),"
            + "\"types\":[\(types.joined(separator: ","))]}"
    }
    return answer("[\(entries.joined(separator: ","))]")
}

private func status(_ status: TimeLimit.Status) -> String {
    var days = 0
    switch status {
    case .running(let left), .extended(let left): days = left
    case .lastDay, .lastExtendedDay, .ended: break
    }
    return "{\"text\":\(json(status.text)),\"days\":\(days),"
        + "\"isNormal\":\(status == .running(days: days)),\"isEnded\":\(status == .ended)}"
}
