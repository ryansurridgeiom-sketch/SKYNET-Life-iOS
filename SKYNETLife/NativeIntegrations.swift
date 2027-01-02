import SwiftUI
import Foundation
import LocalAuthentication
import CoreSpotlight
import UniformTypeIdentifiers
import UserNotifications
import UIKit
import Contacts
import CryptoKit

struct NativeRecord: Codable, Identifiable {
    let id: String
    let kind: String
    let title: String
    var category: String?
    var detail: String?
    var done: Bool?
    var date: String?
    var yearly: Bool?
    var frequency: String?
    var time: String?
    var days: [String]?
    var checks: [String]?
    var etag:String?
    var key: String { kind + ":" + id }
}
struct NativeSummary: Codable {
    let records: [NativeRecord]
    let savedAt: Int
}
struct NativeCapture: Codable, Identifiable {
    let op: String
    let kind: String
    let title: String
    let body: String
    var record:String?
    var etag:String?
    var done:Bool?
    var id: String { op }
    init(kind: String, title: String, body: String, record:String?=nil,etag:String?=nil,done:Bool?=nil) {
        op = UUID().uuidString.replacingOccurrences(of: "-", with: "").lowercased()
        self.kind=kind; self.title=title; self.body=body;self.record=record;self.etag=etag;self.done=done
    }
    var payload: [String:Any] {
        var out:[String:Any]=["op":op,"kind":kind,"title":title,"body":body]
        if kind=="edit",let record,let etag {out["record"]=record;out["etag"]=etag;out["done"]=done.map{$0 as Any} ?? NSNull()}
        return out
    }
}
struct NativeCache: Codable {
    let server: String
    var summary: NativeSummary?
    var queue: [NativeCapture] = []
}

@MainActor
final class NativeIntegrations: ObservableObject {
    static let domain = "net.skynetlife.private-records"
    static let reminderPrefix = "skynet.local."
    @Published var offline = false
    @Published var settings = false
    @Published var settingsSection = "settings"
    static let reminderGroups = [("tasks","Tasks",9),("calendar","Calendar",8),("habits-morning","Morning habits",9),("habits-afternoon","Afternoon habits",13),("habits-evening","Evening habits",19),("habits-night","Night habits",21)]
    @Published var reminderDisabled = Set(UserDefaults.standard.stringArray(forKey:"sky-reminder-disabled") ?? [])
    @Published var reminderTimes = UserDefaults.standard.dictionary(forKey:"sky-reminder-times") as? [String:Int] ?? [:]
    @Published var badgeEnabled = UserDefaults.standard.object(forKey:"sky-reminder-badge") as? Bool ?? true
    @Published var contactsEnabled = false
    @Published var contactStatus = "Not enabled."
    private var contactDigest:Data?
    private var contactRunning=false
    private var contactServer=""
    func loadContactPreferences(_ model:Workspace) {
        if contactServer != model.address {contactServer=model.address;contactDigest=nil;contactsEnabled=UserDefaults.standard.bool(forKey:"sky-contacts-enabled:"+model.address)}
    }
    func setContacts(_ enabled:Bool,model:Workspace) async {
        loadContactPreferences(model)
        if enabled {
            do {
                let store=CNContactStore()
                guard try await store.requestAccess(for:.contacts),CNContactStore.authorizationStatus(for:.contacts) == .authorized else {
                    contactStatus="Full Contacts access is required to detect missing contacts safely. Check iPhone Settings.";return
                }
            } catch {contactStatus=error.localizedDescription;return}
        }
        contactsEnabled=enabled;UserDefaults.standard.set(enabled,forKey:"sky-contacts-enabled:"+model.address)
        contactDigest=nil
        if enabled {await syncContacts(model)} else {contactStatus="Disabled. Existing SKYNET contacts retained."}
    }
    nonisolated private static func contactSnapshotData() throws -> Data {
        let keys:[CNKeyDescriptor]=[CNContactIdentifierKey,CNContactGivenNameKey,CNContactFamilyNameKey,CNContactOrganizationNameKey,CNContactPhoneNumbersKey,CNContactEmailAddressesKey,CNContactPostalAddressesKey,CNContactBirthdayKey].map{$0 as NSString as CNKeyDescriptor}
        let query=CNContactFetchRequest(keysToFetch:keys)
        var records:[[String:Any]]=[]
        try CNContactStore().enumerateContacts(with:query) {contact,_ in
            let name=[contact.givenName,contact.familyName].filter{!$0.isEmpty}.joined(separator:" ")
            let title=name.isEmpty ? contact.organizationName : name
            guard !title.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty else{return}
            let key=SHA256.hash(data:Data(contact.identifier.utf8)).map{String(format:"%02x",Int($0))}.joined()
            var birthday=""
            if let b=contact.birthday,let y=b.year,let m=b.month,let d=b.day,(1...9999).contains(y) {birthday=String(format:"%04d-%02d-%02d",y,m,d)}
            let fields=["name":String(title.prefix(300)),"email":String((contact.emailAddresses.first.map{String($0.value)} ?? "").prefix(320)),"phone":String((contact.phoneNumbers.first?.value.stringValue ?? "").prefix(100)),"company":String(contact.organizationName.prefix(300)),"address":String((contact.postalAddresses.first.map{CNPostalAddressFormatter.string(from:$0.value,style:.mailingAddress)} ?? "").prefix(2000)),"notes":"","birthday":birthday]
            records.append(["key":key,"fields":fields])
        }
        guard records.count<=2000 else {throw APIError.invalidChange("More than 2,000 contacts; sync paused. No deletions inferred.")}
        records.sort{($0["key"] as? String ?? "")<($1["key"] as? String ?? "")}
        return try JSONSerialization.data(withJSONObject:records,options:[.sortedKeys])
    }
    func syncContacts(_ model:Workspace,force:Bool=false) async {
        loadContactPreferences(model)
        guard contactsEnabled,model.unlocked,!model.backgroundLocked,!contactRunning else{return}
        guard CNContactStore.authorizationStatus(for:.contacts) == .authorized else {contactStatus="Contacts access is not full. Sync paused; no deletion inferred.";return}
        contactRunning=true;defer{contactRunning=false}
        let server=model.address,generation=revision
        do {
            let serialized = try await Task.detached(priority:.utility) {
                try Self.contactSnapshotData()
            }.value
            guard !Task.isCancelled,model.unlocked,model.address==server,generation==revision,contactsEnabled else{return}
            guard let records=try JSONSerialization.jsonObject(with:serialized) as? [[String:Any]] else {throw APIError.invalidData}
            let digest=Data(SHA256.hash(data:serialized))
            guard force || digest != contactDigest else{return}
            guard CNContactStore.authorizationStatus(for:.contacts) == .authorized,model.unlocked,!model.backgroundLocked,model.address==server,contactsEnabled else{return}
            let deviceKey="sky-contact-device:"+server
            let device=UserDefaults.standard.string(forKey:deviceKey) ?? UUID().uuidString.replacingOccurrences(of:"-",with:"").lowercased()
            UserDefaults.standard.set(device,forKey:deviceKey)
            let result=try await model.request("/api/native/contacts",payload:["device":device,"contacts":records])
            guard !Task.isCancelled,generation==revision,model.unlocked,model.address==server,!model.backgroundLocked,contactsEnabled else{return}
            contactDigest=digest
            contactStatus="\(result["created"] as? Int ?? 0) new · \(result["updated"] as? Int ?? 0) updated · \(result["missing"] as? Int ?? 0) previously linked no longer present (kept on SKYNET) · \(result["conflicts"] as? Int ?? 0) duplicates or conflicts left unchanged."
        } catch {if !Task.isCancelled,generation==revision {contactStatus="Contact sync paused: "+error.localizedDescription}}
    }
    func setReminderGroup(_ key:String,_ enabled:Bool) {
        if enabled{reminderDisabled.remove(key)}else{reminderDisabled.insert(key)}
        UserDefaults.standard.set(Array(reminderDisabled),forKey:"sky-reminder-disabled");lastSchedule=nil;reminderRevision+=1;refreshReminderPreferences()
    }
    func reminderDate(_ key:String,_ hour:Int)->Date {
        let n=reminderTimes[key] ?? hour*60
        return Calendar.current.date(bySettingHour:n/60,minute:n%60,second:0,of:Date()) ?? Date()
    }
    func setReminderTime(_ key:String,_ date:Date) {
        let c=Calendar.current.dateComponents([.hour,.minute],from:date)
        reminderTimes[key]=(c.hour ?? 9)*60+(c.minute ?? 0)
        UserDefaults.standard.set(reminderTimes,forKey:"sky-reminder-times");lastSchedule=nil;reminderRevision+=1;refreshReminderPreferences()
    }
    func setBadge(_ enabled:Bool) {
        badgeEnabled=enabled;UserDefaults.standard.set(enabled,forKey:"sky-reminder-badge");lastSchedule=nil;reminderRevision+=1;refreshReminderPreferences()
        if !enabled {Task{try? await center.setBadgeCount(0)}}
    }
    @Published var cache: NativeCache?
    @Published var message = ""
    @Published var pendingRecord: String?
    @Published var offlineEnabled = UserDefaults.standard.bool(forKey:"sky-native-offline")
    @Published private(set) var offlineStatus = "Not prepared yet."
    // Respect an explicit OFF setting. Existing installations which never
    // chose a preference receive the requested offline feature on online login.
    func prepareOfflinePreference(faceIDEnabled:Bool) {
        guard faceIDEnabled else { return }
        if UserDefaults.standard.object(forKey:"sky-native-offline") == nil {
            offlineEnabled = true
            UserDefaults.standard.set(true,forKey:"sky-native-offline")
        }
        if offlineEnabled {offlineStatus="Preparing protected offline copy…"}
        else {offlineStatus="Offline mode is turned off."}
    }
    @Published var spotlightEnabled = UserDefaults.standard.bool(forKey:"sky-native-spotlight")
    @Published var remindersEnabled = UserDefaults.standard.bool(forKey:"sky-native-reminders")
    private let center = UNUserNotificationCenter.current()
    private var file: URL {
        FileManager.default.urls(for:.applicationSupportDirectory,in:.userDomainMask)[0].appendingPathComponent("SKYNETNative").appendingPathComponent("workspace.json")
    }
    private var refreshing = false
    private var revision = 0
    private var lastIndex:Data?
    private var lastSchedule:Data?
    private var lastReminderRecords:[NativeRecord]?
    private var lastReminderDay:String?
    private var reminderRevision=0

    private func refreshReminderPreferences() {
        guard remindersEnabled else{return}
        if let records=lastReminderRecords {Task{await schedule(records)}}
        else {
            let disabled=reminderDisabled
            Task {
                let requests=await center.pendingNotificationRequests()
                center.removePendingNotificationRequests(withIdentifiers:requests.filter{r in r.identifier.hasPrefix(Self.reminderPrefix) && disabled.contains(where:{r.identifier.hasSuffix("."+$0)})}.map(\.identifier))
            }
        }
    }
    func load(server: String) -> NativeCache? {
        guard let d=try? Data(contentsOf:file),d.count<16*1024*1024,
              let c=try? JSONDecoder().decode(NativeCache.self,from:d),c.server==server else{return nil}
        return c
    }
    private func save(_ c: NativeCache) throws {
        let fm=FileManager.default
        var folder=file.deletingLastPathComponent()
        try fm.createDirectory(at:folder,withIntermediateDirectories:true,attributes:[.protectionKey:FileProtectionType.complete])
        var vals=URLResourceValues(); vals.isExcludedFromBackup=true; try folder.setResourceValues(vals)
        let data=try JSONEncoder().encode(c)
        guard data.count<16*1024*1024 else { throw NSError(domain:"SKYNET",code:1,userInfo:[NSLocalizedDescriptionKey:"Offline cache is too large."]) }
        try data.write(to:file,options:[.atomic,.completeFileProtection])
    }
    func clearMemory() { contactDigest=nil;revision += 1;lastIndex=nil;lastSchedule=nil;lastReminderRecords=nil; offline=false;cache=nil;settings=false;pendingRecord=nil }
    func clearDevice() {
        clearMemory()
        try? FileManager.default.removeItem(at:file)
        offlineEnabled=false;spotlightEnabled=false;remindersEnabled=false
        for key in ["sky-native-offline","sky-native-spotlight","sky-native-reminders"] { UserDefaults.standard.removeObject(forKey:key) }
        CSSearchableIndex.default().deleteSearchableItems(withDomainIdentifiers:[Self.domain],completionHandler:nil)
        clearReminders()
    }
    @discardableResult
    func offlineUnlock(server: String) -> Bool {
        guard offlineEnabled else { message="Offline mode is turned off. Sign in online and enable it in Settings → iPhone sync & offline.";return false }
        guard let c=load(server:server),let summary=c.summary else {message="No protected offline copy has been saved yet. Sign in online and wait for Offline workspace to show Ready.";return false}
        let age=Date().timeIntervalSince1970-Double(summary.savedAt)
        guard age < 7*86400,age >= -600 else {message="The offline copy is expired or has an invalid date. Sign in online to refresh it.";return false}
        cache=c;offline=true;message="";return true
    }
    @discardableResult
    func capture(kind:String,title:String,body:String) -> Bool {
        guard offline, var c=cache, c.queue.count<100 else{message="Offline queue unavailable or full.";return false}
        let t=title.trimmingCharacters(in:.whitespacesAndNewlines)
        guard !t.isEmpty,t.count<=300,body.count<=10000,["task","note"].contains(kind) else { message="Enter a title and valid text.";return false }
        c.queue.append(NativeCapture(kind:kind,title:t,body:body))
        do {try save(c);cache=c;message="Queued for next online sign-in.";return true} catch {message=error.localizedDescription;return false}
    }
    func edit(_ record:NativeRecord,title:String,body:String,done:Bool?) -> Bool {
        guard offline,var c=cache,let etag=record.etag,c.queue.count<100 else{return false}
        let t=title.trimmingCharacters(in:.whitespacesAndNewlines)
        guard !t.isEmpty,t.count<=(record.kind=="shopping" ? 160:300),body.count<=10000 else{message="Enter a valid title and text.";return false}
        c.queue.removeAll{$0.record==record.key}
        c.queue.append(NativeCapture(kind:"edit",title:t,body:body,record:record.key,etag:etag,done:done))
        do {try save(c);cache=c;message="Edit queued; server changes will not be overwritten.";return true}
        catch {message=error.localizedDescription;return false}
    }
    func removeCapture(_ id:String) {
        guard var c=cache else{return}
        c.queue.removeAll{$0.id==id}
        do {try save(c);cache=c;message=""} catch {message=error.localizedDescription}
    }
    func setOffline(_ enabled:Bool,server:String) {
        if !enabled, let c=load(server:server), !c.queue.isEmpty { message="Sync or remove queued changes before disabling offline mode.";return }
        offlineEnabled=enabled;UserDefaults.standard.set(enabled,forKey:"sky-native-offline")
        if !enabled {try? FileManager.default.removeItem(at:file);cache=nil;offlineStatus="Offline mode is turned off."}
        else {offlineStatus="Preparing protected offline copy…"}
    }
    func setSpotlight(_ enabled:Bool) {
        lastIndex=nil;spotlightEnabled=enabled;UserDefaults.standard.set(enabled,forKey:"sky-native-spotlight")
        if !enabled {CSSearchableIndex.default().deleteSearchableItems(withDomainIdentifiers:[Self.domain],completionHandler:nil)}
    }
    func setReminders(_ enabled:Bool) async {
        if enabled {
            do {guard try await center.requestAuthorization(options:[.alert,.sound,.badge]) else {message="Notification permission denied. Enable it in iPhone Settings.";return}}
            catch {message=error.localizedDescription;return}
        }
        lastSchedule=nil;reminderRevision+=1;remindersEnabled=enabled;UserDefaults.standard.set(enabled,forKey:"sky-native-reminders")
        if !enabled {clearReminders()}
    }
    private func clearReminders() {
        center.getPendingNotificationRequests { requests in
            let ids=requests.filter{$0.identifier.hasPrefix(Self.reminderPrefix)}.map(\.identifier)
            self.center.removePendingNotificationRequests(withIdentifiers:ids)
        }
        center.getDeliveredNotifications { list in
            self.center.removeDeliveredNotifications(withIdentifiers:list.filter{$0.request.identifier.hasPrefix(Self.reminderPrefix)}.map{$0.request.identifier})
        }
        Task { try? await center.setBadgeCount(0) }
    }
    // Run before the web editor opens. Replaying a receipt is safe after an interrupted network response.
    func syncQueue(_ model:Workspace) async {
        guard offlineEnabled, var c=load(server:model.address), !c.queue.isEmpty else{return}
        for entry in c.queue {
            do {
                _ = try await model.request("/api/native/capture",payload:entry.payload)
                c.queue.removeAll{$0.op==entry.op}
                try save(c)
            } catch {message="Queued changes retained: "+error.localizedDescription;continue}
        }
        cache=c
    }
    func refresh(_ model:Workspace) async {
        guard model.unlocked,!refreshing,offlineEnabled||spotlightEnabled||remindersEnabled else{return}
        refreshing=true;defer{refreshing=false}
        let generation=revision, server=model.address
        do {
            let doc=try await model.request("/api/native/summary")
            let data=try JSONSerialization.data(withJSONObject:doc)
            let summary=try JSONDecoder().decode(NativeSummary.self,from:data)
            guard !Task.isCancelled,generation==revision,model.unlocked,model.address==server else{return}
            if offlineEnabled && model.faceIDEnabled {
                let previous=load(server:server)
                if previous == nil && FileManager.default.fileExists(atPath:file.path) {
                    throw NSError(domain:"SKYNET",code:2,userInfo:[NSLocalizedDescriptionKey:"Existing offline copy cannot be read. It has been retained; reconnect and try again."])
                }
                var c=previous ?? NativeCache(server:server,summary:nil)
                c.summary=summary;try save(c);cache=c
                offlineStatus="Ready · \(summary.records.count) records · last saved "+Date(timeIntervalSince1970:Double(summary.savedAt)).formatted(date:.abbreviated,time:.shortened)
                if message.hasPrefix("Native sync unavailable:") {message=""}
            }
            let encoder=JSONEncoder();encoder.outputFormatting=[.sortedKeys]
            let recordData=try encoder.encode(summary.records)
            let dateKey=Calendar.current.dateComponents([.year,.month,.day],from:Date()).description
            if spotlightEnabled,lastIndex != recordData {lastIndex=recordData;index(summary.records)}
            if remindersEnabled {lastReminderRecords=summary.records}
            if remindersEnabled,lastSchedule != recordData || lastReminderDay != dateKey {
                lastSchedule=recordData;lastReminderDay=dateKey;await schedule(summary.records)
            }
        } catch {
            guard !Task.isCancelled,generation==revision,model.unlocked,model.address==server else{return}
            message="Native sync unavailable: "+error.localizedDescription
            if offlineEnabled {
                if let saved=load(server:server)?.summary {
                    let age=Date().timeIntervalSince1970-Double(saved.savedAt)
                    offlineStatus=(age<7*86400 && age >= -600 ? "Existing copy retained · last saved " : "Copy expired · last saved ")+Date(timeIntervalSince1970:Double(saved.savedAt)).formatted(date:.abbreviated,time:.shortened)
                } else {offlineStatus="Not ready · "+error.localizedDescription}
            }
        }
    }
    private func index(_ records:[NativeRecord]) {
        let items=records.filter{["tasks","notes","events","habits","projects","bookmark"].contains($0.kind)}.prefix(3000).map { r -> CSSearchableItem in
            let attr=CSSearchableItemAttributeSet(contentType:.text)
            attr.title=r.title;attr.contentDescription="SKYNET Life · "+r.kind
            let item=CSSearchableItem(uniqueIdentifier:"sky:"+r.key,domainIdentifier:Self.domain,attributeSet:attr)
            item.expirationDate=Date().addingTimeInterval(7*86400)
            return item
        }
        let generation=revision
        CSSearchableIndex.default().deleteSearchableItems(withDomainIdentifiers:[Self.domain]) { [weak self] error in
            guard error==nil else{return}
            Task { @MainActor in
                guard let self,self.spotlightEnabled,self.revision==generation else{return}
                CSSearchableIndex.default().indexSearchableItems(Array(items),completionHandler:nil)
            }
        }
    }
    func handleSpotlight(_ activity:NSUserActivity) {
        guard spotlightEnabled,activity.activityType==CSSearchableItemActionType,
              let key=activity.userInfo?[CSSearchableItemActivityIdentifier] as? String,
              key.range(of:"^sky:(tasks|notes|events|habits|projects|bookmark):[0-9]{1,16}$",options:.regularExpression) != nil else{return}
        pendingRecord=String(key.dropFirst(4))
    }
    private func schedule(_ records:[NativeRecord]) async {
        let generation=revision, preferences=reminderRevision
        let settings=await center.notificationSettings()
        guard generation==revision,preferences==reminderRevision,remindersEnabled,settings.authorizationStatus == .authorized || settings.authorizationStatus == .provisional else{return}
        let existing=await center.pendingNotificationRequests()
        guard generation==revision,preferences==reminderRevision,remindersEnabled else{return}
        center.removePendingNotificationRequests(withIdentifiers:existing.filter{$0.identifier.hasPrefix(Self.reminderPrefix)}.map(\.identifier))
        let cal=Calendar.current
        let f=DateFormatter();f.calendar=Calendar(identifier:.gregorian);f.locale=Locale(identifier:"en_US_POSIX");f.timeZone=cal.timeZone;f.dateFormat="yyyy-MM-dd"
        let today=cal.startOfDay(for:Date())
        var badge=0
        for day in 0..<7 {
            guard let date=cal.date(byAdding:.day,value:day,to:today) else{continue}
            let ymd=f.string(from:date)
            let week=cal.dateInterval(of:.weekOfYear,for:date).map { span -> String in
                // SKYNET weekly keys start on Monday, independent of user's locale.
                let weekday=cal.component(.weekday,from:date)
                return f.string(from:cal.date(byAdding:.day,value:-((weekday+5)%7),to:date) ?? span.start)
            } ?? ymd
            let weekdays=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"]
            let weekday=weekdays[cal.component(.weekday,from:date)-1]
            let taskCount=records.filter{$0.kind=="tasks" && $0.done != true && !($0.date ?? "").isEmpty && ($0.date ?? "")<=ymd}.count
            let eventCount=records.filter { r in
                guard r.kind=="events",let d=r.date,d.count==10 else{return false}
                return d==ymd || (r.yearly==true && d<=ymd && d.suffix(5)==ymd.suffix(5))
            }.count
            let habits=records.filter { r in
                guard r.kind=="habits",r.frequency != "Selected days" || (r.days ?? []).contains(weekday) else{return false}
                let key=r.frequency=="Weekly" ? week : r.frequency=="Monthly" ? String(ymd.prefix(7)) : ymd
                return !(r.checks ?? []).contains(key)
            }
            
            let groups=[("tasks",taskCount,9),("calendar",eventCount,8),
                        ("habits-morning",habits.filter{["Anytime","Morning"].contains($0.time ?? "Anytime")}.count,9),
                        ("habits-afternoon",habits.filter{$0.time=="Afternoon"}.count,13),
                        ("habits-evening",habits.filter{$0.time=="Evening"}.count,19),
                        ("habits-night",habits.filter{$0.time=="Night"}.count,21)]
            for (kind,count,hour) in groups where count>0 && !reminderDisabled.contains(kind) {
                if day==0 {badge+=count}
                guard generation==revision,preferences==reminderRevision,remindersEnabled else{return}
                var components=cal.dateComponents([.year,.month,.day],from:date);let minutes=reminderTimes[kind] ?? hour*60;components.hour=minutes/60;components.minute=minutes%60
                guard let fire=cal.date(from:components),fire>Date() else{continue}
                let content=UNMutableNotificationContent();content.title="SKYNET Life"
                content.body=kind=="tasks" ? "You have tasks due. Open SKYNET to review." : kind=="calendar" ? "You have calendar events today. Open SKYNET to review." : "You have habits to review."
                content.sound = .default
                let request=UNNotificationRequest(identifier:Self.reminderPrefix+ymd+"."+kind,content:content,trigger:UNCalendarNotificationTrigger(dateMatching:components,repeats:false))
                try? await center.add(request)
            }
        }
        guard generation==revision,preferences==reminderRevision,remindersEnabled else{return}
        try? await center.setBadgeCount(badgeEnabled ? min(999,badge) : 0)
    }
}

struct NativeToolsView: View {
    @EnvironmentObject var model:Workspace
    @ObservedObject var tools:NativeIntegrations
    @Environment(\.dismiss) private var dismiss
    var body: some View {
        NavigationStack {
            Form {
                if tools.settingsSection != "notifications" {
                Section("Offline workspace") {
                    Toggle("Keep a protected offline copy",isOn:Binding(get:{tools.offlineEnabled},set:{tools.setOffline($0,server:model.address);Task{await tools.refresh(model)}})).disabled(!model.faceIDEnabled)
                    Text("Enabled automatically after online Face ID sign-in unless you turn it off. Requires enrolled Face ID. Recent tasks, notes, events, habits, projects, bookmarks, contacts, food and shopping are available for seven days (up to 500 per section, 200 notes). New tasks and notes can be queued; selected existing records can also be edited with conflict checks.").font(.caption)
                    Text(tools.offlineStatus).font(.caption).foregroundStyle(Theme.muted)
                    Button("Refresh offline copy"){Task{await tools.refresh(model)}}.disabled(!tools.offlineEnabled || !model.faceIDEnabled)
                    if let c=tools.cache {
                        Text("\(c.queue.count) queued changes")
                        ForEach(c.queue){entry in HStack{Text(entry.title);Spacer();Button("Discard",role:.destructive){tools.removeCapture(entry.op)}.buttonStyle(.borderless)}}
                    }
                }
                Section("iPhone search") {
                    Toggle("Index record titles in Spotlight",isOn:Binding(get:{tools.spotlightEnabled},set:{tools.setSpotlight($0);Task{await tools.refresh(model)}}))
                    Text("Titles can appear in iPhone search outside SKYNET. Opening a result still requires SKYNET authentication. No record contents are indexed.").font(.caption)
                }
                }
                if tools.settingsSection != "sync" {
                Section("Notifications and badges") {
                    Toggle("Enable reminders",isOn:Binding(get:{tools.remindersEnabled},set:{v in Task{await tools.setReminders(v);await tools.refresh(model)}}))
                    Toggle("App icon badge",isOn:Binding(get:{tools.badgeEnabled},set:{v in tools.setBadge(v);Task{await tools.refresh(model)}})).disabled(!tools.remindersEnabled)
                    ForEach(NativeIntegrations.reminderGroups.indices,id:\.self){index in
                        let group=NativeIntegrations.reminderGroups[index]
                        Toggle(group.1,isOn:Binding(get:{!tools.reminderDisabled.contains(group.0)},set:{v in tools.setReminderGroup(group.0,v);Task{await tools.refresh(model)}}))
                            .disabled(!tools.remindersEnabled)
                        if tools.remindersEnabled && !tools.reminderDisabled.contains(group.0) {
                            DatePicker(group.1+" time",selection:Binding(get:{tools.reminderDate(group.0,group.2)},set:{v in tools.setReminderTime(group.0,v);Task{await tools.refresh(model)}}),displayedComponents:.hourAndMinute)
                        }
                    }
                    Text("Reminders are scheduled for seven days while online. Titles are kept private. Open SKYNET regularly to refresh the schedule.").font(.caption)
                }
                }
                if tools.settingsSection != "notifications" {
                Section("iPhone contacts") {
                    Toggle("Automatically import iPhone contacts",isOn:Binding(get:{tools.contactsEnabled},set:{v in Task{await tools.setContacts(v,model:model)}}))
                    Button("Check contacts now"){Task{await tools.syncContacts(model,force:true)}}.disabled(!tools.contactsEnabled)
                    Text(tools.contactStatus).font(.caption)
                    Text("One-way update from iPhone, while open and unlocked. First phone, email and postal address are imported. Existing SKYNET edits and missing contacts are retained; no phone contacts are changed.").font(.caption)
                }
                Section("Camera roll backup") {
                    Toggle("Automatic Wi-Fi backup",isOn:Binding(get:{model.photoBackupEnabled},set:{model.setPhotoBackup($0)}))
                    Button("Check camera roll now"){model.requestPhotoSync()}
                    Button("Check including iCloud originals"){model.requestPhotoSync(includeCloud:true)}
                    Text(model.photoBackupStatus).font(.caption)
                    if model.photoAccessLimited {Text("Limited Photos access; deletions cannot be inferred.").font(.caption)}
                    else {Text("\(model.missingBackedPhotos) previously backed-up assets no longer on camera roll. Server copies retained.").font(.caption)}
                    Text("Backup runs while the app is open, unlocked and on ordinary Wi-Fi. Nothing is deleted on either device.").font(.caption)
                }
                }
                Button("Refresh now"){Task{await tools.refresh(model)}}
                if !tools.message.isEmpty {Text(tools.message).foregroundStyle(.secondary)}
            }
            .navigationTitle(tools.settingsSection=="notifications" ? "Notifications" : tools.settingsSection=="sync" ? "iPhone sync & offline" : "iPhone tools")
            .onAppear{tools.loadContactPreferences(model)}
            .toolbar {ToolbarItem(placement:.confirmationAction){Button("Done"){dismiss()}}}
        }
    }
}
struct OfflineWorkspaceView: View {
    @EnvironmentObject var model:Workspace
    @ObservedObject var tools:NativeIntegrations
    @Environment(\.scenePhase) private var phase
    @State private var kind="tasks"
    @State private var query=""
    @State private var title=""
    @State private var bodyText=""
    @State private var newKind="task"
    @State private var editing:NativeRecord?
    @State private var editTitle=""
    @State private var editBody=""
    @State private var editDone=false
    var body: some View {
        NavigationStack {
            List {
                Section {
                    Text("Offline · last saved copy").font(.headline)
                    if let s=tools.cache?.summary {Text(Date(timeIntervalSince1970:Double(s.savedAt)),style:.date)}
                    Text("New tasks, notes and supported edits sync at next online sign-in. Other records are read-only.").font(.caption)
                    Button("Return to sign-in"){tools.clearMemory()}
                }
                Section("Quick capture") {
                    Picker("Type",selection:$newKind){Text("Task").tag("task");Text("Note").tag("note")}
                    TextField("Title",text:$title)
                    if newKind=="note" {TextField("Note",text:$bodyText,axis:.vertical)}
                    Button("Queue for sync"){if tools.capture(kind:newKind,title:title,body:newKind=="note" ? bodyText:""){title="";bodyText=""}}.disabled(title.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty)
                    if !tools.message.isEmpty {Text(tools.message).font(.caption)}
                }
                Section("Queued changes") {
                    ForEach(tools.cache?.queue ?? []) {c in
                        HStack {VStack(alignment:.leading){Text(c.title);Text(c.kind=="edit" ? "Edit · not yet confirmed" : "New "+c.kind).font(.caption)};Spacer();Button("Remove",role:.destructive){tools.removeCapture(c.op)}.buttonStyle(.borderless)}
                    }
                }
                Section("Recent records") {
                    Picker("Section",selection:$kind){ForEach(["tasks","notes","events","habits","projects","bookmark","foods","shopping","contacts"],id:\.self){Text($0.capitalized).tag($0)}}
                    TextField("Search",text:$query)
                    ForEach((tools.cache?.summary?.records ?? []).filter{$0.kind==kind && (query.isEmpty || $0.title.localizedCaseInsensitiveContains(query))},id:\.key) {r in
                        DisclosureGroup {if let detail=r.detail,!detail.isEmpty {Text(detail).textSelection(.enabled)};if let d=r.date,!d.isEmpty {Text(d)};if let c=r.category {Text(c)};if let done=r.done {Text(done ? "Completed":"Open")}
                            if r.etag != nil {Button("Edit offline"){
                                let queued=tools.cache?.queue.last{$0.record==r.key}
                                editTitle=queued?.title ?? r.title;editBody=queued?.body ?? r.detail ?? "";editDone=queued?.done ?? r.done ?? false;editing=r
                            }}
                        } label:{Text(r.title)}
                    }
                }
            }.navigationTitle("SKYNET Offline")
            .sheet(item:$editing){r in
                NavigationStack {
                    Form {
                        TextField("Name",text:$editTitle)
                        if r.kind=="notes"{TextField("Note",text:$editBody,axis:.vertical)}
                        if r.kind=="tasks" || r.kind=="shopping"{Toggle("Completed",isOn:$editDone)}
                        Button("Queue edit"){if tools.edit(r,title:editTitle,body:r.kind=="notes" ? editBody:"",done:r.kind=="tasks" || r.kind=="shopping" ? editDone:nil){editing=nil}}
                        Text(tools.message).font(.caption)
                    }.navigationTitle("Edit offline").toolbar{ToolbarItem(placement:.cancellationAction){Button("Cancel"){editing=nil}}}
                }
            }
        }.overlay {if phase != .active {Theme.bg.ignoresSafeArea()}}
    }
}
