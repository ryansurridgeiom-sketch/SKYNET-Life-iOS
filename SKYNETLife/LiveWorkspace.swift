import SwiftUI
import UIKit
import WebKit
import Foundation

// The authenticated website is the only editor. The native client keeps the
// existing PIN screen, secure HTTPS session, privacy cover and iOS file sharing.
struct LiveWorkspaceView: View {
    @EnvironmentObject private var model: Workspace
    @Environment(\.scenePhase) private var phase
    @StateObject private var browser = PhoneBrowser()
    var body: some View {
        ZStack {
            Theme.bg.ignoresSafeArea()
            if let web = browser.webView {
                PhoneWebSurface(webView: web)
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
        .task { browser.start(model) }
        .onChange(of: phase) { _, next in
            if next != .active { browser.lockVault() }
            else { browser.returnToForeground() }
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
final class PhoneBrowser: NSObject, ObservableObject, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate, WKScriptMessageHandler {
    @Published private(set) var webView: WKWebView?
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
        let initialTheme=UserDefaults.standard.bool(forKey:"skynet-ios-light") ? "light":"dark"
        let seed="window.skyTheme?.set('"+initialTheme+"')"
        config.userContentController.addUserScript(WKUserScript(source:seed,injectionTime:.atDocumentEnd,forMainFrameOnly:true))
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
        config.websiteDataStore.httpCookieStore.setCookie(cookie) { [weak self, weak web] in
            guard let self, let web, self.active else { return }
            web.load(URLRequest(url: base, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 30))
        }
    }

    func retry() {
        error = nil
        guard let webView, let origin else { return }
        webView.load(URLRequest(url: origin, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 30))
    }

    func lockVault() {
        lockOnReturn = true
        webView?.evaluateJavaScript("window.skynetPhoneLockVault?.()", completionHandler: nil)
    }

    func returnToForeground() {
        if lockOnReturn {
            lockOnReturn = false
            webView?.evaluateJavaScript("window.skynetPhoneLockVault?.()", completionHandler: nil)
        }
        webView?.evaluateJavaScript("document.dispatchEvent(new Event('visibilitychange'))", completionHandler: nil)
    }

    func close() {
        active = false
        webView?.stopLoading()
        webView?.navigationDelegate = nil
        webView?.uiDelegate = nil
        webView?.configuration.userContentController.removeScriptMessageHandler(forName:"skynetTheme")
        webView = nil
        downloads.removeAll()
        cleanupFiles()
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard active, message.name=="skynetTheme", message.frameInfo.isMainFrame,
              trusted(message.frameInfo.request.url),let mode=message.body as? String,
              mode=="dark" || mode=="light" else{return}
        UserDefaults.standard.set(mode=="light",forKey:"skynet-ios-light")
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
            if navigationAction.navigationType == .linkActivated,
               let url = navigationAction.request.url, url.scheme == "https" {
                UIApplication.shared.open(url)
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

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        guard active, trusted(webView.url) else { return }
        error = nil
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
        if active { error = failure.localizedDescription }
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        // A reload could discard a pending form: let the user decide.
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
        else if navigationAction.navigationType == .linkActivated,
                let url=navigationAction.request.url, url.scheme=="https" { UIApplication.shared.open(url) }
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
  const style = document.createElement("style");
  style.textContent = `
@media(max-width:700px){
 #sky-life-clean-vault #mobile-top{position:static!important;top:auto!important;padding:6px 12px!important;min-height:50px!important}
 #sky-life-clean-vault #mobile-top .mobile-brand{display:none!important}
 #sky-life-clean-vault #mobile-top .app-page-title{font-size:20px;font-weight:650;flex:1;min-width:0;overflow-wrap:anywhere;margin:0}
 #sky-life-clean-vault #mobile-top .mobile-sync{font-size:10px;max-width:96px!important;flex:0 1 auto}
 #sky-life-clean-vault #sky-page .head h1{position:absolute!important;clip-path:inset(50%);width:1px;height:1px;overflow:hidden}
 #sky-life-clean-vault .app-sync-warning{padding:10px 12px;background:var(--sky-c-27251e,#27251e);border:1px solid var(--line);font-size:13px;display:flex;gap:8px;align-items:center;flex-wrap:wrap}
 #sky-life-clean-vault .app-task-search{width:100%;margin:0 0 12px;min-height:42px}
 #sky-life-clean-vault .app-search-hidden{display:none!important}
 #sky-life-clean-vault .app-vault-pin [hidden],#sky-life-clean-vault form[data-kind="vault-access"] label[hidden]{display:none!important}
 #sky-life-clean-vault .app-vault-keypad{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px;margin-top:10px}
 #sky-life-clean-vault .app-vault-keypad button{min-height:54px;font-size:24px;border-radius:12px;touch-action:manipulation}
 #sky-life-clean-vault .app-vault-keypad .app-key-small{font-size:13px}
 #sky-life-clean-vault .app-vault-dots{display:flex;justify-content:center;align-items:center;gap:10px;min-height:46px;margin-top:6px}
 #sky-life-clean-vault .app-vault-dots span{width:11px;height:11px;border-radius:100%;background:var(--line)}
 #sky-life-clean-vault .app-vault-dots .filled{background:var(--blue)}
}
`;
  document.head.append(style);
  const titles = {"Overview":"Home","Food Diary":"Food","My Tasks":"Tasks","Password Vault":"Password Vault","Project Files":"Projects · Files"};
  let query = "", pending = false;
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
    if(!form||form.querySelector('[name="confirm"]')||form.querySelector(".app-vault-keypad"))return;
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
      top.prepend(label);
    }
    if(top){const label=top.querySelector(".app-page-title");const wanted=titles[title]||title;if(label&&label.textContent!==wanted)label.textContent=wanted}
    syncWarning(top);
    if(title==="My Tasks")taskSearch();else query="";
    vaultPad();
  }
  function schedule(){if(!pending){pending=true;requestAnimationFrame(refresh)}}
  new MutationObserver(schedule).observe(root,{childList:true,subtree:true});
  root.addEventListener("click",event=>{
    if(event.target.closest?.('[data-a="theme-toggle"]'))requestAnimationFrame(()=>{
      const mode=window.skyTheme?.get();if(mode==="light"||mode==="dark")window.webkit?.messageHandlers?.skynetTheme?.postMessage(mode);
    });
    const day=event.target.closest?.('[data-a="cal-day"]');
    if(day){requestAnimationFrame(()=>{const detail=root.querySelector("#cal-day-detail");if(detail&&!root.querySelector("#sky-form form"))detail.querySelector('[data-a="add-event"]')?.click()})}
  },true);
  // The original web app owns all writes, encryption, conflicts and navigation.
  window.skynetPhoneLockVault=()=>{const b=root.querySelector('[data-a="vault-toggle"]');if(b)b.click();const form=root.querySelector('form[data-kind="vault-access"]');if(form){const i=form.querySelector('[name="pass"]');if(i)i.value="";form.querySelector('[data-a="cancel"]')?.click()}};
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
