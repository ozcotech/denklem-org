// The state of a form as text for the page. Also part of the check on the Mac (check/reference.swift).

protocol JSONValue { var json: String { get } }

extension String: JSONValue {
    var json: String {
        "\"" + map { $0 == "\n" ? "\\n" : $0 == "\"" || $0 == "\\" ? "\\\($0)" : String($0) }.joined() + "\""
    }
}
extension Bool: JSONValue { var json: String { self ? "true" : "false" } }
extension Int: JSONValue { var json: String { "\(self)" } }
/// The last bracket has no upper limit
extension Double: JSONValue { var json: String { isFinite ? "\(self)" : "null" } }
extension Optional: JSONValue where Wrapped: JSONValue { var json: String { self?.json ?? "null" } }
extension Array: JSONValue where Element == JSONValue {
    var json: String { "[" + map(\.json).joined(separator: ",") + "]" }
}
struct Object: JSONValue, ExpressibleByDictionaryLiteral {
    let pairs: [(String, JSONValue)]
    init(dictionaryLiteral elements: (String, JSONValue)...) { pairs = elements }
    var json: String { "{" + pairs.map { "\"\($0.0)\":\($0.1.json)" }.joined(separator: ",") + "}" }
}
