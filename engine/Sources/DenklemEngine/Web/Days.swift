// The part of Apple's calendar that the copied app files use: whole days in the Gregorian calendar. Apple's own library
// would make the file of the page six times as large. The check compares the end dates with the app, day by day.
// Fees do not depend on this file.

/// A moment without a time zone, in seconds since 1 January 1970
struct Date: Hashable, Comparable, Codable {
    var seconds: Double

    /// Now. The page says which day it is (`set_today`), so the time zone of the visitor counts; always noon.
    nonisolated(unsafe) static var today = Date(seconds: 0)
    static let distantPast = Date(seconds: -62_135_596_800)

    init() { self = Self.today }
    init(seconds: Double) { self.seconds = seconds }

    static func < (lhs: Date, rhs: Date) -> Bool { lhs.seconds < rhs.seconds }
}

struct TimeZone {
    static let current = TimeZone()
    private init() {}
    /// Can fail, like Apple's
    init?(identifier: String) {}
}

struct DateComponents {
    var year: Int?, month: Int?, day: Int?, hour: Int?
    init(year: Int? = nil, month: Int? = nil, day: Int? = nil, hour: Int? = nil) {
        (self.year, self.month, self.day, self.hour) = (year, month, day, hour)
    }
}

struct Calendar {
    enum Identifier { case gregorian }
    enum Component { case year, month, day, weekOfYear }

    static let current = Calendar(identifier: .gregorian)
    /// Days have none here
    var timeZone = TimeZone.current

    init(identifier: Identifier) {}

    private static let day = 86_400.0

    // MARK: Days and dates

    /// Days since 1 January 1970
    private func dayNumber(_ date: Date) -> Int { Int((date.seconds / Self.day).rounded(.down)) }

    private static func isLeap(_ year: Int) -> Bool { year % 4 == 0 && (year % 100 != 0 || year % 400 == 0) }

    private static func length(ofMonth month: Int, in year: Int) -> Int {
        month == 2 ? (isLeap(year) ? 29 : 28) : [4, 6, 9, 11].contains(month) ? 30 : 31
    }

    private static func daysBefore(_ year: Int) -> Int {
        let past = year - 1
        return past * 365 + past / 4 - past / 100 + past / 400 - 719_162
    }

    private func parts(_ date: Date) -> (year: Int, month: Int, day: Int) {
        let number = dayNumber(date)
        var year = 1970 + number / 366
        while Self.daysBefore(year + 1) <= number { year += 1 }
        while Self.daysBefore(year) > number { year -= 1 }
        var day = number - Self.daysBefore(year) + 1, month = 1
        while day > Self.length(ofMonth: month, in: year) {
            day -= Self.length(ofMonth: month, in: year)
            month += 1
        }
        return (year, month, day)
    }

    // MARK: The functions of Apple's calendar

    func date(from components: DateComponents) -> Date? {
        let year = components.year ?? 1, month = components.month ?? 1
        guard (1...12).contains(month) else { return nil }
        let days = Self.daysBefore(year) + (1..<month).reduce(0) { $0 + Self.length(ofMonth: $1, in: year) }
            + (components.day ?? 1) - 1
        return Date(seconds: Double(days) * Self.day + Double(components.hour ?? 0) * 3_600)
    }

    func date(byAdding component: Component, value: Int, to date: Date) -> Date? {
        switch component {
        case .day: return Date(seconds: date.seconds + Double(value) * Self.day)
        case .weekOfYear: return Date(seconds: date.seconds + Double(value * 7) * Self.day)
        case .year, .month:
            let (year, month, day) = parts(date)
            let months = year * 12 + month - 1 + (component == .year ? value * 12 : value)
            // 29 February plus one year is 28 February
            let length = Self.length(ofMonth: months % 12 + 1, in: months / 12)
            let start = self.date(from: DateComponents(year: months / 12, month: months % 12 + 1, day: min(day, length)))
            return start.map { Date(seconds: $0.seconds + date.seconds - startOfDay(for: date).seconds) }
        }
    }

    func component(_ component: Component, from date: Date) -> Int {
        let (year, month, day) = parts(date)
        switch component {
        case .year: return year
        case .month: return month
        case .day: return day
        case .weekOfYear: preconditionFailure("Not used by the app files")
        }
    }

    func dateComponents(_ components: Set<Component>, from date: Date) -> DateComponents {
        let (year, month, day) = parts(date)
        return DateComponents(year: year, month: month, day: day)
    }

    func dateComponents(_ components: Set<Component>, from first: Date, to second: Date) -> DateComponents {
        precondition(components == [.day], "Not used by the app files")
        return DateComponents(day: Int(((second.seconds - first.seconds) / Self.day).rounded(.towardZero)))
    }

    func startOfDay(for date: Date) -> Date { Date(seconds: Double(dayNumber(date)) * Self.day) }

    func isDate(_ first: Date, inSameDayAs second: Date) -> Bool { dayNumber(first) == dayNumber(second) }
}
