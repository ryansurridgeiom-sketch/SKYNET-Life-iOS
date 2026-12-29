import Foundation
import SwiftUI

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
