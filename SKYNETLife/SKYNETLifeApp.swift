import SwiftUI
import Foundation
import UIKit

// Native SwiftUI client. No web view, no embedded browser, no TLS bypass.
@main
@MainActor
struct SKYNETLifeApp: App {
    @StateObject private var model = Workspace()
    @AppStorage("skynet-ios-light") private var lightMode = false
    var body: some Scene {
        WindowGroup {
            RootView()
                .environmentObject(model)
                .preferredColorScheme(lightMode ? .light : .dark)
                .tint(Theme.blue)
        }
    }
}

enum Theme {
    static func palette(_ dark: UIColor, _ light: UIColor) -> Color {
        Color(uiColor: UIColor { traits in traits.userInterfaceStyle == .dark ? dark : light })
    }
    static let bg = palette(UIColor(red:0.065,green:0.085,blue:0.12,alpha:1),UIColor(red:0.92,green:0.95,blue:0.97,alpha:1))
    static let panel = palette(UIColor(red:0.095,green:0.14,blue:0.19,alpha:1),.white)
    static let blue = palette(UIColor(red:0.51,green:0.79,blue:0.94,alpha:1),UIColor(red:0.09,green:0.39,blue:0.57,alpha:1))
    static let muted = palette(UIColor(red:0.62,green:0.71,blue:0.80,alpha:1),UIColor(red:0.30,green:0.38,blue:0.46,alpha:1))
    static let gold = palette(UIColor(red:0.91,green:0.76,blue:0.48,alpha:1),UIColor(red:0.57,green:0.35,blue:0.08,alpha:1))
}

struct Record: Identifiable {
    let raw: [String: Any]
    var id: Int { raw["id"] as? Int ?? -1 }
    func text(_ key: String) -> String { raw[key] as? String ?? "" }
    func flag(_ key: String) -> Bool { raw[key] as? Bool ?? false }
    func number(_ key: String) -> Double { (raw[key] as? NSNumber)?.doubleValue ?? 0 }
    func rows(_ key: String) -> [Record] { (raw[key] as? [[String: Any]] ?? []).map(Record.init(raw:)) }
    var name: String { text("name") }
}

enum APIError: LocalizedError {
    case invalidAddress, invalidData, unauthorized, throttled, conflict, status(Int), invalidChange(String)
    var errorDescription: String? {
        switch self {
        case .invalidAddress: return "Enter your trusted HTTPS Tailscale server address."
        case .invalidData: return "The server returned an unexpected response."
        case .unauthorized: return "Incorrect PIN or expired session. Unlock again."
        case .throttled: return "Too many attempts. Wait a minute before trying again."
        case .conflict: return "Another device changed your workspace. Refresh and try again."
        case .invalidChange(let message): return message
        case .status(let code): return "The server returned HTTP \(code)."
        }
    }
}

// Cookies exist only in memory for this app session. Default system TLS validation.
// Do not persist the PIN, API payload, vault or finance data to local storage.
@MainActor
final class Workspace: ObservableObject {
    @Published private(set) var unlocked = false
    @Published private(set) var preview = false
    @Published private(set) var busy = false
    @Published private(set) var status = ""
    @Published private(set) var state: [String: Any] = [:]
    @Published private(set) var address = UserDefaults.standard.string(forKey: "skynet-ios-server") ?? "https://skynet.tail8c3316.ts.net"
    private var revision = 0
    private var snapshot: [String: Any] = [:]
    @Published private(set) var online = false
    @Published var notice = ""
    @Published var serverStatus: [String: Any] = [:]
    @Published var inventory: [String: Any] = [:]
    @Published var fileStatus: [String: Any] = [:]
    var canWrite: Bool { unlocked && !preview && !busy && online }
    var vaultCipher: [String: Any]? { snapshot["vaultCipher"] as? [String: Any] }
    var hasLegacyVault: Bool { !(snapshot["vaultItems"] as? [[String: Any]] ?? []).isEmpty }
    func publish(_ payload: [String: Any], revision: Int) {
        snapshot = payload
        self.revision = revision
        var visible = payload
        visible.removeValue(forKey: "vaultItems")
        visible.removeValue(forKey: "vaultCipher")
        state = visible
        online = true
    }
    func modify(_ change: (inout [String: Any]) throws -> Void) async -> Bool {
        guard canWrite else { notice = "Connect and unlock before making changes."; return false }
        busy = true; notice = ""; defer { busy = false }
        do {
            var candidate = snapshot
            try change(&candidate)
            guard ["next","tasks","notes","projects","events","habits","savedMeals","foods","money","vaultItems","layouts","dashboardTiles","financeTiles"].allSatisfy({ candidate[$0] != nil }) else { throw APIError.invalidData }
            let reply = try await request("/api/state", payload: ["revision": revision, "state": candidate])
            guard let newRevision = reply["revision"] as? Int else { throw APIError.invalidData }
            publish(candidate, revision: newRevision); notice = "Saved to SKYNET"; return true
        } catch APIError.conflict {
            do { try await load() } catch { online = false }
            notice = "Workspace changed on another device. Review the latest data and try again."
        } catch APIError.unauthorized { clear(); status = "Session expired. Unlock again." }
        catch { notice = error.localizedDescription; if error is URLError { online = false } }
        return false
    }
    func fetch(_ path: String) async throws -> [String: Any] {
        do { return try await request(path) }
        catch APIError.unauthorized { clear(); status = "Session expired. Unlock again."; throw APIError.unauthorized }
    }
    func fileAction(_ action: String, _ payload: [String: Any]) async -> Bool {
        guard canWrite else { return false }
        busy = true; notice = ""; defer { busy = false }
        do { _ = try await request("/api/project-files/" + action, payload: payload)
            fileStatus = try await fetch("/api/project-files"); notice = "Files updated"; return true
        } catch APIError.unauthorized { clear(); status = "Session expired. Unlock again." }
        catch { notice = error.localizedDescription }
        return false
    }
    func checkConnection() async {
        guard unlocked && !preview && !busy else{return}
        do{_ = try await fetch("/api/session");online=true}catch{online=false}
    }
    func refreshFiles() async {
        guard unlocked && !preview else { return }
        do { fileStatus = try await fetch("/api/project-files") } catch { notice = error.localizedDescription; fileStatus = [:] }
    }
    func refreshServer() async {
        guard unlocked && !preview else { return }
        do { serverStatus = try await fetch("/api/server-status") } catch { serverStatus = [:]; notice = error.localizedDescription }
        guard unlocked else { return }
        do { inventory = try await fetch("/api/server-inventory") } catch { inventory = [:] }
        await refreshFiles()
    }
    func transferFile(_ url: URL, key: String, folder: String) async -> Bool {
        guard canWrite, let session, let endpoint else { return false }
        busy = true; notice = ""; defer { busy = false }
        let access = url.startAccessingSecurityScopedResource()
        defer { if access { url.stopAccessingSecurityScopedResource() } }
        do {
            let size = try url.resourceValues(forKeys: [.fileSizeKey]).fileSize ?? 0
            guard size > 0, size <= 100*1024*1024 else { throw APIError.invalidChange("Choose a file up to 100 MiB.") }
            guard let target = URL(string:"/api/project-files/upload",relativeTo:endpoint)?.absoluteURL else { throw APIError.invalidAddress }
            var req = URLRequest(url:target); req.httpMethod = "POST"; req.timeoutInterval = 120
            req.setValue("application/octet-stream",forHTTPHeaderField:"Content-Type")
            req.setValue(endpoint.absoluteString,forHTTPHeaderField:"Origin")
            req.setValue("1",forHTTPHeaderField:"X-Skynet"); req.setValue(key,forHTTPHeaderField:"X-Project-Key")
            let allowed = CharacterSet(charactersIn:"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~")
            req.setValue(url.lastPathComponent.addingPercentEncoding(withAllowedCharacters:allowed),forHTTPHeaderField:"X-File-Name")
            req.setValue(folder.addingPercentEncoding(withAllowedCharacters:allowed),forHTTPHeaderField:"X-Project-Folder")
            req.setValue(String(size),forHTTPHeaderField:"Content-Length")
            let (_, response) = try await session.upload(for:req,fromFile:url)
            guard let http = response as? HTTPURLResponse else { throw APIError.invalidData }
            guard http.statusCode == 201 else { throw APIError.status(http.statusCode) }
            fileStatus = try await fetch("/api/project-files"); notice = "File uploaded"; return true
        } catch { notice = error.localizedDescription; return false }
    }
    func downloadFile(id: String, name: String) async -> URL? {
        guard !preview, unlocked, let session, let endpoint, id.range(of:"^[a-f0-9]{32}$",options:.regularExpression) != nil,
              let target = URL(string:"/api/project-files/download/"+id,relativeTo:endpoint)?.absoluteURL else { return nil }
        do {
            let (temp,response) = try await session.download(from:target)
            guard let http = response as? HTTPURLResponse, http.statusCode == 200 else { throw APIError.invalidData }
            let dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString,isDirectory:true)
            try FileManager.default.createDirectory(at:dir,withIntermediateDirectories:true)
            let safe = URL(fileURLWithPath:name).lastPathComponent
            guard safe != ".", safe != "..", !safe.isEmpty else { throw APIError.invalidData }
            let dest = dir.appendingPathComponent(safe)
            try FileManager.default.moveItem(at:temp,to:dest)
            try FileManager.default.setAttributes([.protectionKey:FileProtectionType.complete],ofItemAtPath:dest.path)
            return dest
        } catch { notice = error.localizedDescription; return nil }
    }
    private var endpoint: URL?
    private var session: URLSession?
    static let pages = ["Overview","Calendar","My Tasks","Projects","Notes","Habit Tracker","Food Diary","Finances","Password Vault","Server","Project Files","Settings"]

    var visiblePages: [String] {
        let order = state["sidebarOrder"] as? [String] ?? Self.pages
        let hidden = Set(state["hiddenTabs"] as? [String] ?? [])
        var seen = Set<String>()
        return (order + Self.pages).filter { Self.pages.contains($0) && !hidden.contains($0) && seen.insert($0).inserted }
    }
    var profile: String { state["profileName"] as? String ?? "My workspace" }
    var today: String {
        let formatter = DateFormatter()
        formatter.calendar = Calendar(identifier: .gregorian)
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.timeZone = TimeZone(identifier: "Europe/London")
        formatter.dateFormat = "yyyy-MM-dd"
        return formatter.string(from: Date())
    }
    func records(_ key: String) -> [Record] {
        (state[key] as? [[String: Any]] ?? []).map(Record.init(raw:)).filter { $0.id >= 0 }
    }
    var todaysHabits: [Record] { records("habits").filter { habitKey($0) != nil } }
    func habitKey(_ habit: Record) -> String? {
        let freq = habit.text("freq")
        if freq == "Monthly" { return String(today.prefix(7)) }
        if freq == "Daily" { return today }
        let formatter = DateFormatter()
        formatter.dateFormat = "yyyy-MM-dd"
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.timeZone = TimeZone(secondsFromGMT: 0)
        guard let date = formatter.date(from: today) else { return nil }
        var cal = Calendar(identifier: .gregorian)
        cal.timeZone = TimeZone(secondsFromGMT: 0)!
        let weekday = cal.component(.weekday, from: date)
        if freq == "Selected days" {
            let days = habit.raw["days"] as? [String] ?? []
            return days.contains(["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][weekday-1]) ? today : nil
        }
        if freq == "Weekly", let monday = cal.date(byAdding: .day, value: -((weekday+5)%7), to: date) {
            return formatter.string(from: monday)
        }
        return nil
    }
    func habitDone(_ habit: Record) -> Bool {
        guard let key = habitKey(habit) else { return false }
        return (habit.raw["checks"] as? [String: Bool])?[key] ?? false
    }
    var todayFoods: [Record] { records("foods").filter { $0.text("date") == today } }
    var foodCalories: Int { Int(todayFoods.reduce(0) { $0 + $1.number("kcal") }) }
    var financePrivate: Bool { state["financePrivate"] as? Bool ?? false }

    private func validatedAddress(_ value: String) throws -> URL {
        guard let parts = URLComponents(string: value.trimmingCharacters(in: .whitespacesAndNewlines)),
              parts.scheme == "https", let host = parts.host, host.hasSuffix(".ts.net"),
              parts.user == nil, parts.password == nil, parts.query == nil, parts.fragment == nil,
              parts.port == nil, parts.path.isEmpty || parts.path == "/"
        else { throw APIError.invalidAddress }
        var clean = parts; clean.path = ""
        guard let url = clean.url else { throw APIError.invalidAddress }
        return url
    }
    func saveAddress(_ value: String) throws {
        guard !unlocked && !busy else { throw APIError.invalidChange("Lock the workspace before changing its server.") }
        let url = try validatedAddress(value)
        address = url.absoluteString
        UserDefaults.standard.set(address, forKey: "skynet-ios-server")
        status = ""
    }
    private func configure() throws {
        endpoint = try validatedAddress(address)
        let config = URLSessionConfiguration.ephemeral
        config.timeoutIntervalForRequest = 15
        config.urlCache = nil
        config.requestCachePolicy = .reloadIgnoringLocalCacheData
        session = URLSession(configuration: config, delegate: NoRedirects(), delegateQueue: nil)
    }
    private func request(_ path: String, payload: [String: Any]? = nil) async throws -> [String: Any] {
        guard let base = endpoint, let session,
              let url = URL(string: path, relativeTo: base)?.absoluteURL else { throw APIError.invalidAddress }
        var request = URLRequest(url: url)
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        if let payload {
            request.httpMethod = "POST"
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
            request.setValue(base.absoluteString, forHTTPHeaderField: "Origin")
            request.setValue("1", forHTTPHeaderField: "X-Skynet")
            request.httpBody = try JSONSerialization.data(withJSONObject: payload)
        }
        let (data, response) = try await session.data(for: request)
        guard let http = response as? HTTPURLResponse else { throw APIError.invalidData }
        switch http.statusCode {
        case 200..<300: break
        case 401: throw APIError.unauthorized
        case 429: throw APIError.throttled
        case 409: throw APIError.conflict
        default: throw APIError.status(http.statusCode)
        }
        guard let parsed = try JSONSerialization.jsonObject(with: data) as? [String: Any] else { throw APIError.invalidData }
        return parsed
    }
    func login(pin: String) async {
        guard !busy else { return }
        busy = true; status = ""; defer { busy = false }
        do {
            try configure()
            _ = try await request("/login", payload: ["pin": pin])
            try await load()
            preview = false; unlocked = true
            status = "Connected to SKYNET"
        } catch {
            clear()
            status = error.localizedDescription
        }
    }
    private func load() async throws {
        let data = try await request("/api/state")
        guard let rev = data["revision"] as? Int, let payload = data["state"] as? [String: Any] else { throw APIError.invalidData }
        publish(payload, revision: rev)
    }
    func refresh() async {
        guard unlocked && !preview && !busy else { return }
        busy = true; defer { busy = false }
        do { try await load(); status = "Connected to SKYNET" }
        catch APIError.unauthorized { clear(); status = "Session expired. Unlock again." }
        catch { online = false; status = error.localizedDescription }
    }
    func lock() async {
        if unlocked && !preview { _ = try? await request("/logout", payload: [:]) }
        clear(); status = ""
    }
    private func clear() {
        unlocked = false; preview = false; state = [:]; revision = 0; snapshot = [:]; online = false; notice = ""; fileStatus = [:]; inventory = [:]; serverStatus = [:]
        session?.invalidateAndCancel(); session = nil; endpoint = nil
    }
    // Demo is deliberately not linked to the server or a real workspace.
    func sample() {
        clear()
        state = [
            "profileName": "Demo workspace",
            "sidebarOrder": ["Overview","Habit Tracker","Food Diary","My Tasks","Projects","Notes","Calendar","Finances","Server","Password Vault","Project Files","Settings"],
            "tasks": [["id": 1, "name": "Prepare for the week", "cat": "Personal", "done": false, "steps": [["name":"Plan the week","done":false],["name":"Clear desk","done":true]]]],
            "habits": [["id": 2, "name": "Morning routine", "freq":"Daily","cat":"Health","checks":[:]],["id":3,"name":"Read","freq":"Daily","cat":"Personal","checks":[today:true]]],
            "projects": [["id":4,"name":"Home server","cat":"Server","steps":[["name":"Check backups","done":true],["name":"Test remote access","done":false]]]],
            "notes": [["id":5,"name":"Weekend ideas","cat":"Personal","body":"A walk, some reading and a little time away from screens."]],
            "events": [["id":6,"name":"Weekend plan","date":today,"type":"Event","cat":"Personal"]],
            "foods": [], "financePrivate": true, "goal": 0
        ]
        preview = true; unlocked = true; status = "Demo · no server writes"
    }
}

final class NoRedirects: NSObject, URLSessionTaskDelegate {
    func urlSession(_ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse, newRequest request: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) {
        completionHandler(nil)
    }
}

extension View {
    func skyCard() -> some View {
        padding(15).frame(maxWidth: .infinity, alignment: .leading)
            .background(Theme.panel, in: RoundedRectangle(cornerRadius: 15))
            .overlay(RoundedRectangle(cornerRadius: 15).strokeBorder(Color.white.opacity(0.07)))
    }
}

struct RootView: View {
    @EnvironmentObject var model: Workspace
    var body: some View {
        Group {
            if model.unlocked { WorkspaceView() } else { LoginView() }
        }
        .background(Theme.bg.ignoresSafeArea())
    }
}

// Runs a user-created Apple Shortcut. Never assumes VPN state from server reachability.
struct VPNButton: View {
    @Environment(\.openURL) private var openURL
    @State private var unavailable = false
    var body: some View {
        Button {
            var url = URLComponents()
            url.scheme = "shortcuts"
            url.host = "run-shortcut"
            url.queryItems = [URLQueryItem(name: "name", value: "SKYNET VPN")]
            if let target = url.url {
                openURL(target) { accepted in if !accepted { unavailable = true } }
            }
        } label: {
            Label("VPN", systemImage: "shield.lefthalf.filled")
                .font(.caption.weight(.semibold))
                .padding(.horizontal, 9).frame(minHeight: 44)
        }
        .buttonStyle(.plain)
        .foregroundStyle(Theme.blue)
        .accessibilityLabel("Toggle Tailscale VPN with Shortcuts")
        .alert("VPN shortcut unavailable", isPresented: $unavailable) {
            Button("Open Shortcuts") {
                if let url = URL(string: "shortcuts://") { openURL(url) }
            }
            Button("OK", role: .cancel) {}
        } message: {
            Text("Create a shortcut named SKYNET VPN with the Tailscale Toggle action. See Connection settings for setup.")
        }
    }
}

struct VPNSetupInstructions: View {
    @Environment(\.openURL) private var openURL
    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("Tailscale VPN").font(.headline)
            Text("Set up once: in Shortcuts create a shortcut named SKYNET VPN, add Tailscale’s Toggle action, and save it. The VPN button runs that shortcut. Return to SKYNET Life afterwards.")
                .font(.footnote).foregroundStyle(Theme.muted)
            Button { if let url = URL(string: "shortcuts://") { openURL(url) } } label: {
                Label("Open Shortcuts", systemImage: "arrow.up.right.square")
            }
            Text("The online dot indicates server reachability, not VPN status. If you disconnect, the workspace may be unavailable until you reconnect.")
                .font(.caption).foregroundStyle(Theme.muted)
        }
    }
}

struct ConnectionSettingsView: View {
    @EnvironmentObject var model: Workspace
    @Environment(\.dismiss) private var dismiss
    @State private var address = ""
    @State private var error = ""
    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 15) {
                    VStack(alignment: .leading, spacing: 10) {
                        Text("Server address").font(.headline)
                        TextField("Trusted HTTPS Tailscale address", text: $address)
                            .textFieldStyle(.roundedBorder).keyboardType(.URL)
                            .textInputAutocapitalization(.never).autocorrectionDisabled()
                        Text("Only trusted HTTPS .ts.net addresses are supported.")
                            .font(.caption).foregroundStyle(Theme.muted)
                        if !error.isEmpty { Text(error).font(.footnote).foregroundStyle(.orange) }
                        Button("Save address") {
                            do { try model.saveAddress(address); dismiss() }
                            catch { self.error = error.localizedDescription }
                        }.buttonStyle(.borderedProminent).disabled(model.busy || model.unlocked)
                    }.skyCard()
                    VPNSetupInstructions().skyCard()
                }.padding(16)
            }.background(Theme.bg).navigationTitle("Connection settings")
                .navigationBarTitleDisplayMode(.inline)
                .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() } } }
        }.onAppear { address = model.address }
    }
}

struct LoginView: View {
    @EnvironmentObject var model: Workspace
    @State private var pin = ""
    @State private var connectionSettings = false
    @AppStorage("skynet-ios-light") private var lightMode = false
    var body: some View {
        VStack(spacing: 0) {
            ScrollView {
                VStack(alignment: .leading, spacing: 20) {
                    HStack(spacing: 8) {
                        Image(systemName: "hexagon").font(.system(size: 36, weight: .medium)).foregroundStyle(Theme.blue)
                        Spacer()
                        VPNButton().disabled(model.busy)
                        Button { lightMode.toggle() } label: { Image(systemName: lightMode ? "moon" : "sun.max").frame(width:44,height:44) }.accessibilityLabel("Change theme")
                    }
                    VStack(alignment: .leading, spacing: 6) {
                        Text("SKYNET").font(.system(size: 30, weight: .semibold, design: .monospaced)).tracking(5)
                        Text("LIFE").font(.headline).tracking(6).foregroundStyle(Theme.blue)
                    }
                    Text("Your private workspace").font(.title3).bold()
                    VStack(alignment: .leading, spacing: 10) {
                        Text("PIN").font(.caption).foregroundStyle(Theme.muted)
                        SecureField("Workspace PIN", text: $pin).textFieldStyle(.roundedBorder).keyboardType(.numberPad)
                        Button {
                            let input = pin; pin = ""
                            Task { await model.login(pin: input) }
                        } label: {
                            HStack { Spacer(); if model.busy { ProgressView() } else { Text("Unlock").bold() }; Spacer() }.padding(8)
                        }.buttonStyle(.borderedProminent).disabled(model.busy || pin.count < 8)
                        if !model.status.isEmpty { Text(model.status).font(.footnote).foregroundStyle(.orange) }
                    }.skyCard()
                    Button("Explore with demo data") { pin = ""; model.sample() }.buttonStyle(.bordered).disabled(model.busy)
                }.padding(24).frame(maxWidth: 460)
            }
            HStack {
                Spacer()
                Button { connectionSettings = true } label: {
                    Label("Connection settings", systemImage: "gearshape")
                        .font(.footnote).frame(minHeight: 44)
                }.disabled(model.busy)
            }.padding(.horizontal, 24)
        }.frame(maxWidth: .infinity).background(Theme.bg.ignoresSafeArea())
        .sheet(isPresented: $connectionSettings) { ConnectionSettingsView() }
    }
}

func symbol(_ page: String) -> String {
    ["Overview":"square.grid.2x2","Habit Tracker":"checklist","Food Diary":"fork.knife","My Tasks":"list.bullet.rectangle","Projects":"folder","Notes":"note.text","Calendar":"calendar","Finances":"creditcard","Server":"server.rack","Password Vault":"lock.shield","Project Files":"doc.on.doc","Settings":"gearshape"][page] ?? "square"
}
func short(_ page: String) -> String {
    ["Overview":"Home","Habit Tracker":"Habits","Food Diary":"Food","My Tasks":"Tasks","Password Vault":"Vault","Project Files":"Files"][page] ?? page
}

struct WorkspaceView: View {
    @EnvironmentObject var model: Workspace
    @Environment(\.scenePhase) var phase
    @State private var selected = "Overview"
    @State private var more = false
    @AppStorage("skynet-ios-light") private var lightMode = false
    var shortcuts: [String] { Array(["Overview","Server","Habit Tracker","Food Diary"].filter { model.visiblePages.contains($0) }) }
    var body: some View {
        VStack(spacing: 0) {
            HStack(spacing: 6) {
                Image(systemName: "hexagon").foregroundStyle(Theme.blue)
                Text("SKYNET").font(.system(.headline, design: .monospaced)).tracking(1).lineLimit(1)
                Text("LIFE").font(.caption).tracking(1).foregroundStyle(Theme.blue)
                Circle().fill(model.preview ? Color.gray : model.online ? Color.green : Color.orange).frame(width:8,height:8)
                    .accessibilityLabel(model.preview ? "Demo" : model.online ? "Online" : "Offline")
                Spacer(minLength: 0)
                VPNButton().disabled(model.busy)
                Button { lightMode.toggle() } label: { Image(systemName: lightMode ? "moon" : "sun.max").frame(width:36,height:44) }.accessibilityLabel("Change theme")
                Button { Task { await model.lock() } } label: { Image(systemName: "lock").frame(width:44,height:44) }.accessibilityLabel("Lock").disabled(model.busy)
            }.padding(.horizontal, 15)
            Divider()
            NavigationStack {
                PageView(page: selected, select: { selected = $0 })
                    .id(selected)
                    .navigationTitle(selected == "Overview" ? "" : selected)
                    .navigationBarTitleDisplayMode(.inline)
                    .toolbar(selected == "Overview" ? .hidden : .visible, for: .navigationBar)
            }
            Divider()
            HStack(spacing: 2) {
                ForEach(shortcuts, id: \.self) { page in tabButton(page, active: selected == page) { selected = page } }
                tabButton("More", active: !shortcuts.contains(selected)) { more = true }
            }.padding(.horizontal, 5).padding(.vertical, 6).background(Theme.panel)
        }
        .background(Theme.bg)
        .overlay {
            if phase != .active {
                ZStack {
                    Theme.bg.ignoresSafeArea()
                    Label("SKYNET LIFE", systemImage: "lock.shield").font(.headline).foregroundStyle(Theme.blue)
                }
                .accessibilityHidden(true)
            }
        }
        .sheet(isPresented: $more) {
            NavigationStack {
                List(model.visiblePages, id: \.self) { page in
                    Button { selected = page; more = false } label: {
                        Label(page, systemImage: symbol(page)).foregroundStyle(.primary)
                    }
                }.navigationTitle("Workspace").toolbar { ToolbarItem(placement: .confirmationAction) { Button("Done") { more = false } } }
            }.presentationDetents([.medium,.large])
        }
        .onAppear { let start = (model.state["prefs"] as? [String:Any])?["startPage"] as? String ?? "Overview"; selected = model.visiblePages.contains(start) ? start : model.visiblePages.first ?? "Overview" }
        .task { while !Task.isCancelled && model.unlocked { if phase == .active { await model.checkConnection() }; do { try await Task.sleep(nanoseconds: 30_000_000_000) } catch { break } } }
        .onChange(of: phase) { _, next in
            if next == .active { Task { await model.refresh() } }
        }
    }
    func tabButton(_ page: String, active: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            VStack(spacing: 4) {
                Image(systemName: page == "More" ? "line.3.horizontal" : symbol(page)).font(.system(size: 20))
                Text(short(page)).font(.caption2).lineLimit(1).minimumScaleFactor(0.7)
            }.frame(maxWidth: .infinity, minHeight: 48)
                .foregroundStyle(active ? Theme.blue : Theme.muted)
                .background(active ? Theme.blue.opacity(0.12) : .clear, in: RoundedRectangle(cornerRadius: 11))
        }.buttonStyle(.plain)
    }
}

