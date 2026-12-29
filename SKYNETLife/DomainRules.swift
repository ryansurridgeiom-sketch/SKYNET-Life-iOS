import Foundation

struct Record: Identifiable {
    let raw: [String: Any]
    var id: Int { raw["id"] as? Int ?? -1 }
    func text(_ key: String) -> String { raw[key] as? String ?? "" }
    func flag(_ key: String) -> Bool { raw[key] as? Bool ?? false }
    func number(_ key: String) -> Double { (raw[key] as? NSNumber)?.doubleValue ?? 0 }
    func rows(_ key: String) -> [Record] { (raw[key] as? [[String: Any]] ?? []).map(Record.init(raw:)) }
    var name: String { text("name") }
}

enum APIError: LocalizedError {
    case invalidAddress, invalidData, unauthorized, throttled, conflict, status(Int), invalidChange(String)
    var errorDescription: String? {
        switch self {
        case .invalidAddress: return "Enter your trusted HTTPS Tailscale server address."
        case .invalidData: return "The server returned an unexpected response."
        case .unauthorized: return "Incorrect PIN or expired session. Unlock again."
        case .throttled: return "Too many attempts. Wait a minute before trying again."
        case .conflict: return "Another device changed your workspace. Refresh and try again."
        case .invalidChange(let message): return message
        case .status(let code): return "The server returned HTTP \(code)."
        }
    }
}

typealias Object = [String: Any]
enum DataRules {
    static func rows(_ state: Object, _ key: String) -> [Object] { state[key] as? [Object] ?? [] }
    static func id(_ obj: Object) -> Int { obj["id"] as? Int ?? -1 }
    static func next(_ state: inout Object) throws -> Int {
        guard let n = state["next"] as? Int, n >= 0, n < Int.max-1 else { throw APIError.invalidData }
        state["next"] = n+1; return n
    }
    static func update(_ state: inout Object, key: String, id: Int, edit: (inout Object) throws -> Void) throws {
        var rows = Self.rows(state,key)
        guard let i = rows.firstIndex(where:{ Self.id($0)==id }) else { throw APIError.invalidChange("This item no longer exists.") }
        try edit(&rows[i]); state[key] = rows
    }
    static func upsert(_ state: inout Object, key: String, id: Int?, fields: Object) throws {
        if let id { try update(&state,key:key,id:id) { row in for (k,v) in fields { row[k]=v } } }
        else { var values = fields; values["id"] = try next(&state); var rows = Self.rows(state,key); rows.append(values); state[key]=rows }
    }
    static func archive(_ state: inout Object, key: String, id: Int, date: String) throws {
        var rows = Self.rows(state,key)
        guard let i = rows.firstIndex(where:{ Self.id($0)==id }) else { throw APIError.invalidChange("Item no longer exists.") }
        let item = rows.remove(at:i)
        var archived = Self.rows(state,"archivedRecords")
        archived.append(["kind":key,"record":item,"date":date]); state[key]=rows; state["archivedRecords"]=archived
    }
    static func restore(_ state: inout Object, key: String, id: Int) throws {
        var archived=rows(state,"archivedRecords"), active=rows(state,key)
        guard !active.contains(where:{Self.id($0)==id}),
              let index=archived.firstIndex(where:{$0["kind"] as? String==key && Self.id($0["record"] as? Object ?? [:])==id}),
              let record=archived[index]["record"] as? Object else{throw APIError.invalidChange("Item already restored or no longer exists.")}
        active.append(record); archived.remove(at:index); state[key]=active; state["archivedRecords"]=archived
    }
    static func remove(_ state: inout Object, key: String, id: Int) throws {
        var rows = Self.rows(state,key)
        guard let i = rows.firstIndex(where:{ Self.id($0)==id }) else { throw APIError.invalidChange("Item no longer exists.") }
        rows.remove(at:i); state[key]=rows
    }
    static var calendar: Calendar { var c=Calendar(identifier:.gregorian); c.timeZone=TimeZone(identifier:"Europe/London")!; c.firstWeekday=2; return c }
    static func day(_ date:Date) -> String { let f=DateFormatter(); f.calendar=calendar; f.timeZone=calendar.timeZone; f.locale=Locale(identifier:"en_US_POSIX"); f.dateFormat="yyyy-MM-dd"; return f.string(from:date) }
    static func date(_ day:String) -> Date? { let f=DateFormatter(); f.calendar=calendar; f.timeZone=calendar.timeZone; f.locale=Locale(identifier:"en_US_POSIX"); f.dateFormat="yyyy-MM-dd"; f.isLenient=false; guard let d=f.date(from:day),f.string(from:d)==day else{return nil};return d }
    static func shift(_ day:String,_ by:Int) -> String { guard let d=date(day),let value=calendar.date(byAdding:.day,value:by,to:d) else{return day};return Self.day(value) }
    static let weekdays=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"]
    static func scheduled(_ h:Object,_ day:String) -> Bool {
        guard h["freq"] as? String == "Selected days" else { return true }
        guard let d=date(day) else{return false}; return (h["days"] as? [String] ?? []).contains(weekdays[calendar.component(.weekday,from:d)-1])
    }
    static func period(_ h:Object,_ day:String) -> String {
        switch h["freq"] as? String {
        case "Monthly": return String(day.prefix(7))
        case "Weekly": guard let d=date(day) else{return day}; return shift(day,-((calendar.component(.weekday,from:d)+5)%7))
        default:return day
        }
    }
    static func previous(_ h:Object,_ key:String) -> String {
        switch h["freq"] as? String {
        case "Monthly": guard let d=date(key+"-01"),let m=calendar.date(byAdding:.month,value:-1,to:d) else{return ""};return String(day(m).prefix(7))
        case "Weekly":return shift(key,-7)
        case "Selected days": for i in 1...7 { let d=shift(key,-i); if scheduled(h,d){return d} };return shift(key,-1)
        default:return shift(key,-1)
        }
    }
    static func checked(_ h:Object,_ day:String)->Bool { (h["checks"] as? [String:Bool] ?? [:])[period(h,day)] == true }
    static func points(_ h:Object,today:String,reset:Object?) -> Int {
        let freq=h["freq"] as? String ?? "Daily", maxKey=period(h,today)
        let resetDate=reset?["date"] as? String, cutoff=resetDate.map { period(h,$0) }
        let skip=(reset?["skipCurrent"] as? [String] ?? []).contains("\(id(h)):"+freq)
        let valid=(h["checks"] as? [String:Bool] ?? [:]).filter { k,v in
            v && k <= maxKey && k.range(of:freq=="Monthly" ? "^\\d{4}-\\d{2}$":"^\\d{4}-\\d{2}-\\d{2}$",options:.regularExpression) != nil && (cutoff == nil || k > cutoff! || (k == cutoff! && !skip))
        }.keys.sorted()
        let base=freq=="Monthly" ? 75 : freq=="Weekly" ? 30 : 10
        var last="",streak=0,total=0
        for key in valid { streak = last == previous(h,key) ? streak+1 : 1; total += base+min(20,max(0,streak-1)*2); last=key }
        return total
    }
    static func habitXP(_ h:Object,today:String,reset:Object?) -> Int {
        var total=points(h,today:today,reset:reset)
        for (freq,checks) in h["historyByFreq"] as? [String:[String:Bool]] ?? [:] where freq != (h["freq"] as? String) {
            var copy=h; copy["freq"]=freq;copy["checks"]=checks; total += points(copy,today:today,reset:reset)
        }
        return total
    }
    static func xp(_ state:Object,today:String)->Int {
        let reset=state["adventureReset"] as? Object
        let habits=rows(state,"habits")+rows(state,"archivedRecords").filter{$0["kind"] as? String=="habits"}.compactMap{$0["record"] as? Object}
        let food=Set(rows(state,"foods").compactMap{$0["date"] as? String}.filter { d in
            guard d <= today else{return false}
            guard let r=reset?["date"] as? String else{return true}
            return d>r || (d==r && reset?["skipFoodToday"] as? Bool != true)
        })
        return habits.reduce(food.count*5){$0+habitXP($1,today:today,reset:reset)}
    }
    static func eventOccurs(_ record:Record,_ day:String)->Bool {
        let start=record.text("date")
        if start==day{return true}
        return (record.text("repeat") == "Yearly" || record.text("type") == "Birthday") && start.count==10 && day>=start && start.suffix(6)==day.suffix(6)
    }
}

enum FinanceRules {
    static func recurring(_ r: Record) -> Bool { ["Weekly","Monthly","Yearly"].contains(r.text("repeat")) }
    static func isRent(_ r: Record) -> Bool {
        r.text("type") != "Income" && (r.text("cat").lowercased()=="rent" || r.name.trimmingCharacters(in:.whitespacesAndNewlines).lowercased()=="rent")
    }
    static func isBill(_ r: Record) -> Bool {
        guard r.text("type") != "Income" else{return false}
        return ["Bill","Direct debit","Standing order","Subscription"].contains(r.text("type")) || recurring(r) ||
            ["bills","utilities","insurance"].contains(r.text("cat").lowercased()) || isRent(r)
    }
    static func payment(_ r:Record,_ day:String)->Object?{
        let p=(r.raw["payments"] as? [String:Object] ?? [:])[day]
        if let p,p["paid"] as? Bool==true,let amount=p["amount"] as? NSNumber,amount.doubleValue.isFinite{return p}
        if p==nil,day==r.text("date"),r.flag("paid"){return ["paid":true,"amount":r.number("amount")]}
        return nil
    }
    static func missed(_ r:Record,_ day:String)->Bool{
        let p=(r.raw["payments"] as? [String:Object] ?? [:])[day] ?? [:]
        return p["manualUnpaid"] as? Bool == true || (p["paid"] as? Bool==false && day != r.text("date") && p["manualUnpaid"] as? Bool != false)
    }
    static func monthlyDate(_ date:String,payDay:Int)->String{
        guard date.count==10,let start=DataRules.date(String(date.prefix(7))+"-01"),
              let count=DataRules.calendar.range(of:.day,in:.month,for:start)?.count else{return date}
        return String(date.prefix(7))+"-"+String(format:"%02d",min(max(1,payDay),count))
    }
    static func dates(_ r:Record,month:Date)->[String]{
        let anchor=r.text("date"),repeatMode=r.text("repeat"),end=r.text("end")
        guard let first=DataRules.date(anchor),
              let start=DataRules.calendar.date(from:DataRules.calendar.dateComponents([.year,.month],from:month)),
              let count=DataRules.calendar.range(of:.day,in:.month,for:start)?.count else{return []}
        let monthKey=String(DataRules.day(start).prefix(7))
        if repeatMode=="Monthly" {
            guard monthKey>=String(anchor.prefix(7)) else{return []}
            let receipts=Set(Array((r.raw["payments"] as? [String:Object] ?? [:]).keys)+[anchor]).filter{
                $0.hasPrefix(monthKey+"-") && $0.count==10 && DataRules.date($0) != nil && payment(r,$0) != nil
            }
            let due=r.number("payDay")
            let day=due.isFinite && due>=1 && due<=31 && due.rounded()==due ? Int(due):(Int(anchor.suffix(2)) ?? 1)
            let candidates=receipts.isEmpty ? [monthlyDate(monthKey+"-01",payDay:day)]:Array(receipts)
            return candidates.filter{end.isEmpty || $0<=end}.sorted()
        }
        return (1...count).compactMap{n -> String? in
            guard let d=DataRules.calendar.date(byAdding:.day,value:n-1,to:start) else{return nil}
            let key=DataRules.day(d)
            guard key>=anchor,end.isEmpty || key<=end else{return nil}
            switch repeatMode {
            case "Weekly":let delta=DataRules.calendar.dateComponents([.day],from:first,to:d).day ?? -1;return delta>=0 && delta%7==0 ? key:nil
            case "Yearly":return key.dropFirst(5).prefix(2)==anchor.dropFirst(5).prefix(2) && n==min(count,Int(anchor.suffix(2)) ?? 1) ? key:nil
            default:return key==anchor ? key:nil
            }
        }
    }
    static func sum(_ amounts:[Double])->Double { amounts.reduce(0.0){$0+($1*100).rounded()}/100 }
}
