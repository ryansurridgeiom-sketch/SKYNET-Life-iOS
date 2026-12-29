import Foundation

@main struct DomainChecks {
    static func require(_ condition: @autoclosure () -> Bool, _ label: String) {
        guard condition() else { fatalError("Domain regression: "+label) }
        print("PASS "+label)
    }
    static func main() throws {
        let month = DataRules.date("2027-02-01")!
        let monthly = Record(raw:["id":1,"name":"Rent","type":"Expense","cat":"Rent","repeat":"Monthly","date":"2027-01-31","payDay":31,"amount":125.50])
        require(FinanceRules.dates(monthly,month:month)==["2027-02-28"],"monthly end-of-month clamp")
        require(FinanceRules.monthlyDate("2028-02-01",payDay:31)=="2028-02-29","leap year")
        var paid=monthly.raw
        paid["payments"]=["2027-02-20":["paid":true,"amount":120.0]]
        let receipt=Record(raw:paid)
        require(FinanceRules.dates(receipt,month:month)==["2027-02-20"],"confirmed date replaces scheduled date")
        require((FinanceRules.payment(receipt,"2027-02-20")?["amount"] as? NSNumber)?.doubleValue==120,"confirmed amount retained")
        paid["payments"]=["2027-02-28":["paid":false,"manualUnpaid":true]]
        require(FinanceRules.missed(Record(raw:paid),"2027-02-28"),"manual unpaid")
        require(FinanceRules.dates(Record(raw:paid),month:month)==["2027-02-28"],"unpaid keeps due date")
        require(FinanceRules.isBill(Record(raw:["type":"Expense","cat":"Insurance","repeat":"Never"])),"insurance is a bill")
        require(FinanceRules.sum([0.1,0.2,4.99])==5.29,"currency sum")
        let weekly=Record(raw:["repeat":"Weekly","date":"2026-12-03","end":"2026-12-24"])
        require(FinanceRules.dates(weekly,month:DataRules.date("2026-12-01")!)==["2026-12-03","2026-12-10","2026-12-17","2026-12-24"],"weekly end date")
        require(DataRules.date("2027-02-30")==nil,"invalid calendar date")
        let habit:Object=["id":7,"name":"Test","freq":"Daily","checks":["2026-12-01":true,"2026-12-02":true,"2026-12-03":true]]
        require(DataRules.habitXP(habit,today:"2026-12-03",reset:nil)==36,"habit streak")
        require(DataRules.habitXP(habit,today:"2026-12-03",reset:["date":"2026-12-02","skipCurrent":["7:Daily"]])==10,"XP reset exclusion")
        require(DataRules.eventOccurs(Record(raw:["date":"2026-12-03","type":"Birthday"]),"2027-12-03"),"annual birthday")
        var state:Object=["next":8,"habits":[habit],"foods":[["date":"2026-12-03"],["date":"2026-12-03"]],"vaultCipher":["ciphertext":"unchanged"]]
        require(DataRules.xp(state,today:"2026-12-03")==41,"food XP once per day")
        try DataRules.archive(&state,key:"habits",id:7,date:"2026-12-03")
        require(DataRules.xp(state,today:"2026-12-03")==41,"archived XP retained")
        try DataRules.restore(&state,key:"habits",id:7)
        require(DataRules.rows(state,"habits").count==1,"restore once")
        try DataRules.upsert(&state,key:"habits",id:7,fields:["name":"Edited"])
        require((DataRules.rows(state,"habits")[0]["checks"] as? [String:Bool])?.count==3,"edit preserves history")
        require((state["vaultCipher"] as? [String:String])?["ciphertext"]=="unchanged","vault untouched")
        print("Native domain checks complete.")
    }
}
