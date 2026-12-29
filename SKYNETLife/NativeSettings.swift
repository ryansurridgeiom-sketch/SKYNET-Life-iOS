import SwiftUI
import Foundation

enum SettingsSection: String, CaseIterable, Identifiable {
    case profile = "Profile", dashboard = "Overview & layouts", countdowns = "Countdowns"
    case server = "Server monitoring", tasks = "Tasks", projects = "Projects", files = "Project files"
    case notes = "Notes", calendar = "Calendar", habits = "Habit Tracker", nutrition = "Food Diary"
    case meals = "Saved meals", finances = "Finances", vault = "Password Vault"
    case appearance = "Appearance & navigation", security = "Storage & security", connection = "Connection settings"
    var id: String { rawValue }
    var icon: String {
        switch self {
        case .profile: return "person.crop.circle"
        case .dashboard: return "square.grid.2x2"
        case .countdowns: return "calendar.badge.clock"
        case .server: return "server.rack"
        case .tasks: return "checklist"
        case .projects,.files: return "folder"
        case .notes: return "note.text"
        case .calendar: return "calendar"
        case .habits: return "checkmark.circle"
        case .nutrition: return "fork.knife"
        case .meals: return "book"
        case .finances: return "creditcard"
        case .vault: return "lock.shield"
        case .appearance: return "paintpalette"
        case .security: return "shield"
        case .connection: return "gearshape"
        }
    }
    var categories: CategorySpec? {
        switch self {
        case .tasks: return .init(title:"Task categories",list:"cats",record:"tasks",fallback:["Personal","SKYNET","Training","Work"],rootDefault:"taskDefault")
        case .projects: return .init(title:"Project categories",list:"pcats",record:"projects",fallback:["Home","Work","Personal","SKYNET","Training","Photography"],pref:"projectCategory")
        case .notes: return .init(title:"Note folders",list:"ncats",record:"notes",fallback:["Personal","Server","Training","Work"],rootDefault:"noteDefault")
        case .calendar: return .init(title:"Calendar categories",list:"ecats",record:"events",fallback:["Personal","SKYNET","Training","Work"],pref:"calendarCategory")
        case .habits: return .init(title:"Habit categories",list:"hcats",record:"habits",fallback:["Health","Home","Personal"],pref:"habitCategory")
        case .nutrition: return .init(title:"Meal sections",list:"meals",record:"foods",field:"meal",fallback:["Breakfast","Dinner","Tea","Snacks"])
        case .finances: return .init(title:"Transaction categories",list:"fcats",record:"money",fallback:["Income","Utilities","Insurance","Groceries","Other","Bills","Rent"],pref:"financeCategory")
        default: return nil
        }
    }
}
struct CategorySpec {
    let title:String, list:String, record:String
    var field="cat"
    let fallback:[String]
    var rootDefault:String?=nil
    var pref:String?=nil
    func values(_ s:Object)->[String]{let values=s[list] as? [String] ?? [];return values.isEmpty ? fallback:values}
    func contains(_ row:Object,_ name:String)->Bool{
        (row[field] as? String)==name || (record=="habits" && (row["categories"] as? [String] ?? []).contains(name))
    }
    func used(_ s:Object,_ name:String)->Bool {
        let archived=DataRules.rows(s,"archivedRecords").filter{$0["kind"] as? String==record}.compactMap{$0["record"] as? Object}
        return (DataRules.rows(s,record)+archived).contains{contains($0,name)}
    }
    func validate(_ name:String,_ values:[String],except:String?=nil)throws{
        guard !name.isEmpty,name.count<=40,!["all","all categories","all folders"].contains(name.lowercased()),
              !values.contains(where:{$0 != except && $0.caseInsensitiveCompare(name) == .orderedSame})
        else{throw APIError.invalidChange("Enter a unique category name (1–40 characters).")}
    }
    func change(_ s:inout Object,old:String?,name:String)throws{
        var v=values(s);try validate(name,v,except:old)
        if let old{
            guard let i=v.firstIndex(of:old) else{throw APIError.invalidChange("Category no longer exists.")}
            v[i]=name
            func renamed(_ row:Object)->Object{var row=row;if row[field] as? String==old{row[field]=name};if record=="habits",let a=row["categories"] as? [String]{row["categories"]=a.map{$0==old ? name:$0}};return row}
            s[record]=DataRules.rows(s,record).map(renamed)
            s["archivedRecords"]=DataRules.rows(s,"archivedRecords").map{a in var a=a;if a["kind"] as? String==record,let row=a["record"] as? Object{a["record"]=renamed(row)};return a}
            references(&s,old:old,new:name)
        }else{v.append(name)}
        s[list]=v
    }
    func references(_ s:inout Object,old:String,new:String,removing:Bool=false){
        if let rootDefault,s[rootDefault] as? String==old{s[rootDefault]=new}
        if let pref{var p=s["prefs"] as? Object ?? [:];if p[pref] as? String==old{p[pref]=new;s["prefs"]=p}}
        if record=="events"{s["calendarWidgets"]=DataRules.rows(s,"calendarWidgets").map{r in var r=r;if r["cat"] as? String==old{r["cat"]=removing ? "All categories":new};return r}}
        if record=="money",let tiles=s["financeTiles"] as? [String]{s["financeTiles"]=removing ? tiles.filter{$0 != "category:"+old}:tiles.map{$0=="category:"+old ? "category:"+new:$0}}
    }
    func remove(_ s:inout Object,_ name:String)throws{
        var v=values(s)
        guard v.count>1,v.contains(name),!used(s,name) else{throw APIError.invalidChange("Keep at least one category and move any existing or archived items first.")}
        v.removeAll{$0==name};s[list]=v;references(&s,old:name,new:v[0],removing:true)

    }
}
struct WebSettingsLink: View {
    @EnvironmentObject var model: Workspace
    var title="Open website settings"
    var body: some View {
        if let url=URL(string:model.address) {
            Link(destination:url){Label(title,systemImage:"arrow.up.right.square")}
        }
    }
}
struct SettingsPage: View {
    @EnvironmentObject var model:Workspace
    var body:some View {
        VStack(spacing:0){
            ForEach(SettingsSection.allCases){section in
                NavigationLink {
                    SettingsDetail(section:section)
                } label:{
                    HStack(spacing:13){
                        Image(systemName:section.icon).font(.title3).foregroundStyle(Theme.blue).frame(width:30)
                        Text(section.rawValue).foregroundStyle(.primary).font(.subheadline.weight(.medium))
                        Spacer()
                        Image(systemName:"chevron.right").font(.caption.weight(.semibold)).foregroundStyle(Theme.muted)
                    }.padding(.vertical,14)
                }.buttonStyle(.plain)
                if section != .connection {Divider()}
            }
        }.padding(.horizontal,15).background(Theme.panel,in:RoundedRectangle(cornerRadius:15))
        Text("SKYNET Life · 0.2.3").font(.caption).foregroundStyle(Theme.muted)
    }
}
struct CategorySettings: View {
    @EnvironmentObject var model:Workspace
    let spec:CategorySpec
    @State private var edit=false
    @State private var old:String?
    @State private var name=""
    @State private var removal:String?
    var body:some View{
        let values=spec.values(model.state)
        VStack(alignment:.leading,spacing:12){
            HStack{Text(spec.title).font(.headline);Spacer();Button{old=nil;name="";edit=true}label:{Image(systemName:"plus.circle.fill")}.disabled(!model.canWrite)}
            ForEach(Array(values.enumerated()),id:\.offset){i,value in
                HStack{
                    Text(value).lineLimit(2)
                    Spacer()
                    Menu{
                        Button("Rename"){old=value;name=value;edit=true}
                        Button("Move up"){move(value,-1)}.disabled(i==0)
                        Button("Move down"){move(value,1)}.disabled(i==values.count-1)
                        Button("Remove",role:.destructive){removal=value}.disabled(values.count<=1 || spec.used(model.state,value))
                    }label:{Image(systemName:"ellipsis.circle").frame(width:44,height:36)}.disabled(!model.canWrite)
                }
                if i<values.count-1{Divider()}
            }
        }.skyCard()
        .alert(old==nil ? "Add category":"Rename category",isPresented:$edit){
            TextField("Name",text:$name)
            Button("Cancel",role:.cancel){}
            Button("Save"){let n=name.trimmingCharacters(in:.whitespacesAndNewlines),o=old;Task{_ = await model.modify{s in try spec.change(&s,old:o,name:n)}}}
        }
        .confirmationDialog("Remove category?",isPresented:Binding(get:{removal != nil},set:{if !$0{removal=nil}})){
            Button("Remove category",role:.destructive){if let value=removal{Task{_ = await model.modify{s in try spec.remove(&s,value)}}};removal=nil}
        }message:{Text("Only unused categories can be removed. Existing records are never deleted.")}
    }
    func move(_ value:String,_ by:Int){Task{_ = await model.modify{s in var a=spec.values(s);guard let i=a.firstIndex(of:value),a.indices.contains(i+by) else{return};a.swapAt(i,i+by);s[spec.list]=a}}}
}
struct SettingsDetail:View{
    @EnvironmentObject var model:Workspace
    let section:SettingsSection
    @AppStorage("skynet-ios-light") private var light=false
    @State private var draft:[String:String]=[:]
    @State private var order:[String]=[]
    @State private var hidden:Set<String>=[]
    @State private var editor:EditorRequest?
    @State private var deleteCountdown:Record?
    @State private var resetConfirm=false
    @State private var resetText=""
    @State private var mealEditor:MealSettingsRequest?
    @State private var mealDelete:Record?
    @State private var layoutID:String?
    @State private var layoutName=""
    @State private var renameLayout=false
    var body:some View{
        ScrollView{
            VStack(alignment:.leading,spacing:12){
                if !model.notice.isEmpty{Text(model.notice).font(.footnote).foregroundStyle(Theme.muted)}
                if section == .finances && model.financePrivate {
                    Text("Finance settings are hidden while privacy mode is enabled.").skyCard()
                    NavigationLink("Open Finances"){ScrollView{VStack{FinancePage()}.padding(14)}.navigationTitle("Finances")}
                }else{
                    if let spec=section.categories{CategorySettings(spec:spec)}
                    controls
                }
            }.padding(14)
        }.background(Theme.bg).navigationTitle(section.rawValue).navigationBarTitleDisplayMode(.inline)
        .onAppear{load()}
        .sheet(item:$editor){RecordEditor(request:$0)}
        .sheet(item:$mealEditor){MealSettingsEditor(request:$0)}
        .confirmationDialog("Delete saved meal?",isPresented:Binding(get:{mealDelete != nil},set:{if !$0{mealDelete=nil}})){Button("Delete saved meal",role:.destructive){if let r=mealDelete{Task{_ = await model.modify{s in try DataRules.remove(&s,key:"savedMeals",id:r.id)}}};mealDelete=nil}}
        .confirmationDialog("Delete countdown?",isPresented:Binding(get:{deleteCountdown != nil},set:{if !$0{deleteCountdown=nil}})){
            Button("Delete",role:.destructive){if let r=deleteCountdown{Task{_ = await model.modify{s in try removeCountdown(&s,r.id)}}};deleteCountdown=nil}
        }
        .alert("Rename website layout",isPresented:$renameLayout){
            TextField("Layout name",text:$layoutName)
            Button("Cancel",role:.cancel){}
            Button("Save"){let n=layoutName.trimmingCharacters(in:.whitespacesAndNewlines);if let id=layoutID{Task{_ = await model.modify{s in var layouts=DataRules.rows(s,"layouts");guard !n.isEmpty,n.count<=40,let i=layouts.firstIndex(where:{$0["id"] as? String==id}) else{throw APIError.invalidChange("Enter a valid layout name.")};layouts[i]["name"]=n;s["layouts"]=layouts}}}}
        }
        .alert("Reset adventure progress",isPresented:$resetConfirm){
            TextField("Type RESET to confirm",text:$resetText)
            Button("Cancel",role:.cancel){}
            Button("Reset",role:.destructive){if resetText=="RESET"{resetAdventure()}else{model.notice="Reset cancelled: confirmation did not match."}}
        }message:{Text("XP, earned gear, boss victories and equipment will reset. Habits and checkmarks will remain.")}
    }
    @ViewBuilder var controls:some View{
        switch section{
        case .profile:
            card("Profile"){TextField("Display name",text:binding("profileName",model.profile)).textFieldStyle(.roundedBorder);picker("Page after login","startPage",model.visiblePages,"Overview");save}
        case .dashboard:
            card("Saved website layouts"){
                ForEach(Array(DataRules.rows(model.state,"layouts").enumerated()),id:\.offset){_,layout in
                    HStack{
                        Text(layout["name"] as? String ?? "Layout")
                        Spacer()
                        if layout["id"] as? String == model.state["activeLayout"] as? String{Text("Active").font(.caption).foregroundStyle(Theme.blue)}
                        if let id=layout["id"] as? String{Button{layoutID=id;layoutName=layout["name"] as? String ?? "";renameLayout=true}label:{Image(systemName:"pencil")}.disabled(!model.canWrite)}
                    }
                }
                Text("Rename layouts here. For selecting, creating, deleting or customizing website widgets, use the web workspace.").font(.footnote).foregroundStyle(Theme.muted)
                WebSettingsLink()
            }
            card("iPhone home screen"){NativeDashboardOptions()}
        case .countdowns:
            card("Countdowns"){
                Button("Add countdown"){editor=EditorRequest(key:"countdowns")}.disabled(!model.canWrite)
                ForEach(model.records("countdowns").sorted{$0.text("date")<$1.text("date")}){r in
                    HStack{VStack(alignment:.leading){Text(r.name);Text(r.text("date")).font(.caption).foregroundStyle(Theme.muted)};Spacer();Button{editor=EditorRequest(key:"countdowns",recordID:r.id)}label:{Image(systemName:"pencil")};Button(role:.destructive){deleteCountdown=r}label:{Image(systemName:"trash")}}.disabled(!model.canWrite)
                }
            }
        case .server:
            card("Monitoring"){picker("Refresh interval (seconds)","serverRefresh",["15","30","60"],"30");save;NavigationLink("Open live server"){ScrollView{VStack(alignment:.leading,spacing:12){ServerPage()}.padding(14)}.navigationTitle("Server")}}
        case .tasks:
            card("New task defaults"){picker("Category","taskDefault",options,"");picker("Priority","taskPriority",["Normal","Urgent"],"Normal");save}
        case .projects:
            card("New project defaults"){picker("Category","projectCategory",options,"");save;NavigationLink("Project files"){ScrollView{VStack(alignment:.leading){ProjectsFilesPage()}.padding(14)}.navigationTitle("Project files")}}
        case .files:
            card("Project storage"){Text(model.fileStatus["available"] as? Bool == true ? "Mounted":"Not checked or unavailable");Button("Refresh storage"){Task{await model.refreshFiles()}};NavigationLink("Browse project files"){ScrollView{VStack(alignment:.leading){ProjectsFilesPage()}.padding(14)}.navigationTitle("Project files")};Text("Storage limits are configured on the server.").font(.caption).foregroundStyle(Theme.muted)}
        case .notes:
            card("New note defaults"){picker("Default folder","noteDefault",options,"");save}
        case .calendar:
            card("Calendar display"){picker("Week starts","calendarStart",["Monday","Sunday"],"Monday");picker("Default category","calendarCategory",options,"");picker("Default event type","calendarType",["Event","Birthday","To-do","Appointment","Reminder"],"Event");save}
            card("Quick add calendar entries"){
                Button("Add birthday"){editor=EditorRequest(key:"events",defaults:["type":"Birthday","repeat":"Yearly","date":model.today])}.disabled(!model.canWrite)
                ForEach(options,id:\.self){cat in
                    DisclosureGroup(cat){
                        Button("Add entry"){editor=EditorRequest(key:"events",defaults:["cat":cat,"date":model.today])}.disabled(!model.canWrite)
                        ForEach(model.records("events").filter{$0.text("cat")==cat}){r in Button{editor=EditorRequest(key:"events",recordID:r.id)}label:{HStack{Text(r.name);Spacer();Text(r.text("date")).font(.caption)}}.disabled(!model.canWrite)}
                    }
                }
            }
        case .habits:
            card("New habit defaults"){picker("Frequency","habitDefault",["Daily","Selected days","Weekly","Monthly"],"Daily");picker("Category","habitCategory",options,"");picker("History periods","historyPeriods",["7","14","30"],"7");picker("Show XP","showXP",["Yes","No"],"Yes");save}
            card("Adventure progress"){Text("Level \(model.level) · \(model.xp) XP");Button("Reset adventure progress",role:.destructive){resetText="";resetConfirm=true}.disabled(!model.canWrite)}
        case .nutrition:
            card("Personal daily calorie goal"){TextField("Optional goal (kcal)",text:binding("goal","")).keyboardType(.numberPad).textFieldStyle(.roundedBorder);save;Button("Clear goal"){draft["goal"]="";savePreferences()}.disabled(!model.canWrite)}
        case .meals:
            card("Saved meals"){
                Button("New meal"){mealEditor=MealSettingsRequest()}.disabled(!model.canWrite)
                ForEach(model.records("savedMeals")){r in
                    VStack(alignment:.leading,spacing:8){
                        HStack{Text(r.name).font(.headline);Spacer();Menu{
                            Button("Edit"){mealEditor=MealSettingsRequest(recordID:r.id)}
                            Button("Move up"){moveMeal(r.id,-1)}
                            Button("Move down"){moveMeal(r.id,1)}
                            Button("Delete",role:.destructive){mealDelete=r}
                        }label:{Image(systemName:"ellipsis.circle").frame(width:44,height:36)}.disabled(!model.canWrite)}
                        ForEach(Array(r.rows("items").enumerated()),id:\.offset){_,item in HStack{Text(item.name);Spacer();Text(item.number("kcal").formatted(.number.precision(.fractionLength(0)))+" kcal")}.font(.caption).foregroundStyle(Theme.muted)}
                    }
                }
            }
        case .finances:
            card("New transaction defaults"){picker("Type","financeType",["Income","Bill","Direct debit","Standing order","Subscription","Expense"],"Expense");picker("Category","financeCategory",options,"");picker("Repeats","financeRepeat",["Never","Weekly","Monthly","Yearly"],"Monthly");save}
        case .vault:
            card("Password vault"){NavigationLink("Open encrypted vault"){ScrollView{VStack(alignment:.leading,spacing:12){VaultPage()}.padding(14)}.navigationTitle("Password Vault")};Text("Vault categories, import and initial setup require the website.").font(.caption).foregroundStyle(Theme.muted);WebSettingsLink()}
        case .appearance:
            card("Appearance"){Toggle("Light mode",isOn:$light);picker("Accent","accent",["Blue","Teal","Purple","Amber"],"Blue");save}
            card("Navigation"){
                ForEach(Array(order.enumerated()),id:\.offset){i,page in
                    HStack{Toggle(short(page),isOn:Binding(get:{!hidden.contains(page)},set:{if $0{hidden.remove(page)}else{hidden.insert(page)}})).disabled(page=="Overview" || page=="Settings");Button{if i>0{order.swapAt(i,i-1)}}label:{Image(systemName:"chevron.up")}.disabled(i==0);Button{if i+1<order.count{order.swapAt(i,i+1)}}label:{Image(systemName:"chevron.down")}.disabled(i==order.count-1)}
                };save
            }
        case .security:
            card("Workspace storage"){
                ForEach(["tasks","projects","notes","events","habits","foods","savedMeals","money"],id:\.self){key in HStack{Text(key=="money" ? "Transactions":key=="foods" ? "Food entries":key=="savedMeals" ? "Saved meals":key.capitalized);Spacer();Text(key=="money" && model.financePrivate ? "Hidden":"\(model.records(key).count)")}}
                HStack{Text("Vault");Spacer();Text(model.vaultCipher != nil ? "Encrypted":"Not initialized")}
            }
            card("Export & reset"){Text("Use the website for private workspace export and server-backed workspace reset.").font(.footnote).foregroundStyle(Theme.muted);WebSettingsLink()}
        case .connection:
            card("Server address"){Text(model.address).font(.footnote).textSelection(.enabled);Button("Lock to change server address"){Task{await model.lock()}}.disabled(model.busy)}
            VPNSetupInstructions().skyCard()
        }
    }
    var options:[String]{section.categories?.values(model.state) ?? ["Personal"]}
    @ViewBuilder func card<Content:View>(_ title:String,@ViewBuilder _ content:()->Content)->some View{
        VStack(alignment:.leading,spacing:12){Text(title).font(.headline);content()}.skyCard()
    }
    func binding(_ key:String,_ fallback:String)->Binding<String>{Binding(get:{draft[key] ?? fallback},set:{draft[key]=$0})}
    func picker(_ label:String,_ key:String,_ values:[String],_ fallback:String)->some View{
        let defaultValue=values.contains(fallback) ? fallback : values.first ?? ""
        let selected=Binding<String>(get:{let v=draft[key] ?? defaultValue;return values.contains(v) ? v:defaultValue},set:{draft[key]=$0})
        return HStack{Text(label);Spacer();Picker(label,selection:selected){ForEach(values,id:\.self){Text($0)}}.labelsHidden()}
    }
    var save:some View{Button("Save to SKYNET"){savePreferences()}.buttonStyle(.borderedProminent).disabled(!model.canWrite)}
    var rootKeys:[String]{switch section{case .profile:return ["profileName"];case .tasks:return ["taskDefault"];case .notes:return ["noteDefault"];case .calendar:return ["calendarStart"];case .habits:return ["habitDefault"];case .appearance:return ["accent"];default:return []}}
    var prefKeys:[String]{switch section{case .profile:return ["startPage"];case .server:return ["serverRefresh"];case .tasks:return ["taskPriority"];case .projects:return ["projectCategory"];case .calendar:return ["calendarCategory","calendarType"];case .habits:return ["habitCategory","historyPeriods","showXP"];case .finances:return ["financeType","financeCategory","financeRepeat"];default:return []}}
    func load(){
        let defaults=["profileName":model.profile,"startPage":"Overview","serverRefresh":"30","taskDefault":"Personal","noteDefault":"Personal","taskPriority":"Normal","projectCategory":"Home","calendarStart":"Monday","calendarCategory":"Personal","calendarType":"Event","habitDefault":"Daily","habitCategory":"Health","historyPeriods":"7","showXP":"Yes","financeType":"Expense","financeCategory":"Other","financeRepeat":"Monthly","accent":"Blue"]
        for k in rootKeys{draft[k]=model.state[k] as? String ?? defaults[k]}
        for k in prefKeys{draft[k]=model.preference(k,defaults[k] ?? "")}
        draft["goal"]=(model.state["goal"] as? NSNumber)?.stringValue ?? ""
        order=(model.state["sidebarOrder"] as? [String] ?? Workspace.pages).filter{Workspace.pages.contains($0)}
        for p in Workspace.pages where !order.contains(p){order.append(p)}
        hidden=Set(model.state["hiddenTabs"] as? [String] ?? []);hidden.remove("Overview");hidden.remove("Settings")
    }
    func savePreferences(){var values=draft
        if let spec=section.categories, let key=spec.rootDefault ?? spec.pref, !options.contains(values[key] ?? "") {values[key]=options.first}
        Task{
        let ok=await model.modify{s in
            if section == .nutrition{let text=values["goal"] ?? "";if text.isEmpty{s["goal"]=""}else if let n=Int(text),n>0{s["goal"]=n}else{throw APIError.invalidChange("Enter a positive whole number or clear the goal.")};return}
            var p=s["prefs"] as? Object ?? [:]
            if let spec=section.categories,let key=spec.rootDefault ?? spec.pref, let v=values[key], !spec.values(s).contains(v){throw APIError.invalidChange("Choose an existing category.")}
            for k in rootKeys{if let v=values[k]{if k=="profileName" && (v.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty || v.count>40){throw APIError.invalidChange("Enter a display name up to 40 characters.")};s[k]=v}}
            for k in prefKeys{if let v=values[k]{p[k]=v}}
            s["prefs"]=p
            if section == .appearance{s["sidebarOrder"]=order;s["hiddenTabs"]=Array(hidden)}
        };if ok{load()}
    }}
    func moveMeal(_ id:Int,_ direction:Int){Task{_ = await model.modify{s in var a=DataRules.rows(s,"savedMeals");guard let i=a.firstIndex(where:{DataRules.id($0)==id}),a.indices.contains(i+direction) else{return};a.swapAt(i,i+direction);s["savedMeals"]=a}}}
    func removeCountdown(_ s:inout Object,_ id:Int)throws{
        try DataRules.remove(&s,key:"countdowns",id:id)
        let key="countdown-"+String(id)
        if let tiles=s["dashboardTiles"] as? [String]{s["dashboardTiles"]=tiles.filter{$0 != key}}
        if var mobile=s["mobileConfig"] as? Object,let tiles=mobile["tiles"] as? [String]{mobile["tiles"]=tiles.filter{$0 != key};s["mobileConfig"]=mobile}
        if let layouts=s["layouts"] as? [Object]{s["layouts"]=layouts.map{layout in var layout=layout;if let tiles=layout["tiles"] as? [String]{layout["tiles"]=tiles.filter{$0 != key}};return layout}}
    }
    func resetAdventure(){Task{_ = await model.modify{s in
        let habits=DataRules.rows(s,"habits")+DataRules.rows(s,"archivedRecords").filter{$0["kind"] as? String=="habits"}.compactMap{$0["record"] as? Object}
        var skip=Set<String>()
        for h in habits {
            guard let freq=h["freq"] as? String else{continue}
            var histories=h["historyByFreq"] as? [String:[String:Bool]] ?? [:];histories[freq]=h["checks"] as? [String:Bool] ?? [:]
            for (f,checks) in histories{var copy=h;copy["freq"]=f;if checks[DataRules.period(copy,model.today)]==true{skip.insert("\(DataRules.id(h)):"+f)}}
        }
        s["adventureReset"]=["date":model.today,"skipCurrent":Array(skip),"skipFoodToday":DataRules.rows(s,"foods").contains{$0["date"] as? String==model.today}]
        s["adventureVictories"]=Object();s["adventureClaims"]=Object();s["adventureEquipped"]=Object()
    }}}
}

struct NativeDashboardOptions:View{
    @AppStorage("skynet-ios-home-tiles") private var stored="Food Diary|My Tasks|Projects|Notes|Calendar|Server"
    static let pages=["Food Diary","My Tasks","Projects","Notes","Calendar","Server","Finances","Project Files","Password Vault"]
    var body:some View{
        ForEach(Self.pages,id:\.self){p in Toggle(short(p),isOn:Binding(get:{stored.split(separator:"|").contains(Substring(p))},set:{enabled in var current=Set(stored.split(separator:"|").map(String.init));if enabled{current.insert(p)}else{current.remove(p)};stored=Self.pages.filter{current.contains($0)}.joined(separator:"|")}))}
    }
}

struct MealSettingsRequest:Identifiable{let id=UUID();var recordID:Int?=nil}
struct MealIngredient:Identifiable{
    let id=UUID()
    var original:Object=[:]
    var name="",kcal="",protein="",carbs="",fat="",fibre=""
    init(_ row:Object=[:]){
        original=row;name=row["name"] as? String ?? ""
        func n(_ k:String)->String{(row[k] as? NSNumber)?.stringValue ?? ""}
        kcal=n("kcal");protein=n("protein");carbs=n("carbs");fat=n("fat");fibre=n("fibre")
    }
    func payload()throws->Object{
        let clean=name.trimmingCharacters(in:.whitespacesAndNewlines)
        guard !clean.isEmpty,let c=Double(kcal),c.isFinite,c>=0 else{throw APIError.invalidChange("Enter an ingredient name and valid calories.")}
        var row=original;row["name"]=clean;row["kcal"]=c
        for (key,text) in [("protein",protein),("carbs",carbs),("fat",fat),("fibre",fibre)]{
            if text.isEmpty{row[key]=NSNull()}else if let amount=Double(text),amount.isFinite,amount>=0{row[key]=amount}else{throw APIError.invalidChange("Enter valid macro values.")}
        }
        return row
    }
}
struct MealSettingsEditor:View{
    @EnvironmentObject var model:Workspace
    @Environment(\.dismiss) var dismiss
    let request:MealSettingsRequest
    @State private var name=""
    @State private var ingredients=[MealIngredient()]
    @State private var error=""
    var body:some View{
        NavigationStack{
            Form{
                TextField("Meal name",text:$name)
                ForEach($ingredients){$item in
                    Section("Ingredient"){
                        TextField("Food name",text:$item.name)
                        TextField("Calories",text:$item.kcal).keyboardType(.decimalPad)
                        TextField("Protein (g)",text:$item.protein).keyboardType(.decimalPad)
                        TextField("Carbs (g)",text:$item.carbs).keyboardType(.decimalPad)
                        TextField("Fat (g)",text:$item.fat).keyboardType(.decimalPad)
                        TextField("Fibre (g)",text:$item.fibre).keyboardType(.decimalPad)
                        Button("Remove ingredient",role:.destructive){ingredients.removeAll{$0.id==item.id}}.disabled(ingredients.count<=1)
                    }
                }
                Button("Add ingredient"){ingredients.append(MealIngredient())}
                if !error.isEmpty{Text(error).foregroundStyle(.orange)}
            }.navigationTitle(request.recordID==nil ? "New meal":"Edit meal").navigationBarTitleDisplayMode(.inline)
                .toolbar{ToolbarItem(placement:.cancellationAction){Button("Cancel"){dismiss()}};ToolbarItem(placement:.confirmationAction){Button("Save"){Task{await save()}}.disabled(!model.canWrite)}}
                .onAppear{if let id=request.recordID,let row=model.record("savedMeals",id){name=row.name;ingredients=DataRules.rows(row.raw,"items").map{MealIngredient($0)};if ingredients.isEmpty{ingredients=[MealIngredient()]}}}
        }
    }
    func save()async{
        do{
            let title=name.trimmingCharacters(in:.whitespacesAndNewlines);guard !title.isEmpty,!ingredients.isEmpty else{throw APIError.invalidChange("Enter a meal name and at least one ingredient.")}
            let rows=try ingredients.map{try $0.payload()}
            if await model.modify({s in try DataRules.upsert(&s,key:"savedMeals",id:request.recordID,fields:["name":title,"items":rows])}){dismiss()}else{error=model.notice}
        }catch{self.error=error.localizedDescription}
    }
}
