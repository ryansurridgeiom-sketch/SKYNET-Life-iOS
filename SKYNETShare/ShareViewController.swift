import UIKit
import SwiftUI
import UniformTypeIdentifiers
import Foundation

final class ShareViewController: UIViewController {
    override func viewDidLoad() {
        super.viewDidLoad()
        let providers=(extensionContext?.inputItems as? [NSExtensionItem] ?? []).flatMap{$0.attachments ?? []}
        let model=ShareCapture(providers:providers)
        let host=UIHostingController(rootView:ShareCaptureView(model:model,finish:{[weak self] in self?.extensionContext?.completeRequest(returningItems:nil)},cancel:{[weak self] in self?.extensionContext?.cancelRequest(withError:NSError(domain:"SKYNETShare",code:1))}))
        addChild(host);view.addSubview(host.view);host.view.translatesAutoresizingMaskIntoConstraints=false
        NSLayoutConstraint.activate([host.view.leadingAnchor.constraint(equalTo:view.leadingAnchor),host.view.trailingAnchor.constraint(equalTo:view.trailingAnchor),host.view.topAnchor.constraint(equalTo:view.topAnchor),host.view.bottomAnchor.constraint(equalTo:view.bottomAnchor)])
        host.didMove(toParent:self)
    }
}
private final class ShareNoRedirects:NSObject,URLSessionTaskDelegate {
    func urlSession(_ session:URLSession,task:URLSessionTask,willPerformHTTPRedirection response:HTTPURLResponse,newRequest request:URLRequest,completionHandler:@escaping (URLRequest?)->Void){completionHandler(nil)}
}
struct ShareDestination:Decodable,Identifiable {
    let key:String
    let name:String
    var id:String{key}
}
struct ShareDestinations:Decodable{let destinations:[ShareDestination]}

@MainActor
final class ShareCapture:ObservableObject {
    @Published var title=""
    @Published var server="https://skynet.tail8c3316.ts.net"
    @Published var pin=""
    @Published var message="Reading shared item…"
    @Published var busy=false
    @Published var connected=false
    @Published var done=false
    @Published var destinations:[ShareDestination]=[]
    @Published var destination=""
    @Published var link:URL?
    @Published var file:URL?
    @Published var isPhoto=false
    private var temporary:URL?
    private var session:URLSession?
    private var base:URL?
    private let op=UUID().uuidString.replacingOccurrences(of:"-",with:"").lowercased()
    private let providers:[NSItemProvider]
    init(providers:[NSItemProvider]) {self.providers=providers}
    deinit {session?.invalidateAndCancel();if let temporary {try? FileManager.default.removeItem(at:temporary)}}
    private func fail(_ text:String)->NSError {NSError(domain:"SKYNETShare",code:1,userInfo:[NSLocalizedDescriptionKey:text])}
    func load() async {
        guard providers.count==1,let provider=providers.first else{message="Share a single link, photo or document at a time.";return}
        do {
            if provider.hasItemConformingToTypeIdentifier(UTType.url.identifier),
               !provider.hasItemConformingToTypeIdentifier(UTType.fileURL.identifier) {
                let value=try await withCheckedThrowingContinuation { (c:CheckedContinuation<URL,Error>) in
                    provider.loadItem(forTypeIdentifier:UTType.url.identifier,options:nil){item,error in
                        if let u=item as? URL {c.resume(returning:u)} else {c.resume(throwing:error ?? NSError(domain:"SKYNETShare",code:2))}
                    }
                }
                if ["http","https"].contains(value.scheme ?? ""),value.host != nil,value.user==nil,value.password==nil,value.absoluteString.count<=2000 {
                    link=value;title=value.host ?? "Shared link";message="Ready to save bookmark.";return
                }
            }
            let types=provider.registeredTypeIdentifiers.compactMap{UTType($0)}
            let selected=types.first(where:{$0.conforms(to:.image)}) ?? types.first(where:{$0.conforms(to:.pdf)}) ?? types.first(where:{$0.conforms(to:.data) && !$0.conforms(to:.url)}) ?? types.first(where:{$0.conforms(to:.fileURL)})
            guard let selected else{throw fail("Unsupported shared item.")}
            let folder=FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString,isDirectory:true)
            try FileManager.default.createDirectory(at:folder,withIntermediateDirectories:true,attributes:[.protectionKey:FileProtectionType.complete])
            temporary=folder
            let saved=try await withCheckedThrowingContinuation { (c:CheckedContinuation<URL,Error>) in
                let copy: (URL?,Error?) -> Void = { url,error in
                    do {
                        guard let url else{throw error ?? NSError(domain:"SKYNETShare",code:3)}
                        let scoped=url.startAccessingSecurityScopedResource();defer{if scoped{url.stopAccessingSecurityScopedResource()}}
                        let size=try url.resourceValues(forKeys:[.fileSizeKey]).fileSize ?? 0
                        guard size>0,size<=100*1024*1024 else{throw NSError(domain:"SKYNETShare",code:4,userInfo:[NSLocalizedDescriptionKey:"The maximum share size is 100 MiB."])}
                        let name=url.lastPathComponent
                        let dest=folder.appendingPathComponent(name)
                        try FileManager.default.copyItem(at:url,to:dest)
                        try FileManager.default.setAttributes([.protectionKey:FileProtectionType.complete],ofItemAtPath:dest.path)
                        c.resume(returning:dest)
                    } catch {c.resume(throwing:error)}
                }
                if selected.conforms(to:.fileURL) {provider.loadItem(forTypeIdentifier:selected.identifier,options:nil){item,error in copy(item as? URL,error)}}
                else {provider.loadFileRepresentation(forTypeIdentifier:selected.identifier,completionHandler:copy)}
            }
            file=saved;isPhoto=selected.conforms(to:.image) || UTType(filenameExtension:saved.pathExtension)?.conforms(to:.image)==true;title=saved.lastPathComponent
            message=isPhoto ? "Ready to save to Photos.":"Connect and select a project for this document."
        } catch {message="Unable to read shared item: "+error.localizedDescription}
    }
    private func request(_ path:String,body:[String:Any]?=nil,file:URL?=nil,headers:[String:String]=[:]) async throws -> Data {
        guard let session,let base,let url=URL(string:path,relativeTo:base)?.absoluteURL else{throw fail("Sign in first.")}
        var r=URLRequest(url:url);r.setValue("application/json",forHTTPHeaderField:"Accept")
        if body != nil || file != nil {
            r.httpMethod="POST";r.setValue(base.absoluteString,forHTTPHeaderField:"Origin");r.setValue("1",forHTTPHeaderField:"X-Skynet")
            if let body {r.setValue("application/json",forHTTPHeaderField:"Content-Type");r.httpBody=try JSONSerialization.data(withJSONObject:body)}
            if file != nil {r.setValue("application/octet-stream",forHTTPHeaderField:"Content-Type")}
            for (k,v) in headers{r.setValue(v,forHTTPHeaderField:k)}
        }
        let (data,response):(Data,URLResponse)
        if let file {(data,response)=try await session.upload(for:r,fromFile:file)} else {(data,response)=try await session.data(for:r)}
        guard let h=response as? HTTPURLResponse,(200..<300).contains(h.statusCode) else {
            let code=(response as? HTTPURLResponse)?.statusCode ?? 0
            let doc=(try? JSONSerialization.jsonObject(with:data)) as? [String:Any]
            if code==401 {connected=false}
            throw fail(doc?["error"] as? String ?? "SKYNET request failed (\(code)).")
        }
        return data
    }
    func connect() async {
        guard !busy else{return};busy=true;defer{busy=false;pin=""}
        do {
            guard var parts=URLComponents(string:server.trimmingCharacters(in:.whitespacesAndNewlines)),
                  parts.scheme=="https",let host=parts.host,host.hasSuffix(".ts.net"),
                  parts.user==nil,parts.password==nil,parts.port==nil,parts.query==nil,parts.fragment==nil,
                  parts.path.isEmpty||parts.path=="/" else{throw fail("Use your HTTPS SKYNET Tailscale address.")}
            parts.path="";base=parts.url
            session?.invalidateAndCancel()
            let config=URLSessionConfiguration.ephemeral;config.timeoutIntervalForRequest=30;config.timeoutIntervalForResource=180
            session=URLSession(configuration:config,delegate:ShareNoRedirects(),delegateQueue:nil)
            _=try await request("/login",body:["pin":pin])
            let data=try await request("/api/native/destinations")
            destinations=try JSONDecoder().decode(ShareDestinations.self,from:data).destinations
            destination=destinations.first?.key ?? "";connected=true
            message="Connected. Review and press Save to SKYNET."
        } catch {connected=false;message=error.localizedDescription}
    }
    func save() async {
        guard connected,!busy,!done else{return};busy=true;defer{busy=false}
        do {
            if let link {
                let t=title.trimmingCharacters(in:.whitespacesAndNewlines)
                guard !t.isEmpty,t.count<=300 else{throw fail("Enter a bookmark title.")}
                _=try await request("/api/native/capture",body:["op":op,"kind":"bookmark","title":t,"body":link.absoluteString])
            } else if let file {
                let name=file.lastPathComponent.addingPercentEncoding(withAllowedCharacters:.alphanumerics) ?? ""
                guard !name.isEmpty else{throw fail("Invalid file name.")}
                if isPhoto { _=try await request("/api/photos/upload",file:file,headers:["X-File-Name":name]) }
                else {guard destinations.contains(where:{$0.key==destination}) else{throw fail("Select an existing project.")}
                    _=try await request("/api/project-files/upload",file:file,headers:["X-File-Name":name,"X-Project-Key":destination,"X-Project-Folder":""])
                }
            } else {throw fail("No supported item.")}
            done=true;message="Saved to SKYNET."
            _=try? await request("/logout",body:[:])
            session?.invalidateAndCancel();session=nil
            if let temporary {try? FileManager.default.removeItem(at:temporary)}
        } catch {message=error.localizedDescription+" If an upload was interrupted, check SKYNET before retrying."}
    }
}
struct ShareCaptureView:View {
    @ObservedObject var model:ShareCapture
    let finish:()->Void
    let cancel:()->Void
    var body:some View {
        NavigationStack {
            Form {
                Section("Shared item") {
                    if let link=model.link {TextField("Bookmark name",text:$model.title);Text(link.absoluteString).font(.caption)}
                    else if let file=model.file {Text(file.lastPathComponent)}
                    Text(model.message).foregroundStyle(.secondary)
                }
                if !model.done {
                    if !model.connected {
                        Section("Connect to your server") {
                            TextField("HTTPS address",text:$model.server).textInputAutocapitalization(.never).keyboardType(.URL)
                            SecureField("SKYNET PIN",text:$model.pin).keyboardType(.numberPad)
                            Button("Connect"){Task{await model.connect()}}.disabled(model.busy||model.pin.count<8||(model.link==nil&&model.file==nil))
                            Text("Share uses its own temporary authenticated session; your PIN is not stored.").font(.caption)
                        }
                    } else {
                        if model.file != nil && !model.isPhoto {
                            Section("Project") {Picker("Save to",selection:$model.destination){ForEach(model.destinations){Text($0.name).tag($0.key)}}}
                        }
                        Button("Save to SKYNET"){Task{await model.save()}}.disabled(model.busy || (model.file != nil && !model.isPhoto && model.destination.isEmpty))
                    }
                } else {Button("Done",action:finish)}
                if model.busy{ProgressView()}
            }.navigationTitle("Save to SKYNET")
            .toolbar{ToolbarItem(placement:.cancellationAction){Button(model.done ? "Close":"Cancel",action:model.done ? finish:cancel).disabled(model.busy)}}
            .task{await model.load()}
        }
    }
}
