import SwiftUI
import Foundation

struct PageView: View {
    @EnvironmentObject var model:Workspace
    let page:String
    let select:(String)->Void
    @State private var showHabits = false
    @AppStorage("skynet-ios-home-tiles") private var homeTiles="Food Diary|My Tasks|Projects|Notes|Calendar|Server"
    var body: some View {
        ScrollView {
            VStack(alignment:.leading,spacing:12) {
                if model.preview { Label("Demo · no server writes",systemImage:"info.circle").font(.caption).foregroundStyle(Theme.muted) }
                else if !model.online { Label("Offline · pull down to reconnect",systemImage:"wifi.slash").foregroundStyle(.orange).font(.caption) }
                if model.needsRefresh {
                    HStack {
                        Text("Changes on another device").font(.footnote).foregroundStyle(.orange)
                        Spacer(); Button("Refresh"){Task{await model.refresh()}}.disabled(model.busy)
                    }.skyCard()
                }
                if !model.notice.isEmpty { Text(model.notice).font(.footnote).foregroundStyle(Theme.muted) }
                switch page {
                case "Overview": home
                case "Habit Tracker": HabitsPage()
                case "My Tasks": RecordPage(key:"tasks",title:"Tasks")
                case "Projects": RecordPage(key:"projects",title:"Projects")
                case "Notes": RecordPage(key:"notes",title:"Notes")
                case "Calendar": CalendarPage()
                case "Food Diary": FoodPage()
                case "Finances": FinancePage()
                case "Server": ServerPage()
                case "Project Files": ProjectsFilesPage()
                case "Password Vault": VaultPage()
                case "Settings": SettingsPage()
                default: EmptyView()
                }
            }.padding(14)
        }.background(Theme.bg).refreshable { await model.refresh(); if page=="Server"{await model.refreshServer()};if page=="Project Files"{await model.refreshFiles()} }
    }
    var home: some View {
        VStack(alignment:.leading,spacing:12) {
            if model.preference("showXP","Yes") != "No" { Button { select("Habit Tracker") } label:{ XPCard() }.buttonStyle(.plain) }
            let due=model.todaysHabits
            VStack(alignment:.leading,spacing:10) {
                HStack { Label("Daily habits",systemImage:"checklist").font(.headline);Spacer();Text("\(due.filter(model.habitDone).count) / \(due.count)").foregroundStyle(Theme.muted) }
                ProgressView(value:Double(due.filter(model.habitDone).count),total:Double(max(1,due.count)))
                DisclosureGroup("Today’s checklist", isExpanded: $showHabits) {
                    ForEach(due) { h in Button { Task{await model.toggleHabit(h.id,day:model.today)} } label:{ Label(h.name,systemImage:model.habitDone(h) ? "checkmark.circle.fill":"circle").foregroundStyle(.primary).frame(maxWidth:.infinity,alignment:.leading).padding(.vertical,4) }.buttonStyle(.plain).disabled(!model.canWrite) }
                }.font(.subheadline)
            }.skyCard()
            LazyVGrid(columns:[GridItem(.flexible()),GridItem(.flexible())],spacing:10) {
                ForEach(NativeDashboardOptions.pages.filter{homeTiles.split(separator:"|").contains(Substring($0)) && model.visiblePages.contains($0)},id:\.self){page in
                    switch page {
                    case "Food Diary": tile(page,"\(model.foodCalories) kcal","Today")
                    case "My Tasks": tile(page,"\(model.records("tasks").filter{!$0.flag("done")}.count) open","")
                    case "Projects": tile(page,"\(model.records("projects").count)","")
                    case "Notes": tile(page,"\(model.records("notes").count)","")
                    case "Calendar": tile(page,"\(model.records("events").filter{DataRules.eventOccurs($0,model.today)}.count)","Today")
                    case "Server": tile(page,model.online ? "Online":"Offline","")
                    case "Finances": tile(page,model.financePrivate ? "Private":"Open","")
                    case "Project Files": tile(page,"Browse","")
                    case "Password Vault": tile(page,"Locked","")
                    default: EmptyView()
                    }
                }
            }
        }
    }
    func tile(_ name:String,_ value:String,_ subtitle:String)->some View{
        Button{select(name)} label:{VStack(alignment:.leading,spacing:8){Label(short(name),systemImage:symbol(name)).font(.caption.weight(.semibold)).foregroundStyle(Theme.blue);Text(value).font(.title2.bold());if !subtitle.isEmpty{Text(subtitle).font(.caption).foregroundStyle(Theme.muted)}}.frame(minHeight:72,alignment:.topLeading).skyCard()}.buttonStyle(.plain)
    }
}
struct XPCard:View{
    @EnvironmentObject var model:Workspace
    var body:some View{
        VStack(alignment:.leading,spacing:9){
            Label("Adventure XP",systemImage:"sparkles").font(.headline).foregroundStyle(Theme.gold)
            HStack{Text("\(model.xp) XP").font(.largeTitle.bold());Spacer();Text("Level \(model.level)").font(.headline)}
            ProgressView(value:Double(model.xp%100),total:100).tint(Theme.gold)
            Text(model.rank+" · \(100-model.xp%100) XP to next level").font(.caption).foregroundStyle(Theme.muted)
        }.skyCard()
    }
}
struct HabitsPage:View{
    @EnvironmentObject var model:Workspace
    @State private var date=Date()
    @State private var editing:EditorRequest?
    @State private var frequency="All"
    @State private var archiveTarget:Record?
    @State private var category="All"
    var day:String{DataRules.day(date)}
    var historyCount:Int{let n=Int(model.preference("historyPeriods","7")) ?? 7;return [7,14,30].contains(n) ? n:7}
    var body:some View{
        if model.preference("showXP","Yes") != "No" { XPCard(); AdventurePage() }
        HStack{DatePicker("History",selection:$date,in:...Date(),displayedComponents:.date);Button{editing=EditorRequest(key:"habits")}label:{Image(systemName:"plus.circle.fill").font(.title2)}.disabled(!model.canWrite)}
        HStack{Text("Frequency").foregroundStyle(Theme.muted);Spacer();Picker("Frequency",selection:$frequency){ForEach(["All","Daily","Selected days","Weekly","Monthly"],id:\.self){Text($0)}}.pickerStyle(.menu)}
        HStack{Text("Category").foregroundStyle(Theme.muted);Spacer();Picker("Category",selection:$category){ForEach(["All"]+model.strings("hcats",fallback:["Health","Home","Personal"]),id:\.self){Text($0)}}}
        ForEach(model.records("habits").filter{(frequency=="All" || $0.text("freq")==frequency) && (category=="All" || ($0.raw["categories"] as? [String] ?? [$0.text("cat")]).contains(category))}){h in
            VStack(alignment:.leading,spacing:9){
                HStack{
                    Button {Task{await model.toggleHabit(h.id,day:day)}}label:{Image(systemName:DataRules.checked(h.raw,day) ? "checkmark.circle.fill":"circle").font(.title2)}.disabled(!model.canWrite || !DataRules.scheduled(h.raw,day))
                    VStack(alignment:.leading){Text(h.name).font(.headline);Text(h.text("freq")+" · "+h.text("cat")).font(.caption).foregroundStyle(Theme.muted)}
                    Spacer()
                    Menu{Button("Edit"){editing=EditorRequest(key:"habits",recordID:h.id)};Button("Archive",role:.destructive){archiveTarget=h}}label:{Image(systemName:"ellipsis.circle")}.disabled(!model.canWrite)
                }
                LazyVGrid(columns:Array(repeating:GridItem(.flexible(),spacing:3),count:7),spacing:9){ForEach((0..<historyCount).reversed(),id:\.self){offset in let d=DataRules.shift(day,-offset); Button{Task{await model.toggleHabit(h.id,day:d)}}label:{VStack{Text(String(d.suffix(2)));Image(systemName:DataRules.checked(h.raw,d) ? "checkmark.circle.fill":"circle")}.font(.caption).frame(maxWidth:.infinity)}.disabled(!model.canWrite || !DataRules.scheduled(h.raw,d))}}
                Text("\(DataRules.habitXP(h.raw,today:model.today,reset:model.state["adventureReset"] as? Object)) XP").font(.caption).foregroundStyle(Theme.gold)
            }.skyCard()
        }
        ArchivedRecordsPanel(key:"habits")
        Color.clear.frame(height:1).sheet(item:$editing){ req in RecordEditor(request:req) }
            .confirmationDialog("Archive habit?",isPresented:Binding(get:{archiveTarget != nil},set:{if !$0{archiveTarget=nil}}),titleVisibility:.visible){
                Button("Archive",role:.destructive){if let r=archiveTarget{Task{_ = await model.modify{s in try DataRules.archive(&s,key:"habits",id:r.id,date:model.today)}}};archiveTarget=nil}
            }
    }
}
struct EditorRequest:Identifiable{
    let key:String;var recordID:Int?=nil;var defaults:Object=[:]
    let id=UUID()
}
// Identifiable requires a stable identity; use UUID for sheet instances instead of the persisted record ID.
struct RecordEditor:View{
    @EnvironmentObject var model:Workspace
    @Environment(\.dismiss) var dismiss
    let request:EditorRequest
    @State private var name=""
    @State private var category=""
    @State private var bodyText=""
    @State private var kind=""
    @State private var frequency=""
    @State private var time=""
    @State private var repeatMode=""
    @State private var meal=""
    @State private var amount=""
    @State private var kcal=""
    @State private var protein=""
    @State private var carbs=""
    @State private var fat=""
    @State private var fibre=""
    @State private var end=""
    @State private var day=Date()
    @State private var urgent=false
    @State private var paid=false
    @State private var payDay=1
    @State private var days:Set<String>=[]
    @State private var categories:Set<String>=[]
    @State private var error=""
    @State private var ready=false
    @State private var openedRevision:Int?
    var key:String{request.key}
    var options:[String]{
        switch key{
        case "tasks":return model.strings("cats",fallback:["Personal","SKYNET","Training","Work"])
        case "projects":return model.strings("pcats",fallback:["Home","Work","Personal","SKYNET","Training","Photography"])
        case "notes":return model.strings("ncats",fallback:["Personal","Server","Training","Work"])
        case "habits":return model.strings("hcats",fallback:["Health","Home","Personal"])
        case "events":return model.strings("ecats",fallback:["Personal","SKYNET","Training","Work"])
        case "money":return model.strings("fcats",fallback:["Income","Utilities","Insurance","Groceries","Other","Bills","Rent"])
        default:return []
        }
    }
    func load(){
        guard !ready else{return};ready=true;openedRevision=model.currentRevision
        var r=request.defaults
        if let id=request.recordID,let old=model.record(key,id){r=old.raw}
        let x=Record(raw:r)
        name=x.name;bodyText=x.text(key=="money" ? "note":"body")
        let defaultCategory: String
        switch key{
        case "tasks": defaultCategory=model.state["taskDefault"] as? String ?? ""
        case "notes": defaultCategory=model.state["noteDefault"] as? String ?? ""
        case "projects": defaultCategory=model.preference("projectCategory","Home")
        case "habits": defaultCategory=model.preference("habitCategory","Health")
        case "events": defaultCategory=model.preference("calendarCategory","Personal")
        case "money": defaultCategory=model.preference("financeCategory","Other")
        default: defaultCategory=""
        }
        category=x.text("cat").isEmpty ? (options.contains(defaultCategory) ? defaultCategory : options.first ?? ""):x.text("cat")
        categories=Set(r["categories"] as? [String] ?? [category])
        kind=x.text("type").isEmpty ? (key=="money" ? model.preference("financeType","Expense"):model.preference("calendarType","Event")):x.text("type")
        frequency=x.text("freq").isEmpty ? (model.state["habitDefault"] as? String ?? "Daily"):x.text("freq");time=x.text("time").isEmpty ? "Anytime":x.text("time")
        days=Set(r["days"] as? [String] ?? [])
        repeatMode=x.text("repeat").isEmpty ? (key=="money" ? model.preference("financeRepeat","Monthly"):"One-off"):x.text("repeat")
        meal=x.text("meal").isEmpty ? "Breakfast":x.text("meal")
        day=DataRules.date(x.text("date")) ?? Date();urgent=r["urgent"] as? Bool ?? (key=="tasks" && request.recordID==nil && model.preference("taskPriority","Normal")=="Urgent");paid=FinanceRules.payment(x,x.text("date")) != nil;end=x.text("end");payDay=(r["payDay"] as? Int) ?? DataRules.calendar.component(.day,from:day)
        func field(_ k:String)->String{(r[k] as? NSNumber)?.stringValue ?? ""}
        amount=field("amount");kcal=field("kcal");protein=field("protein");carbs=field("carbs");fat=field("fat");fibre=field("fibre")
    }
    var body:some View{
        NavigationStack{
            Form{
                Section("Details"){TextField("Name",text:$name)
                    if !options.isEmpty && key != "habits"{Picker("Category",selection:$category){ForEach(options,id:\.self){Text($0)}}}
                    if key=="tasks"{Toggle("Urgent",isOn:$urgent)}
                    if ["notes","projects","money"].contains(key){TextEditor(text:$bodyText).frame(minHeight:100)}
                    if ["events","foods","money","countdowns"].contains(key){DatePicker("Date",selection:$day,displayedComponents:.date)}
                }
                if key=="habits"{
                    Section("Schedule"){
                        Picker("Frequency",selection:$frequency){ForEach(["Daily","Selected days","Weekly","Monthly"],id:\.self){Text($0)}}
                        Picker("Time",selection:$time){ForEach(["Anytime","Morning","Afternoon","Evening","Night"],id:\.self){Text($0)}}
                        if frequency=="Selected days"{ForEach(["Mon","Tue","Wed","Thu","Fri","Sat","Sun"],id:\.self){v in Toggle(v,isOn:Binding(get:{days.contains(v)},set:{if $0{days.insert(v)}else{days.remove(v)}}))}}
                    }
                    Section("Categories"){ForEach(options,id:\.self){v in Toggle(v,isOn:Binding(get:{categories.contains(v)},set:{if $0{categories.insert(v)}else{categories.remove(v)}}))}}
                }
                if key=="events"{Section("Calendar"){
                    Picker("Type",selection:$kind){ForEach(["Event","Birthday","To-do","Appointment","Reminder"],id:\.self){Text($0)}}
                    Picker("Repeat",selection:$repeatMode){ForEach(["One-off","Yearly"],id:\.self){Text($0)}}.disabled(kind=="Birthday")
                }}
                if key=="foods"{Section("Nutrition"){
                    Picker("Meal",selection:$meal){ForEach(model.strings("meals",fallback:["Breakfast","Dinner","Tea","Snacks"]),id:\.self){Text($0)}}
                    TextField("Calories (kcal)",text:$kcal).keyboardType(.decimalPad)
                    TextField("Protein (g)",text:$protein).keyboardType(.decimalPad);TextField("Carbs (g)",text:$carbs).keyboardType(.decimalPad);TextField("Fat (g)",text:$fat).keyboardType(.decimalPad);TextField("Fibre (g)",text:$fibre).keyboardType(.decimalPad)
                }}
                if key=="money"{Section("Payment"){
                    TextField("Amount (£)",text:$amount).keyboardType(.decimalPad)
                    Picker("Type",selection:$kind){ForEach(["Income","Bill","Direct debit","Standing order","Subscription","Expense"],id:\.self){Text($0)}}
                    Picker("Frequency",selection:$repeatMode){ForEach(["Never","Weekly","Monthly","Yearly"],id:\.self){Text($0)}}
                    if repeatMode=="Monthly"{Picker("Payment day",selection:$payDay){ForEach(1...31,id:\.self){Text(String($0)).tag($0)}}};if repeatMode=="Never"{Toggle("Paid",isOn:$paid)}else{TextField("End date (YYYY-MM-DD, optional)",text:$end)}
                }}
                if !error.isEmpty{Text(error).foregroundStyle(.red)}
            }.navigationTitle(request.recordID==nil ? "Add item":"Edit item").navigationBarTitleDisplayMode(.inline)
                .toolbar{ToolbarItem(placement:.cancellationAction){Button("Cancel"){dismiss()}};ToolbarItem(placement:.confirmationAction){Button("Save"){Task{await save()}}.disabled(!model.canWrite || !ready)}}
                .onAppear{load()}
        }
    }
    func save() async{
        guard openedRevision==model.currentRevision else{error="Workspace changed. Reopen this editor with the latest data.";return}
        let title=name.trimmingCharacters(in:.whitespacesAndNewlines)
        guard !title.isEmpty,title.count<=(key=="countdowns" ? 100:300) else{error="Enter a name.";return}
        let date=DataRules.day(day)
        let old=request.recordID.flatMap{model.record(key,$0)}?.raw ?? [:]
        var fields:Object=["name":title]
        if !options.isEmpty{fields["cat"]=category}
        switch key{
        case "tasks": fields["urgent"]=urgent;if request.recordID==nil{fields["done"]=false;fields["steps"]=[Object]()}
        case "projects": fields["body"]=bodyText;if request.recordID==nil{fields["steps"]=[Object]();fields["projectNotes"]=[Object]();fields["fileKey"]=UUID().uuidString.replacingOccurrences(of:"-",with:"").lowercased()}
        case "notes": fields["body"]=bodyText;if request.recordID==nil{fields["urgent"]=false}
        case "habits":
            guard !categories.isEmpty,frequency != "Selected days" || !days.isEmpty else{error="Select categories and scheduled days.";return}
            let chosen=options.filter{categories.contains($0)}
            guard let first=chosen.first else{error="Select a category.";return}
            fields["cat"]=first;fields["categories"]=chosen;fields["freq"]=frequency;fields["time"]=time;fields["days"]=Array(days)
            if let previous=old["freq"] as? String,previous != frequency{
                var history=old["historyByFreq"] as? [String:[String:Bool]] ?? [:];history[previous]=old["checks"] as? [String:Bool] ?? [:];fields["checks"]=history.removeValue(forKey:frequency) ?? [:];fields["historyByFreq"]=history
            }else if request.recordID==nil{fields["checks"]=[String:Bool]()}
        case "countdowns":fields["date"]=date
        case "events":fields["date"]=date;fields["type"]=kind;fields["repeat"]=kind=="Birthday" ? "Yearly":repeatMode
        case "foods":
            guard let calories=Double(kcal),calories.isFinite,calories>=0 else{error="Enter valid calories.";return}
            fields["date"]=date;fields["meal"]=meal;fields["kcal"]=calories
            for (k,v) in [("protein",protein),("carbs",carbs),("fat",fat),("fibre",fibre)]{
                if v.isEmpty{fields[k]=NSNull()}else if let number=Double(v),number.isFinite,number>=0{fields[k]=number}else{error="Enter valid macro values.";return}
            }
        case "money":
            guard let value=Double(amount),value.isFinite,value>0,value<=100000000,abs(value*100-(value*100).rounded())<0.00001 else{error="Enter a valid pound amount.";return}
            let prior=old["repeat"] as? String ?? "Never"
            var payments=old["payments"] as? [String:Object] ?? [:]
            if old["paid"] as? Bool == true,let anchor=old["date"] as? String,payments[anchor]==nil{payments[anchor]=["paid":true,"amount":old["amount"] ?? value]}
            let recorded=payments.contains{ $0.value["paid"] as? Bool == true }
            if recorded && ["Weekly","Monthly","Yearly"].contains(prior) && (prior != repeatMode || old["type"] as? String != kind || (repeatMode != "Monthly" && old["date"] as? String != date)){error="Recorded payments exist. Create a separate schedule for changes to the frequency, type or first date.";return}
            let scheduleDate=repeatMode=="Monthly" ? (prior=="Monthly" ? old["date"] as? String ?? date:FinanceRules.monthlyDate(date,payDay:payDay)):date
            let firstDue=repeatMode=="Monthly" ? FinanceRules.monthlyDate(scheduleDate,payDay:payDay):scheduleDate
            if repeatMode != "Never" && !end.isEmpty && (DataRules.date(end)==nil || end<firstDue || payments.contains{$0.key>end && $0.value["paid"] as? Bool == true}){error="End date must follow the start and all recorded payments.";return}
            fields["amount"]=(value*100).rounded()/100;fields["type"]=kind;fields["repeat"]=repeatMode;fields["date"]=scheduleDate;fields["note"]=bodyText
            fields["end"]=repeatMode=="Never" ? "":end;fields["paid"]=repeatMode=="Never" ? paid : old["paid"] as? Bool ?? false
            if repeatMode=="Never" {
                fields["payments"] = (!paid && old["date"] as? String==scheduleDate && payments[scheduleDate]?["manualUnpaid"] as? Bool==true) ? [scheduleDate:payments[scheduleDate] ?? [:]] : [String:Object]()
                fields["payDay"]=NSNull()
            }else{fields["payments"]=payments;if repeatMode=="Monthly"{fields["payDay"]=payDay}else{fields["payDay"]=NSNull()}}
        default:return
        }
        let ok=await model.modify{ s in
            try DataRules.upsert(&s,key:key,id:request.recordID,fields:fields)
            if key=="events" && kind=="To-do" && request.recordID==nil{
                try DataRules.upsert(&s,key:"tasks",id:nil,fields:["name":title,"cat":s["taskDefault"] as? String ?? "Personal","urgent":false,"done":false,"steps":[Object]()])
            }
        }
        if ok{dismiss()}else{error=model.notice}
    }
}
struct RecordPage:View{
    @EnvironmentObject var model:Workspace
    let key:String,title:String
    @State private var search=""
    @State private var category="All"
    @State private var editor:EditorRequest?
    @State private var archived=false
    var body:some View{
        HStack{TextField("Search "+title.lowercased(),text:$search).textFieldStyle(.roundedBorder);Button{editor=EditorRequest(key:key)}label:{Image(systemName:"plus.circle.fill").font(.title2)}.disabled(!model.canWrite)}
        let records=model.records(key)
        Picker("Category",selection:$category){ForEach(["All"]+Array(Set(records.map{$0.text("cat")}.filter{!$0.isEmpty})).sorted(),id:\.self){Text($0)}}
        Toggle("Show archived",isOn:$archived)
        if archived{
            ForEach(Array(DataRules.rows(model.state,"archivedRecords").enumerated()),id:\.offset){_,a in
                if a["kind"] as? String==key,let row=a["record"] as? Object{
                    HStack{Text(Record(raw:row).name);Spacer();Button("Restore"){Task{_ = await model.modify{s in try DataRules.restore(&s,key:key,id:DataRules.id(row))}}}.disabled(!model.canWrite)}.skyCard()
                }
            }
        }else{
            ForEach(records.filter{(category=="All" || $0.text("cat")==category) && (search.isEmpty || ($0.name+" "+$0.text("body")).localizedCaseInsensitiveContains(search))}){ r in
                NavigationLink{RecordDetail(key:key,id:r.id)}label:{
                    HStack{Image(systemName:key=="tasks" ? (r.flag("done") ? "checkmark.circle.fill":"circle"):key=="projects" ? "folder":"note.text").foregroundStyle(Theme.blue); VStack(alignment:.leading){Text(r.name).font(.headline);Text(r.text("cat")).font(.caption).foregroundStyle(Theme.muted);if !r.rows("steps").isEmpty{ProgressView(value:Double(r.rows("steps").filter{$0.flag("done")}.count),total:Double(r.rows("steps").count))}};Spacer();if r.flag("urgent"){Image(systemName:"flag.fill").foregroundStyle(.orange)};Image(systemName:"chevron.right").foregroundStyle(Theme.muted)}
                        .skyCard()
                }.buttonStyle(.plain)
            }
        }
        Color.clear.frame(height:1).sheet(item:$editor){RecordEditor(request:$0)}
    }
}
struct RecordDetail:View{
    @EnvironmentObject var model:Workspace
    @Environment(\.dismiss) var dismiss
    let key:String,id:Int
    @State private var editor:EditorRequest?
    @State private var archiveConfirm=false
    @State private var stepEditor:StepRequest?
    @State private var noteEditor:ProjectNoteRequest?
    var body:some View{
        ScrollView{
            VStack(alignment:.leading,spacing:12){
                if let r=model.record(key,id){
                    HStack{Text(r.text("cat")).foregroundStyle(Theme.blue);Spacer();Button("Edit"){editor=EditorRequest(key:key,recordID:id)}.disabled(!model.canWrite)}
                    if key=="tasks"{Button{Task{_ = await model.modify{s in try DataRules.update(&s,key:key,id:id){$0["done"] = !($0["done"] as? Bool ?? false)}}}}label:{Label(r.flag("done") ? "Completed":"Mark complete",systemImage:r.flag("done") ? "checkmark.circle.fill":"circle")}.buttonStyle(.bordered).disabled(!model.canWrite)}
                    if !r.text("body").isEmpty{Text(r.text("body")).textSelection(.enabled).skyCard()}
                    if key=="tasks" || key=="projects"{
                        HStack{Text("Checklist").font(.headline);Spacer();Button("Add step"){stepEditor=StepRequest()}.disabled(!model.canWrite)}
                        ForEach(Array(r.rows("steps").enumerated()),id:\.offset){i,step in
                            VStack(alignment:.leading,spacing:9){
                                HStack{Button{Task{await toggleStep(i,nil)}}label:{Image(systemName:step.flag("done") ? "checkmark.circle.fill":"circle")}.disabled(!model.canWrite);Text(step.name).font(.headline);Spacer();Button{stepEditor=StepRequest(index:i,name:step.name,instructions:step.text("instructions"))}label:{Image(systemName:"pencil")}.disabled(!model.canWrite)}
                                if !step.text("instructions").isEmpty{Text(step.text("instructions")).font(.subheadline)}
                                ForEach(Array(step.rows("substeps").enumerated()),id:\.offset){j,sub in HStack{Button{Task{await toggleStep(i,j)}}label:{Image(systemName:sub.flag("done") ? "checkmark.circle.fill":"circle")}.disabled(!model.canWrite);Text(sub.name);Spacer();Button{stepEditor=StepRequest(index:i,subIndex:j,name:sub.name,instructions:sub.text("instructions"))}label:{Image(systemName:"pencil")}.disabled(!model.canWrite)}.padding(.leading,12)}
                                Button("Add substep"){stepEditor=StepRequest(index:i,addSub:true)}.font(.caption).disabled(!model.canWrite)
                            }.skyCard()
                        }
                    }
                    if key=="projects"{
                        HStack{Text("Project notes").font(.headline);Spacer();Button("Add note"){noteEditor=ProjectNoteRequest()}.disabled(!model.canWrite)}
                        ForEach(r.rows("projectNotes")){n in Button{noteEditor=ProjectNoteRequest(recordID:n.id,name:n.name,bodyText:n.text("body"))}label:{VStack(alignment:.leading){Text(n.name).font(.headline);Text(n.text("body")).lineLimit(3).foregroundStyle(Theme.muted)}.skyCard()}.buttonStyle(.plain)}
                        Text("Project files").font(.headline)
                        ProjectExplorer(projectID:id,projectName:r.name,existingKey:r.text("fileKey"))
                    }
                    Button("Archive "+(key=="projects" ? "project":"item"),role:.destructive){archiveConfirm=true}.disabled(!model.canWrite)
                }else{Text("Item no longer available").foregroundStyle(Theme.muted)}
            }.padding(14)
        }.background(Theme.bg).navigationTitle(model.record(key,id)?.name ?? "Item").navigationBarTitleDisplayMode(.inline)
            .sheet(item:$editor){RecordEditor(request:$0)}
            .sheet(item:$stepEditor){req in StepEditor(key:key,parentID:id,request:req)}
            .sheet(item:$noteEditor){req in ProjectNoteEditor(projectID:id,request:req)}
            .confirmationDialog("Archive this item?",isPresented:$archiveConfirm,titleVisibility:.visible){Button("Archive",role:.destructive){Task{if await model.modify({s in try DataRules.archive(&s,key:key,id:id,date:model.today)}){dismiss()}}}}
    }
    func toggleStep(_ i:Int,_ j:Int?) async{
        _ = await model.modify{s in try DataRules.update(&s,key:key,id:id){p in
            var steps=DataRules.rows(p,"steps");guard steps.indices.contains(i) else{throw APIError.invalidData}
            if let j{var subs=DataRules.rows(steps[i],"substeps");guard subs.indices.contains(j) else{throw APIError.invalidData};subs[j]["done"] = !(subs[j]["done"] as? Bool ?? false);steps[i]["substeps"]=subs;steps[i]["done"]=subs.allSatisfy{$0["done"] as? Bool == true}}
            else{let done = !(steps[i]["done"] as? Bool ?? false);steps[i]["done"]=done;var subs=DataRules.rows(steps[i],"substeps");for k in subs.indices{subs[k]["done"]=done};if !subs.isEmpty{steps[i]["substeps"]=subs}}
            p["steps"]=steps
        }}
    }
}
struct StepRequest:Identifiable{let id=UUID();var index:Int?=nil;var subIndex:Int?=nil;var addSub=false;var name="";var instructions=""}
struct StepEditor:View{
    @EnvironmentObject var model:Workspace;@Environment(\.dismiss) var dismiss
    let key:String,parentID:Int,request:StepRequest
    @State private var name=""
    @State private var instructions=""
    @State private var error=""
    @State private var confirm=false
    var body:some View{NavigationStack{Form{TextField("Name",text:$name);TextEditor(text:$instructions).frame(minHeight:120)
        if request.index != nil && !request.addSub{Button("Delete checklist item",role:.destructive){confirm=true}}
        if !error.isEmpty{Text(error).foregroundStyle(.red)}
    }.navigationTitle("Checklist item").toolbar{ToolbarItem(placement:.cancellationAction){Button("Cancel"){dismiss()}};ToolbarItem(placement:.confirmationAction){Button("Save"){Task{await apply(delete:false)}}.disabled(!model.canWrite)}}
        .confirmationDialog("Delete this item?",isPresented:$confirm){Button("Delete",role:.destructive){Task{await apply(delete:true)}}}
        .onAppear{name=request.name;instructions=request.instructions}}}
    func apply(delete:Bool) async{
        guard delete || !name.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty else{return}
        let ok=await model.modify{s in try DataRules.update(&s,key:key,id:parentID){p in
            var steps=DataRules.rows(p,"steps");let fresh:Object=["name":name,"instructions":instructions,"done":false]
            if let i=request.index{guard steps.indices.contains(i) else{throw APIError.invalidData}
                if request.addSub || request.subIndex != nil{var subs=DataRules.rows(steps[i],"substeps");if request.addSub{subs.append(fresh)}else if let j=request.subIndex,subs.indices.contains(j){if delete{subs.remove(at:j)}else{subs[j]["name"]=name;subs[j]["instructions"]=instructions}}else{throw APIError.invalidData};steps[i]["substeps"]=subs;if !subs.isEmpty{steps[i]["done"]=subs.allSatisfy{$0["done"] as? Bool == true}}}
                else if delete{steps.remove(at:i)}else{steps[i]["name"]=name;steps[i]["instructions"]=instructions}
            }else{steps.append(fresh)};p["steps"]=steps
        }}
        if ok{dismiss()}else{error=model.notice}
    }
}
struct ProjectNoteRequest:Identifiable{let id=UUID();var recordID:Int?=nil;var name="";var bodyText=""}
struct ProjectNoteEditor:View{
    @EnvironmentObject var model:Workspace;@Environment(\.dismiss) var dismiss
    let projectID:Int,request:ProjectNoteRequest
    @State private var name=""
    @State private var bodyText=""
    @State private var error=""
    @State private var confirm=false
    var body:some View{NavigationStack{Form{TextField("Title",text:$name);TextEditor(text:$bodyText).frame(minHeight:200);if request.recordID != nil{Button("Delete note",role:.destructive){confirm=true}};if !error.isEmpty{Text(error).foregroundStyle(.red)}}.navigationTitle("Project note").toolbar{ToolbarItem(placement:.cancellationAction){Button("Cancel"){dismiss()}};ToolbarItem(placement:.confirmationAction){Button("Save"){Task{await save(false)}}.disabled(!model.canWrite)}}.confirmationDialog("Delete note?",isPresented:$confirm){Button("Delete",role:.destructive){Task{await save(true)}}}.onAppear{name=request.name;bodyText=request.bodyText}}}
    func save(_ delete:Bool)async{
        guard delete || (!name.isEmpty && name.count<=150 && bodyText.count<=20000) else{error="Enter a title and up to 20,000 characters.";return}
        let ok=await model.modify{s in
            guard let i=DataRules.rows(s,"projects").firstIndex(where:{DataRules.id($0)==projectID})else{throw APIError.invalidData}
            var projects=DataRules.rows(s,"projects"),notes=DataRules.rows(projects[i],"projectNotes")
            if let nid=request.recordID,let j=notes.firstIndex(where:{DataRules.id($0)==nid}){if delete{notes.remove(at:j)}else{notes[j]["name"]=name;notes[j]["body"]=bodyText}}
            else if request.recordID==nil && notes.count<100{notes.append(["id":try DataRules.next(&s),"name":name,"body":bodyText])}else{throw APIError.invalidChange("Note not found or project note limit reached.")}
            projects[i]["projectNotes"]=notes;s["projects"]=projects
        }
        if ok{dismiss()}else{error=model.notice}
    }
}

struct ArchivedRecordsPanel:View{
    @EnvironmentObject var model:Workspace
    let key:String
    @State private var expanded=false
    var body:some View{
        let items=DataRules.rows(model.state,"archivedRecords").filter{$0["kind"] as? String==key}.compactMap{$0["record"] as? Object}.map(Record.init(raw:))
        if !items.isEmpty{
            DisclosureGroup("Archived (\(items.count))",isExpanded:$expanded){
                ForEach(items){r in HStack{Text(r.name);Spacer();Button("Restore"){Task{_ = await model.modify{s in try DataRules.restore(&s,key:key,id:r.id)}}}.disabled(!model.canWrite)}}
            }.skyCard()
        }
    }
}
