// What the copied app files ask of iOS but the calculation does not need: texts, colors, change messages.
// Nothing here takes part in a calculation. The website writes texts and numbers itself.

// MARK: - Texts

/// A text is its key here: the page has the texts
func NSLocalizedString(_ key: String, tableName: String? = nil, bundle: Bundle = .localizedBundle, value: String = "",
                       comment: String) -> String { key }

struct Bundle {
    static let localizedBundle = Bundle()
}

extension String {
    /// "key|3|1": the page puts the values into its text
    init(format: String, _ arguments: Any...) { self.init(format: format, arguments: arguments) }
    init(format: String, arguments: [Any]) { self = ([format] + arguments.map { "\($0)" }).joined(separator: "|") }
}

/// Only the numbers that the copied files name (Constants/AppConstants.swift also holds links and texts of the app)
enum AppConstants {
    enum ErrorCodes {
        static let calculationError = 1002
        static let validationError = 1005
    }
}

enum LocalizationHelper {
    static func formatCurrency(_ amount: Double) -> String { "\(amount)" }
    static func formatCurrencyForDisplay(_ amount: Double) -> String { "\(amount)" }
    static func formatCurrencyForExport(_ amount: Double) -> String { "\(amount)" }
    static func formatPercentage(_ value: Double) -> String { "\(value)" }
    static func formatDate(_ date: Date) -> String { "\(date.seconds)" }
    static func formatDateForExport(_ date: Date) -> String { "\(date.seconds)" }
}

// MARK: - SwiftUI and Combine

struct Color {
    static let indigo = Color(), teal = Color(), blue = Color(), green = Color(), red = Color()
}

protocol ObservableObject: AnyObject {}

@propertyWrapper
struct Published<Value> {
    var wrappedValue: Value
    init(wrappedValue: Value) { self.wrappedValue = wrappedValue }
}

// MARK: - Export

/// The app can export a result; the page does not
struct Data {}

final class JSONEncoder {
    enum DateEncodingStrategy { case iso8601 }
    var dateEncodingStrategy = DateEncodingStrategy.iso8601
    func encode(_ value: some Encodable) throws -> Data { Data() }
}

enum ComparisonResult { case orderedAscending, orderedSame, orderedDescending }

struct UUID: Hashable {
    nonisolated(unsafe) private static var last = 0
    private let number: Int
    init() { Self.last += 1; number = Self.last }
}
