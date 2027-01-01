import SwiftUI
import Foundation
import LocalAuthentication
import CoreSpotlight
import UniformTypeIdentifiers
import UserNotifications
import UIKit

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
    var id: String { op }
    init(kind: String, title: String, body: String) {
        op = UUID().uuidString.replacingOccurrences(of: "-", with: "").lowercased()
        self.kind=kind; self.title=title; self.body=body
    }
    var payload: [String:Any] { ["op":op,"kind":kind,"title":title,"body":body] }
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
    @Published var cache: NativeCache?
    @Published var message = ""
    @Published var pendingRecord: String?
    @Published var offlineEnabled = UserDefaults.standard.bool(forKey:"sky-native-offline")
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
    private var lastReminderDay:String?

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
    func clearMemory() { revision += 1;lastIndex=nil;lastSchedule=nil; offline=false;cache=nil;settings=false;pendingRecord=nil }
    func clearDevice() {
        clearMemory()
        try? FileManager.default.removeItem(at:file)
        offlineEnabled=false;spotlightEnabled=false;remindersEnabled=false
        for key in ["sky-native-offline","sky-native-spotlight","sky-native-reminders"] { UserDefaults.standard.removeObject(forKey:key) }
        CSSearchableIndex.default().deleteSearchableItems(withDomainIdentifiers:[Self.domain],completionHandler:nil)
        clearReminders()
    }
    func offlineUnlock(server: String) {
        guard offlineEnabled,let c=load(server:server),let summary=c.summary,
              Date().timeIntervalSince1970-Double(summary.savedAt)<7*86400,
              Date().timeIntervalSince1970>=Double(summary.savedAt)-600 else { message="No recent offline copy. Sign in online first.";return }
        cache=c;offline=true;message=""
    }
    @discardableResult
    func capture(kind:String,title:String,body:String) -> Bool {
        guard offline, var c=cache, c.queue.count<100 else{message="Offline queue unavailable or full.";return false}
        let t=title.trimmingCharacters(in:.whitespacesAndNewlines)
        guard !t.isEmpty,t.count<=300,body.count<=10000,["task","note"].contains(kind) else { message="Enter a title and valid text.";return false }
        c.queue.append(NativeCapture(kind:kind,title:t,body:body))
        do {try save(c);cache=c;message="Queued for next online sign-in.";return true} catch {message=error.localizedDescription;return false}
    }
    func removeCapture(_ id:String) {
        guard var c=cache else{return}
        c.queue.removeAll{$0.id==id}
        do {try save(c);cache=c;message=""} catch {message=error.localizedDescription}
    }
    func setOffline(_ enabled:Bool,server:String) {
        if !enabled, let c=load(server:server), !c.queue.isEmpty { message="Sync or remove queued changes before disabling offline mode.";return }
        offlineEnabled=enabled;UserDefaults.standard.set(enabled,forKey:"sky-native-offline")
        if !enabled {try? FileManager.default.removeItem(at:file);cache=nil}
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
        lastSchedule=nil;remindersEnabled=enabled;UserDefaults.standard.set(enabled,forKey:"sky-native-reminders")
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
            } catch {message="Queued changes retained: "+error.localizedDescription;break}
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
            guard generation==revision,model.unlocked,model.address==server else{return}
            if offlineEnabled {
                var c=load(server:server) ?? NativeCache(server:server,summary:nil)
                c.summary=summary;try save(c);cache=c
            }
            let encoder=JSONEncoder();encoder.outputFormatting=[.sortedKeys]
            let recordData=try encoder.encode(summary.records)
            let dateKey=Calendar.current.dateComponents([.year,.month,.day],from:Date()).description
            if spotlightEnabled,lastIndex != recordData {lastIndex=recordData;index(summary.records)}
            if remindersEnabled,lastSchedule != recordData || lastReminderDay != dateKey {
                lastSchedule=recordData;lastReminderDay=dateKey;await schedule(summary.records)
            }
        } catch {message="Native sync unavailable: "+error.localizedDescription}
    }
    private func index(_ records:[NativeRecord]) {
        let items=records.prefix(3000).map { r -> CSSearchableItem in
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
        let generation=revision
        let settings=await center.notificationSettings()
        guard generation==revision,remindersEnabled,settings.authorizationStatus == .authorized || settings.authorizationStatus == .provisional else{return}
        let existing=await center.pendingNotificationRequests()
        guard generation==revision,remindersEnabled else{return}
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
            if day==0 {badge=taskCount+eventCount+habits.count}
            let groups=[("tasks",taskCount,9),("calendar",eventCount,8),
                        ("habits-morning",habits.filter{["Anytime","Morning"].contains($0.time ?? "Anytime")}.count,9),
                        ("habits-afternoon",habits.filter{$0.time=="Afternoon"}.count,13),
                        ("habits-evening",habits.filter{$0.time=="Evening"}.count,19),
                        ("habits-night",habits.filter{$0.time=="Night"}.count,21)]
            for (kind,count,hour) in groups where count>0 {
                guard generation==revision,remindersEnabled else{return}
                var components=cal.dateComponents([.year,.month,.day],from:date);components.hour=hour;components.minute=0
                guard let fire=cal.date(from:components),fire>Date() else{continue}
                let content=UNMutableNotificationContent();content.title="SKYNET Life"
                content.body=kind=="tasks" ? "You have tasks due. Open SKYNET to review." : kind=="calendar" ? "You have calendar events today. Open SKYNET to review." : "You have habits to review."
                content.sound = .default
                let request=UNNotificationRequest(identifier:Self.reminderPrefix+ymd+"."+kind,content:content,trigger:UNCalendarNotificationTrigger(dateMatching:components,repeats:false))
                try? await center.add(request)
            }
        }
        guard generation==revision,remindersEnabled else{return}
        try? await center.setBadgeCount(min(999,badge))
    }
}

struct NativeToolsView: View {
    @EnvironmentObject var model:Workspace
    @ObservedObject var tools:NativeIntegrations
    @Environment(\.dismiss) private var dismiss
    var body: some View {
        NavigationStack {
            Form {
                Section("Offline workspace") {
                    Toggle("Keep a protected offline copy",isOn:Binding(get:{tools.offlineEnabled},set:{tools.setOffline($0,server:model.address);Task{await tools.refresh(model)}})).disabled(!model.faceIDEnabled)
                    Text("Requires enrolled Face ID. Recent tasks, notes, events, habits, projects and bookmarks are available for seven days (up to 500 per section, 200 notes). New tasks and notes can be queued; editing existing records requires a connection.").font(.caption)
                    if let c=tools.cache {Text("\(c.queue.count) queued changes")}
                }
                Section("iPhone search") {
                    Toggle("Index record titles in Spotlight",isOn:Binding(get:{tools.spotlightEnabled},set:{tools.setSpotlight($0);Task{await tools.refresh(model)}}))
                    Text("Titles can appear in iPhone search outside SKYNET. Opening a result still requires SKYNET authentication. No record contents are indexed.").font(.caption)
                }
                Section("Notifications and badges") {
                    Toggle("Local reminders and app badge",isOn:Binding(get:{tools.remindersEnabled},set:{v in Task{await tools.setReminders(v);await tools.refresh(model)}}))
                    Text("Seven days of reminders, refreshed while online. Calendar 8am, tasks 9am, habits by their time of day. Notification text does not expose record names.").font(.caption)
                }
                Button("Refresh now"){Task{await tools.refresh(model)}}
                if !tools.message.isEmpty {Text(tools.message).foregroundStyle(.secondary)}
            }
            .navigationTitle("iPhone tools")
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
    var body: some View {
        NavigationStack {
            List {
                Section {
                    Text("Offline · last saved copy").font(.headline)
                    if let s=tools.cache?.summary {Text(Date(timeIntervalSince1970:Double(s.savedAt)),style:.date)}
                    Text("Read-only records. New tasks and notes sync at your next online sign-in.").font(.caption)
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
                        HStack {Text(c.title);Spacer();Button("Remove",role:.destructive){tools.removeCapture(c.op)}.buttonStyle(.borderless)}
                    }
                }
                Section("Recent records") {
                    Picker("Section",selection:$kind){ForEach(["tasks","notes","events","habits","projects","bookmark"],id:\.self){Text($0.capitalized).tag($0)}}
                    TextField("Search",text:$query)
                    ForEach((tools.cache?.summary?.records ?? []).filter{$0.kind==kind && (query.isEmpty || $0.title.localizedCaseInsensitiveContains(query))},id:\.key) {r in
                        DisclosureGroup {if let detail=r.detail,!detail.isEmpty {Text(detail).textSelection(.enabled)};if let d=r.date,!d.isEmpty {Text(d)};if let c=r.category {Text(c)};if let done=r.done {Text(done ? "Completed":"Open")}} label:{Text(r.title)}
                    }
                }
            }.navigationTitle("SKYNET Offline")
        }.overlay {if phase != .active {Theme.bg.ignoresSafeArea()}}.onChange(of:phase){_,value in if value == .background {tools.clearMemory()}}
    }
}
