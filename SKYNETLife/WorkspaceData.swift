import Foundation
import SwiftUI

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
    static func remove(_ state: inout Object, key: String, id: Int) throws {
        var rows = Self.rows(state,key)
        guard let i = rows.firstIndex(where:{ Self.id($0)==id }) else { throw APIError.invalidChange("Item no longer exists.") }
        rows.remove(at:i); state[key]=rows
    }
    static var calendar: Calendar { var c=Calendar(identifier:.gregorian); c.timeZone=TimeZone(identifier:"Europe/London")!; c.firstWeekday=2; return c }
    static func day(_ date:Date) -> String { let f=DateFormatter(); f.calendar=calendar; f.timeZone=calendar.timeZone; f.locale=Locale(identifier:"en_US_POSIX"); f.dateFormat="yyyy-MM-dd"; return f.string(from:date) }
    static func date(_ day:String) -> Date? { let f=DateFormatter(); f.calendar=calendar; f.timeZone=calendar.timeZone; f.locale=Locale(identifier:"en_US_POSIX"); f.dateFormat="yyyy-MM-dd"; f.isLenient=false; return f.date(from:day) }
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
extension Workspace {
    var xp:Int { DataRules.xp(state,today:today) }
    var level:Int { xp/100+1 }
    var rank:String { let ranks=["Shire Wanderer","Trail Companion","Ranger of the Wild","Guardian of the Realm","Keeper of the Light","Legend of the Age"];return ranks[min(ranks.count-1,(level-1)/5)] }
    func record(_ key:String,_ id:Int)->Record?{records(key).first{$0.id==id}}
    func strings(_ key:String, fallback:[String])->[String] { let a=state[key] as? [String] ?? [];return a.isEmpty ? fallback:a }
    func preference(_ key:String,_ fallback:String)->String { (state["prefs"] as? Object)?[key] as? String ?? fallback }
    func toggleHabit(_ id:Int,day:String) async {
        guard day<=today else{return}
        _ = await modify { s in try DataRules.update(&s,key:"habits",id:id) { h in
            guard DataRules.scheduled(h,day) else { throw APIError.invalidChange("Not scheduled on this day.") }
            var checks=h["checks"] as? [String:Bool] ?? [:];let key=DataRules.period(h,day);checks[key] = !(checks[key] ?? false);h["checks"]=checks
        }}
    }
    func projectKey(_ id:Int) async -> String? {
        if let key=record("projects",id)?.raw["fileKey"] as? String, !key.isEmpty{return key}
        let key=UUID().uuidString.replacingOccurrences(of:"-",with:"").lowercased()
        let saved=await modify { s in try DataRules.update(&s,key:"projects",id:id){$0["fileKey"]=key} }
        return saved ? key:nil
    }
}
