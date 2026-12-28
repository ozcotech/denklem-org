// What the copied app files ask of iOS but the calculation does not need: texts, colors, change messages.
// Nothing here takes part in a calculation. The website writes texts and numbers itself.

// MARK: - Texts

/// A text is its key here, as "{key}": the page has the texts
func NSLocalizedString(_ key: String, tableName: String? = nil, bundle: Bundle = .localizedBundle, value: String = "",
                       comment: String) -> String { "{\(key)}" }

struct Bundle {
    static let localizedBundle = Bundle()
}

/// The app hands texts over as values of a text; Apple's library allows that. Never encoded here, only written.
extension String: @retroactive CVarArg {
    public var _cVarArgEncoding: [Int] { [] }
}

extension String {
    /// "{key|3|1}": the page puts the values into its text
    init(format: String, _ arguments: Any...) { self.init(format: format, arguments: arguments) }
    init(format: String, arguments: [Any]) {
        self = "{" + ([String(format.dropFirst().dropLast())] + arguments.map { "\($0)" }).joined(separator: "|") + "}"
    }
}

/// Only the numbers that the copied files name (Constants/AppConstants.swift also holds links and texts of the app)
enum AppConstants {
    enum ErrorCodes {
        static let calculationError = 1002
        static let validationError = 1005
    }
}

enum LocalizationHelper {
    /// "₺30000.0": the page writes it like every other amount
    static func formatCurrency(_ amount: Double) -> String { "₺\(amount)" }
    static func formatCurrencyForDisplay(_ amount: Double) -> String { "₺\(amount)" }
    static func formatCurrencyForExport(_ amount: Double) -> String { "\(amount)" }
    static func formatPercentage(_ value: Double) -> String { "\(value)" }
    static func formatRate(_ rate: Double) -> String { "\(rate)" }
    static func formatDate(_ date: Date) -> String { "\(date.seconds)" }
    static func formatDateForExport(_ date: Date) -> String { "\(date.seconds)" }
}

// MARK: - Typed numbers

/// The page has already read the typed text. The view models get the number as Swift writes it ("1234.5") and read it
/// back, so these separators never change.
struct Locale {
    let decimalSeparator: String? = "."
    let groupingSeparator: String? = ","
}

@MainActor
final class LocaleManager {
    static let shared = LocaleManager()
    let currentLocale = Locale()
}

/// The page formats while typing, and has one language
@MainActor
enum AmountFormatter {
    static func format(_ text: inout String, previous: String = "") {}
    static func onLanguageChange(_ update: @escaping (_ convert: (String) -> String) -> Void) -> AnyCancellable { AnyCancellable() }
}

func typedText(_ amount: Double) -> String { "\(amount)" }

struct CharacterSet { static let whitespaces = CharacterSet() }

extension String {
    /// Only for single characters, more is not used
    func replacingOccurrences(of target: String, with replacement: String) -> String {
        precondition(target.count == 1)
        return map { String($0) == target ? replacement : String($0) }.joined()
    }

    func trimmingCharacters(in set: CharacterSet) -> String {
        String(drop { $0 == " " }.reversed().drop { $0 == " " }.reversed())
    }
}

// MARK: - SwiftUI and Combine

final class AnyCancellable {}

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
