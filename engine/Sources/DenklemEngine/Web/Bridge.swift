// The functions the page can call. No calculation here: Forms.swift passes the answers to the app's own view models,
// this file starts them and hands their state to the page as JSON.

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

// MARK: - Forms

/// The form on the screen. Like in the app, a new one every time the screen opens.
@MainActor private var form: (any WebForm)?

@_expose(wasm, "open_form")
@_cdecl("open_form")
public func openForm(_ screen: Int32) -> Int32 {
    MainActor.assumeIsolated {
        form = makeForm(Int(screen))
        return state()
    }
}

/// An answer: a choice, a number, or an amount (not a number: the field is empty)
@_expose(wasm, "set_answer")
@_cdecl("set_answer")
public func setAnswer(field: Int32, value: Double) -> Int32 {
    MainActor.assumeIsolated {
        form?.set(Int(field), value)
        return state()
    }
}

/// A tap on Calculate: the fee, or marks at the missing answers
@_expose(wasm, "tap_calculate")
@_cdecl("tap_calculate")
public func tapCalculate() -> Int32 {
    MainActor.assumeIsolated {
        if let form {
            if form.canCalculate { form.calculate() } else { form.markMissingAnswers() }
        }
        return state()
    }
}

/// A tap into a field hides the fee
@_expose(wasm, "editing_began")
@_cdecl("editing_began")
public func editingBegan() -> Int32 {
    MainActor.assumeIsolated {
        form?.hideResult()
        return state()
    }
}

@MainActor private func state() -> Int32 { answer(form?.state.json ?? "null") }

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
    let entries = limits.map { limit -> JSONValue in
        let progress = limit.progress(on: today)
        let types = limit.disputeTypes.map { type -> JSONValue in
            ["name": type.shortName, "fullName": type.timeLimitName, "law": type.timeLimitBasis] as Object
        }
        return ["title": limit.title, "weeks": limit.normalWeeks, "extendedWeeks": limit.extendedWeeks,
                "deadline": number(limit.deadline), "extendedDeadline": number(limit.extendedDeadline),
                "status": status(limit.status(on: today)), "daysPassed": limit.daysPassed(on: today),
                "progress": progress.normal, "extensionProgress": progress.extension, "types": types] as Object
    }
    return answer(entries.json)
}

private func status(_ status: TimeLimit.Status) -> Object {
    var days = 0
    switch status {
    case .running(let left), .extended(let left): days = left
    case .lastDay, .lastExtendedDay, .ended: break
    }
    return ["text": status.text, "days": days, "isNormal": status == .running(days: days), "isEnded": status == .ended]
}
