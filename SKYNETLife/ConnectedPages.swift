import SwiftUI
import Foundation
import UniformTypeIdentifiers
import UIKit

struct CalendarPage:View{
    @EnvironmentObject var model:Workspace
    @State private var day=Date()
    @State private var edit:EditorRequest?
    @State private var filter="All"
    @State private var cat="All"
    @State private var target:Record?
    var date:String{DataRules.day(day)}
    var start:Date{DataRules.calendar.date(from:DataRules.calendar.dateComponents([.year,.month],from:day)) ?? day}
    var body:some View{
        HStack{Button{shift(-1)}label:{Image(systemName:"chevron.left")};Spacer();Text(start.formatted(.dateTime.month(.wide).year())).font(.headline);Spacer();Button{shift(1)}label:{Image(systemName:"chevron.right")};Button{edit=EditorRequest(key:"events",defaults:["date":date])}label:{Image(systemName:"plus.circle.fill").font(.title2)}.disabled(!model.canWrite)}
        let weekday=DataRules.calendar.component(.weekday,from:start)
        let sunday=model.state["calendarStart"] as? String=="Sunday"
        let padding=sunday ? weekday-1:(weekday+5)%7
        let count=DataRules.calendar.range(of:.day,in:.month,for:start)?.count ?? 30
        LazyVGrid(columns:Array(repeating:GridItem(.flexible(),spacing:4),count:7),spacing:6){
            ForEach(0..<7,id:\.self){idx in Text((sunday ? ["S","M","T","W","T","F","S"]:["M","T","W","T","F","S","S"])[idx]).font(.caption2).foregroundStyle(Theme.muted)}
            ForEach(0..<padding,id:\.self){_ in Color.clear.frame(height:36)}
            ForEach(1...count,id:\.self){n in
                let d=DataRules.calendar.date(byAdding:.day,value:n-1,to:start) ?? start
                let k=DataRules.day(d)
                let has=model.records("events").contains{DataRules.eventOccurs($0,k)}
                Button{day=d}label:{VStack(spacing:3){Text("\(n)").font(.subheadline);Circle().fill(has ? Theme.blue:.clear).frame(width:5,height:5)}.frame(maxWidth:.infinity,minHeight:38).background(k==date ? Theme.blue.opacity(0.22):.clear,in:RoundedRectangle(cornerRadius:8))}.buttonStyle(.plain)
            }
        }.skyCard()
        HStack{Text(date).font(.headline);Spacer();Button("Today"){day=Date()}}
        Picker("Type",selection:$filter){ForEach(["All","Event","Birthday","To-do","Appointment","Reminder"],id:\.self){Text($0)}}
        Picker("Category",selection:$cat){ForEach(["All"]+model.strings("ecats",fallback:["Personal","SKYNET","Training","Work"]),id:\.self){Text($0)}}
        let events=model.records("events").filter{DataRules.eventOccurs($0,date) && (filter=="All" || $0.text("type")==filter) && (cat=="All" || $0.text("cat")==cat)}
        if events.isEmpty{Text("No events on this day").foregroundStyle(Theme.muted).skyCard()}
        ForEach(events){r in HStack{VStack(alignment:.leading){Text(r.name).font(.headline);Text(r.text("type")+" · "+r.text("cat")).font(.caption).foregroundStyle(Theme.muted)};Spacer();Button{edit=EditorRequest(key:"events",recordID:r.id)}label:{Image(systemName:"pencil")}.disabled(!model.canWrite);Button(role:.destructive){target=r}label:{Image(systemName:"archivebox")}.disabled(!model.canWrite)}.skyCard()}
        HStack{Button("Add birthday"){edit=EditorRequest(key:"events",defaults:["type":"Birthday","date":date,"repeat":"Yearly"])};Spacer();Button("Quick add event"){edit=EditorRequest(key:"events",defaults:["type":"Event","date":date])}}.disabled(!model.canWrite)
        Color.clear.frame(height:1).sheet(item:$edit){RecordEditor(request:$0)}.confirmationDialog("Archive event?",isPresented:Binding(get:{target != nil},set:{if !$0{target=nil}}),titleVisibility:.visible){Button("Archive",role:.destructive){if let r=target{Task{_ = await model.modify{s in try DataRules.archive(&s,key:"events",id:r.id,date:model.today)}}};target=nil}}
    }
    func shift(_ n:Int){day=DataRules.calendar.date(byAdding:.month,value:n,to:start) ?? day}
}
struct FoodPage:View{
    @EnvironmentObject var model:Workspace
    @State private var date=Date()
    @State private var editor:EditorRequest?
    @State private var selectedMeal=""
    @State private var goalEdit=false
    @State private var goal=""
    @State private var delete:Record?
    @State private var savedMeal=false
    var day:String{DataRules.day(date)}
    var body:some View{
        DatePicker("Food diary",selection:$date,displayedComponents:.date)
        let foods=model.records("foods").filter{$0.text("date")==day}
        let total=foods.reduce(0.0){$0+$1.number("kcal")}
        VStack(alignment:.leading,spacing:9){
            HStack{Text("\(total.formatted(.number.precision(.fractionLength(0)))) kcal").font(.largeTitle.bold());Spacer();Button("Goal"){goal=(model.state["goal"] as? NSNumber)?.stringValue ?? "";goalEdit=true}.disabled(!model.canWrite)}
            let g=(model.state["goal"] as? NSNumber)?.doubleValue ?? 0
            if g>0{ProgressView(value:min(g,total),total:g);Text("Personal goal: \(Int(g)) kcal").font(.caption).foregroundStyle(Theme.muted)}
            LazyVGrid(columns:[GridItem(.flexible()),GridItem(.flexible())]){ForEach(["protein","carbs","fat","fibre"],id:\.self){k in let label=k.capitalized; let known=foods.filter{$0.raw[k] is NSNumber};VStack(alignment:.leading){Text(label).font(.caption);Text(known.isEmpty ? "—":"\(known.reduce(0.0){$0+$1.number(k)}.formatted(.number.precision(.fractionLength(1)))) g").font(.headline);if known.count<foods.count{Text("Incomplete").font(.caption2).foregroundStyle(Theme.muted)}}.frame(maxWidth:.infinity,alignment:.leading)}}
        }.skyCard()
        ForEach(model.strings("meals",fallback:["Breakfast","Dinner","Tea","Snacks"]),id:\.self){meal in
            VStack(alignment:.leading,spacing:10){
                HStack{Text(meal).font(.headline);Spacer();Button{editor=EditorRequest(key:"foods",defaults:["meal":meal,"date":day])}label:{Image(systemName:"plus.circle")}.disabled(!model.canWrite);Button{selectedMeal=meal;savedMeal=true}label:{Image(systemName:"book.closed")}.disabled(!model.canWrite)}
                ForEach(foods.filter{$0.text("meal")==meal}){f in HStack{Text(f.name);Spacer();Text("\(f.number("kcal").formatted(.number.precision(.fractionLength(0)))) kcal").font(.caption).foregroundStyle(Theme.muted);Button{editor=EditorRequest(key:"foods",recordID:f.id)}label:{Image(systemName:"pencil")}.disabled(!model.canWrite);Button(role:.destructive){delete=f}label:{Image(systemName:"trash")}.disabled(!model.canWrite)}.font(.subheadline)}
                if foods.allSatisfy({$0.text("meal") != meal}){Text("No entries").foregroundStyle(Theme.muted).font(.caption)}
            }.skyCard()
        }
        Color.clear.frame(height:1).sheet(item:$editor){RecordEditor(request:$0)}
            .sheet(isPresented:$savedMeal){SavedMealPage(day:day,meal:selectedMeal)}
            .alert("Personal calorie goal",isPresented:$goalEdit){TextField("Goal (blank to clear)",text:$goal).keyboardType(.numberPad);Button("Cancel",role:.cancel){};Button("Save"){Task{_ = await model.modify{s in if goal.isEmpty{s["goal"]=""}else if let n=Double(goal),n.isFinite,n>0{s["goal"]=n}else{throw APIError.invalidChange("Enter a positive goal or leave blank.")}}}}}
            .confirmationDialog("Remove food entry?",isPresented:Binding(get:{delete != nil},set:{if !$0{delete=nil}})){Button("Delete",role:.destructive){if let r=delete{Task{_ = await model.modify{s in try DataRules.remove(&s,key:"foods",id:r.id)}}};delete=nil}}
    }
}
struct SavedMealPage:View{
    @EnvironmentObject var model:Workspace;@Environment(\.dismiss) var dismiss
    let day:String,meal:String
    @State private var newName=""
    @State private var create=false
    var body:some View{NavigationStack{List{
        Section("Saved meals"){ForEach(model.records("savedMeals")){r in Button{Task{let ok=await model.modify{s in var foods=DataRules.rows(s,"foods");for item in DataRules.rows(r.raw,"items"){var f=item;f["id"]=try DataRules.next(&s);f["date"]=day;f["meal"]=meal;f["name"]=(item["name"] as? String ?? "")+" ("+r.name+")";foods.append(f)};s["foods"]=foods};if ok{dismiss()}}}label:{VStack(alignment:.leading){Text(r.name);Text("\(r.rows("items").count) ingredients").font(.caption).foregroundStyle(Theme.muted)}}.disabled(!model.canWrite)}}
        Section("Create from this meal"){Button("Save current "+meal+" as a meal"){create=true}.disabled(!model.canWrite)}
    }.navigationTitle("Saved meals").toolbar{ToolbarItem(placement:.cancellationAction){Button("Done"){dismiss()}}}.alert("Saved meal name",isPresented:$create){TextField("Name",text:$newName);Button("Cancel",role:.cancel){};Button("Save"){Task{_ = await model.modify{s in let items=DataRules.rows(s,"foods").filter{$0["date"] as? String==day && $0["meal"] as? String==meal}.map{item -> Object in var x:Object=[:];for k in ["name","kcal","protein","carbs","fat","fibre"]{x[k]=item[k] ?? NSNull()};return x};guard !newName.trimmingCharacters(in:.whitespaces).isEmpty,!items.isEmpty else{throw APIError.invalidChange("Log food and enter a meal name first.")};try DataRules.upsert(&s,key:"savedMeals",id:nil,fields:["name":newName,"items":items])}}}}}}
}
struct FinanceOccurrence:Identifiable{
    let record:Record,day:String
    var id:String{"\(record.id):"+day}
    var payment:Object{(record.raw["payments"] as? [String:Object] ?? [:])[day] ?? [:]}
    var confirmed:Bool { payment["paid"] as? Bool == true || (payment.isEmpty && day==record.text("date") && record.flag("paid")) }
    var paid:Bool { if confirmed{return true};if payment["manualUnpaid"] as? Bool == true || (payment["paid"] as? Bool == false && day != record.text("date") && payment["manualUnpaid"] as? Bool != false){return false};return (record.text("repeat") != "Never" || ["Bill","Direct debit","Standing order","Subscription","Income"].contains(record.text("type"))) && day<=DataRules.day(Date()) }
    var amount:Double{(payment["amount"] as? NSNumber)?.doubleValue ?? record.number("amount")}
}
struct FinancePage:View{
    @EnvironmentObject var model:Workspace
    @State private var month=Date()
    @State private var editor:EditorRequest?
    @State private var query=""
    var monthStart:Date{DataRules.calendar.date(from:DataRules.calendar.dateComponents([.year,.month],from:month)) ?? month}
    var occurrences:[FinanceOccurrence]{
        let count=DataRules.calendar.range(of:.day,in:.month,for:monthStart)?.count ?? 30
        var result:[FinanceOccurrence]=[]
        for r in model.records("money"){
            let anchor=r.text("date"),repeatMode=r.text("repeat"),end=r.text("end")
            guard let first=DataRules.date(anchor) else{continue}
            for n in 1...count{
                guard let d=DataRules.calendar.date(byAdding:.day,value:n-1,to:monthStart)else{continue}
                let key=DataRules.day(d)
                let paymentMap=r.raw["payments"] as? [String:Object] ?? [:]
                let paidDates=Set((paymentMap.filter{$0.value["paid"] as? Bool == true}.keys.map{$0}) + (r.flag("paid") && paymentMap[anchor]==nil ? [anchor]:[])).filter{$0.prefix(7)==key.prefix(7)}
                let explicit=paidDates.contains(key)
                let afterStart=repeatMode=="Monthly" ? key.prefix(7)>=anchor.prefix(7):key>=anchor
                guard afterStart && (end.isEmpty || key<=end) else{continue}
                let delta=DataRules.calendar.dateComponents([.day],from:first,to:d).day ?? -1
                let match:Bool
                switch repeatMode{
                case "Monthly":match=paidDates.isEmpty ? n==min(count,Int(r.number("payDay"))>0 ? Int(r.number("payDay")):Int(anchor.suffix(2)) ?? 1):explicit
                case "Weekly":match=delta>=0 && delta%7==0
                case "Yearly":match=key.dropFirst(5).prefix(2)==anchor.dropFirst(5).prefix(2) && n==min(count,Int(anchor.suffix(2)) ?? 1)
                default:match=key==anchor
                }
                if match{result.append(FinanceOccurrence(record:r,day:key))}
            }
        }
        return result.sorted{$0.day<$1.day}
    }
    var body:some View{
        if model.financePrivate{
            VStack(alignment:.leading){Label("Finance privacy mode",systemImage:"eye.slash").font(.headline);Text("Amounts are hidden on the workspace.").foregroundStyle(Theme.muted);Button("Show finances"){Task{_ = await model.modify{$0["financePrivate"]=false}}}.disabled(!model.canWrite)}.skyCard()
        }else{
            HStack{Button{shift(-1)}label:{Image(systemName:"chevron.left")};Spacer();Text(monthStart.formatted(.dateTime.month(.wide).year())).font(.headline);Spacer();Button{shift(1)}label:{Image(systemName:"chevron.right")};Button{editor=EditorRequest(key:"money",defaults:["date":DataRules.day(monthStart)])}label:{Image(systemName:"plus.circle.fill")}.disabled(!model.canWrite)}
            let all=occurrences
            let income=all.filter{$0.record.text("type")=="Income"}.reduce(0.0){$0+$1.amount},expenses=all.filter{$0.record.text("type") != "Income"}.reduce(0.0){$0+$1.amount}
            VStack(alignment:.leading,spacing:10){moneyRow("Scheduled income",income);moneyRow("Scheduled outgoing",expenses);moneyRow("Scheduled balance",income-expenses);Button("Hide finances"){Task{_ = await model.modify{$0["financePrivate"]=true}}}.disabled(!model.canWrite)}.skyCard()
            TextField("Find payment",text:$query).textFieldStyle(.roundedBorder)
            ForEach(all.filter{query.isEmpty || $0.record.name.localizedCaseInsensitiveContains(query)}){o in
                VStack(alignment:.leading,spacing:7){HStack{Text(o.record.name).font(.headline);Spacer();Text(o.amount.formatted(.currency(code:"GBP"))).font(.headline)};Text(o.day+" · "+o.record.text("type")+" · "+o.record.text("repeat")).font(.caption).foregroundStyle(Theme.muted)
                    HStack{Menu(o.confirmed ? "Confirmed":o.paid ? "Assumed paid":"Unpaid"){Button("Automatic by date"){Task{await setPaid(o,status:0)}};Button("Confirm paid"){Task{await setPaid(o,status:1)}};Button("Not paid"){Task{await setPaid(o,status:2)}}}.disabled(!model.canWrite);Spacer();Button("Edit schedule"){editor=EditorRequest(key:"money",recordID:o.record.id)}.disabled(!model.canWrite)}
                }.skyCard()
            }
            Color.clear.frame(height:1).sheet(item:$editor){RecordEditor(request:$0)}
        }
    }
    func moneyRow(_ title:String,_ v:Double)->some View{HStack{Text(title);Spacer();Text(v.formatted(.currency(code:"GBP"))).bold()}}
    func shift(_ n:Int){month=DataRules.calendar.date(byAdding:.month,value:n,to:monthStart) ?? month}
    func setPaid(_ o:FinanceOccurrence,status:Int)async{
        _ = await model.modify{s in try DataRules.update(&s,key:"money",id:o.record.id){r in
            var payments=r["payments"] as? [String:Object] ?? [:]
            if status==0{payments.removeValue(forKey:o.day)}else if status==1{payments[o.day]=["paid":true,"amount":o.amount]}else{payments[o.day]=["paid":false,"manualUnpaid":true]}
            r["payments"]=payments;if r["date"] as? String==o.day{r["paid"] = status==1}
        }}
    }
}
struct ServerPage:View{
    @EnvironmentObject var model:Workspace
    var body:some View{
        let d=model.serverStatus,i=model.inventory
        HStack{Text("Live server").font(.headline);Spacer();Button("Refresh"){Task{await model.refreshServer()}}.disabled(model.preview)}
        if d.isEmpty{Text("No live dashboard sample available.").foregroundStyle(Theme.muted).skyCard()}
        else{
            VStack(alignment:.leading,spacing:9){
                let sample=(d["sampled"] as? NSNumber)?.doubleValue ?? 0
                if sample>0{Text("Sample: "+Date(timeIntervalSince1970:sample).formatted()).font(.caption).foregroundStyle(Theme.muted)}
                display("CPU",d["cpu"].map{"\($0)%"} ?? "—")
                display("Load",d["load"].map{"\($0)"} ?? "—")
                display("Uptime",((d["uptime"] as? NSNumber).map{"\(Int($0.doubleValue/3600)) hours"}) ?? "—")
                ForEach(["memory","system","media"],id:\.self){k in if let r=d[k] as? Object{Text(k.capitalized).font(.headline);objectRows(r)}}
            }.skyCard()
            if let monitors=d["monitoring"] as? Object{ForEach(monitors.keys.sorted(),id:\.self){k in if let r=monitors[k] as? Object{VStack(alignment:.leading){Text(k.capitalized).font(.headline);objectRows(r)}.skyCard()}}}
            if let services=d["services"] as? Object{VStack(alignment:.leading){Text("Services").font(.headline);ForEach(services.keys.sorted(),id:\.self){k in display(k,(services[k] as? Bool).map{$0 ? "Reachable":"Offline"} ?? "Unknown")}}.skyCard()}
        }
        ForEach(["volumes","containers","units","devices","network","media_dirs"],id:\.self){key in
            if let rows=i[key] as? [Object],!rows.isEmpty{VStack(alignment:.leading,spacing:9){Text(key.replacingOccurrences(of:"_",with:" ").capitalized).font(.headline);ForEach(Array(rows.enumerated()),id:\.offset){_,r in DisclosureGroup(r["label"] as? String ?? r["name"] as? String ?? r["path"] as? String ?? "Item"){objectRows(r)}}}.skyCard()}
        }
        Color.clear.frame(height:1).task{guard !model.preview else{return};while !Task.isCancelled && model.unlocked{await model.refreshServer();let seconds=UInt64(Int(model.preference("serverRefresh","30")) ?? 30);do{try await Task.sleep(nanoseconds:max(15,min(60,seconds))*1_000_000_000)}catch{break}}}
    }
    func display(_ key:String,_ value:String)->some View{HStack(alignment:.top){Text(key).foregroundStyle(Theme.muted);Spacer();Text(value).multilineTextAlignment(.trailing)}.font(.subheadline)}
    func objectRows(_ obj:Object)->some View{ForEach(obj.keys.sorted(),id:\.self){k in if let v=obj[k] as? String{display(k,v)}else if let v=obj[k] as? NSNumber{display(k,v.stringValue)}else if let rows=obj[k] as? [Object]{DisclosureGroup(k+" (\(rows.count))"){ForEach(Array(rows.enumerated()),id:\.offset){_,r in Text(r.keys.sorted().compactMap{key in if let v=r[key] as? String{return key+": "+v};if let v=r[key] as? NSNumber{return key+": "+v.stringValue};return nil}.joined(separator:" · ")).font(.caption)}}}else if let a=obj[k] as? [String]{display(k,a.joined(separator:", "))}}}
}
