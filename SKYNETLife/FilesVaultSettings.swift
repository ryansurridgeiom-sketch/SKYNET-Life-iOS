import SwiftUI
import Foundation
import UniformTypeIdentifiers
import UIKit
import CryptoKit
import CommonCrypto

struct ProjectsFilesPage:View{
    @EnvironmentObject var model:Workspace
    var body:some View{
        HStack{Text("Project file explorer").font(.headline);Spacer();Button("Refresh"){Task{await model.refreshFiles()}}}
        if model.fileStatus["available"] as? Bool != true{Text("Project storage is not available.").skyCard()}
        else{
            let files=DataRules.rows(model.fileStatus,"files")
            let folders=DataRules.rows(model.fileStatus,"folders")
            Text("\(files.count) files · \(folders.count) folders").foregroundStyle(Theme.muted).font(.caption)
            ForEach(model.records("projects")){r in NavigationLink{ScrollView{ProjectExplorer(projectID:r.id,projectName:r.name,existingKey:r.text("fileKey")).padding()}.navigationTitle(r.name)}label:{HStack{Image(systemName:"folder").foregroundStyle(Theme.blue);Text(r.name);Spacer();Image(systemName:"chevron.right")}.skyCard()}.buttonStyle(.plain)}
            let active=Set(model.records("projects").map{$0.text("fileKey")})
            let historical=Dictionary(grouping:(files+folders).filter{!active.contains($0["projectKey"] as? String ?? "")},by:{$0["projectKey"] as? String ?? ""})
            ForEach(historical.keys.sorted(),id:\.self){key in if !key.isEmpty{let name=historical[key]?.first?["projectName"] as? String ?? "Historical project";NavigationLink{ScrollView{ProjectExplorer(projectID:nil,projectName:name,existingKey:key).padding()}.navigationTitle(name)}label:{Label(name+" · historical",systemImage:"folder").skyCard()}.buttonStyle(.plain)}}
        }
        Color.clear.frame(height:1).task{await model.refreshFiles()}
    }
}
struct FilePrompt:Identifiable{
    let id=UUID();let kind:String;var target:String="";var label:String=""
}
struct ShareFile:Identifiable{let id=UUID();let url:URL}
struct ProjectExplorer:View{
    @EnvironmentObject var model:Workspace
    let projectID:Int?,projectName:String,existingKey:String
    @State private var key=""
    @State private var folder=""
    @State private var query=""
    @State private var prompt:FilePrompt?
    @State private var importer=false
    @State private var share:ShareFile?
    @State private var shareDirectory:URL?
    @State private var localError=""
    var files:[Object]{DataRules.rows(model.fileStatus,"files").filter{$0["projectKey"] as? String==key}}
    var folders:[Object]{DataRules.rows(model.fileStatus,"folders").filter{$0["projectKey"] as? String==key}}
    var body:some View{
        VStack(alignment:.leading,spacing:10){
            HStack{Label(folder.isEmpty ? projectName:folder,systemImage:"folder").font(.headline);Spacer();Button{Task{await model.refreshFiles()}}label:{Image(systemName:"arrow.clockwise")}}
            if model.fileStatus["available"] as? Bool != true{Text("File storage is not mounted or unavailable.").foregroundStyle(Theme.muted)}
            else{
                if !folder.isEmpty{Button("Up one folder"){folder=folder.split(separator:"/").dropLast().joined(separator:"/")}}
                HStack{Button("New folder"){prompt=FilePrompt(kind:"create",target:folder,label:"")}.disabled(!model.canWrite || projectID==nil);Spacer();Button("Upload"){importer=true}.disabled(!model.canWrite || projectID==nil)}
                TextField("Search this project",text:$query).textFieldStyle(.roundedBorder)
                if query.isEmpty{
                    // Folder rows are keyed by server path, not by their display labels.
                    ForEach(folders.compactMap{r -> String? in guard let path=r["path"] as? String,path.split(separator:"/").dropLast().joined(separator:"/")==folder else{return nil};return path}.sorted(),id:\.self){path in
                        HStack{Button{folder=path}label:{Label(String(path.split(separator:"/").last ?? ""),systemImage:"folder.fill")};Spacer();Menu{Button("Rename"){prompt=FilePrompt(kind:"renameFolder",target:path,label:String(path.split(separator:"/").last ?? ""))};Button("Delete empty folder",role:.destructive){prompt=FilePrompt(kind:"deleteFolder",target:path)}}label:{Image(systemName:"ellipsis.circle")}.disabled(!model.canWrite || projectID==nil)}
                    }
                }
                let scoped=files.filter{f in let name=f["name"] as? String ?? "",path=f["folder"] as? String ?? "";return query.isEmpty ? path==folder:(name+" "+path).localizedCaseInsensitiveContains(query)}
                ForEach(scoped.compactMap{r -> String? in r["id"] as? String},id:\.self){fid in
                    if let f=scoped.first(where:{$0["id"] as? String==fid}){
                        let name=f["name"] as? String ?? "File"
                        HStack{
                            Image(systemName:"doc").foregroundStyle(Theme.blue)
                            VStack(alignment:.leading){Text(name);Text((f["folder"] as? String ?? "").isEmpty ? "Root":f["folder"] as? String ?? "").font(.caption).foregroundStyle(Theme.muted)}
                            Spacer()
                            Button{Task{if let url=await model.downloadFile(id:fid,name:name){shareDirectory=url.deletingLastPathComponent();share=ShareFile(url:url)}}}label:{Image(systemName:"arrow.down.circle")}
                            Menu{Button("Rename"){prompt=FilePrompt(kind:"renameFile",target:fid,label:name)};Button("Move"){prompt=FilePrompt(kind:"move",target:fid,label:f["folder"] as? String ?? "")};Button("Delete",role:.destructive){prompt=FilePrompt(kind:"deleteFile",target:fid,label:name)}}label:{Image(systemName:"ellipsis.circle")}.disabled(!model.canWrite || projectID==nil)
                        }
                    }
                }
                if scoped.isEmpty && !folders.contains(where:{($0["path"] as? String ?? "").split(separator:"/").dropLast().joined(separator:"/")==folder}){Text("This folder is empty").font(.caption).foregroundStyle(Theme.muted)}
            }
            if !localError.isEmpty{Text(localError).font(.caption).foregroundStyle(.orange)}
        }.skyCard().task{key=existingKey;await model.refreshFiles()}
            .sheet(item:$prompt){p in FileActionForm(prompt:p,folders:folders.compactMap{$0["path"] as? String},perform:{value in await perform(p,value:value)})}
            .fileImporter(isPresented:$importer,allowedContentTypes:[.item],allowsMultipleSelection:false){result in
                switch result{case .success(let urls):if let url=urls.first{Task{if await ensureKey(){_ = await model.transferFile(url,key:key,folder:folder)}}};case .failure(let e):localError=e.localizedDescription}
            }
            .sheet(item:$share,onDismiss:{if let dir=shareDirectory{try? FileManager.default.removeItem(at:dir)};shareDirectory=nil}){file in ShareSheet(url:file.url)}
    }
    func ensureKey() async -> Bool{
        if !key.isEmpty{return true}
        guard let id=projectID,let value=await model.projectKey(id)else{localError="Save the project before using files.";return false}
        key=value;return true
    }
    func perform(_ p:FilePrompt,value:String) async -> Bool{
        guard await ensureKey() else{return false}
        switch p.kind{
        case "create":return await model.fileAction("folder",["action":"create","projectKey":key,"path":p.target,"name":value])
        case "renameFolder":return await model.fileAction("folder",["action":"rename","projectKey":key,"path":p.target,"name":value])
        case "deleteFolder":return await model.fileAction("folder",["action":"delete","projectKey":key,"path":p.target,"confirm":"DELETE"])
        case "renameFile":return await model.fileAction("edit",["action":"rename","id":p.target,"name":value])
        case "move":return await model.fileAction("edit",["action":"move","id":p.target,"folder":value])
        case "deleteFile":return await model.fileAction("delete",["id":p.target,"confirm":"DELETE"])
        default:return false
        }
    }
}
struct FileActionForm:View{
    @EnvironmentObject var model:Workspace;@Environment(\.dismiss) var dismiss
    let prompt:FilePrompt,folders:[String],perform:(String) async -> Bool
    @State private var text=""
    @State private var error=""
    var body:some View{NavigationStack{Form{
        if prompt.kind=="move"{Picker("Destination",selection:$text){Text("Project root").tag("");ForEach(folders.sorted(),id:\.self){Text($0).tag($0)}}}
        else if prompt.kind.hasPrefix("delete"){Text("Permanently delete "+(prompt.label.isEmpty ? prompt.target:prompt.label)+"?").foregroundStyle(.red)}
        else{TextField("Name",text:$text)}
        if !error.isEmpty{Text(error).foregroundStyle(.red)}
    }.navigationTitle(prompt.kind.hasPrefix("delete") ? "Confirm deletion":prompt.kind=="move" ? "Move file":"Folder or file name").toolbar{ToolbarItem(placement:.cancellationAction){Button("Cancel"){dismiss()}};ToolbarItem(placement:.confirmationAction){Button(prompt.kind.hasPrefix("delete") ? "Delete":"Save"){Task{if await perform(text){dismiss()}else{error=model.notice}}}.disabled(!model.canWrite)}}.onAppear{text=prompt.label}}}
}
struct ShareSheet:UIViewControllerRepresentable{
    let url:URL
    func makeUIViewController(context:Context)->UIActivityViewController{UIActivityViewController(activityItems:[url],applicationActivities:nil)}
    func updateUIViewController(_ vc:UIActivityViewController,context:Context){}
}

enum VaultCrypto {
    static func derive(_ pass:String,salt:Data)throws->Data{
        var output=Data(count:32)
        let password=Array(pass.utf8),length=output.count
        let result=output.withUnsafeMutableBytes{out in salt.withUnsafeBytes{saltBuffer in password.withUnsafeBytes{passBuffer in
            CCKeyDerivationPBKDF(CCPBKDFAlgorithm(kCCPBKDF2),passBuffer.bindMemory(to:Int8.self).baseAddress,password.count,saltBuffer.bindMemory(to:UInt8.self).baseAddress,salt.count,CCPseudoRandomAlgorithm(kCCPRFHmacAlgSHA256),600000,out.bindMemory(to:UInt8.self).baseAddress,length)
        }}}
        guard result==Int32(kCCSuccess) else{throw APIError.invalidData};return output
    }
    static func unlock(_ cipher:Object,pass:String)throws->(Data,[Object]){
        guard cipher["version"] as? Int==1,let salt64=cipher["salt"] as? String,let salt=Data(base64Encoded:salt64),salt.count==16,let iv64=cipher["iv"] as? String,let iv=Data(base64Encoded:iv64),iv.count==12,let b64=cipher["data"] as? String,let data=Data(base64Encoded:b64),data.count>=16,data.count<=800016 else{throw APIError.invalidData}
        let key=try derive(pass,salt:salt)
        let box=try AES.GCM.SealedBox(nonce:AES.GCM.Nonce(data:iv),ciphertext:data.dropLast(16),tag:data.suffix(16))
        let clear=try AES.GCM.open(box,using:SymmetricKey(data:key))
        guard let rows=try JSONSerialization.jsonObject(with:clear) as? [Object],rows.allSatisfy({$0["name"] is String && $0["secret"] is String})else{throw APIError.invalidData}
        return (key,rows)
    }
    static func seal(_ rows:[Object],key:Data,salt:String)throws->Object{
        let data=try JSONSerialization.data(withJSONObject:rows)
        guard data.count<=800000 else{throw APIError.invalidChange("Vault size limit reached.")}
        let box=try AES.GCM.seal(data,using:SymmetricKey(data:key))
        let iv=box.nonce.withUnsafeBytes{Data($0)},encrypted=box.ciphertext+box.tag
        return ["version":1,"salt":salt,"iv":iv.base64EncodedString(),"data":encrypted.base64EncodedString()]
    }
}
struct VaultPage:View{
    @EnvironmentObject var model:Workspace
    @Environment(\.scenePhase) var phase
    @State private var pass=""
    @State private var key:Data?
    @State private var entries:[Object]=[]
    @State private var revealed:Set<Int>=[]
    @State private var cipherSignature=""
    @State private var salt=""
    @State private var error=""
    @State private var query=""
    @State private var editor:VaultRequest?
    @State private var unlocking=false
    var body:some View{
        if model.preview{Text("Vault is unavailable in demo mode.").skyCard()}
        else if key==nil{
            VStack(alignment:.leading,spacing:12){
                Label("Encrypted password vault",systemImage:"lock.shield").font(.headline)
                if model.vaultCipher != nil{SecureField("Vault passphrase",text:$pass).textFieldStyle(.roundedBorder);Button(unlocking ? "Unlocking…":"Unlock vault"){unlock()}.buttonStyle(.borderedProminent).disabled(pass.isEmpty || unlocking)}
                else{Text(model.hasLegacyVault ? "Unlock and migrate your legacy vault on the website first.":"Set a separate vault passphrase on the website first.").foregroundStyle(Theme.muted)}
                Text("Use your vault passphrase, not your workspace PIN.").font(.caption).foregroundStyle(Theme.muted)
            }.skyCard()
        }else{
            HStack{Button("Lock vault"){lock()};Spacer();Button("Add login"){editor=VaultRequest()}.disabled(!model.canWrite)}
            TextField("Search vault",text:$query).textFieldStyle(.roundedBorder)
            ForEach(entries.map(Record.init(raw:)).filter{query.isEmpty || ($0.name+" "+$0.text("user")).localizedCaseInsensitiveContains(query)}){r in
                VStack(alignment:.leading,spacing:8){HStack{Text(r.name).font(.headline);Spacer();Button("Edit"){editor=VaultRequest(recordID:r.id,name:r.name,user:r.text("user"),url:r.text("url"),category:r.text("category"),secret:r.text("secret"),kind:r.text("kind"))}.disabled(!model.canWrite)}
                    Text(r.text("user")).font(.subheadline).foregroundStyle(Theme.muted)
                    Text(r.text("url")).font(.caption).foregroundStyle(Theme.muted)
                    HStack{Text(revealed.contains(r.id) ? r.text("secret"):"••••••••••").textSelection(.disabled);Spacer();Button{if revealed.contains(r.id){revealed.remove(r.id)}else{revealed.insert(r.id)}}label:{Image(systemName:revealed.contains(r.id) ? "eye.slash":"eye")};Button{UIPasteboard.general.setItems([[UTType.plainText.identifier:r.text("secret")]],options:[.localOnly:true,.expirationDate:Date().addingTimeInterval(30)])}label:{Image(systemName:"doc.on.doc")}}
                }.skyCard()
            }
        }
        if !error.isEmpty{Text(error).foregroundStyle(.orange).font(.caption)}
        Color.clear.frame(height:1).onDisappear{lock()}.onChange(of:phase){_,p in if p != .active{lock()}}
            .onChange(of:model.vaultCipher?["data"] as? String ?? ""){_,signature in if key != nil && signature != cipherSignature && !model.busy{lock();error="Vault changed on another device. Unlock again."}}
            .sheet(item:$editor){r in VaultEditor(request:r,save:{value,delete in await save(value,delete:delete)})}
    }
    func unlock(){
        guard let cipher=model.vaultCipher else{return};unlocking=true;error=""
        let entered=pass;pass=""
        // PBKDF2 runs off the UI thread, delivering only in-memory key and records.
        let signature=cipher["data"] as? String ?? ""
        Task{
            do{
                let bytes=try JSONSerialization.data(withJSONObject:cipher)
                let result=try await Task.detached(priority:.userInitiated){() throws -> Data in
                    guard let input=try JSONSerialization.jsonObject(with:bytes) as? Object else{throw APIError.invalidData}
                    let (derived,records)=try VaultCrypto.unlock(input,pass:entered)
                    return try JSONSerialization.data(withJSONObject:["key":derived.base64EncodedString(),"records":records])
                }.value
                guard phase == .active,unlocking,model.unlocked,model.vaultCipher?["data"] as? String==signature,let output=try JSONSerialization.jsonObject(with:result) as? Object,let b64=output["key"] as? String,let derived=Data(base64Encoded:b64),let rows=output["records"] as? [Object] else{throw APIError.invalidData}
                cipherSignature=signature;salt=cipher["salt"] as? String ?? "";key=derived;entries=rows
            }catch{self.error="Unable to unlock the vault. Check your passphrase."}
            unlocking=false
        }
    }
    func lock(){pass="";key=nil;entries=[];revealed=[];editor=nil;cipherSignature="";salt="";unlocking=false}
    func save(_ value:VaultRequest,delete:Bool)async->Bool{
        guard let key else{return false};let oldSignature=cipherSignature,base=entries,saltValue=salt
        var final:[Object]=base
        var encryptedSignature=""
        let ok=await model.modify{s in
            guard (s["vaultCipher"] as? Object)?["data"] as? String==oldSignature else{throw APIError.invalidChange("Vault changed on another device. Unlock again.")}
            if let id=value.recordID,let index=final.firstIndex(where:{DataRules.id($0)==id}){if delete{final.remove(at:index)}else{for (k,v) in value.fields{final[index][k]=v}}}
            else if value.recordID==nil && !delete{var row=value.fields;row["id"]=try DataRules.next(&s);final.append(row)}else{throw APIError.invalidData}
            let sealed=try VaultCrypto.seal(final,key:key,salt:saltValue)
            encryptedSignature=sealed["data"] as? String ?? ""
            s["vaultCipher"]=sealed;s["vaultItems"]=[Object]()
        }
        if ok && self.key != nil{cipherSignature=encryptedSignature;entries=final;revealed=[]}
        if !ok{error=model.notice}
        return ok
    }
}
struct VaultRequest:Identifiable{
    let id=UUID();var recordID:Int?=nil;var name="",user="",url="",category="",secret="",kind="login"
    var fields:Object{["name":name,"user":user,"url":url,"category":category,"secret":secret,"kind":kind.isEmpty ? "login":kind]}
}
struct VaultEditor:View{
    @EnvironmentObject var model:Workspace;@Environment(\.dismiss) var dismiss;@Environment(\.scenePhase) var phase
    @State var request:VaultRequest
    let save:(VaultRequest,Bool)async->Bool
    @State private var confirm=false
    @State private var error=""
    var body:some View{NavigationStack{Form{TextField("Name",text:$request.name);Picker("Kind",selection:$request.kind){Text("Login").tag("login");Text("Secret").tag("secret")};TextField("Username",text:$request.user).textInputAutocapitalization(.never);TextField("Website",text:$request.url).keyboardType(.URL);SecureField("Secret",text:$request.secret);Picker("Category",selection:$request.category){ForEach(model.strings("vcats",fallback:["Personal","Work","SKYNET","Finance","Other"]),id:\.self){Text($0)}};if request.recordID != nil{Button("Delete",role:.destructive){confirm=true}};if !error.isEmpty{Text(error).foregroundStyle(.orange)}}.navigationTitle("Vault entry").toolbar{ToolbarItem(placement:.cancellationAction){Button("Cancel"){dismiss()}};ToolbarItem(placement:.confirmationAction){Button("Save"){Task{if await save(request,false){dismiss()}else{error=model.notice}}}.disabled(request.name.isEmpty || request.secret.isEmpty || !model.canWrite)}}.confirmationDialog("Delete this encrypted entry?",isPresented:$confirm){Button("Delete",role:.destructive){Task{if await save(request,true){dismiss()}else{error=model.notice}}}}.onAppear{if request.category.isEmpty{request.category=model.strings("vcats",fallback:["Other"]).first ?? "Other"};if request.kind.isEmpty{request.kind="login"}}.onChange(of:phase){_,p in if p != .active{request.secret="";dismiss()}}}}
}
struct SettingsPage:View{
    @EnvironmentObject var model:Workspace
    @AppStorage("skynet-ios-light") private var light=false
    @State private var name=""
    @State private var start="Overview"
    @State private var order:[String]=[]
    @State private var hidden:Set<String>=[]
    @State private var xp="Yes"
    @State private var firstWeek="Monday"
    @State private var refresh="30"
    @State private var error=""
    var body:some View{
        VStack(alignment:.leading,spacing:12){
            Text("Appearance").font(.headline);Toggle("Light mode",isOn:$light)
        }.skyCard()
        VStack(alignment:.leading,spacing:12){
            Text("Workspace preferences").font(.headline);TextField("Profile name",text:$name).textFieldStyle(.roundedBorder)
            Picker("Start page",selection:$start){ForEach(Workspace.pages,id:\.self){Text($0)}}
            Picker("Calendar week",selection:$firstWeek){ForEach(["Monday","Sunday"],id:\.self){Text($0)}}
            Picker("Show XP",selection:$xp){ForEach(["Yes","No"],id:\.self){Text($0)}}
            Picker("Server refresh (seconds)",selection:$refresh){ForEach(["15","30","60"],id:\.self){Text($0)}}
            Text("Visible pages & order").font(.headline)
            ForEach(Array(order.enumerated()),id:\.offset){i,page in HStack{Toggle(page,isOn:Binding(get:{!hidden.contains(page)},set:{if $0{hidden.remove(page)}else if page != "Overview" && page != "Settings"{hidden.insert(page)}}));Button{if i>0{order.swapAt(i,i-1)}}label:{Image(systemName:"chevron.up")}.disabled(i==0);Button{if i+1<order.count{order.swapAt(i,i+1)}}label:{Image(systemName:"chevron.down")}.disabled(i+1>=order.count)}}
            Button("Save to SKYNET"){Task{let ok=await model.modify{s in guard !name.trimmingCharacters(in:.whitespaces).isEmpty else{throw APIError.invalidChange("Enter a profile name.")};s["profileName"]=name;s["sidebarOrder"]=order;s["hiddenTabs"]=Array(hidden);s["calendarStart"]=firstWeek;var prefs=s["prefs"] as? Object ?? [:];prefs["startPage"]=start;prefs["showXP"]=xp;prefs["serverRefresh"]=refresh;s["prefs"]=prefs};error=ok ? "Saved to SKYNET":model.notice}}.buttonStyle(.borderedProminent).disabled(!model.canWrite)
            if !error.isEmpty{Text(error).font(.caption)}
        }.skyCard()
        VStack(alignment:.leading,spacing:12){
            Text("Connection settings").font(.headline)
            Text("Server address").font(.caption).foregroundStyle(Theme.muted)
            Text(model.address).font(.footnote).textSelection(.enabled)
            Button("Lock to change server address"){Task{await model.lock()}}.disabled(model.busy)
            Divider()
            VPNSetupInstructions()
        }.skyCard()
        Text("SKYNET Life native 0.2.1 · Workspace data stays on your server.").font(.caption).foregroundStyle(Theme.muted)
        Color.clear.frame(height:1).onAppear{name=model.profile;order=(model.state["sidebarOrder"] as? [String] ?? Workspace.pages).filter{Workspace.pages.contains($0)};for page in Workspace.pages where !order.contains(page){order.append(page)};hidden=Set(model.state["hiddenTabs"] as? [String] ?? []);start=model.preference("startPage","Overview");firstWeek=model.state["calendarStart"] as? String ?? "Monday";xp=model.preference("showXP","Yes");refresh=model.preference("serverRefresh","30")}
    }
}
