import SwiftUI
import Foundation
import UIKit
import LocalAuthentication
import Security

// Native PIN login and authenticated live website presentation; standard TLS validation.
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
    static var blue: Color {
        switch UserDefaults.standard.string(forKey:"skynet-ios-accent") {
        case "Teal": return palette(UIColor(red:0.41,green:0.83,blue:0.68,alpha:1),UIColor(red:0.09,green:0.45,blue:0.30,alpha:1))
        case "Purple": return palette(UIColor(red:0.74,green:0.65,blue:0.95,alpha:1),UIColor(red:0.46,green:0.32,blue:0.68,alpha:1))
        case "Amber": return palette(UIColor(red:0.91,green:0.76,blue:0.48,alpha:1),UIColor(red:0.54,green:0.36,blue:0.09,alpha:1))
        default: return palette(UIColor(red:0.51,green:0.79,blue:0.94,alpha:1),UIColor(red:0.09,green:0.39,blue:0.57,alpha:1))
        }
    }
    static let muted = palette(UIColor(red:0.62,green:0.71,blue:0.80,alpha:1),UIColor(red:0.30,green:0.38,blue:0.46,alpha:1))
    static let gold = palette(UIColor(red:0.91,green:0.76,blue:0.48,alpha:1),UIColor(red:0.57,green:0.35,blue:0.08,alpha:1))
}

// Cookies exist only in memory for this app session. Default system TLS validation.
// Only an explicitly enrolled workspace PIN may be stored in the device-only, Face ID protected Keychain.
// Vault and finance PINs, session cookies and API data are never persisted here.
@MainActor
final class Workspace: ObservableObject {
    @Published private(set) var unlocked = false
    @Published private(set) var busy = false
    @Published private(set) var status = ""
    @Published private(set) var address = UserDefaults.standard.string(forKey: "skynet-ios-server") ?? "https://skynet.tail8c3316.ts.net"
    @Published var faceIDEnrollmentFailed = false
    @Published private(set) var faceIDEnabled = UserDefaults.standard.bool(forKey: "skynet-ios-faceid-enrolled")
    @Published private(set) var faceIDSetupDetail = ""
    private func checkFaceID(_ context: LAContext) throws {
        guard let description = Bundle.main.object(forInfoDictionaryKey: "NSFaceIDUsageDescription") as? String,
              !description.isEmpty else {
            throw APIError.invalidChange("This build is missing its Face ID usage description. Rebuild SKYNET Life.")
        }
        var issue: NSError?
        guard context.canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: &issue),
              context.biometryType == .faceID else {
            let detail = issue?.localizedDescription ?? "Face ID is not available on this device."
            throw APIError.invalidChange(detail + " Check Settings → Face ID & Passcode → Other Apps.")
        }
    }
    var buildLabel: String {
        let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "unknown"
        let build = Bundle.main.object(forInfoDictionaryKey: "CFBundleVersion") as? String ?? "unknown"
        return "V" + version + " · Build " + build
    }
    private func biometricQuery(_ server: String) -> [String: Any] {
        [kSecClass as String: kSecClassGenericPassword,
         kSecAttrService as String: "net.skynetlife.ios.workspace-faceid",
         kSecAttrAccount as String: server]
    }
    func forgetFaceID() {
        guard !busy else { return }
        let result = SecItemDelete(biometricQuery(address) as CFDictionary)
        guard result == errSecSuccess || result == errSecItemNotFound else {
            status = "Unable to remove Face ID. Try again."; return
        }
        faceIDEnabled = false
        UserDefaults.standard.removeObject(forKey: "skynet-ios-faceid-enrolled")
        status = ""
    }
    private func enrollFaceID(pin: String) async throws {
        let context = LAContext()
        context.localizedFallbackTitle = ""
        defer { context.invalidate() }
        try checkFaceID(context)
        guard try await context.evaluatePolicy(.deviceOwnerAuthenticationWithBiometrics,
                                                localizedReason: "Enable Face ID for SKYNET Life") else {
            throw APIError.invalidChange("Face ID was not confirmed.")
        }
        guard let access = SecAccessControlCreateWithFlags(nil, kSecAttrAccessibleWhenPasscodeSetThisDeviceOnly,
                                                          .biometryCurrentSet, nil) else { throw APIError.invalidChange("Unable to protect the credential with Face ID.") }
        let query = biometricQuery(address)
        let deletion = SecItemDelete(query as CFDictionary)
        guard deletion == errSecSuccess || deletion == errSecItemNotFound else {
            throw APIError.invalidChange("Unable to replace the Face ID credential.")
        }
        var item = query
        item[kSecAttrAccessControl as String] = access
        item[kSecValueData as String] = Data(pin.utf8)
        item[kSecAttrSynchronizable as String] = false
        let saved = SecItemAdd(item as CFDictionary, nil)
        guard saved == errSecSuccess else {
            throw APIError.invalidChange("Unable to save Face ID (Keychain status \(saved)).")
        }
        faceIDEnabled = true
        UserDefaults.standard.set(true, forKey: "skynet-ios-faceid-enrolled")
    }
    func unlockWithFaceID() async {
        guard !busy && !unlocked && faceIDEnabled else { return }
        busy = true; status = ""; defer { busy = false }
        let context = LAContext()
        context.localizedFallbackTitle = ""
        defer { context.invalidate() }
        do {
            try checkFaceID(context)
            guard try await context.evaluatePolicy(.deviceOwnerAuthenticationWithBiometrics,
                                                   localizedReason: "Unlock SKYNET Life") else { return }
            var query = biometricQuery(address)
            query[kSecReturnData as String] = true
            query[kSecMatchLimit as String] = kSecMatchLimitOne
            query[kSecUseAuthenticationContext as String] = context
            var result: CFTypeRef?
            guard SecItemCopyMatching(query as CFDictionary, &result) == errSecSuccess,
                  let data = result as? Data, let pin = String(data: data, encoding: .utf8) else {
                throw APIError.invalidChange("Face ID credential unavailable. Disable Face ID and sign in with your PIN to set it up again.")
            }
            try await authenticate(pin: pin)
        } catch {
            clear()
            status = error.localizedDescription
        }
    }
    private var endpoint: URL?
    private var session: URLSession?
    private var appCookie: HTTPCookie?

    private func validatedAddress(_ value: String) throws -> URL {
        guard let parts = URLComponents(string: value.trimmingCharacters(in: .whitespacesAndNewlines)),
              parts.scheme == "https", let host = parts.host, host.hasSuffix(".ts.net"),
              parts.user == nil, parts.password == nil, parts.query == nil, parts.fragment == nil,
              parts.port == nil, parts.path.isEmpty || parts.path == "/"
        else { throw APIError.invalidAddress }
        var clean = parts
        clean.path = ""
        guard let url = clean.url else { throw APIError.invalidAddress }
        return url
    }
    func saveAddress(_ value: String) throws {
        guard !unlocked && !busy else { throw APIError.invalidChange("Lock the workspace before changing its server.") }
        let newAddress = try validatedAddress(value).absoluteString
        if newAddress != address {
            forgetFaceID()
            guard !faceIDEnabled else { throw APIError.invalidChange("Remove Face ID before changing your server.") }
        }
        address = newAddress
        UserDefaults.standard.set(address, forKey:"skynet-ios-server")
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
    private func request(_ path: String, payload: [String:Any]? = nil) async throws {
        guard let base=endpoint, let session,
              let url=URL(string:path,relativeTo:base)?.absoluteURL else{throw APIError.invalidAddress}
        var request=URLRequest(url:url)
        request.setValue("application/json",forHTTPHeaderField:"Accept")
        if let payload {
            request.httpMethod="POST"
            request.setValue("application/json",forHTTPHeaderField:"Content-Type")
            request.setValue(base.absoluteString,forHTTPHeaderField:"Origin")
            request.setValue("1",forHTTPHeaderField:"X-Skynet")
            request.httpBody=try JSONSerialization.data(withJSONObject:payload)
        }
        let (data,response)=try await session.data(for:request)
        guard self.session === session,let http=response as? HTTPURLResponse else{throw APIError.invalidData}
        switch http.statusCode {
        case 200..<300:break
        case 401:throw APIError.unauthorized
        case 429:throw APIError.throttled
        default:throw APIError.status(http.statusCode)
        }
        guard let result=try JSONSerialization.jsonObject(with:data) as? [String:Any],
              result["ok"] as? Bool == true else{throw APIError.invalidData}
        if path=="/login" {
            var headers:[String:String]=[:]
            for (key,value) in http.allHeaderFields {
                if let name=key as? String,let value=value as? String { headers[name]=value }
            }
            let parsed=HTTPCookie.cookies(withResponseHeaderFields:headers,for:url)
            let stored=session.configuration.httpCookieStorage?.cookies(for:base) ?? []
            appCookie=(parsed+stored).first { cookie in
                cookie.name=="__Host-skynet-life" && cookie.isSecure && cookie.isHTTPOnly &&
                cookie.path=="/" && cookie.domain.lowercased()==base.host?.lowercased()
            }
            guard appCookie != nil else{throw APIError.invalidData}
        }
    }
    private func authenticate(pin: String, openWorkspace: Bool = true) async throws {
        try configure()
        try await request("/login", payload: ["pin":pin])
        try await request("/api/session")
        if openWorkspace { unlocked = true }
    }
    func login(pin:String, enableFaceID: Bool = false) async {
        guard !busy else{return}
        busy=true;status="";defer{busy=false}
        do {
            try await authenticate(pin: pin, openWorkspace: false)
            if enableFaceID {
                do { try await enrollFaceID(pin: pin) }
                catch {
                    // Keep the validated login, but don't claim successful enrollment.
                    faceIDEnabled = false
                    UserDefaults.standard.removeObject(forKey: "skynet-ios-faceid-enrolled")
                    faceIDSetupDetail = error.localizedDescription
                    faceIDEnrollmentFailed = true
                }
            }
            unlocked = true
        }catch{
            clear();status=error.localizedDescription
        }
    }
    func webCredentials() -> (URL,HTTPCookie)? {
        guard unlocked,let endpoint,let appCookie else{return nil}
        return (endpoint,appCookie)
    }
    func webEnded(){clear();status=""}
    func lock() async {
        guard !busy else{return}
        busy=true;defer{busy=false}
        if unlocked {try? await request("/logout",payload:[:])}
        clear();status=""
    }
    private func clear() {
        unlocked=false
        session?.invalidateAndCancel()
        session=nil;endpoint=nil;appCookie=nil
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
            if model.unlocked { LiveWorkspaceView() } else { LoginView() }
        }
        .background(Theme.bg.ignoresSafeArea())
        .alert("Face ID setup unsuccessful", isPresented: $model.faceIDEnrollmentFailed) {
            Button("OK", role: .cancel) {}
        } message: {
            Text("You are signed in, but Face ID was not enabled. " + model.faceIDSetupDetail)
        }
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
    @Environment(\.scenePhase) private var phase
    @State private var pin = ""
    @State private var connectionSettings = false
    @State private var enableFaceID = false
    @AppStorage("skynet-ios-light") private var lightMode = false
    private let keys = ["1","2","3","4","5","6","7","8","9","clear","0","delete"]
    var body: some View {
        VStack(spacing: 0) {
            ScrollView {
                VStack(spacing: 20) {
                    HStack {
                        Spacer()
                        VPNButton().disabled(model.busy)
                        Button { lightMode.toggle() } label: {
                            Image(systemName: lightMode ? "moon" : "sun.max").frame(width:44,height:44)
                        }.accessibilityLabel("Change theme")
                    }
                    VStack(spacing: 7) {
                        Image(systemName: "hexagon").font(.system(size: 48, weight: .medium)).foregroundStyle(Theme.blue)
                        Text("SKYNET").font(.system(size: 30, weight: .semibold, design: .monospaced)).tracking(5)
                        Text("LIFE").font(.headline).tracking(6).foregroundStyle(Theme.blue)
                    }
                    VStack(spacing: 14) {
                        if model.faceIDEnabled {
                            Button {
                                pin = ""
                                Task { await model.unlockWithFaceID() }
                            } label: {
                                Label("Unlock with Face ID", systemImage: "faceid").frame(maxWidth: .infinity, minHeight: 44)
                            }.buttonStyle(.bordered).disabled(model.busy)
                            Button("Disable Face ID") { model.forgetFaceID(); enableFaceID = false }
                                .font(.footnote).disabled(model.busy)
                        } else {
                            Toggle("Set up Face ID", isOn: $enableFaceID)
                                .font(.footnote).disabled(model.busy)
                            Text("Turn this on, then enter your usual login PIN. You will be asked for a Face ID scan.")
                                .font(.caption).foregroundStyle(Theme.muted)
                        }
                        Text("Enter your PIN").font(.title3.weight(.semibold))
                        HStack(spacing: 9) {
                            ForEach(0..<8,id: \.self) { position in
                                Circle().fill(position < pin.count ? Theme.blue : Theme.muted.opacity(0.23))
                                    .frame(width: 12,height: 12)
                            }
                            if pin.count > 8 { Text("+\(pin.count - 8)").font(.caption).foregroundStyle(Theme.muted) }
                        }.frame(maxWidth:.infinity,minHeight:48)
                            .background(Theme.bg,in:RoundedRectangle(cornerRadius:12))
                            .accessibilityLabel("\(pin.count) PIN digits entered")
                        LazyVGrid(columns:Array(repeating:GridItem(.flexible(),spacing:9),count:3),spacing:9) {
                            ForEach(keys,id: \.self) { key in
                                Button {
                                    if key == "delete" { if !pin.isEmpty { pin.removeLast() } }
                                    else if key == "clear" { pin = "" }
                                    else if pin.count < 64 { pin += key }
                                } label: {
                                    Group {
                                        if key == "delete" { Image(systemName:"delete.left").font(.title3) }
                                        else if key == "clear" { Text("Clear").font(.footnote.weight(.semibold)) }
                                        else { Text(key).font(.system(size:27,weight:.medium,design:.rounded)) }
                                    }.frame(maxWidth:.infinity,minHeight:57)
                                        .background(Theme.bg,in:RoundedRectangle(cornerRadius:13))
                                        .foregroundStyle(key == "clear" || key == "delete" ? Theme.muted : Color.primary)
                                }.buttonStyle(.plain).disabled(model.busy)
                                    .accessibilityLabel(key == "delete" ? "Delete last digit" : key == "clear" ? "Clear PIN" : key)
                            }
                        }
                        Button {
                            let input = pin; pin = ""
                            Task { await model.login(pin: input, enableFaceID: enableFaceID) }
                        } label: {
                            HStack { Spacer(); if model.busy { ProgressView() } else { Label("Unlock",systemImage:"lock.open").bold() }; Spacer() }.padding(10)
                        }.buttonStyle(.borderedProminent).disabled(model.busy || pin.count < 8)
                        if !model.status.isEmpty { Text(model.status).font(.footnote).foregroundStyle(.orange) }
                    }.skyCard()
                }.padding(20).frame(maxWidth: 460)
            }.defaultScrollAnchor(.center)
            HStack {
                Text(model.buildLabel).font(.caption2).foregroundStyle(Theme.muted)
                Spacer()
                Button { pin = ""; connectionSettings = true } label: {
                    Label("Connection settings", systemImage: "gearshape").font(.footnote).frame(minHeight:44)
                }.disabled(model.busy)
            }.padding(.horizontal,24)
        }.frame(maxWidth:.infinity).background(Theme.bg.ignoresSafeArea())
        .sheet(isPresented:$connectionSettings){ConnectionSettingsView()}
        .onChange(of:phase){_,next in if next != .active { pin = "" }}
    }
}

