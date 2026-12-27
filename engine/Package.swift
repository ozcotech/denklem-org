// swift-tools-version: 6.0
import PackageDescription

// The calculation of the app for the website. `Sources/DenklemEngine/App` holds copies of the app's own files, made by
// scripts/build-engine.sh and not kept in git: the calculation is written in one place only, the app.
let package = Package(
    name: "DenklemEngine",
    targets: [
        .executableTarget(
            name: "DenklemEngine",
            swiftSettings: [
                .swiftLanguageMode(.v5),
                // Smaller file: names for debugging are not needed
                .unsafeFlags(["-Xfrontend", "-disable-reflection-metadata", "-gnone"])
            ],
            linkerSettings: [
                .unsafeFlags([
                    "-Xclang-linker", "-mexec-model=reactor",
                    "-Xlinker", "--export-if-defined=__main_argc_argv",
                    "-Xlinker", "--gc-sections",
                    "-Xlinker", "--strip-all"
                ])
            ]
        )
    ]
)
