import SwiftUI
import Foundation
import UIKit
import LocalAuthentication
import Security
import Photos
import Contacts
import ImageIO
import CryptoKit
import CoreSpotlight

// Native PIN login and authenticated live website presentation; standard TLS validation.
@main
@MainActor
struct SKYNETLifeApp: App {
    @StateObject private var model = Workspace()
    @AppStorage("skynet-ios-light") private var lightMode = false
    var body: some Scene {
        WindowGroup {
            RootView(tools:model.native)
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
// Finance PIN is stored only after explicit opt-in in its own Face ID Keychain item. Session cookies are never persisted.
@MainActor
final class Workspace: ObservableObject {
    let native = NativeIntegrations()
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
    private var financeQuery: [String:Any] {
        [kSecClass as String:kSecClassGenericPassword,kSecAttrService as String:"net.skynetlife.ios.finance-faceid",kSecAttrAccount as String:address]
    }
    func forgetFinanceFaceID() { SecItemDelete(financeQuery as CFDictionary) }
    func financeFaceID(pin: String? = nil) async throws -> String? {
        guard unlocked,!backgroundLocked else {throw APIError.invalidChange("Unlock SKYNET first.")}
        let context=LAContext();context.localizedFallbackTitle=""
        defer{context.invalidate()}
        try checkFaceID(context)
        guard try await context.evaluatePolicy(.deviceOwnerAuthenticationWithBiometrics,localizedReason:pin == nil ? "Unlock Finances" : "Enable Face ID for Finances"),unlocked,!backgroundLocked else{return nil}
        var query=financeQuery
        if let pin {
            guard pin.range(of:"^[0-9]{12,64}$",options:.regularExpression) != nil,
                  let acl=SecAccessControlCreateWithFlags(nil,kSecAttrAccessibleWhenPasscodeSetThisDeviceOnly,.biometryCurrentSet,nil) else {throw APIError.invalidData}
            let result=SecItemDelete(query as CFDictionary)
            guard result==errSecSuccess || result==errSecItemNotFound else{throw APIError.invalidData}
            query[kSecAttrAccessControl as String]=acl
            query[kSecValueData as String]=Data(pin.utf8)
            query[kSecAttrSynchronizable as String]=false
            guard SecItemAdd(query as CFDictionary,nil)==errSecSuccess else{throw APIError.invalidChange("Unable to save finance Face ID.")}
            return nil
        }
        query[kSecReturnData as String]=true
        query[kSecMatchLimit as String]=kSecMatchLimitOne
        query[kSecUseAuthenticationContext as String]=context
        var result:CFTypeRef?
        guard SecItemCopyMatching(query as CFDictionary,&result)==errSecSuccess,let data=result as? Data,let value=String(data:data,encoding:.utf8) else{throw APIError.invalidChange("Enter your finance PIN and enable Face ID first.")}
        return value
    }
    private func vaultQuery(_ server: String) -> [String:Any] {
        [kSecClass as String:kSecClassGenericPassword,
         kSecAttrService as String:"net.skynetlife.ios.vault-faceid",
         kSecAttrAccount as String:server]
    }
    func forgetVaultFaceID() throws {
        let status = SecItemDelete(vaultQuery(address) as CFDictionary)
        guard status == errSecSuccess || status == errSecItemNotFound else {
            throw APIError.invalidChange("Unable to remove saved vault Face ID.")
        }
    }
    func vaultFaceID(secret: String? = nil) async throws -> String? {
        guard unlocked else { throw APIError.invalidChange("Unlock SKYNET first.") }
        let server = address
        let context = LAContext()
        context.localizedFallbackTitle = ""
        defer { context.invalidate() }
        try checkFaceID(context)
        let reason = secret == nil ? "Unlock your SKYNET Vault" : "Enable Face ID for your SKYNET Vault"
        if let secret {
            guard !secret.isEmpty, secret.utf8.count <= 4096 else { throw APIError.invalidData }
            guard try await context.evaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, localizedReason:reason),
                  unlocked, address == server, UIApplication.shared.applicationState != .background else {
                throw APIError.invalidChange("Face ID enrollment was cancelled.")
            }
            guard let acl = SecAccessControlCreateWithFlags(nil,kSecAttrAccessibleWhenPasscodeSetThisDeviceOnly,.biometryCurrentSet,nil) else { throw APIError.invalidData }
            var query = vaultQuery(server)
            try forgetVaultFaceID()
            query[kSecAttrAccessControl as String] = acl
            query[kSecValueData as String] = Data(secret.utf8)
            query[kSecAttrSynchronizable as String] = false
            guard SecItemAdd(query as CFDictionary,nil) == errSecSuccess else { throw APIError.invalidChange("Unable to save vault Face ID. Your PIN still works.") }
            return nil
        }
        // The Keychain itself enforces biometrics; do not ask twice.
        var query = vaultQuery(server)
        query[kSecReturnData as String] = true
        query[kSecMatchLimit as String] = kSecMatchLimitOne
        context.localizedReason = reason
        query[kSecUseAuthenticationContext as String] = context
        let lookup = query
        let value: String? = await withCheckedContinuation { continuation in
            DispatchQueue.global(qos:.userInitiated).async {
                var result: CFTypeRef?
                let status = SecItemCopyMatching(lookup as CFDictionary,&result)
                let credential = (status == errSecSuccess ? result as? Data : nil).flatMap { String(data:$0,encoding:.utf8) }
                continuation.resume(returning:credential)
            }
        }
        guard let value else {
            throw APIError.invalidChange("Face ID could not unlock the vault. Use your PIN; enable Face ID after a successful PIN unlock if needed.")
        }
        guard unlocked, address == server, UIApplication.shared.applicationState != .background else { return nil }
        return value
    }
    func forgetFaceID() {
        guard !busy else { return }
        guard native.load(server:address)?.queue.isEmpty != false else { status="Sync or remove queued offline changes before disabling Face ID.";return }
        let result = SecItemDelete(biometricQuery(address) as CFDictionary)
        guard result == errSecSuccess || result == errSecItemNotFound else {
            status = "Unable to remove Face ID. Try again."; return
        }
        forgetFinanceFaceID()
        try? forgetVaultFaceID()
        native.clearDevice()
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
    // A single automatic attempt per app process. Never retry on Face ID's
    // inactive/active transition, after cancel, or after an explicit lock.
    // Ordinary app switching retains the in-memory session. A cold launch
    // creates a fresh Workspace and asks for Face ID once.
    var backgroundLocked: Bool { false }
    private var startupFaceIDChecked = false
    func requestStartupFaceID() {
        guard !startupFaceIDChecked else { return }
        startupFaceIDChecked = true
        guard faceIDEnabled, !unlocked, !busy else { return }
        Task { await unlockWithFaceID() }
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
            do {try await authenticate(pin: pin)}
            catch let err as URLError where [.notConnectedToInternet,.networkConnectionLost,.timedOut,.cannotConnectToHost,.cannotFindHost,.dnsLookupFailed].contains(err.code) {
                clear()
                if !native.offlineUnlock(server:address) {status="Server unavailable. "+native.message}
                else {status=""}
                return
            }
        } catch {
            clear()
            status = error.localizedDescription
        }
    }
    func unlockOffline() async {
        guard faceIDEnabled,!busy,!unlocked else{return}
        guard native.offlineEnabled else {status="Offline mode is turned off or has not been prepared. Sign in online once and check Settings → iPhone sync & offline.";return}
        busy=true;status="";defer{busy=false}
        let context=LAContext();context.localizedFallbackTitle=""
        defer{context.invalidate()}
        do {
            try checkFaceID(context)
            guard try await context.evaluatePolicy(.deviceOwnerAuthenticationWithBiometrics,localizedReason:"Unlock the offline SKYNET copy") else{return}
            var query=biometricQuery(address)
            query[kSecReturnData as String]=true
            query[kSecUseAuthenticationContext as String]=context
            var result:CFTypeRef?
            guard SecItemCopyMatching(query as CFDictionary,&result)==errSecSuccess else{throw APIError.invalidChange("Face ID enrollment unavailable. Sign in online.")}
            native.offlineUnlock(server:address)
            status=native.message
        } catch {status=error.localizedDescription}
    }
    @Published private(set) var missingBackedPhotos:Int = 0
    @Published private(set) var photoAccessLimited=false
    @Published private(set) var photoBackupEnabled = false
    @Published private(set) var photoBackupStatus = "Not enabled."
    @Published private(set) var photoBackupGeneration = 0
    private var photoBackupRunning = false
    private var photoSyncRequested = false
    private var photoSyncIncludeCloud = false
    private(set) var photoSyncVisible = false
    var photoWorkRequested: Bool { photoBackupEnabled || photoSyncRequested }
    var photoWorkIsManual: Bool { photoSyncRequested }
    func requestPhotoSync(includeCloud: Bool = false) {
        guard unlocked else { return }
        photoSyncRequested=true
        photoSyncIncludeCloud=includeCloud
        photoSyncVisible=true
        photoBackupStatus="Preparing full camera-roll check…"
        photoBackupGeneration+=1
    }
    nonisolated private static func photoDigest(_ url: URL) throws -> String {
        let file=try FileHandle(forReadingFrom:url)
        defer { try? file.close() }
        var digest=SHA256()
        while let data=try file.read(upToCount:1024*1024), !data.isEmpty {
            try Task.checkCancellation()
            digest.update(data:data)
        }
        return digest.finalize().map { String(format:"%02x",Int($0)) }.joined()
    }
    private var photoBackupKey: String { "skynet-photo-backup-enabled:" + address }
    func loadPhotoBackupPreference() {
        photoBackupEnabled=UserDefaults.standard.bool(forKey:photoBackupKey)
    }
    func setPhotoBackup(_ enabled: Bool) {
        guard unlocked else { return }
        photoBackupEnabled=enabled
        UserDefaults.standard.set(enabled,forKey:photoBackupKey)
        if !enabled { photoSyncRequested=false;photoSyncIncludeCloud=false;photoBackupGeneration+=1;photoBackupStatus="Disabled." }
    }
    func retryPhotoBackup() {
        guard unlocked,photoBackupEnabled else { return }
        photoBackupGeneration+=1
        photoBackupStatus="Retrying without clearing previously acknowledged originals."
    }
    private func photoBackupErrorCode(_ error: Error) -> String {
        let info=error as NSError
        return "\(info.domain) \(info.code)"
    }
    func recheckPhotoBackup() {
        requestPhotoSync()
    }
    func autoBackupPhotos() async {
        while photoBackupRunning && !Task.isCancelled { try? await Task.sleep(nanoseconds: 300_000_000) }
        let force=photoSyncRequested
        let includeCloud=force && photoSyncIncludeCloud
        guard !Task.isCancelled,unlocked,!backgroundLocked,(photoBackupEnabled || force),!photoBackupRunning,
              let base=endpoint,let cookie=appCookie,UIApplication.shared.applicationState == .active else { return }
        photoSyncRequested=false
        photoSyncIncludeCloud=false
        photoSyncVisible=force
        let generation=photoBackupGeneration
        photoBackupRunning=true
        defer {
            photoBackupRunning=false
            if force && (Task.isCancelled || UIApplication.shared.applicationState != .active) && generation == photoBackupGeneration && unlocked {
                photoBackupStatus="Sync interrupted. Start another sync to finish checking."
            }
        }
        func canContinue() -> Bool {
            !Task.isCancelled && unlocked && !backgroundLocked && (photoBackupEnabled || force) && endpoint==base && generation==photoBackupGeneration && UIApplication.shared.applicationState == .active
        }
        let config=URLSessionConfiguration.ephemeral
        config.allowsCellularAccess=false
        config.allowsExpensiveNetworkAccess=false
        config.allowsConstrainedNetworkAccess=false
        config.httpShouldSetCookies=false
        config.httpCookieStorage=nil
        config.timeoutIntervalForRequest=60
        config.timeoutIntervalForResource=1800
        let uploader=URLSession(configuration:config,delegate:NoRedirects(),delegateQueue:nil)
        defer { uploader.invalidateAndCancel() }
        let permission=await PHPhotoLibrary.requestAuthorization(for:.readWrite)
        guard permission == .authorized || permission == .limited else {
            photoBackupStatus="Photo permission denied. Check iPhone Settings.";return
        }
        guard canContinue() else { return }
        // Check the actual backup connection before exporting any originals.
        photoBackupStatus="Checking secure backup connection…"
        do {
            var check=URLRequest(url:base.appendingPathComponent("api/session"))
            check.setValue(cookie.name+"="+cookie.value,forHTTPHeaderField:"Cookie")
            check.cachePolicy = .reloadIgnoringLocalCacheData
            check.allowsCellularAccess=false
            check.allowsExpensiveNetworkAccess=false
            check.allowsConstrainedNetworkAccess=false
            let (data,response)=try await uploader.data(for:check)
            guard canContinue() else { return }
            guard let http=response as? HTTPURLResponse else {
                photoBackupStatus="Paused: invalid response from SKYNET.";return
            }
            if http.statusCode==401 {
                photoBackupStatus="Paused: session expired. Lock and unlock SKYNET Life.";return
            }
            guard http.statusCode==200,
                  let result=try? JSONSerialization.jsonObject(with:data) as? [String:Any],
                  result["ok"] as? Bool == true else {
                photoBackupStatus="Paused: backup connection returned HTTP \(http.statusCode).";return
            }
        } catch {
            if !Task.isCancelled {
                photoBackupStatus="Paused: cannot reach SKYNET using the backup connection (\(photoBackupErrorCode(error))). Use ordinary Wi-Fi, disable Low Data Mode on that Wi-Fi if enabled, and check Tailscale."
            }
            return
        }
        let options=PHFetchOptions()
        options.sortDescriptors=[NSSortDescriptor(key:"creationDate",ascending:false)]
        let assets=PHAsset.fetchAssets(with:options)
        let historyKey="skynet-photo-backup-history-v2:"+base.absoluteString
        var completed=Set(UserDefaults.standard.stringArray(forKey:historyKey) ?? [])
        photoAccessLimited=permission != .authorized
        if permission == .authorized {
            var current=Set<String>()
            assets.enumerateObjects { asset,_,_ in _ = current.insert(asset.localIdentifier) }
            let acknowledged=Set(completed.compactMap{$0.split(separator:"|",maxSplits:1).first.map(String.init)})
            missingBackedPhotos=acknowledged.subtracting(current).count
        } else {missingBackedPhotos=0}
        var uploaded=0,matched=0,skipped=0,unavailable=0,rejected=0,already=0,uploadErrors=0,consecutiveErrors=0
        var lastIssue=""
        var unavailableNames:[String]=[]
        func counts() -> String {
            "\(uploaded) new originals · \(matched) existing originals verified · \(already) previously acknowledged · \(unavailable) unavailable · \(skipped) skipped · \(rejected) rejected · \(uploadErrors) upload errors."
        }
        photoBackupStatus="Checking \(assets.count) accessible assets…"
        for index in 0..<assets.count {
            if !canContinue() { break }
            let asset=assets.object(at:index)
            for resource in PHAssetResource.assetResources(for:asset) {
                guard [.photo,.video,.alternatePhoto,.pairedVideo].contains(resource.type) else { continue }
                if !canContinue() { break }
                let name=resource.originalFilename
                let ext=(name as NSString).pathExtension.lowercased()
                guard ["jpg","jpeg","png","gif","webp","heic","heif","tif","tiff","raf","dng","mp4","mov","m4v"].contains(ext) else { skipped+=1; continue }
                let key=asset.localIdentifier+"|"+String(resource.type.rawValue)+"|"+name
                if !force && completed.contains(key) { already+=1;continue }
                let temp=FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
                do {
                    defer { try? FileManager.default.removeItem(at:temp) }
                    let opt=PHAssetResourceRequestOptions();opt.isNetworkAccessAllowed=includeCloud
                    do {
                        try await withCheckedThrowingContinuation { (continuation: CheckedContinuation<Void,Error>) in
                            PHAssetResourceManager.default().writeData(for:resource,toFile:temp,options:opt) { error in
                                if let error { continuation.resume(throwing:error) } else { continuation.resume() }
                            }
                        }
                    } catch {
                        if !canContinue() { return }
                        // Unreadable originals are not transport failures.
                        // Never mark these acknowledged, so another run can retry them.
                        unavailable+=1
                        if unavailableNames.count<8 { unavailableNames.append(name) }
                        lastIssue="Original unavailable: \(name) (\(photoBackupErrorCode(error)))."
                        photoBackupStatus=counts()+" "+lastIssue
                        continue
                    }
                    if !canContinue() { return }
                    let size=try temp.resourceValues(forKeys:[.fileSizeKey]).fileSize ?? 0
                    guard size>0,size<=1024*1024*1024 else { skipped+=1;continue }
                    // A forced sync ignores local acknowledgement history and checks real original bytes.
                    let hashTask=Task.detached(priority:.utility) { try Self.photoDigest(temp) }
                    let checksum=try await withTaskCancellationHandler(operation:{ try await hashTask.value },onCancel:{ hashTask.cancel() })
                    guard canContinue() else { return }
                    var lookup=URLRequest(url:base.appendingPathComponent("api/photos/sync-check"))
                    lookup.httpMethod="POST"
                    lookup.allowsCellularAccess=false
                    lookup.allowsExpensiveNetworkAccess=false
                    lookup.allowsConstrainedNetworkAccess=false
                    lookup.setValue("application/json",forHTTPHeaderField:"Content-Type")
                    lookup.setValue("1",forHTTPHeaderField:"X-Skynet")
                    lookup.setValue(base.absoluteString,forHTTPHeaderField:"Origin")
                    lookup.setValue(cookie.name+"="+cookie.value,forHTTPHeaderField:"Cookie")
                    lookup.httpBody=try JSONSerialization.data(withJSONObject:["sha256":checksum,"size":size])
                    let (checkBytes,checkResponse)=try await uploader.data(for:lookup)
                    guard canContinue() else { return }
                    guard let checkHTTP=checkResponse as? HTTPURLResponse else { throw APIError.invalidData }
                    guard checkHTTP.statusCode==200 else {
                        let reason=checkHTTP.statusCode==404 ? "Update SKYNET server to V2.0.26 first." : "Server original check returned HTTP \(checkHTTP.statusCode)."
                        photoBackupStatus="Paused: "+reason+" "+counts();return
                    }
                    guard let checkObject=try JSONSerialization.jsonObject(with:checkBytes) as? [String:Any],
                          let exists=checkObject["matched"] as? Bool else { throw APIError.invalidData }
                    if exists {
                        guard let id=checkObject["id"] as? String,!id.isEmpty,checkObject["iphoneSync"] as? Bool == true else { throw APIError.invalidData }
                        completed.insert(key)
                        UserDefaults.standard.set(Array(completed),forKey:historyKey)
                        matched+=1;consecutiveErrors=0;photoBackupStatus=counts()
                        continue
                    }
                    guard let encoded=name.addingPercentEncoding(withAllowedCharacters:.alphanumerics.union(CharacterSet(charactersIn:"-._~"))) else { skipped+=1;continue }
                    var request=URLRequest(url:base.appendingPathComponent("api/photos/upload"))
                    request.httpMethod="POST"
                    request.allowsCellularAccess=false
                    request.allowsExpensiveNetworkAccess=false
                    request.allowsConstrainedNetworkAccess=false
                    request.setValue("application/octet-stream",forHTTPHeaderField:"Content-Type")
                    request.setValue("1",forHTTPHeaderField:"X-Skynet")
                    request.setValue(base.absoluteString,forHTTPHeaderField:"Origin")
                    request.setValue(cookie.name+"="+cookie.value,forHTTPHeaderField:"Cookie")
                    request.setValue(encoded,forHTTPHeaderField:"X-File-Name")
                    request.setValue("iphone-sync",forHTTPHeaderField:"X-Photo-Source")
                    if let date=asset.creationDate { request.setValue(ISO8601DateFormatter().string(from:date),forHTTPHeaderField:"X-Photo-Taken") }
                    var details:[String:Any]=[:]
                    if let location=asset.location {
                        details["lat"]=location.coordinate.latitude
                        details["lon"]=location.coordinate.longitude
                    }
                    if let source=CGImageSourceCreateWithURL(temp as CFURL,nil),
                       let properties=CGImageSourceCopyPropertiesAtIndex(source,0,nil) as? [String:Any] {
                        if let tiff=properties[kCGImagePropertyTIFFDictionary as String] as? [String:Any],
                           let camera=tiff[kCGImagePropertyTIFFModel as String] as? String { details["camera"]=String(camera.prefix(160)) }
                        if let exif=properties[kCGImagePropertyExifDictionary as String] as? [String:Any] {
                            if let lens=exif[kCGImagePropertyExifLensModel as String] as? String { details["lens"]=String(lens.prefix(160)) }
                            if let iso=exif[kCGImagePropertyExifISOSpeedRatings as String] as? [NSNumber],let first=iso.first { details["iso"]=first }
                            if let aperture=exif[kCGImagePropertyExifFNumber as String] as? NSNumber { details["aperture"]=aperture }
                            if let shutter=exif[kCGImagePropertyExifExposureTime as String] as? NSNumber { details["shutter"]=shutter }
                        }
                    }
                    if !details.isEmpty,let data=try? JSONSerialization.data(withJSONObject:details) { request.setValue(data.base64EncodedString(),forHTTPHeaderField:"X-Photo-Metadata") }
                    let (bytes,response)=try await uploader.upload(for:request,fromFile:temp)
                    guard let http=response as? HTTPURLResponse else { throw APIError.invalidData }
                    if [401,403,413].contains(http.statusCode) {
                        let reason = http.statusCode==401 ? "Session expired. Lock and unlock." : http.statusCode==403 ? "Server rejected the authenticated upload (HTTP 403)." : "Server photo limit or free-space reserve reached (HTTP 413)."
                        photoBackupStatus="Paused: "+reason+" "+counts();return
                    }
                    if [400,415].contains(http.statusCode) {
                        rejected+=1;consecutiveErrors=0
                        lastIssue="Server rejected an individual file (HTTP \(http.statusCode))."
                        photoBackupStatus=counts()+" "+lastIssue;continue
                    }
                    guard [200,201].contains(http.statusCode) else {
                        consecutiveErrors+=1;uploadErrors+=1
                        lastIssue="Server upload returned HTTP \(http.statusCode)."
                        photoBackupStatus=counts()+" "+lastIssue
                        if consecutiveErrors>=3 { photoBackupStatus="Paused after three consecutive server errors. "+photoBackupStatus;return }
                        continue
                    }
                    guard let obj=try JSONSerialization.jsonObject(with:bytes) as? [String:Any],obj["id"] as? String != nil,obj["iphoneSync"] as? Bool == true else { throw APIError.invalidData }
                    if !canContinue() { return }
                    completed.insert(key)
                    UserDefaults.standard.set(Array(completed),forKey:historyKey)
                    if obj["duplicate"] as? Bool == true { matched+=1 } else { uploaded+=1 };consecutiveErrors=0;photoBackupStatus=counts()
                } catch {
                    if Task.isCancelled { return }
                    consecutiveErrors+=1;uploadErrors+=1
                    lastIssue="Upload or local file error (\(photoBackupErrorCode(error)))."
                    photoBackupStatus=counts()+" "+lastIssue
                    if consecutiveErrors>=3 { photoBackupStatus="Paused after three consecutive upload errors. "+photoBackupStatus;return }
                }
            }
        }
        if canContinue() {
            photoBackupStatus="Scan finished: "+counts()
            if !lastIssue.isEmpty { photoBackupStatus+=" Last issue: "+lastIssue }
            if !unavailableNames.isEmpty { photoBackupStatus+=" Unavailable: "+unavailableNames.joined(separator:", ")+(unavailable>unavailableNames.count ? " and more." : ".") }
            if missingBackedPhotos>0 {photoBackupStatus+=" \(missingBackedPhotos) previously backed-up camera-roll assets no longer present; server copies retained."}
            if permission == .limited { photoBackupStatus+=" Limited Photos access: not the entire camera roll." }
            if unavailable>0 || rejected>0 || skipped>0 || uploadErrors>0 {
                photoBackupStatus+=" Not all files are backed up."
            }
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
            guard native.load(server:address)?.queue.isEmpty != false else { throw APIError.invalidChange("Sync or remove queued offline changes before changing server.") }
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
    @discardableResult
    func request(_ path: String, payload: [String:Any]? = nil) async throws -> [String:Any] {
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
        return result
    }
    private func authenticate(pin: String, openWorkspace: Bool = true) async throws {
        try configure()
        try await request("/login", payload: ["pin":pin])
        try await request("/api/session")
        loadPhotoBackupPreference()
        await native.syncQueue(self)
        if openWorkspace {
            native.prepareOfflinePreference(faceIDEnabled:faceIDEnabled)
            unlocked = true
            // Native maintenance is scheduled after the authenticated web workspace renders.
        }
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
            native.prepareOfflinePreference(faceIDEnabled:faceIDEnabled)
            unlocked = true
            // Native maintenance is scheduled after the authenticated web workspace renders.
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
        native.clearMemory()
        unlocked=false
        photoSyncRequested=false;photoSyncIncludeCloud=false;photoSyncVisible=false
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
    @ObservedObject var tools:NativeIntegrations
    @EnvironmentObject var model: Workspace
    @Environment(\.scenePhase) private var phase
    var body: some View {
        Group {
            if model.unlocked { LiveWorkspaceView(tools:tools) } else if tools.offline { OfflineWorkspaceView(tools:tools) } else { LoginView() }
        }
        .background(Theme.bg.ignoresSafeArea())
        .onChange(of: phase, initial: true) { _, next in
            if next == .active { model.requestStartupFaceID() }
        }
        .overlay {
            if phase != .active && (model.unlocked || tools.offline) {
                Theme.bg.ignoresSafeArea().accessibilityAddTraits(.isModal)
            }
        }
        .onContinueUserActivity(CSSearchableItemActionType) { tools.handleSpotlight($0) }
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
                            Button("Open offline copy") { pin = ""; Task { await model.unlockOffline() } }.disabled(model.busy)
                                .font(.footnote)
                            Button("Disable Face ID") { model.forgetFaceID(); enableFaceID = false }
                                .font(.footnote).disabled(model.busy)
                        } else {
                            Toggle("Set up Face ID", isOn: $enableFaceID)
                                .font(.footnote).disabled(model.busy)
                            Text("Turn this on and sign in with your usual PIN once. Face ID will then start automatically when you launch SKYNET Life.")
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

