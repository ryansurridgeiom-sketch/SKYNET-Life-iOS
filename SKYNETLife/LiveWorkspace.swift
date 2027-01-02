import SwiftUI
import UIKit
import WebKit
import Foundation
import AVFoundation
import Vision
import ImageIO
import Photos

// The authenticated website is the only editor. The native client keeps the
// existing PIN screen, secure HTTPS session, privacy cover and iOS file sharing.
struct LiveWorkspaceView: View {
    @ObservedObject var tools:NativeIntegrations
    @EnvironmentObject private var model: Workspace
    @Environment(\.scenePhase) private var phase
    @StateObject private var browser = PhoneBrowser()
    @StateObject private var photoObserver = CameraRollObserver()
    var body: some View {
        ZStack {
            Theme.bg.ignoresSafeArea()
            if let web = browser.webView {
                PhoneWebSurface(webView: web)
                    .ignoresSafeArea(.container, edges: [.top, .bottom])
                    .ignoresSafeArea(.keyboard, edges: .bottom)
            } else {
                ProgressView("Connecting to SKYNET")
            }
            if let error = browser.error {
                VStack(spacing: 16) {
                    Text("SKYNET connection").font(.headline)
                    Text(error).font(.footnote).multilineTextAlignment(.center)
                    Text("Retry loads the last saved workspace. Unsaved edits may be lost.").font(.caption).foregroundStyle(Theme.muted)
                    Button("Retry") { browser.retry() }.buttonStyle(.borderedProminent)
                    Button("Lock workspace") { Task { await model.lock() } }
                }.skyCard().padding(20)
            }
            if phase != .active {
                Theme.bg.ignoresSafeArea()
                Label("SKYNET LIFE", systemImage: "lock.shield").foregroundStyle(Theme.blue)
            }
        }
        .background(Theme.bg.ignoresSafeArea())
        .ignoresSafeArea(.keyboard, edges: .bottom)
        .task { browser.start(model) }
        .task(id: browser.workspaceReady && phase == .active && !model.backgroundLocked) {
            guard browser.workspaceReady,phase == .active,!model.backgroundLocked else{return}
            while !Task.isCancelled {
                await tools.refresh(model)
                if !Task.isCancelled && !model.backgroundLocked {await tools.syncContacts(model)}
                browser.openNativeResult()
                try? await Task.sleep(for:.seconds(30))
            }
        }
        .onChange(of:tools.pendingRecord) {_,_ in browser.openNativeResult()}
        .sheet(isPresented:$tools.settings) { NativeToolsView(tools:tools).environmentObject(model) }
        .onChange(of:photoObserver.generation) {_,_ in if model.photoBackupEnabled && phase == .active && !model.backgroundLocked {model.retryPhotoBackup()}}
        .task(id: "\(browser.workspaceReady)-\(model.photoBackupEnabled)-\(phase == .active && !model.backgroundLocked)-\(model.photoBackupGeneration)") {
            guard browser.workspaceReady,model.photoWorkRequested,phase == .active,!model.backgroundLocked else{return}
            // Routine backups yield the initial rendering/network window; explicit sync is immediate.
            if !model.photoWorkIsManual {try? await Task.sleep(for:.seconds(2))}
            guard !Task.isCancelled else{return}
            await model.autoBackupPhotos()
        }
        .onChange(of: model.photoBackupStatus) { _, status in
            if model.photoSyncVisible { browser.updatePhotoSyncStatus(status) }
        }
        .onChange(of: phase) { _, next in
            if next == .background { browser.lockVault(); browser.flushForBackground() }
            if next == .background {browser.shared=nil}
            if next == .active { browser.returnToForeground() }
        }
        .sheet(item: $browser.shared, onDismiss: { browser.cleanupFiles() }) { item in
            PhoneShareSheet(url: item.url)
        }
        .onDisappear { browser.close() }
    }
}

struct PhoneWebSurface: UIViewRepresentable {
    let webView: WKWebView
    func makeUIView(context: Context) -> WKWebView { webView }
    func updateUIView(_ uiView: WKWebView, context: Context) {}
}

@MainActor
final class PhoneBrowser: NSObject, ObservableObject, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate, WKScriptMessageHandler, UIImagePickerControllerDelegate, UINavigationControllerDelegate {
    @Published private(set) var webView: WKWebView?
    @Published private(set) var workspaceReady = false
    @Published var error: String?
    @Published var shared: PhoneSharedFile?
    private weak var model: Workspace?
    private var origin: URL?
    private var downloads: [ObjectIdentifier:URL] = [:]
    private var temporaryDirectories: [URL] = []
    private var active = false
    private var lockOnReturn = false

    func start(_ model: Workspace) {
        guard webView == nil else { return }
        guard let (base,cookie) = model.webCredentials() else {
            error = "Session unavailable. Lock and unlock again."
            return
        }
        self.model = model
        origin = base
        active = true
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        config.defaultWebpagePreferences.allowsContentJavaScript = true
        config.preferences.javaScriptCanOpenWindowsAutomatically = false
        config.userContentController.add(self,name:"skynetTheme")
        config.userContentController.add(self,name:"skynetExternal")
        config.userContentController.add(self,name:"skynetPhotos")
        config.userContentController.add(self,name:"skynetBarcode")
        config.userContentController.add(self,name:"skynetNutritionLabel")
        config.userContentController.add(self,name:"skynetNativeTools")
        config.userContentController.add(self,name:"skynetFinance")
        config.userContentController.add(self,name:"skynetVault")
        config.userContentController.addUserScript(WKUserScript(source:"window.skynetPhotoSyncVersion=1;window.skynetBarcodeVersion=2;window.skynetNutritionLabelVersion=1;window.skynetNativeToolsVersion=1;window.skynetNativeRevision=3;",injectionTime:.atDocumentStart,forMainFrameOnly:true))
        let initialTheme=UserDefaults.standard.bool(forKey:"skynet-ios-light") ? "light":"dark"
        let seed="window.skyTheme?.set('"+initialTheme+"')"
        config.userContentController.addUserScript(WKUserScript(source:seed,injectionTime:.atDocumentEnd,forMainFrameOnly:true))
        // WKWebView spans the container; preserve the real device's safe areas
        // even on WebKit builds that report zero CSS env() values.
        let safe = UIApplication.shared.connectedScenes
            .compactMap { $0 as? UIWindowScene }
            .flatMap { $0.windows }
            .first { $0.isKeyWindow }?.safeAreaInsets ?? .zero
        let safeSeed = "document.documentElement.style.setProperty('--sky-native-safe-top','\(safe.top)px');document.documentElement.style.setProperty('--sky-native-safe-bottom','\(safe.bottom)px');"
        config.userContentController.addUserScript(WKUserScript(source: safeSeed, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        config.userContentController.addUserScript(WKUserScript(source: Self.phoneChrome,
            injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        let web = WKWebView(frame: .zero, configuration: config)
        web.navigationDelegate = self
        web.uiDelegate = self
        web.allowsBackForwardNavigationGestures = false
        web.isOpaque = false
        web.backgroundColor = UIColor.systemBackground
        web.scrollView.backgroundColor = UIColor.systemBackground
        web.scrollView.contentInsetAdjustmentBehavior = .never
        webView = web
        NotificationCenter.default.addObserver(self, selector: #selector(keyboardFrameChanged(_:)),
                                               name: UIResponder.keyboardWillChangeFrameNotification, object: nil)
        NotificationCenter.default.addObserver(self, selector: #selector(keyboardWillHide(_:)),
                                               name: UIResponder.keyboardWillHideNotification, object: nil)
        config.websiteDataStore.httpCookieStore.setCookie(cookie) { [weak self, weak web] in
            guard let self, let web, self.active else { return }
            web.load(URLRequest(url: base, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 30))
        }
    }

    @objc private func keyboardFrameChanged(_ notification: Notification) {
        guard let view = webView, let window = view.window,
              let frame = notification.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] as? CGRect else { return }
        let local = window.convert(frame, from: window.screen.coordinateSpace)
        let overlap = window.bounds.intersection(local)
        setKeyboardVisible(!overlap.isNull && overlap.height > 100)
    }
    @objc private func keyboardWillHide(_ notification: Notification) { setKeyboardVisible(false) }
    private func setKeyboardVisible(_ visible: Bool) {
        let value = visible ? "true" : "false"
        webView?.evaluateJavaScript("document.getElementById('sky-life-clean-vault')?.classList.toggle('native-keyboard-open', " + value + ")", completionHandler: nil)
    }

    func openNativeResult() {
        guard active, workspaceReady, let model, model.unlocked, let webView, trusted(webView.url),
              let key=model.native.pendingRecord,
              let data=try? JSONEncoder().encode(key),let literal=String(data:data,encoding:.utf8) else{return}
        webView.evaluateJavaScript("window.skynetNativeOpen?.("+literal+") === true") { [weak model] result,error in
            guard error==nil,(result as? Bool)==true,model?.native.pendingRecord==key else{return}
            model?.native.pendingRecord=nil
        }
    }
    func retry() {
        workspaceReady = false
        error = nil
        guard let webView, let origin else { return }
        webView.load(URLRequest(url: origin, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 30))
    }

    func flushForBackground() { webView?.evaluateJavaScript("window.skynetNativeFlush?.()",completionHandler:nil) }

    func lockVault() {
        lockOnReturn = true
        webView?.evaluateJavaScript("window.skynetPhoneLockVault?.()", completionHandler: nil)
    }

    func returnToForeground() {
        guard lockOnReturn else { return }
        lockOnReturn = false
        webView?.evaluateJavaScript("window.skynetPhoneLockVault?.()", completionHandler: nil)
        webView?.evaluateJavaScript("document.dispatchEvent(new Event('visibilitychange'))", completionHandler: nil)
    }

    func close() {
        NotificationCenter.default.removeObserver(self, name: UIResponder.keyboardWillChangeFrameNotification, object: nil)
        NotificationCenter.default.removeObserver(self, name: UIResponder.keyboardWillHideNotification, object: nil)
        active = false
        workspaceReady = false
        labelRequest = nil
        labelPicker?.dismiss(animated: false)
        labelPicker = nil
        barcodeController?.finish(nil)
        barcodeController=nil
        barcodeRequest=nil
        webView?.stopLoading()
        webView?.navigationDelegate = nil
        webView?.uiDelegate = nil
        webView?.configuration.userContentController.removeScriptMessageHandler(forName:"skynetTheme")
        webView?.configuration.userContentController.removeScriptMessageHandler(forName:"skynetExternal")
        webView?.configuration.userContentController.removeScriptMessageHandler(forName:"skynetPhotos")
        webView?.configuration.userContentController.removeScriptMessageHandler(forName:"skynetBarcode")
        webView?.configuration.userContentController.removeScriptMessageHandler(forName:"skynetNutritionLabel")
        webView?.configuration.userContentController.removeScriptMessageHandler(forName:"skynetNativeTools")
        webView?.configuration.userContentController.removeScriptMessageHandler(forName:"skynetFinance")
        webView?.configuration.userContentController.removeScriptMessageHandler(forName:"skynetVault")
        webView = nil
        downloads.removeAll()
        cleanupFiles()
    }

    func updatePhotoSyncStatus(_ status: String) {
        guard active,let webView,trusted(webView.url),
            let bytes=try? JSONEncoder().encode(status),let literal=String(data:bytes,encoding:.utf8) else { return }
        let finished=status.hasPrefix("Scan finished:") || status.hasPrefix("Paused:") || status.hasPrefix("Paused after") || status.hasPrefix("Sync interrupted") || status.hasPrefix("Photo permission denied")
        webView.evaluateJavaScript("window.skynetPhotoSyncUpdate?.("+literal+","+(finished ? "true" : "false")+")",completionHandler:nil)
    }
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard active, message.frameInfo.isMainFrame,
              trusted(message.frameInfo.request.url), model?.backgroundLocked != true, let value=message.body as? String else { return }
        if message.name=="skynetNativeTools",value=="workspaceReady",model?.unlocked==true {
            if !workspaceReady {workspaceReady = true;openNativeResult()}
            return
        }
        if message.name=="skynetNativeTools",["settings","notifications","sync"].contains(value),model?.unlocked==true { model?.native.settingsSection=value;model?.native.settings=true }
        else if message.name=="skynetVault",let model,model.unlocked {
            if value=="forget" || value=="invalidate" {
                do {
                    try model.forgetVaultFaceID()
                    if value=="forget" { vaultNotice("Saved Vault Face ID removed. Your PIN is unchanged.") }
                } catch { vaultNotice(error.localizedDescription) }
            } else if value=="unlock" || value.hasPrefix("enroll:") {
                guard !vaultFaceIDRunning else { return }
                vaultFaceIDRunning = true
                Task {
                    defer { vaultFaceIDRunning = false }
                    do {
                        let enrollment = value.hasPrefix("enroll:")
                        let secret = try await model.vaultFaceID(secret:enrollment ? String(value.dropFirst(7)) : nil)
                        guard active,model.unlocked,UIApplication.shared.applicationState != .background else { return }
                        if enrollment { vaultNotice("Vault Face ID enabled. You can now use Face ID or your original PIN.") }
                        else if let secret,let webView,trusted(webView.url) {
                            let result = try await webView.callAsyncJavaScript("return await window.skynetVaultNativeUnlock(secret)", arguments:["secret":secret], in:nil, contentWorld:.page)
                            if (result as? Bool) != true { vaultNotice("Vault did not unlock. Use your PIN and enable Face ID again if needed.") }
                        }
                    } catch { vaultNotice(error.localizedDescription) }
                }
            }
        }
        else if message.name=="skynetFinance",let model,model.unlocked {
            if value=="forget" {model.forgetFinanceFaceID();financeNotice("Finance Face ID removed. Your PIN is unchanged.")}
            else if value=="unlock" || value.hasPrefix("enroll:") {
                Task {
                    do {
                        let enrollment=value.hasPrefix("enroll:")
                        let pin=try await model.financeFaceID(pin:enrollment ? String(value.dropFirst(7)) : nil)
                        guard active,model.unlocked,!model.backgroundLocked else{return}
                        if enrollment {financeNotice("Finance Face ID enabled. Keep your original PIN safe.")}
                        else if let pin,let webView,trusted(webView.url),let data=try? JSONEncoder().encode(pin),let literal=String(data:data,encoding:.utf8) {
                            webView.evaluateJavaScript("window.skynetFinanceNativeUnlock?.("+literal+")",completionHandler:nil)
                        }
                    } catch {financeNotice(error.localizedDescription)}
                }
            }
        }
        else if message.name=="skynetBarcode",value.range(of:"^[0-9]{1,12}$",options:.regularExpression) != nil,model?.unlocked == true {
            startBarcode(value)
        } else if message.name=="skynetNutritionLabel", value.range(of:"^[0-9]{1,12}$",options:.regularExpression) != nil, model?.unlocked == true {
            startNutritionLabel(value)
        } else if message.name=="skynetPhotos",value=="sync",let model,model.unlocked,let presenter {
            let alert=UIAlertController(title:"Sync camera roll",message:model.photoBackupStatus+"\n\nCheck every accessible original against SKYNET. Existing identical originals are verified without uploading again. New originals are added to the iPhone category. Nothing is deleted. Keep the app unlocked and active on ordinary Wi-Fi. For iCloud originals, Apple controls the download connection; turn off mobile data first if needed.",preferredStyle:.alert)
            alert.addAction(UIAlertAction(title:"Sync local originals",style:.default){_ in model.requestPhotoSync()})
            alert.addAction(UIAlertAction(title:"Sync including iCloud",style:.default){_ in model.requestPhotoSync(includeCloud:true)})
            alert.addAction(UIAlertAction(title:"Close",style:.cancel))
            presenter.present(alert,animated:true)
        } else if message.name=="skynetPhotos", value=="settings", let model, model.unlocked, let presenter {
            let enabled=model.photoBackupEnabled
            let alert=UIAlertController(title:"iPhone photo backup",message:model.photoBackupStatus+"\n\nBack up accessible original photos and videos while SKYNET Life is unlocked and active, on ordinary Wi-Fi (not cellular, hotspot or Low Data Mode). Automatic runs skip iCloud-only items. Use Sync camera roll to explicitly include iCloud. Nothing is removed from your phone.",preferredStyle:.alert)
            alert.addAction(UIAlertAction(title:enabled ? "Turn off" : "Enable automatic backup",style:.default){_ in model.setPhotoBackup(!enabled)})
            if enabled {
                alert.addAction(UIAlertAction(title:"Retry now",style:.default){_ in model.retryPhotoBackup()})
                alert.addAction(UIAlertAction(title:"Recheck all local originals",style:.default){_ in model.recheckPhotoBackup()})
            }
            alert.addAction(UIAlertAction(title:"Close",style:.cancel))
            presenter.present(alert,animated:true)
        } else if message.name=="skynetTheme", value=="dark" || value=="light" {
            UserDefaults.standard.set(value=="light",forKey:"skynet-ios-light")
        } else if message.name=="skynetExternal", let url=URL(string:value), isLocalService(url) {
            openService(url)
        }
    }

    private var vaultFaceIDRunning = false
    private func vaultNotice(_ message:String) {
        guard active,let presenter,model?.unlocked==true,UIApplication.shared.applicationState != .background else { return }
        let alert=UIAlertController(title:"Vault Face ID",message:message,preferredStyle:.alert)
        alert.addAction(UIAlertAction(title:"OK",style:.default))
        presenter.present(alert,animated:true)
    }
    private func financeNotice(_ message:String) {
        guard active,let presenter,model?.backgroundLocked==false else{return}
        let alert=UIAlertController(title:"Finance Face ID",message:message,preferredStyle:.alert)
        alert.addAction(UIAlertAction(title:"OK",style:.default));presenter.present(alert,animated:true)
    }
    private var barcodeController: BarcodeScannerController?
    private var barcodeRequest: String?
    private func barcodeEvent(_ name: String, _ args: [String]) {
        guard active, model?.unlocked == true, let webView, trusted(webView.url),
              let data = try? JSONSerialization.data(withJSONObject: args),
              let json = String(data: data, encoding: .utf8) else { return }
        webView.evaluateJavaScript("window." + name + "?.(..." + json + ")", completionHandler: nil)
    }
    private func startBarcode(_ token: String) {
        guard barcodeRequest == nil, labelRequest == nil else {
            barcodeEvent("skynetBarcodeResult", [token, "", "Camera already in use. Cancel the existing scan first."])
            return
        }
        barcodeRequest = token
        barcodeEvent("skynetBarcodeStarted", [token])
        let result: (String?, String?) -> Void = { [weak self] code, error in
            guard let self, self.barcodeRequest == token else { return }
            self.barcodeRequest = nil
            self.barcodeController = nil
            self.barcodeEvent("skynetBarcodeResult", [token, code ?? "", error ?? ""])
        }
        let launch = { [weak self] in
            guard let self, self.active, self.model?.unlocked == true, self.barcodeRequest == token else {
                result(nil, "Workspace locked or unavailable."); return
            }
            var host = self.webView?.window?.rootViewController
            while let next = host?.presentedViewController { host = next }
            guard let host, host.viewIfLoaded?.window != nil, !host.isBeingDismissed, !host.isBeingPresented else {
                result(nil, "Camera could not open. Close other dialogs and try again."); return
            }
            let controller = BarcodeScannerController(result: result)
            self.barcodeController = controller
            host.present(controller, animated: true)
        }
        switch AVCaptureDevice.authorizationStatus(for: .video) {
        case .authorized: launch()
        case .notDetermined:
            AVCaptureDevice.requestAccess(for: .video) { allowed in
                Task { @MainActor in
                    if allowed {
                        DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) { launch() }
                    } else { result(nil, "Camera access denied. Enable Camera in iPhone Settings > Apps > SKYNET Life.") }
                }
            }
        case .denied: result(nil, "Camera access denied. Enable Camera in iPhone Settings > Apps > SKYNET Life.")
        case .restricted: result(nil, "Camera access is restricted by iPhone settings.")
        @unknown default: result(nil, "Camera unavailable. Try manual barcode lookup.")
        }
    }

    // Photos remain in memory. Vision reads text on the phone; only recognized
    // text returns to the trusted website for user review, never the image.
    private var labelRequest: String?
    private var labelPicker: UIImagePickerController?

    private func startNutritionLabel(_ token: String) {
        guard labelRequest == nil, barcodeRequest == nil else {
            barcodeEvent("skynetLabelResult", [token, "", "Camera is already in use."])
            return
        }
        labelRequest = token
        barcodeEvent("skynetLabelStarted", [token])
        let launch = { [weak self] in
            guard let self, self.active, self.model?.unlocked == true, self.labelRequest == token else { return }
            guard UIImagePickerController.isSourceTypeAvailable(.camera), let host = self.presenter,
                  !host.isBeingDismissed, !host.isBeingPresented else {
                self.finishLabel(token, "", "Camera unavailable. Enter the wrapper values manually.")
                return
            }
            let picker = UIImagePickerController()
            picker.sourceType = .camera
            picker.mediaTypes = ["public.image"]
            picker.cameraCaptureMode = .photo
            if UIImagePickerController.isCameraDeviceAvailable(.rear) { picker.cameraDevice = .rear }
            picker.allowsEditing = false
            picker.modalPresentationStyle = .fullScreen
            picker.delegate = self
            self.labelPicker = picker
            host.present(picker, animated: true)
        }
        switch AVCaptureDevice.authorizationStatus(for: .video) {
        case .authorized: launch()
        case .notDetermined:
            AVCaptureDevice.requestAccess(for: .video) { allowed in
                Task { @MainActor [weak self] in
                    guard let self, self.labelRequest == token else { return }
                    if allowed { DispatchQueue.main.asyncAfter(deadline: .now() + 0.4) { launch() } }
                    else { self.finishLabel(token, "", "Camera permission denied. Enable Camera in iPhone Settings.") }
                }
            }
        case .denied, .restricted: finishLabel(token, "", "Camera permission unavailable. Check iPhone Settings.")
        @unknown default: finishLabel(token, "", "Camera unavailable.")
        }
    }

    private func finishLabel(_ token: String, _ text: String, _ message: String) {
        guard labelRequest == token else { return }
        labelRequest = nil
        labelPicker = nil
        barcodeEvent("skynetLabelResult", [token, text, message])
    }

    func imagePickerControllerDidCancel(_ picker: UIImagePickerController) {
        guard picker === labelPicker, let token = labelRequest else { return }
        picker.dismiss(animated: true) { [weak self] in
            self?.finishLabel(token, "", "Nutrition label scan cancelled.")
        }
    }

    func imagePickerController(_ picker: UIImagePickerController, didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]) {
        guard picker === labelPicker, let token = labelRequest else { return }
        guard let photo = info[.originalImage] as? UIImage, let pixels = photo.cgImage else {
            picker.dismiss(animated: true) { [weak self] in self?.finishLabel(token, "", "Unable to read photo. Try again.") }
            return
        }
        let orientation: CGImagePropertyOrientation
        switch photo.imageOrientation {
        case .up: orientation = .up
        case .down: orientation = .down
        case .left: orientation = .left
        case .right: orientation = .right
        case .upMirrored: orientation = .upMirrored
        case .downMirrored: orientation = .downMirrored
        case .leftMirrored: orientation = .leftMirrored
        case .rightMirrored: orientation = .rightMirrored
        @unknown default: orientation = .up
        }
        picker.dismiss(animated: true) { [weak self] in
            guard let self, self.labelRequest == token else { return }
            self.labelPicker = nil
            DispatchQueue.global(qos: .userInitiated).async {
                do {
                    let request = VNRecognizeTextRequest()
                    request.recognitionLevel = .accurate
                    request.recognitionLanguages = ["en-US"]
                    request.usesLanguageCorrection = false
                    try VNImageRequestHandler(cgImage: pixels, orientation: orientation, options: [:]).perform([request])
                    // Vision may return separate text boxes for table cells. Rejoin
                    // nearby vertical centres, then sort cells left to right.
                    let cells = (request.results ?? []).compactMap { observation -> (String, CGRect)? in
                        guard let candidate = observation.topCandidates(1).first, candidate.confidence >= 0.35 else { return nil }
                        return (candidate.string, observation.boundingBox)
                    }.sorted { $0.1.midY > $1.1.midY }
                    var rows: [[(String, CGRect)]] = []
                    for cell in cells.prefix(300) {
                        if let i = rows.indices.last, let first = rows[i].first,
                           abs(first.1.midY - cell.1.midY) <= max(0.003, min(first.1.height, cell.1.height) * 0.55) {
                            rows[i].append(cell)
                        } else { rows.append([cell]) }
                    }
                    let text = rows.map { row in
                        row.sorted { $0.1.minX < $1.1.minX }.map { $0.0 }.joined(separator: "  ")
                    }.joined(separator: "\n")
                    Task { @MainActor [weak self] in
                        self?.finishLabel(token, String(text.prefix(12000)), text.isEmpty ? "No readable text. Try another photo in good light." : "")
                    }
                } catch {
                    Task { @MainActor [weak self] in self?.finishLabel(token, "", "Text recognition failed. Try again or enter values manually.") }
                }
            }
        }
    }

    // These are the exact private service links in the current website. They
    // open externally, never inside the authenticated WKWebView. No cookies,
    // PIN, auth headers or weakened TLS/ATS settings are added to the request.
    private func isLocalService(_ url: URL) -> Bool {
        guard url.user == nil, url.password == nil, url.query == nil, url.fragment == nil,
              let scheme=url.scheme, let host=url.host, let parts=URLComponents(url:url,resolvingAgainstBaseURL:false) else { return false }
        let port=url.port ?? (scheme=="https" ? 443 : 80)
        let path=parts.percentEncodedPath.isEmpty ? "/" : parts.percentEncodedPath
        let key="\(scheme)://\(host):\(port)\(path)"
        return [
            "http://192.168.1.52:3000/",
            "http://192.168.1.52:8096/",
            "https://192.168.1.50:8006/",
            "https://192.168.1.51:443/",
            "https://192.168.1.52:9443/",
            "http://192.168.1.52:80/admin/",
            "http://192.168.1.1:80/",
            "http://192.168.1.52:3001/",
            "https://192.168.1.52:9090/"
        ].contains(key)
    }
    private func openService(_ url: URL) {
        UIApplication.shared.open(url, options: [:]) { [weak self] opened in
            guard !opened, let self, let presenter=self.presenter, self.active else { return }
            let alert=UIAlertController(title:"Cannot open service",message:"Check that your browser is available and you are connected to the home network or a routed VPN.",preferredStyle:.alert)
            alert.addAction(UIAlertAction(title:"OK",style:.default))
            presenter.present(alert,animated:true)
        }
    }

    private func trusted(_ url: URL?) -> Bool {
        guard let url, let origin else { return false }
        return url.scheme == "https" && url.host?.lowercased() == origin.host?.lowercased() &&
            (url.port ?? 443) == (origin.port ?? 443) && url.user == nil && url.password == nil
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard trusted(navigationAction.request.url) else {
            // Do not navigate or send authenticated content to another host.
            // Explicit website links can open separately without the app's cookies.
            if navigationAction.navigationType == .linkActivated, let url = navigationAction.request.url {
                if isLocalService(url) { openService(url) }
                else if url.scheme == "https" { UIApplication.shared.open(url) }
            }
            decisionHandler(.cancel)
            return
        }
        if navigationAction.shouldPerformDownload { decisionHandler(.download); return }
        if navigationAction.targetFrame == nil {
            decisionHandler(.cancel)
            webView.load(navigationAction.request)
            return
        }
        decisionHandler(.allow)
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationResponse: WKNavigationResponse,
                 decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
        guard trusted(navigationResponse.response.url) else { decisionHandler(.cancel); return }
        if let response = navigationResponse.response as? HTTPURLResponse {
            if response.statusCode == 401 {
                decisionHandler(.cancel); model?.webEnded(); return
            }
            let attachment = response.value(forHTTPHeaderField: "Content-Disposition")?.lowercased().contains("attachment") ?? false
            if attachment || !navigationResponse.canShowMIMEType { decisionHandler(.download); return }
            if response.statusCode >= 400 {
                error = "Server returned HTTP \(response.statusCode)."
                decisionHandler(.cancel); return
            }
        }
        decisionHandler(.allow)
    }

    func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) {
        workspaceReady = false
    }
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        guard active, trusted(webView.url) else { return }
        error = nil
        openNativeResult()
        webView.evaluateJavaScript("Boolean(document.getElementById('sky-life-clean-vault'))") { [weak self] result, err in
            guard let self, self.active, err == nil, (result as? Bool) == false else { return }
            self.model?.webEnded()
        }
    }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) { failed(error) }
    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) { failed(error) }
    private func failed(_ failure: Error) {
        let ns = failure as NSError
        if ns.code == NSURLErrorCancelled || (ns.domain == "WebKitErrorDomain" && ns.code == 102) { return }
        if active { workspaceReady = false; error = failure.localizedDescription }
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        // A reload could discard a pending form: let the user decide.
        workspaceReady = false
        error = "The website process stopped. Retry to load saved workspace data."
    }

    // All website confirmations remain real confirmation dialogs.
    private var presenter: UIViewController? {
        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        let window = scenes.first(where: { $0.activationState == .foregroundActive })?.windows.first(where: { $0.isKeyWindow })
        var vc = window?.rootViewController
        while let next = vc?.presentedViewController { vc = next }
        return vc
    }
    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        guard let presenter, active, trusted(frame.request.url) else { completionHandler(); return }
        let alert = UIAlertController(title:"SKYNET Life",message:message,preferredStyle:.alert)
        alert.addAction(UIAlertAction(title:"OK",style:.default){_ in completionHandler()})
        presenter.present(alert,animated:true)
    }
    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        guard let presenter, active, trusted(frame.request.url) else { completionHandler(false); return }
        let alert = UIAlertController(title:"SKYNET Life",message:message,preferredStyle:.alert)
        alert.addAction(UIAlertAction(title:"Cancel",style:.cancel){_ in completionHandler(false)})
        alert.addAction(UIAlertAction(title:"Continue",style:.default){_ in completionHandler(true)})
        presenter.present(alert,animated:true)
    }
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if trusted(navigationAction.request.url) { webView.load(navigationAction.request) }
        else if navigationAction.navigationType == .linkActivated, let url=navigationAction.request.url {
            if isLocalService(url) { openService(url) }
            else if url.scheme=="https" { UIApplication.shared.open(url) }
        }
        return nil
    }

    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) {
        download.delegate = self
    }
    func webView(_ webView: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) {
        download.delegate = self
    }
    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse,
                  suggestedFilename: String, completionHandler: @escaping (URL?) -> Void) {
        guard active, trusted(response.url) else { completionHandler(nil); return }
        let name = (suggestedFilename as NSString).lastPathComponent
        guard !name.isEmpty, name != ".", name != "..", !name.contains("\\") else { completionHandler(nil); return }
        let directory = FileManager.default.temporaryDirectory.appendingPathComponent("skynet-"+UUID().uuidString,isDirectory:true)
        do {
            try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: false, attributes:[.protectionKey:FileProtectionType.complete])
            let destination = directory.appendingPathComponent(name,isDirectory:false)
            temporaryDirectories.append(directory)
            downloads[ObjectIdentifier(download)] = destination
            completionHandler(destination)
        } catch { self.error = "Unable to prepare secure file download."; completionHandler(nil) }
    }
    func downloadDidFinish(_ download: WKDownload) {
        if let url = downloads.removeValue(forKey:ObjectIdentifier(download)), active {
            shared = PhoneSharedFile(url:url)
        }
    }
    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
        downloads.removeValue(forKey:ObjectIdentifier(download))
        if active { self.error = "Download failed: "+error.localizedDescription }
    }
    func cleanupFiles() {
        for directory in temporaryDirectories where !downloads.values.contains(where:{$0.deletingLastPathComponent()==directory}) {
            try? FileManager.default.removeItem(at:directory)
        }
        temporaryDirectories = temporaryDirectories.filter { directory in
            downloads.values.contains { $0.deletingLastPathComponent()==directory }
        }
    }
    private static let phoneChrome = #"""
(() => {
  "use strict";
  const root = document.getElementById("sky-life-clean-vault");
  if (!root) return;
  root.classList.add("native-phone");
  const style = document.createElement("style");
  style.textContent = `
@media(max-width:700px){
 #sky-life-clean-vault{font-family:-apple-system,BlinkMacSystemFont,"Helvetica Neue",system-ui,sans-serif;font-size:14px;line-height:1.4}
 #sky-life-clean-vault>main{padding:12px 14px calc(88px + max(env(safe-area-inset-bottom,0px),var(--sky-native-safe-bottom,0px)))}
 #sky-life-clean-vault #mobile-top{position:static!important;top:auto!important;display:grid;grid-template-columns:minmax(0,1fr) 40px 40px 40px;gap:4px;padding:calc(4px + max(env(safe-area-inset-top,0px),var(--sky-native-safe-top,0px))) 12px 0!important;background:var(--bg);border-bottom:1px solid var(--line)}
 #sky-life-clean-vault #mobile-top .mobile-brand{display:flex!important;gap:6px;min-width:0;letter-spacing:1.5px;font-size:14px;color:var(--ink)}
 #sky-life-clean-vault #mobile-top .mobile-brand b{font-weight:650;white-space:nowrap}
 #sky-life-clean-vault #mobile-top .mobile-brand b span{font-size:12px;font-weight:500}
 #sky-life-clean-vault #mobile-top .mobile-brand i{color:var(--blue);width:22px!important;height:22px!important}
 #sky-life-clean-vault #mobile-top .mobile-sync{position:absolute!important;clip-path:inset(50%);width:1px;height:1px;margin:0;overflow:hidden;white-space:nowrap}
 #sky-life-clean-vault .app-status-dot{flex:none;width:8px;height:8px;border-radius:50%;background:var(--sub)}
 #sky-life-clean-vault .app-status-dot[data-state="online"]{background:#30c95d}
 #sky-life-clean-vault .app-status-dot[data-state="pending"]{background:var(--amber)}
 #sky-life-clean-vault .app-status-dot[data-state="offline"]{background:var(--red)}
 #sky-life-clean-vault #mobile-top .app-page-title{grid-column:1/-1;grid-row:2;text-align:center;font-size:18px;font-weight:650;line-height:1.3;padding:4px 0 11px;min-width:0;overflow-wrap:anywhere}
 #sky-life-clean-vault #mobile-top .mobile-theme,#sky-life-clean-vault #mobile-top .mobile-plus{width:40px!important;height:44px!important;min-height:44px!important;min-width:0!important;padding:0!important;display:grid!important;place-items:center;background:transparent;border:0;border-radius:10px;color:var(--blue)}
 #sky-life-clean-vault #mobile-top .mobile-plus{position:relative}
 #sky-life-clean-vault #mobile-top .mobile-theme>span{font-size:0;width:24px;height:24px;display:block;background:currentColor;-webkit-mask:var(--app-sun) center/contain no-repeat;mask:var(--app-sun) center/contain no-repeat}
 html[data-sky-theme="light"] #sky-life-clean-vault #mobile-top .mobile-theme>span{-webkit-mask-image:var(--app-moon);mask-image:var(--app-moon)}
 #sky-life-clean-vault #sky-page .head h1{position:absolute!important;clip-path:inset(50%);width:1px;height:1px;overflow:hidden}
 #sky-life-clean-vault #sky-page .head{min-width:0;max-width:100%}
 #sky-life-clean-vault #sky-page .mobile-overview-head{flex-wrap:wrap;align-items:center;justify-content:space-between;margin:0 0 8px}
 #sky-life-clean-vault #sky-page .mobile-overview-head>.row{flex-wrap:wrap;gap:4px}
 #sky-life-clean-vault #sky-page .mobile-overview-head>div:first-child{min-width:0}
 #sky-life-clean-vault #sky-page .head p.sub{font-size:12px}
 #sky-life-clean-vault .panel,#sky-life-clean-vault .item{border-radius:15px;min-width:0}
 #sky-life-clean-vault .panel{padding:13px}
 #sky-life-clean-vault h2{font-size:17px;line-height:1.3}
 #sky-life-clean-vault .sub{font-size:12px}
 #sky-life-clean-vault .mobile-widget-grid{gap:10px;align-items:stretch}
 #sky-life-clean-vault .mobile-widget-wrap{align-self:stretch;background:var(--panel);border-radius:16px;min-width:0}
 #sky-life-clean-vault .mobile-adventure{background:var(--panel);border-color:var(--line)}
 #sky-life-clean-vault .mobile-widget{padding:15px!important;min-height:110px;gap:8px}
 #sky-life-clean-vault .mobile-widget-title{font-size:14px;font-weight:600;color:var(--blue);gap:7px}
 #sky-life-clean-vault .mobile-adventure .mobile-widget-title{color:var(--amber)}
 #sky-life-clean-vault .mobile-widget-title .tileicon{background:none;border:0;width:22px;height:22px;min-width:22px;color:inherit}
 #sky-life-clean-vault .mobile-widget .dashboard-number{font-size:25px;font-weight:700;line-height:1.15}
 #sky-life-clean-vault .mobile-adventure .mobile-widget .dashboard-number{font-size:30px}
 #sky-life-clean-vault .mobile-widget .dashboard-caption,#sky-life-clean-vault .mobile-habit-metrics .dashboard-caption{font-size:12px;line-height:1.4}
 #sky-life-clean-vault .mobile-habit-card{padding:14px}
 #sky-life-clean-vault .mobile-habit-heading{font-size:16px;color:var(--ink)}
 #sky-life-clean-vault .mobile-habit-metrics .dashboard-number{font-size:24px}
 #sky-life-clean-vault .mobile-habit-row{min-height:44px}
 #sky-life-clean-vault #mobile-nav{padding:6px 7px calc(7px + max(env(safe-area-inset-bottom,0px),var(--sky-native-safe-bottom,0px)));background:var(--panel);gap:4px;border-top:1px solid var(--line)}
 #sky-life-clean-vault #mobile-nav .mobile-nav-button{min-height:58px;padding:6px 1px;gap:5px;border-radius:13px;font-size:11px;white-space:normal}
 #sky-life-clean-vault #mobile-nav .mobile-nav-button i{width:25px!important;height:25px!important}
 #sky-life-clean-vault #mobile-top .app-logout i{width:24px!important;height:24px!important}
 #sky-life-clean-vault #mobile-nav .mobile-nav-button.active{color:var(--blue)}
 #sky-life-clean-vault.native-keyboard-open #mobile-nav{visibility:hidden!important;pointer-events:none!important}
 #sky-life-clean-vault.native-keyboard-open>main{padding-bottom:18px!important}
 #sky-life-clean-vault #mobile-overlay .mobile-backdrop,#sky-life-clean-vault #mobile-overlay .mobile-backdrop:hover,#sky-life-clean-vault #mobile-overlay .mobile-backdrop:active,#sky-life-clean-vault #mobile-overlay .mobile-backdrop:focus{background:rgba(0,0,0,.46)!important;box-shadow:none!important;outline:none!important;padding:0!important;-webkit-tap-highlight-color:transparent}
 #sky-life-clean-vault #mobile-overlay .mobile-sheet{width:100%;max-width:100%;max-height:84dvh;border-radius:22px 22px 0 0;padding:17px 15px 22px;background:var(--panel);overscroll-behavior:contain}
 #sky-life-clean-vault .mobile-sheet .mobile-option{min-height:48px;font-size:14px;border-radius:12px;gap:8px}
 #sky-life-clean-vault .mobile-sheet .mobile-option i{color:var(--blue)}
 #sky-life-clean-vault .mobile-config .row,#sky-life-clean-vault .mobile-menu-grid{min-width:0}
 /* WebKit date/month inputs have a native intrinsic width. Give them an explicit
    track and border-box width, rather than letting their native content overlap. */
 #sky-life-clean-vault .habit-tools,#sky-life-clean-vault .finance-period{display:grid!important;grid-template-columns:minmax(0,1fr);width:100%;min-width:0;max-width:100%;gap:8px}
 #sky-life-clean-vault .habit-tools>.row:last-child{display:grid!important;grid-template-columns:44px minmax(0,1fr) 44px;grid-template-areas:"prev range next" "date date today";gap:6px;width:100%;min-width:0}
 #sky-life-clean-vault .habit-tools>.row:last-child>b{grid-area:range;min-width:0;overflow-wrap:anywhere;text-align:center;font-size:12px}
 #sky-life-clean-vault .habit-tools [data-a="habit-period"][data-v="-1"],#sky-life-clean-vault .finance-period [data-a="finance-period"][data-v="-1"]{grid-area:prev}
 #sky-life-clean-vault .habit-tools [data-a="habit-period"][data-v="1"],#sky-life-clean-vault .finance-period [data-a="finance-period"][data-v="1"]{grid-area:next}
 #sky-life-clean-vault .habit-tools [data-a="habit-date"]{grid-area:date!important}
 #sky-life-clean-vault .habit-tools [data-a="habit-today"]{grid-area:today;padding-inline:3px;text-align:center}
 #sky-life-clean-vault .finance-period>.row:first-child{display:grid!important;grid-template-columns:44px minmax(0,1fr) 44px;grid-template-areas:"prev month next" "today today today";gap:6px;width:100%;min-width:0}
 #sky-life-clean-vault .finance-period [data-a="finance-month"]{grid-area:month!important}
 #sky-life-clean-vault .finance-period [data-a="finance-today"]{grid-area:today;text-align:center;justify-content:center}
 #sky-life-clean-vault .finance-period>.row:last-child{width:100%}
 #sky-life-clean-vault input[type=date],#sky-life-clean-vault input[type=month],#sky-life-clean-vault input[type=time]{display:block;box-sizing:border-box!important;min-width:0!important;min-inline-size:0!important;width:100%!important;max-width:100%!important;max-inline-size:100%!important;min-height:44px;padding:8px 4px!important;overflow:hidden;text-align:center}
 #sky-life-clean-vault input[type=date]::-webkit-date-and-time-value,#sky-life-clean-vault input[type=month]::-webkit-date-and-time-value,#sky-life-clean-vault input[type=time]::-webkit-date-and-time-value{min-width:0;max-width:100%;margin:0;text-align:center}
 #sky-life-clean-vault .habit-head .xp-expanded .xp-overview{grid-template-columns:minmax(0,1fr)}
 #sky-life-clean-vault .habit-head .xp-expanded .xp-overview>.row.section{grid-column:1;justify-content:flex-start}
 #sky-life-clean-vault .habit-head .xp-expanded .xp-overview>.row.section button{max-width:100%}
 #sky-life-clean-vault .habit-card .history-chip{min-width:0;overflow:hidden}
 #sky-life-clean-vault .finance-grid,#sky-life-clean-vault .finance-insights,#sky-life-clean-vault .finance-filters{min-width:0}
 #sky-life-clean-vault .finance-tile .stat{font-size:20px;overflow-wrap:anywhere}
 #sky-life-clean-vault .finance-entry-main>.amount{white-space:normal;overflow-wrap:anywhere}
 #sky-life-clean-vault .finance-entry-main{grid-template-columns:minmax(0,1fr) minmax(0,auto)}
 #sky-life-clean-vault .app-server-link-note{font-size:11px;color:var(--sub);flex:1 1 100%}
 #sky-life-clean-vault .app-sync-warning{padding:10px 12px;background:var(--sky-c-27251e,#27251e);border:1px solid var(--line);font-size:13px;display:flex;gap:8px;align-items:center;flex-wrap:wrap}
 #sky-life-clean-vault .app-task-search{width:100%;margin:0 0 12px;min-height:42px}
 #sky-life-clean-vault .app-search-hidden{display:none!important}
 #sky-life-clean-vault .app-vault-pin [hidden],#sky-life-clean-vault form[data-kind="vault-access"] label[hidden]{display:none!important}
 #sky-life-clean-vault .app-vault-keypad{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px;margin-top:10px}
 #sky-life-clean-vault .app-vault-keypad button{min-height:54px;font-size:24px!important;border-radius:12px;touch-action:manipulation;text-align:center}
 #sky-life-clean-vault .app-vault-keypad .app-key-small{font-size:13px!important}
 #sky-life-clean-vault .app-vault-dots{display:flex;justify-content:center;align-items:center;gap:10px;min-height:46px;margin-top:6px}
 #sky-life-clean-vault .app-vault-dots span{width:11px;height:11px;border-radius:100%;background:var(--line)}
 #sky-life-clean-vault .app-vault-dots .filled{background:var(--blue)}
}
@media(max-width:350px){
 #sky-life-clean-vault #mobile-top{grid-template-columns:minmax(0,1fr) 34px 34px 34px;padding-inline:8px!important}
 #sky-life-clean-vault #mobile-top .mobile-brand{font-size:12px;letter-spacing:.8px;gap:4px}
 #sky-life-clean-vault #mobile-top .mobile-brand b span{font-size:10px}
 #sky-life-clean-vault #mobile-top .mobile-theme,#sky-life-clean-vault #mobile-top .mobile-plus{width:34px!important}
 #sky-life-clean-vault>main{padding-inline:10px}
 #sky-life-clean-vault .mobile-widget{padding:11px!important}
}
`;
  style.textContent += `
@media(max-width:700px){
 #sky-life-clean-vault.phone-compact.phone-polish.native-phone #mobile-top{padding-top:calc(2px + max(env(safe-area-inset-top,0px),var(--sky-native-safe-top,0px)))!important}
 #sky-life-clean-vault.phone-compact.phone-polish.native-phone #mobile-top .mobile-utility>button{width:36px!important;min-width:36px!important;height:44px!important;min-height:44px!important;display:grid!important;place-items:center!important;border-radius:12px!important}
 #sky-life-clean-vault.phone-compact.phone-polish.native-phone #mobile-top .mobile-utility>button svg{width:21px!important;height:21px!important}
 #sky-life-clean-vault.phone-compact.phone-polish.native-phone #mobile-top .app-page-title{padding-block:2px 9px!important;font-size:17px!important}
 #sky-life-clean-vault.phone-compact.phone-polish.native-phone .mobile-sheet button{border-radius:11px!important;font-size:13px!important}
}
`;
  // Local line icons: no icon CDN, fonts or third-party requests. Keep the
  // original web action/label elements; the masks only replace their glyphs.
  const glyphs = {
    "hexagon":'<path d="m12 2 9 5v10l-9 5-9-5V7z"/>',
    "layout-dashboard":'<rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="8" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/><rect x="13" y="13" width="8" height="8" rx="1.5"/>',
    "server":'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18"/><path d="M17 6h1m-1 6h1m-1 6h1"/>',
    "list-checks":'<circle cx="5" cy="6" r="3"/><path d="m3.5 6 1 1 2-2M11 6h10"/><circle cx="5" cy="17" r="3"/><path d="M11 17h10"/>',
    "list-todo":'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M8 8h9M8 12h9M8 16h9M6 8h.1M6 12h.1M6 16h.1"/>',
    "utensils":'<path d="M4 3v7c0 3 6 3 6 0V3M7 3v18M17 3c-2 2-3 6-3 10h4V3zM18 13v8"/>',
    "folder":'<path d="M3 7V5a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 8h18"/>',
    "notebook-pen":'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M7 8h10M7 12h10M7 16h6"/>',
    "calendar-days":'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M7 3v4M17 3v4M7 14h1m4 0h1m4 0h1M7 17h1m4 0h1"/>',
    "wallet":'<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 9h18M16 13h5v4h-5a2 2 0 0 1 0-4z"/>',
    "shield-check":'<path d="m12 2 9 4v6c0 5-5 8-9 10-4-2-9-5-9-10V6z"/><path d="m8 12 3 3 5-6"/>',
    "menu":'<path d="M4 6h16M4 12h16M4 18h16"/>',
    "plus":'<path d="M12 5v14M5 12h14"/>',
    "minus":'<path d="M5 12h14"/>',
    "x":'<path d="m6 6 12 12M18 6 6 18"/>',
    "lock":'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V6a4 4 0 0 1 8 0v4"/>',
    "search":'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
    "sparkles":'<path d="M12 2c0 6 4 10 10 10-6 0-10 4-10 10 0-6-4-10-10-10 6 0 10-4 10-10zM4 2v4M2 4h4"/>',
    "chevron-left":'<path d="m15 5-7 7 7 7"/>',
    "arrow-left":'<path d="m12 5-7 7 7 7M5 12h14"/>',
    "flag":'<path d="M5 21V4m0 1h13l-3 4 3 4H5"/>',
    "chevron-right":'<path d="m9 5 7 7-7 7"/>',
    "chevron-up":'<path d="m5 15 7-7 7 7"/>',
    "chevron-down":'<path d="m5 9 7 7 7-7"/>',
    "arrow-up-right":'<path d="M6 18 18 6M8 6h10v10"/>',
    "sliders-horizontal":'<path d="M3 6h18M3 12h18M3 18h18"/><path d="M8 3v6M16 9v6M10 15v6"/>',
    "pencil":'<path d="m4 16-1 5 5-1L21 7l-4-4zM14 6l4 4"/>',
    "trash-2":'<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7"/>',
    "check":'<path d="m5 12 4 4L19 6"/>',
    "rotate-ccw":'<path d="M3 11a9 9 0 1 1 3 7M3 4v7h7"/>',
    "sun":'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
    "moon":'<path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z"/>'
  };
  const mask = name => 'url("data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="black" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+glyphs[name]+'</svg>')+'")';
  style.textContent += '\nhtml:not([data-sky-theme="light"]) #sky-life-clean-vault.phone-compact.phone-polish #mobile-top .mobile-theme>span::after{content:none!important}html:not([data-sky-theme="light"]) #sky-life-clean-vault.phone-compact.phone-polish #mobile-top .mobile-theme>span{background:var(--blue)!important}#sky-life-clean-vault.phone-compact.phone-polish.native-phone .phone-card-plus i{font-size:0!important}\n#sky-life-clean-vault{--app-sun:'+mask('sun')+';--app-moon:'+mask('moon')+'}';
  for(const name of Object.keys(glyphs)){
    style.textContent+='\n#sky-life-clean-vault i[data-lucide="'+name+'"]{font-size:0!important;width:18px!important;height:18px;display:inline-block!important;vertical-align:middle}#sky-life-clean-vault i[data-lucide="'+name+'"]::before{content:"";display:block;width:100%;height:100%;background:currentColor;-webkit-mask:'+mask(name)+' center/contain no-repeat;mask:'+mask(name)+' center/contain no-repeat}';
  }
  style.textContent+='\n#sky-life-clean-vault #mobile-nav [data-v="Server"] i::before,#sky-life-clean-vault .mobile-menu-grid [data-v="Server"] i::before,#sky-life-clean-vault [data-v="server-status"] .tileicon i::before{-webkit-mask-image:'+mask('server')+';mask-image:'+mask('server')+'}';
  // Website redrawIcons inserts SVGs into these icons. Do not also render
  // the native pseudo-element mask when the real inline SVG exists.
  style.textContent += '\n#sky-life-clean-vault.native-phone .phone-retained-actions :is([data-a="finance-privacy"],[data-a="vault-toggle"]) i[data-lucide]:has(svg)::before{content:none!important;display:none!important}';
  style.textContent += `
#sky-life-clean-vault#sky-life-clean-vault.native-phone #sky-content button.tile[data-a="setting-select"]{
 display:grid!important;grid-template-columns:40px minmax(0,1fr)!important;grid-template-rows:auto auto!important;
 align-items:center!important;justify-items:stretch!important;column-gap:10px!important;row-gap:4px!important;text-align:left!important;
}
#sky-life-clean-vault#sky-life-clean-vault.native-phone #sky-content button.tile[data-a="setting-select"]>.tileicon{
 grid-column:1!important;grid-row:1/3!important;align-self:center!important;justify-self:start!important;
}
#sky-life-clean-vault#sky-life-clean-vault.native-phone #sky-content button.tile[data-a="setting-select"]>:is(b,.sub){
 grid-column:2!important;display:block!important;width:100%!important;min-width:0!important;text-align:left!important;
 justify-self:stretch!important;align-self:center!important;white-space:normal!important;overflow-wrap:anywhere!important;
}
#sky-life-clean-vault#sky-life-clean-vault.native-phone #sky-content button.tile[data-a="setting-select"]>b{grid-row:1!important}
#sky-life-clean-vault#sky-life-clean-vault.native-phone #sky-content button.tile[data-a="setting-select"]>.sub{grid-row:2!important}
`;
  document.head.append(style);
  const titles = {"Overview":"Home","Food Diary":"Food","My Tasks":"Tasks","Password Vault":"Password Vault","Project Files":"Projects · Files"};
  let query = "", pending = false, reachable = null, checking = false, firstRenderSent = false;
  async function checkConnection(){
    if(!firstRenderSent||checking||document.hidden)return;
    checking=true;
    const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),6000);
    try{
      const r=await fetch("/api/session",{cache:"no-store",signal:controller.signal});
      reachable=r.ok;
    }catch{reachable=false}
    finally{clearTimeout(timer);checking=false;schedule()}
  }
  function brandStatus(top){
    const brand=top?.querySelector(".mobile-brand");if(!brand)return;
    let dot=brand.querySelector(".app-status-dot");
    if(!dot){dot=document.createElement("span");dot.className="app-status-dot";dot.setAttribute("role","img");brand.append(dot)}
    const status=text(top.querySelector("#mobile-sync"));
    const state=reachable===false||navigator.onLine===false||status.startsWith("Not saved")||status==="Offline"?"offline":reachable===true&&status==="Saved to SKYNET"?"online":"pending";
    const label=state==="online"?"Connected · Saved to SKYNET":state==="pending"?status||"Connecting":"Connection not confirmed";
    dot.dataset.state=state;dot.title=label;dot.setAttribute("aria-label",label);
  }
  const text = el => (el?.textContent || "").trim();
  function makeButton(label, callback, small=false){
    const button=document.createElement("button");button.type="button";button.textContent=label;
    if(small)button.classList.add("app-key-small");
    button.addEventListener("click",callback);return button;
  }
  function taskSearch(){
    const rail=root.querySelector("#sky-content .task-list-rail");
    if(!rail)return;
    let input=root.querySelector(".app-task-search");
    if(!input){
      input=document.createElement("input");input.type="search";input.className="app-task-search";
      input.placeholder="Search tasks";input.setAttribute("aria-label","Search tasks");input.value=query;
      input.addEventListener("input",()=>{query=input.value;filter()});
      rail.before(input);
    }
    function filter(){
      const q=query.trim().toLowerCase();
      for(const row of rail.querySelectorAll(".task-list-tile")){
        const show=!q||text(row).toLowerCase().includes(q);
        row.classList.toggle("app-search-hidden",!show);
        const detail=row.nextElementSibling;
        if(detail?.classList.contains("phone-inline-task"))detail.classList.toggle("app-search-hidden",!show);
      }
    }
    filter();
  }
  function vaultPad(){
    const form=root.querySelector('form[data-kind="vault-access"]');
    if(!form||form.dataset.phonePin||form.querySelector('[name="confirm"]')||form.querySelector(".app-vault-keypad"))return;
    const input=form.querySelector('input[name="pass"]');
    if(!input)return;
    const field=input.closest("label")||input.parentElement;
    const wrap=document.createElement("div"); wrap.className="full app-vault-pin";
    const dots=document.createElement("div");dots.className="app-vault-dots";dots.setAttribute("role","status");
    for(let i=0;i<8;i++)dots.append(document.createElement("span"));
    const count=document.createElement("small");dots.append(count);
    const pad=document.createElement("div");pad.className="app-vault-keypad";
    function update(){const n=input.value.length;[...dots.querySelectorAll("span")].forEach((dot,i)=>dot.classList.toggle("filled",i<n));count.textContent=n>8?"+"+(n-8):"";dots.setAttribute("aria-label",n+" characters entered")}
    for(const key of ["1","2","3","4","5","6","7","8","9","Clear","0","⌫"]){
      const b=makeButton(key,()=>{if(key==="Clear")input.value="";else if(key==="⌫")input.value=input.value.slice(0,-1);else if(input.value.length<256)input.value+=key;update()},key==="Clear"||key==="⌫");
      if(key==="⌫")b.setAttribute("aria-label","Delete last digit");pad.append(b)
    }
    let numeric=true;
    const toggle=makeButton("Use keyboard instead",()=>{numeric=!numeric;field.hidden=numeric;dots.hidden=!numeric;pad.hidden=!numeric;toggle.textContent=numeric?"Use keyboard instead":"Use number pad";if(!numeric)input.focus();else input.blur();update()},true);
    // Do not disable the password input: the existing form must submit its value.
    field.hidden=true;wrap.append(dots,pad,toggle);field.after(wrap);
    const submit=form.querySelector('button[type="submit"]');if(submit)submit.textContent="Unlock";
    input.addEventListener("input",update);update();

  }
  function syncWarning(top){
    if(!top)return;
    const status=text(top.querySelector("#mobile-sync"));
    const conflict=status.startsWith("Changed on another device");
    const failed=status.startsWith("Not saved");
    let banner=root.querySelector(".app-sync-warning");
    if(!conflict&&!failed){banner?.remove();return}
    if(banner?.dataset.state===status)return;
    banner?.remove();banner=document.createElement("div");banner.className="app-sync-warning";
    banner.dataset.state=status;banner.setAttribute("role","alert");
    const label=document.createElement("span");label.textContent=status;banner.append(label);
    banner.append(makeButton(conflict?"Reload latest":"Retry save",()=>{
      if(conflict){if(window.confirm("Reload saved data and discard unsaved changes on this device?"))location.reload()}
      else root.dispatchEvent(new Event("input",{bubbles:true}));
    },true));
    top.after(banner);
  }
  function refresh(){
    pending=false;
    const title=text(root.querySelector("#sky-page h1"));
    const top=root.querySelector("#mobile-top");
    if(top&&title&&!top.querySelector(".app-page-title")){
      const label=document.createElement("div");label.className="app-page-title";label.textContent=titles[title]||title;
      top.append(label);
    }
    if(top){
      const label=top.querySelector(".app-page-title");const wanted=titles[title]||title;if(label&&!top.querySelector(".mobile-utility")&&label.textContent!==wanted)label.textContent=wanted;
      // Never recreate a workspace lock button on the native toolbar.
      top.querySelectorAll(".app-logout").forEach(button=>button.remove());
      brandStatus(top);
    }
    const quick=root.querySelector('#mobile-overlay:not([hidden]) .mobile-sheet[aria-label="Quick add"] .mobile-menu-grid');
    if(title==="Overview"&&quick&&!quick.querySelector(".app-add-widget")){
      const add=makeButton("Add widgets",()=>{
        // Reuse the website actions: they own the phone layout and its saving.
        root.querySelector('#mobile-overlay [data-a="mobile-menu"][data-v=""]')?.click();
        const custom=root.querySelector('#sky-page [data-a="mobile-edit"]');
        if(custom&&!root.querySelector('[data-a="mobile-picker"]'))custom.click();
        const picker=root.querySelector('[data-a="mobile-picker"]');
        if(picker&&picker.textContent.includes("Add widgets"))picker.click();
      });
      add.className="mobile-option app-add-widget";quick.append(add);
    }
    const dashboard=root.querySelector('a.server-link[href="http://192.168.1.52:3000"]');
    if(dashboard&&!dashboard.parentElement.querySelector(".app-server-link-note")){
      const note=document.createElement("span");note.className="app-server-link-note";note.textContent="Opens in your browser · requires home network or a routed VPN.";dashboard.after(note);
    }
    syncWarning(top);
    if(title==="My Tasks")taskSearch();else query="";
    vaultPad();
    // The server inserts the page heading and content only after /api/state succeeds.
    // Let WebKit paint that first populated view before starting native maintenance.
    if(!firstRenderSent && root.querySelector("#sky-page h1") && root.querySelector("#sky-content")){
      firstRenderSent=true;
      requestAnimationFrame(()=>requestAnimationFrame(()=>{
        window.webkit?.messageHandlers?.skynetNativeTools?.postMessage("workspaceReady");
        setTimeout(checkConnection,750);
      }));
    }
  }
  function schedule(){if(!pending){pending=true;requestAnimationFrame(refresh)}}
  new MutationObserver(schedule).observe(root,{childList:true,subtree:true});
  root.addEventListener("click",event=>{
    const service=event.target.closest?.("a.server-link,a.server-service-card");
    if(service&&window.webkit?.messageHandlers?.skynetExternal){
      event.preventDefault();event.stopPropagation();
      window.webkit.messageHandlers.skynetExternal.postMessage(service.href);
      return;
    }
    if(event.target.closest?.('[data-a="theme-toggle"]'))requestAnimationFrame(()=>{
      const mode=window.skyTheme?.get();if(mode==="light"||mode==="dark")window.webkit?.messageHandlers?.skynetTheme?.postMessage(mode);
    });
    const day=event.target.closest?.('[data-a="cal-day"]');
    if(day){requestAnimationFrame(()=>{const detail=root.querySelector("#cal-day-detail");if(detail&&!root.querySelector("#sky-form form"))detail.querySelector('[data-a="add-event"]')?.click()})}
  },true);
  // The original web app owns all writes, encryption, conflicts and navigation.
  window.skynetPhoneLockVault=()=>{const b=root.querySelector('[data-a="vault-toggle"]');if(b)b.click();const form=root.querySelector('form[data-kind="vault-access"],form[data-kind="chrome-vault-pair"],form[data-kind="finance-access"],form[data-kind="finance-change"],form[data-kind="vault-change-pin"]');if(form){for(const i of form.querySelectorAll('input[type=password]'))i.value="";form.querySelector('[data-a="cancel"]')?.click()}const token=root.querySelector('#sky-form [data-a="chrome-vault-copy"]');if(token){const field=root.querySelector('#sky-form input[readonly]');if(field)field.value='';root.querySelector('#sky-form [data-a="cancel"]')?.click()}};
  window.addEventListener("online",checkConnection);
  window.addEventListener("offline",()=>{reachable=false;schedule()});
  document.addEventListener("visibilitychange",checkConnection);
  setInterval(checkConnection,30000);
  schedule();
})();
"""#
}

struct PhoneSharedFile: Identifiable {
    let id=UUID()
    let url:URL
}
struct PhoneShareSheet: UIViewControllerRepresentable {
    let url:URL
    func makeUIViewController(context:Context)->UIActivityViewController {
        UIActivityViewController(activityItems:[url],applicationActivities:nil)
    }
    func updateUIViewController(_ uiViewController:UIActivityViewController,context:Context){}
}

// AVFoundation reads retail barcodes directly on device. No camera frames are uploaded.
@MainActor
final class BarcodeScannerController: UIViewController, AVCaptureMetadataOutputObjectsDelegate {
    private let session = AVCaptureSession()
    private let sessionQueue = DispatchQueue(label: "life.skynet.barcode")
    private var preview: AVCaptureVideoPreviewLayer?
    private var completion: ((String?, String?) -> Void)?
    private var configured = false
    private var cameraDevice: AVCaptureDevice?
    private let torchButton = UIButton(type: .system)
    private var torchOn = false
    init(result: @escaping (String?, String?) -> Void) {
        completion = result
        super.init(nibName: nil, bundle: nil)
        modalPresentationStyle = .overFullScreen
    }
    required init?(coder: NSCoder) { fatalError("init(coder:) has not been implemented") }

    private func configureCamera() -> Bool {
        session.beginConfiguration()
        defer { session.commitConfiguration() }
        guard let device = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .back) ?? AVCaptureDevice.default(for: .video),
              let input = try? AVCaptureDeviceInput(device: device), session.canAddInput(input) else { return false }
        session.addInput(input)
        cameraDevice = device
        let output = AVCaptureMetadataOutput()
        guard session.canAddOutput(output) else { return false }
        session.addOutput(output)
        let wanted: [AVMetadataObject.ObjectType] = [.ean8, .ean13, .upce, .itf14, .code128]
        let supported = wanted.filter { output.availableMetadataObjectTypes.contains($0) }
        guard !supported.isEmpty else { return false }
        output.setMetadataObjectsDelegate(self, queue: .main)
        output.metadataObjectTypes = supported
        return true
    }
    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black
        configured = configureCamera()
        if configured {
            let layer = AVCaptureVideoPreviewLayer(session: session)
            layer.videoGravity = .resizeAspectFill
            view.layer.insertSublayer(layer, at: 0)
            preview = layer
            NotificationCenter.default.addObserver(self, selector: #selector(cameraFailed(_:)), name: .AVCaptureSessionRuntimeError, object: session)
            NotificationCenter.default.addObserver(self, selector: #selector(cameraInterrupted(_:)), name: .AVCaptureSessionWasInterrupted, object: session)
        }
        let close = UIButton(type: .system)
        close.setTitle("Cancel", for: .normal)
        close.setTitleColor(.white, for: .normal)
        close.backgroundColor = UIColor.black.withAlphaComponent(0.75)
        close.layer.cornerRadius = 15
        close.translatesAutoresizingMaskIntoConstraints = false
        close.addTarget(self, action: #selector(cancelScan), for: .touchUpInside)
        view.addSubview(close)
        torchButton.translatesAutoresizingMaskIntoConstraints = false
        torchButton.layer.cornerRadius = 15
        torchButton.titleLabel?.font = .preferredFont(forTextStyle: .subheadline)
        torchButton.accessibilityLabel = "Camera torch"
        torchButton.addTarget(self, action: #selector(toggleTorch), for: .touchUpInside)
        updateTorchButton(on: false, enabled: false)
        view.addSubview(torchButton)
        let instruction = UILabel()
        instruction.text = "Point the camera at the food barcode"
        instruction.textColor = .white
        instruction.backgroundColor = UIColor.black.withAlphaComponent(0.75)
        instruction.font = .preferredFont(forTextStyle: .headline)
        instruction.textAlignment = .center
        instruction.numberOfLines = 0
        instruction.layer.cornerRadius = 12
        instruction.clipsToBounds = true
        instruction.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(instruction)
        NSLayoutConstraint.activate([
            torchButton.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor, constant: 10),
            torchButton.leadingAnchor.constraint(equalTo: view.leadingAnchor, constant: 16),
            torchButton.widthAnchor.constraint(greaterThanOrEqualToConstant: 116),
            torchButton.heightAnchor.constraint(equalToConstant: 44),
            torchButton.trailingAnchor.constraint(lessThanOrEqualTo: close.leadingAnchor, constant: -12),
            close.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor, constant: 10),
            close.trailingAnchor.constraint(equalTo: view.trailingAnchor, constant: -16),
            close.widthAnchor.constraint(equalToConstant: 86), close.heightAnchor.constraint(equalToConstant: 44),
            instruction.leadingAnchor.constraint(equalTo: view.leadingAnchor, constant: 16),
            instruction.trailingAnchor.constraint(equalTo: view.trailingAnchor, constant: -16),
            instruction.bottomAnchor.constraint(equalTo: view.safeAreaLayoutGuide.bottomAnchor, constant: -20),
            instruction.heightAnchor.constraint(greaterThanOrEqualToConstant: 58)
        ])
    }
    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        preview?.frame = view.bounds
    }
    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        guard configured else { finish(nil, message: "No usable camera was found. Enter the barcode manually."); return }
        guard completion != nil else { return }
        let capture = session
        let device = cameraDevice
        sessionQueue.async { [weak self] in
            if !capture.isRunning { capture.startRunning() }
            let supported = device?.hasTorch == true && device?.isTorchModeSupported(.on) == true && device?.isTorchModeSupported(.off) == true
            Task { @MainActor [weak self] in
                guard let self = self, self.completion != nil else { return }
                self.updateTorchButton(on: false, enabled: supported)
            }
        }
    }
    override func viewWillDisappear(_ animated: Bool) {
        stopCamera()
        super.viewWillDisappear(animated)
    }
    private func updateTorchButton(on: Bool, enabled: Bool) {
        torchOn = on
        torchButton.isEnabled = enabled
        torchButton.setTitle(on ? "Torch on" : "Torch off", for: .normal)
        torchButton.setTitleColor(on ? .black : .white, for: .normal)
        torchButton.backgroundColor = on ? .systemYellow : UIColor.black.withAlphaComponent(0.75)
        torchButton.alpha = enabled ? 1 : 0.6
        torchButton.accessibilityValue = enabled ? (on ? "On" : "Off") : "Unavailable"
    }
    @objc private func toggleTorch() {
        guard completion != nil, let device = cameraDevice else { return }
        let requested = !torchOn
        torchButton.isEnabled = false
        sessionQueue.async { [weak self] in
            var failed = false
            if device.hasTorch && device.isTorchModeSupported(requested ? .on : .off) && (!requested || device.isTorchAvailable) {
                do {
                    try device.lockForConfiguration()
                    device.torchMode = requested ? .on : .off
                    device.unlockForConfiguration()
                } catch { failed = true }
            } else { failed = true }
            let on = device.torchMode == .on
            let supported = device.hasTorch && device.isTorchModeSupported(.on) && device.isTorchModeSupported(.off)
            Task { @MainActor [weak self] in
                guard let self = self, self.completion != nil else { return }
                self.updateTorchButton(on: on, enabled: supported)
                if failed {
                    self.torchButton.setTitle("Torch unavailable", for: .normal)
                    self.torchButton.accessibilityValue = "Unavailable; try again"
                }
            }
        }
    }
    private func stopCamera() {
        let capture = session
        let device = cameraDevice
        torchButton.isEnabled = false
        sessionQueue.async {
            if let device = device, device.hasTorch, device.isTorchModeSupported(.off), (try? device.lockForConfiguration()) != nil {
                device.torchMode = .off
                device.unlockForConfiguration()
            }
            if capture.isRunning { capture.stopRunning() }
        }
    }
    @objc private func cancelScan() { finish(nil) }
    @objc nonisolated private func cameraFailed(_ notification: Notification) {
        Task { @MainActor [weak self] in self?.finish(nil, message: "Camera failed to start. Try again or enter the barcode manually.") }
    }
    @objc nonisolated private func cameraInterrupted(_ notification: Notification) {
        Task { @MainActor [weak self] in self?.finish(nil, message: "Camera interrupted. Try again when the camera is available.") }
    }
    func metadataOutput(_ output: AVCaptureMetadataOutput, didOutput metadataObjects: [AVMetadataObject], from connection: AVCaptureConnection) {
        guard completion != nil else { return }
        for object in metadataObjects {
            guard let code = (object as? AVMetadataMachineReadableCodeObject)?.stringValue,
                  code.range(of: "^[0-9]{8,14}$", options: .regularExpression) != nil else { continue }
            UIImpactFeedbackGenerator(style: .light).impactOccurred()
            finish(code)
            return
        }
    }
    func finish(_ code: String?, message: String? = nil) {
        guard let completion else { return }
        self.completion = nil
        NotificationCenter.default.removeObserver(self)
        stopCamera()
        if presentingViewController != nil {
            dismiss(animated: true) { completion(code, message) }
        } else { completion(code, message) }
    }
}

final class CameraRollObserver: NSObject, ObservableObject, PHPhotoLibraryChangeObserver {
    @Published private(set) var generation=0
    override init(){super.init();PHPhotoLibrary.shared().register(self)}
    deinit{PHPhotoLibrary.shared().unregisterChangeObserver(self)}
    func photoLibraryDidChange(_ changeInstance:PHChange){DispatchQueue.main.async{[weak self] in self?.generation += 1}}
}
