import SwiftUI
import Foundation

// Native SwiftUI client. No web view, no embedded browser, no TLS bypass.
@main
@MainActor
struct SKYNETLifeApp: App {
    @StateObject private var model = Workspace()
    var body: some Scene {
        WindowGroup {
            RootView()
                .environmentObject(model)
                .preferredColorScheme(.dark)
                .tint(Theme.blue)
        }
    }
}

enum Theme {
    static let bg = Color(red: 0.065, green: 0.085, blue: 0.12)
    static let panel = Color(red: 0.095, green: 0.14, blue: 0.19)
    static let blue = Color(red: 0.51, green: 0.79, blue: 0.94)
    static let muted = Color(red: 0.62, green: 0.71, blue: 0.80)
    static let gold = Color(red: 0.91, green: 0.76, blue: 0.48)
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
    case invalidAddress, invalidData, unauthorized, throttled, conflict, status(Int)
    var errorDescription: String? {
        switch self {
        case .invalidAddress: return "Enter your trusted HTTPS Tailscale server address."
        case .invalidData: return "The server returned an unexpected response."
        case .unauthorized: return "Incorrect PIN or expired session. Unlock again."
        case .throttled: return "Too many attempts. Wait a minute before trying again."
        case .conflict: return "Another device changed your workspace. Refresh and try again."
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
    @Published var address = "https://skynet.tail8c3316.ts.net"
    private var revision = 0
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

    private func configure() throws {
        guard let parts = URLComponents(string: address.trimmingCharacters(in: .whitespacesAndNewlines)),
              parts.scheme == "https", let host = parts.host, host.hasSuffix(".ts.net"),
              parts.user == nil, parts.password == nil, parts.query == nil, parts.fragment == nil,
              parts.port == nil, parts.path.isEmpty || parts.path == "/"
        else { throw APIError.invalidAddress }
        var clean = parts; clean.path = ""
        guard let url = clean.url else { throw APIError.invalidAddress }
        endpoint = url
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
        revision = rev
        // Keep a read-only presentation subset. Never expose vault material.
        var safe = payload
        safe.removeValue(forKey: "vaultItems")
        safe.removeValue(forKey: "vaultCipher")
        state = safe
    }
    func refresh() async {
        guard unlocked && !preview && !busy else { return }
        busy = true; defer { busy = false }
        do { try await load(); status = "Connected to SKYNET" }
        catch APIError.unauthorized { clear(); status = "Session expired. Unlock again." }
        catch { status = error.localizedDescription }
    }
    func lock() async {
        if unlocked && !preview { _ = try? await request("/logout", payload: [:]) }
        clear(); status = ""
    }
    private func clear() {
        unlocked = false; preview = false; state = [:]; revision = 0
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

struct LoginView: View {
    @EnvironmentObject var model: Workspace
    @State private var pin = ""
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                Image(systemName: "hexagon").font(.system(size: 45, weight: .medium)).foregroundStyle(Theme.blue)
                Text("SKYNET").font(.system(size: 30, weight: .semibold, design: .monospaced)).tracking(5)
                Text("LIFE").font(.headline).tracking(6).foregroundStyle(Theme.blue)
                Text("Your private workspace").font(.title3).bold()
                Text("Connect with Tailscale and unlock your server.").foregroundStyle(Theme.muted)
                VStack(alignment: .leading, spacing: 10) {
                    Text("SERVER").font(.caption).foregroundStyle(Theme.muted)
                    TextField("Trusted HTTPS address", text: $model.address).textFieldStyle(.roundedBorder)
                        .keyboardType(.URL).autocapitalization(.none).autocorrectionDisabled()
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
                Text("Native iOS preview · read-only connection").font(.caption).foregroundStyle(Theme.muted)
            }.padding(24).frame(maxWidth: 460)
        }.frame(maxWidth: .infinity).background(Theme.bg.ignoresSafeArea())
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
    var shortcuts: [String] { Array(model.visiblePages.filter { $0 != "Project Files" }.prefix(4)) }
    var body: some View {
        VStack(spacing: 0) {
            HStack {
                Image(systemName: "hexagon").foregroundStyle(Theme.blue)
                Text("SKYNET").font(.system(.headline, design: .monospaced)).tracking(2)
                Text("LIFE").font(.caption).tracking(2).foregroundStyle(Theme.blue)
                Spacer()
                Button { Task { await model.lock() } } label: { Image(systemName: "lock").frame(width:44,height:44) }.accessibilityLabel("Lock")
            }.padding(.horizontal, 15)
            Divider()
            NavigationStack {
                PageView(page: selected, select: { selected = $0 })
                    .id(selected)
                    .navigationTitle(selected)
                    .navigationBarTitleDisplayMode(.inline)
                    .toolbar { ToolbarItem(placement: .topBarTrailing) { Button { Task { await model.refresh() } } label: { Image(systemName: "arrow.clockwise") }.disabled(model.preview || model.busy).accessibilityLabel("Refresh") } }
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
        .onAppear { if !model.visiblePages.contains(selected) { selected = model.visiblePages.first ?? "Overview" } }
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

struct PageView: View {
    @EnvironmentObject var model: Workspace
    let page: String
    let select: (String) -> Void
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                if !model.status.isEmpty { Text(model.status).font(.caption).foregroundStyle(Theme.muted) }
                switch page {
                case "Overview": overview
                case "Habit Tracker": habits
                case "My Tasks": list("tasks")
                case "Projects": list("projects")
                case "Notes": list("notes")
                case "Calendar": list("events")
                case "Food Diary": food
                case "Finances":
                    if model.financePrivate { unavailable("Finance privacy mode is on.") }
                    else { unavailable("Finance features are planned for a later native build. Use the existing desktop app for now.") }
                case "Password Vault": unavailable("Native vault unlocking is not implemented. Your existing vault is unchanged.")
                case "Server": unavailable("Detailed server inventory is planned for the next build.")
                case "Project Files": unavailable("Native file transfers are planned for a later build.")
                case "Settings": unavailable("Your desktop navigation order and hidden tabs are read from SKYNET. Editing settings will arrive in a later build.")
                default: unavailable("Coming later.")
                }
            }.padding(14)
        }.background(Theme.bg).refreshable { await model.refresh() }
    }
    var overview: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(model.profile).font(.title2.bold())
            Text(model.today).font(.subheadline).foregroundStyle(Theme.muted)
            let due = model.todaysHabits
            let completed = due.filter(model.habitDone).count
            Button { select("Habit Tracker") } label: {
                VStack(alignment: .leading, spacing: 10) {
                    Label("Today's habits", systemImage: "checklist").font(.headline).foregroundStyle(Theme.blue)
                    Text("\(completed) / \(due.count)").font(.system(size: 30, weight: .semibold, design: .rounded))
                    ProgressView(value: Double(completed), total: Double(max(1,due.count))).tint(Theme.blue)
                    ForEach(due.prefix(3)) { h in
                        Label(h.name, systemImage: model.habitDone(h) ? "checkmark.circle.fill" : "circle").font(.subheadline)
                    }
                }.skyCard()
            }.buttonStyle(.plain)
            LazyVGrid(columns: [GridItem(.flexible()),GridItem(.flexible())], spacing: 10) {
                tile("My Tasks", "\(model.records("tasks").filter { !$0.flag("done") }.count)", "open")
                tile("Food Diary", "\(model.foodCalories)", "kcal logged")
                tile("Projects", "\(model.records("projects").count)", "projects")
                tile("Notes", "\(model.records("notes").count)", "notes")
                tile("Calendar", "\(model.records("events").filter {$0.text("date") == model.today}.count)", "events today")
                tile("Habit Tracker", "\(due.count)", "due today")
            }
        }
    }
    func tile(_ page: String, _ metric: String, _ subtitle: String) -> some View {
        Button { select(page) } label: {
            VStack(alignment: .leading, spacing: 8) {
                Label(short(page), systemImage: symbol(page)).font(.caption.weight(.medium)).foregroundStyle(Theme.blue)
                Text(metric).font(.system(size: 27, weight: .semibold, design: .rounded))
                Text(subtitle).font(.caption).foregroundStyle(Theme.muted)
            }.skyCard()
        }.buttonStyle(.plain)
    }
    var habits: some View {
        VStack(alignment: .leading, spacing: 12) {
            ForEach(["Daily","Selected days","Weekly","Monthly"], id: \.self) { freq in
                let rows = model.records("habits").filter { $0.text("freq") == freq }
                if !rows.isEmpty {
                    Text(freq).font(.headline)
                    VStack(spacing: 0) {
                        ForEach(rows) { h in
                            HStack(spacing: 12) {
                                Image(systemName: model.habitDone(h) ? "checkmark.circle.fill" : "circle")
                                    .font(.title2).foregroundStyle(model.habitDone(h) ? .green : Theme.muted)
                                VStack(alignment: .leading, spacing: 3) {
                                    Text(h.name).font(.subheadline.bold())
                                    Text([h.text("cat"),h.text("time")].filter {!$0.isEmpty}.joined(separator:" · ")).font(.caption).foregroundStyle(Theme.muted)
                                }
                                Spacer()
                                Text(model.habitKey(h) == nil ? "Rest" : model.habitDone(h) ? "Done" : "Pending").font(.caption).foregroundStyle(Theme.muted)
                            }.padding(.vertical, 10)
                            if h.id != rows.last?.id { Divider() }
                        }
                    }.skyCard()
                }
            }
            if model.records("habits").isEmpty { unavailable("No habits yet.") }
        }
    }
    func list(_ key: String) -> some View {
        VStack(spacing: 8) {
            ForEach(model.records(key)) { record in
                NavigationLink {
                    RecordDetail(record: record, key: key)
                } label: {
                    HStack(spacing: 12) {
                        Image(systemName: key == "tasks" ? (record.flag("done") ? "checkmark.circle.fill" : "circle") : symbol(page))
                            .font(.title3).foregroundStyle(Theme.blue)
                        VStack(alignment: .leading, spacing: 4) {
                            Text(record.name).font(.headline)
                            Text([record.text("cat"),record.text("date")].filter {!$0.isEmpty}.joined(separator:" · ")).font(.caption).foregroundStyle(Theme.muted)
                            if key == "projects" || key == "tasks" {
                                let steps = record.rows("steps")
                                if !steps.isEmpty { ProgressView(value: Double(steps.filter {$0.flag("done")}.count), total: Double(steps.count)) }
                            }
                        }
                        Spacer()
                        if record.flag("urgent") { Image(systemName:"flag.fill").foregroundStyle(.orange) }
                        Image(systemName:"chevron.right").font(.caption).foregroundStyle(Theme.muted)
                    }.skyCard()
                }.buttonStyle(.plain)
            }
            if model.records(key).isEmpty { unavailable("No records yet.") }
        }
    }
    var food: some View {
        VStack(alignment: .leading, spacing: 10) {
            VStack(alignment: .leading,spacing:8) {
                Text("Today").font(.headline)
                Text("\(model.foodCalories) kcal").font(.largeTitle.bold())
                let goal = (model.state["goal"] as? NSNumber)?.doubleValue ?? 0
                if goal > 0 { ProgressView(value:min(Double(model.foodCalories),goal),total:goal); Text("Personal goal: \(Int(goal)) kcal").font(.caption).foregroundStyle(Theme.muted) }
            }.skyCard()
            ForEach((model.state["meals"] as? [String] ?? ["Breakfast","Dinner","Tea","Snacks"]), id: \.self) { meal in
                VStack(alignment: .leading, spacing: 8) {
                    Text(meal).font(.headline)
                    let entries = model.todayFoods.filter { $0.text("meal") == meal }
                    if entries.isEmpty { Text("No entries").font(.caption).foregroundStyle(Theme.muted) }
                    ForEach(entries) { f in
                        HStack { Text(f.name); Spacer(); Text("\(Int(f.number("kcal"))) kcal").foregroundStyle(Theme.muted) }.font(.subheadline)
                    }
                }.skyCard()
            }
        }
    }
    func unavailable(_ message: String) -> some View {
        Text(message).foregroundStyle(Theme.muted).skyCard()
    }
}

struct RecordDetail: View {
    let record: Record
    let key: String
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                Text(record.text("cat")).foregroundStyle(Theme.blue).font(.caption)
                if !record.text("body").isEmpty { Text(record.text("body")).textSelection(.enabled).skyCard() }
                if !record.text("date").isEmpty { Label(record.text("date"), systemImage:"calendar").skyCard() }
                ForEach(Array(record.rows("steps").enumerated()), id: \.offset) { _, step in
                    VStack(alignment: .leading, spacing: 8) {
                        Label(step.name,systemImage: step.flag("done") ? "checkmark.circle.fill" : "circle").font(.headline)
                        if !step.text("instructions").isEmpty { Text(step.text("instructions")).font(.subheadline).foregroundStyle(Theme.muted) }
                        ForEach(Array(step.rows("substeps").enumerated()), id: \.offset) { _, sub in
                            Label(sub.name, systemImage:sub.flag("done") ? "checkmark.circle.fill" : "circle").font(.subheadline).padding(.leading,12)
                        }
                    }.skyCard()
                }
            }.padding(14)
        }.background(Theme.bg).navigationTitle(record.name).navigationBarTitleDisplayMode(.inline)
    }
}
