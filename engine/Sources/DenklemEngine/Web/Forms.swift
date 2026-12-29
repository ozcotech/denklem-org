// The seven forms of the phone. Each one is a view model of the app: which answer updates the fee, which one hides it,
// what is missing and the fee itself come from there. This file only sets its answers and lists its state.
// The numbers of the fields and screens are the places in `screens` of src/components/phone/engine.ts.

// Only for the check on the Mac; the page has Substitutes.swift and Days.swift
#if os(macOS)
import Foundation
#endif

@MainActor
protocol WebForm {
    func set(_ field: Int, _ value: Double)
    var canCalculate: Bool { get }
    func calculate()
    func markMissingAnswers()
    func hideResult()
    var state: Object { get }
}

@MainActor
func makeForm(_ screen: Int) -> (any WebForm)? {
    switch screen {
    case 0: return MediationForm()
    case 1: return TenancyForm()
    case 2: return ConsumerForm()
    case 3: return ReinstatementForm()
    case 4: return SerialForm()
    case 5: return SMMForm()
    case 6: return AttorneyForm()
    default: return nil
    }
}

// MARK: - Helpers

/// What the visitor typed, as the view models read it
private func amountText(_ value: Double) -> String { value.isNaN ? "" : typedText(value) }
private func countText(_ value: Double) -> String { value.isNaN ? "" : "\(Int(value))" }

private func item<T>(_ list: [T], _ value: Double) -> T? {
    let index = Int(value)
    return list.indices.contains(index) ? list[index] : nil
}

private func rows(_ rows: [(label: String, value: String)]) -> [JSONValue] {
    rows.map { row -> JSONValue in [row.label, row.value] as [JSONValue] }
}

/// Which tariff applies, beside the year of today: `newYearNote(on:)` in YearToolbarMenu.swift, a file that cannot be
/// copied because it draws the button. In December only when the tariff of the next year is there.
private func yearNote(_ year: TariffYear) -> String? {
    let today = Date()
    guard Calendar.current.component(.year, from: today) == year.rawValue else { return nil }
    let month = Calendar.current.component(.month, from: today)
    return month <= 2 || (month == 12 && TariffYear(rawValue: year.rawValue + 1) != nil) ? LocalizationKeys.Result.newYearNote.localized : nil
}

private func names(_ marks: [(String, Bool)]) -> [JSONValue] { marks.filter(\.1).map { $0.0 } }

private func list(_ steps: [BracketBreakdownStep]) -> [JSONValue] {
    steps.map { step -> JSONValue in
        ["tierAmount": step.tierAmount, "rate": step.rate, "fee": step.calculatedFee, "limit": step.bracketLimit,
         "from": step.bracketLowerBound] as Object
    }
}

private func fees(_ fees: [(title: String, amount: Double)]) -> [JSONValue] {
    fees.map { fee -> JSONValue in [fee.title, fee.amount] as [JSONValue] }
}

private func receipt(_ person: SMMPersonResult) -> Object {
    ["person": person.personType.displayName, "gross": person.brutFee, "withholding": person.stopaj, "net": person.netFee,
     "vat": person.kdv, "total": person.tahsilEdilecekTutar]
}

// MARK: - Mediation Fee

private struct MediationForm: WebForm {
    let model = MediationFeeViewModel(selectedYear: .current)

    func set(_ field: Int, _ value: Double) {
        switch field {
        case 0: if let year = TariffYear(rawValue: Int(value)) { model.selectedYear = year }
        case 1:
            // MediationFeeView resets the form when this answer changes
            guard model.isMonetary != (value == 1) else { return }
            model.isMonetary = value == 1
            model.resetFormForModeChange()
        case 2: model.selectedAgreement = value == 1 ? .agreed : .notAgreed
        case 3: model.selectedDisputeType = item(model.availableDisputeTypes, value)
        case 4: model.partyCountText = countText(value)
        case 5: model.amountText = amountText(value)
        default: break
        }
    }

    var canCalculate: Bool { model.isCalculateButtonEnabled }
    func calculate() { model.calculate() }
    func markMissingAnswers() { model.markMissingAnswers() }
    func hideResult() { model.calculationResult = nil }

    var state: Object {
        ["title": model.screenTitle, "years": model.availableYears.map { $0.rawValue as JSONValue },
         "year": model.selectedYear.rawValue, "yearNote": yearNote(model.selectedYear), "can": canCalculate, "error": model.errorMessage,
         "missing": names([("type", model.isDisputeTypeMissing), ("amount", model.isAmountMissing)]),
         "empty": names([("amount", model.amountText.isEmpty)]),
         "monetary": model.isMonetary, "agreement": model.hasAgreement,
         "type": model.selectedDisputeType.flatMap { model.availableDisputeTypes.firstIndex(of: $0) },
         "types": model.availableDisputeTypes.map { $0.shortName as JSONValue }, "asksType": model.asksDisputeType,
         "parties": model.partyCountText, "partiesLabel": model.partyCountLabel,
         "fewestParties": model.selectedYear.partyCountLimits.lowerBound,
         "fees": fees(model.calculationResult.map { [(LocalizationKeys.Result.mediationFee.localized, $0.amount)] } ?? []),
         "result": model.calculationResult.map(result)]
    }

    private func result(_ result: CalculationResult) -> Object {
        let breakdown = result.mediationFee.calculationBreakdown
        // The receipt of the details (MediationFeeResultSheet): only without an agreement
        let person = model.hasAgreement ? nil : SMMCalculator.calculateSMM(
            input: SMMCalculationInput(amount: result.amount, calculationType: .vatIncludedWithholdingIncluded)
        ).legalPersonResult
        return ["fee": result.amount, "amount": result.input.disputeAmount, "steps": list(breakdown.bracketSteps),
                "bracketTotal": breakdown.bracketTotal, "minimumFee": breakdown.minimumFeeThreshold,
                "minimumFeeNote": result.minimumFeeNote, "noAgreementNote": result.noAgreementFeeNote,
                "partyRows": rows(result.input.tariffYear.partyCountRows(LocalizationKeys.Result.partyCount,
                                                                         partyCount: result.input.partyCount)),
                "receipt": person.map(receipt), "ministryPayment": person.map { payment(MinistryPayment(receipt: $0)) }]
    }

    /// The page writes the three rows of MinistryPayment.rows
    private func payment(_ payment: MinistryPayment) -> Object {
        ["paid": payment.paid, "stampDutyRate": TariffConstants.stampDutyRate, "stampDuty": payment.stampDuty,
         "transferred": payment.transferred]
    }
}

// MARK: - Tenancy

private struct TenancyForm: WebForm {
    let model = TenancySelectionViewModel(selectedYear: .current)

    func set(_ field: Int, _ value: Double) {
        switch field {
        case 0:
            if model.isAttorneyFeeMode {
                if let year = AttorneyFeeTariffYear(rawValue: Int(value)) { model.selectedAttorneyYear = year }
            } else if let year = TariffYear(rawValue: Int(value)) { model.selectedYear = year }
        case 1: model.selectedFeeMode = value == 1 ? .attorneyFee : .mediationFee
        case 2: model.toggleEviction()
        case 3: model.toggleDetermination()
        case 4: model.evictionAmountText = amountText(value)
        case 5: model.determinationAmountText = amountText(value)
        default: break
        }
    }

    var canCalculate: Bool { model.isCalculateButtonEnabled }
    func calculate() { model.calculate() }
    func markMissingAnswers() { model.markMissingAnswers() }
    func hideResult() {
        model.attorneyCalculationResult = nil
        model.mediationCalculationResult = nil
    }

    var state: Object {
        let years = model.isAttorneyFeeMode ? model.availableAttorneyYears.map(\.rawValue) : model.availableYears.map(\.rawValue)
        return ["title": model.screenTitle, "years": years.map { $0 as JSONValue },
                "year": model.isAttorneyFeeMode ? model.selectedAttorneyYear.rawValue : model.selectedYear.rawValue,
                "yearNote": model.isAttorneyFeeMode ? nil : yearNote(model.selectedYear),
                "can": canCalculate, "error": model.errorMessage,
                "missing": names([("claims", model.isSelectionMissing), ("evictionAmount", model.isEvictionAmountMissing),
                                  ("determinationAmount", model.isDeterminationAmountMissing)]),
                "empty": names([("evictionAmount", model.evictionAmountText.isEmpty),
                                ("determinationAmount", model.determinationAmountText.isEmpty)]),
                "attorneyFee": model.isAttorneyFeeMode, "eviction": model.isEvictionSelected,
                "determination": model.isDeterminationSelected,
                "fees": fees(model.inlineFees), "feesNote": model.inlineFeesNote,
                "result": model.attorneyCalculationResult.map(attorney) ?? model.mediationCalculationResult.map(mediation)]
    }

    private func attorney(_ result: TenancyAttorneyFeeResult) -> Object {
        // The condition of `courtFeeNote` in TenancyAttorneyFeeResultSheet
        let note = result.isMinimumApplied ? LocalizationKeys.RentSpecial.attorneyCourtFeeNoteMinimum
            : LocalizationKeys.RentSpecial.attorneyCourtFeeNote
        return ["fee": result.fee, "evictionFee": result.evictionFee, "determinationFee": result.determinationFee,
                "evictionAmount": result.evictionAmount, "determinationAmount": result.determinationAmount,
                "totalAmount": result.totalInputAmount, "isMinimumApplied": result.isMinimumApplied, "courtFeeNote": note.localized,
                "warnings": result.courtMinimumWarnings.map { $0.warningMessage as JSONValue }, "legal": result.legalReference]
    }

    private func mediation(_ result: TenancyMediationFeeResult) -> Object {
        // The second result, only when it is another one than the first
        let separate = result.differingSeparateFees
        return ["fee": result.totalFee, "hasBothTypes": result.hasBothTypes, "totalBase": result.totalInputAmount,
         "separateFee": separate?.total, "separateEviction": separate?.eviction, "separateDetermination": separate?.determination,
         "separateNotes": (separate?.minimumFeeNotes ?? []).map { $0 as JSONValue },
         // `separateFeesSource` in TenancyMediationFeeResultSheet
         "separateSource": LocalizationKeys.RentSpecial.readingSeparateSource.localized(result.articles.separateClaims),
         "evictionAmount": result.evictionOriginalAmount, "evictionBase": result.evictionInputAmount,
         "determinationAmount": result.determinationInputAmount, "minimumFeeNote": result.minimumFeeNote,
         "legal": result.legalReference]
    }
}

// MARK: - Consumer Dispute

private struct ConsumerForm: WebForm {
    let model = ConsumerDisputeViewModel(selectedYear: .current)

    func set(_ field: Int, _ value: Double) {
        switch field {
        case 0: if let year = TariffYear(rawValue: Int(value)) { model.selectedYear = year }
        case 1: if let payer = item(PaymentResponsibility.allCases, value) { model.paymentResponsibility = payer }
        case 2: model.amountText = amountText(value)
        case 3: model.partyCountText = countText(value)
        default: break
        }
    }

    var canCalculate: Bool { model.canCalculate }
    func calculate() { model.calculate() }
    func markMissingAnswers() { model.markMissingAnswers() }
    func hideResult() { model.calculationResult = nil }

    var state: Object {
        ["title": model.screenTitle, "years": model.availableYears.map { $0.rawValue as JSONValue },
         "year": model.selectedYear.rawValue, "yearNote": yearNote(model.selectedYear), "can": canCalculate, "error": model.errorMessage,
         "missing": names([("amount", model.isAmountMissing)]), "empty": names([("amount", model.amountText.isEmpty)]),
         "payer": PaymentResponsibility.allCases.firstIndex(of: model.paymentResponsibility),
         "asksParties": model.asksPartyCount, "parties": model.partyCountText, "partiesLabel": model.partyCountLabel,
         "fewestParties": model.selectedYear.partyCountLimits.lowerBound,
         "fees": fees(model.calculationResult.map { [(LocalizationKeys.Result.mediationFee.localized, $0.totalFee)] } ?? []),
         // The condition of ConsumerDisputeView
         "feesNote": model.calculationResult?.hasTwoViews == true ? LocalizationKeys.Result.twoViewsShortNote.localized : nil,
         "result": model.calculationResult.map(result)]
    }

    private func result(_ result: ConsumerDisputeResult) -> Object {
        ["fee": result.totalFee, "amount": result.agreementAmount, "payer": result.paymentResponsibility.displayName,
         "governmentPayment": result.governmentPayment, "parties": result.partyCount,
         "additionalPartiesNote": result.additionalPartiesNote,
         // `showsMinistryMethod` in ConsumerDisputeResultSheet
         "showsMinistryMethod": result.paymentResponsibility != .seller && result.tariffYear.getTariffProtocol().consumerMinistryPartMayChange,
         "partial": shares(result.interpretationA),
         "full": shares(result.interpretationB), "steps": list(result.bracketSteps), "bracketTotal": result.bracketTotal,
         "minimumFee": result.minimumFee, "minimumFeeNote": result.minimumFeeNote]
    }

    private func shares(_ result: InterpretationResult) -> Object {
        ["consumer": result.consumerPays, "seller": result.sellerPays, "ministry": result.governmentPays,
         "mediator": result.mediatorReceives]
    }
}

// MARK: - Reinstatement

private struct ReinstatementForm: WebForm {
    let model = ReinstatementViewModel(selectedYear: .current)

    func set(_ field: Int, _ value: Double) {
        switch field {
        case 0: if let year = TariffYear(rawValue: Int(value)) { model.selectedYear = year }
        case 1: model.selectedAgreementStatus = value == 1 ? .agreed : .notAgreed
        case 2: model.partyCountText = countText(value)
        case 3: model.compensationText = amountText(value)
        case 4: model.idleWageText = amountText(value)
        case 5: model.otherRightsText = amountText(value)
        default: break
        }
    }

    var canCalculate: Bool { model.isCalculateButtonEnabled }
    func calculate() { model.calculate() }
    func markMissingAnswers() { model.markMissingAnswers() }
    func hideResult() { model.calculationResult = nil }

    var state: Object {
        ["title": model.screenTitle, "years": model.availableYears.map { $0.rawValue as JSONValue },
         "year": model.selectedYear.rawValue, "yearNote": yearNote(model.selectedYear), "can": canCalculate, "error": model.errorMessage,
         "missing": names([("compensation", model.isCompensationMissing), ("idleWage", model.isIdleWageMissing)]),
         "empty": names([("compensation", model.compensationText.isEmpty), ("idleWage", model.idleWageText.isEmpty),
                         ("otherRights", model.otherRightsText.isEmpty)]),
         "agreement": model.isAgreedCase, "parties": model.partyCountText, "partiesLabel": model.partyCountLabel,
         "fewestParties": model.selectedYear.partyCountLimits.lowerBound,
         "fees": fees(model.calculationResult.map { [(LocalizationKeys.Reinstatement.totalFee.localized, $0.totalFee)] } ?? []),
         "result": model.calculationResult.map(result)]
    }

    private func result(_ result: ReinstatementResult) -> Object {
        ["fee": result.totalFee, "status": result.agreementStatus.displayName,
         "compensation": result.breakdown?.nonReinstatementCompensation, "idleWage": result.breakdown?.idlePeriodWage,
         "otherRights": result.breakdown?.otherRights, "totalAmount": result.breakdown?.totalAmount,
         "fixedFee": result.fixedFeeUsed, "partyCount": result.partyCount,
         "partyRows": rows(result.tariffYear.partyCountRows(LocalizationKeys.Reinstatement.partyCount, partyCount: result.partyCount)),
         "minimumFeeNote": result.minimumFeeNote,
         "noAgreementNote": result.noAgreementFeeNote, "legal": result.fullLegalReference]
    }
}

// MARK: - Serial Disputes

private struct SerialForm: WebForm {
    let model = SerialDisputesViewModel(selectedYear: .current)

    func set(_ field: Int, _ value: Double) {
        switch field {
        case 0: if let year = TariffYear(rawValue: Int(value)) { model.selectedYear = year }
        case 1: model.selectedDisputeType = value == 1 ? .commercial : .nonCommercial
        case 2: model.fileCountText = countText(value)
        default: break
        }
    }

    var canCalculate: Bool { model.isCalculateButtonEnabled }
    func calculate() { model.calculate() }
    func markMissingAnswers() { model.markMissingAnswers() }
    func hideResult() { model.calculationResult = nil }

    var state: Object {
        ["title": model.screenTitle, "years": model.availableYears.map { $0.rawValue as JSONValue },
         "year": model.selectedYear.rawValue, "yearNote": yearNote(model.selectedYear), "can": canCalculate, "error": model.errorMessage,
         "missing": names([("files", model.isFileCountMissing)]), "empty": [] as [JSONValue],
         "commercial": model.selectedDisputeType == .commercial, "asksType": model.asksDisputeType, "files": model.fileCountText,
         "fees": fees(model.calculationResult.map { [(LocalizationKeys.Result.mediationFee.localized, $0.totalFee)] } ?? []),
         "result": model.calculationResult.map { result -> Object in
             ["fee": result.totalFee, "feePerFile": result.feePerFile, "type": result.disputeType.displayName,
              "showsType": result.showsDisputeType, "files": result.fileCount, "legal": result.legalReference]
         }]
    }
}

// MARK: - SMM

private struct SMMForm: WebForm {
    let model = SMMCalculationViewModel()

    func set(_ field: Int, _ value: Double) {
        switch field {
        case 1: model.isVATIncluded = value == 1
        case 2: model.isWithholdingIncluded = value == 1
        case 3: model.amountText = amountText(value)
        default: break
        }
    }

    var canCalculate: Bool { model.isCalculateButtonEnabled }
    func calculate() { model.calculate() }
    func markMissingAnswers() { model.markMissingAnswers() }
    func hideResult() { model.calculationResult = nil }

    var state: Object {
        ["title": model.screenTitle, "years": [] as [JSONValue], "year": nil as Int?, "can": canCalculate,
         "error": model.errorMessage, "missing": names([("amount", model.isAmountMissing)]),
         "empty": names([("amount", model.amountText.isEmpty)]),
         "vat": model.isVATIncluded, "withholding": model.isWithholdingIncluded,
         "fees": fees(model.inlineFees),
         "result": model.calculationResult.map { result -> Object in
             ["amount": result.input.amount, "included": result.input.calculationType.displayName,
              "receipts": [receipt(result.realPersonResult), receipt(result.legalPersonResult)] as [JSONValue]]
         }]
    }
}

// MARK: - Attorney Fee

private struct AttorneyForm: WebForm {
    let model = AttorneyFeeViewModel()

    func set(_ field: Int, _ value: Double) {
        switch field {
        case 0: if let year = AttorneyFeeTariffYear(rawValue: Int(value)) { model.selectedYear = year }
        case 1: model.selectedDisputeType = value == 1 ? .monetary : .nonMonetary
        case 2: model.selectedAgreementStatus = value == 1 ? .agreed : .notAgreed
        case 3: if let court = item(model.availableCourtTypes, value) { model.selectCourtType(court) }
        case 4: model.amountText = amountText(value)
        default: break
        }
    }

    var canCalculate: Bool { model.isCalculateButtonEnabled }
    func calculate() { model.calculate() }
    func markMissingAnswers() { model.markMissingAnswers() }
    func hideResult() { model.calculationResult = nil }

    var state: Object {
        ["title": model.screenTitle, "years": model.availableYears.map { $0.rawValue as JSONValue },
         "year": model.selectedYear.rawValue, "can": canCalculate, "error": model.errorMessage,
         "missing": names([("amount", model.isAmountMissing), ("court", model.isCourtTypeMissing)]),
         "empty": names([("amount", model.amountText.isEmpty)]),
         "monetary": model.isMonetary, "agreement": model.hasAgreement, "amountLabel": model.amountLabel,
         "court": model.selectedCourtType.flatMap { model.availableCourtTypes.firstIndex(of: $0) },
         "courts": model.availableCourtTypes.map { court -> JSONValue in
             ["name": court.shortName, "fullName": court.displayName, "fee": court.feeWithBonus(for: model.tariffYearInt)] as Object
         },
         "fees": fees(model.calculationResult.map { [(LocalizationKeys.AttorneyFee.calculatedFee.localized, $0.fee)] } ?? []),
         "result": model.calculationResult.map(result)]
    }

    private func result(_ result: AttorneyFeeResult) -> Object {
        ["fee": result.fee, "type": result.calculationType.rawValue, "baseAmount": result.breakdown.baseAmount,
         "court": result.breakdown.courtType?.displayName, "thirdPartFee": result.breakdown.thirdPartFee,
         "bonus": result.breakdown.bonusAmount, "isMinimumApplied": result.breakdown.isMinimumApplied,
         "warnings": result.warnings.map { $0 as JSONValue }, "legal": result.legalReference]
    }
}
