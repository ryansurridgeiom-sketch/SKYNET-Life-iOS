import SwiftUI
struct Gear:Identifiable {
    let id:String,name:String,slot:String
    let level:Int,resolve:Int,vitality:Int,focus:Int
    static let all:[Gear]=[
        Gear(id:"trail-blade",name:"Trailwarden Blade",slot:"Weapon",level:5,resolve:3,vitality:0,focus:1), 
        Gear(id:"wanderer-cloak",name:"Wanderer’s Cloak",slot:"Armour",level:5,resolve:0,vitality:3,focus:1), 
        Gear(id:"oak-shield",name:"Oakheart Shield",slot:"Relic",level:10,resolve:1,vitality:4,focus:0), 
        Gear(id:"wayfinder-compass",name:"Wayfinder Compass",slot:"Relic",level:10,resolve:1,vitality:0,focus:4), 
        Gear(id:"silver-lantern",name:"Silver Lantern",slot:"Trinket",level:15,resolve:2,vitality:0,focus:5), 
        Gear(id:"mountain-boots",name:"Mountainkeeper Boots",slot:"Trinket",level:15,resolve:0,vitality:5,focus:2), 
        Gear(id:"dawn-sword",name:"Dawnbreak Blade",slot:"Weapon",level:20,resolve:7,vitality:0,focus:2), 
        Gear(id:"dusk-mail",name:"Duskwarden Mail",slot:"Armour",level:20,resolve:0,vitality:7,focus:2), 
        Gear(id:"scholar-sigil",name:"Scholar’s Sigil",slot:"Relic",level:25,resolve:1,vitality:2,focus:8), 
        Gear(id:"iron-aegis",name:"Ironroot Aegis",slot:"Relic",level:25,resolve:2,vitality:8,focus:1), 
        Gear(id:"sunstone",name:"Sunstone of Resolve",slot:"Trinket",level:30,resolve:5,vitality:2,focus:6), 
        Gear(id:"forest-charm",name:"Forestheart Charm",slot:"Trinket",level:30,resolve:2,vitality:6,focus:5), 
        Gear(id:"star-sword",name:"Starforged Blade",slot:"Weapon",level:35,resolve:12,vitality:1,focus:3), 
        Gear(id:"moon-armour",name:"Moonwoven Armour",slot:"Armour",level:35,resolve:1,vitality:12,focus:3), 
        Gear(id:"north-star",name:"Northstar Relic",slot:"Relic",level:40,resolve:4,vitality:2,focus:12), 
        Gear(id:"stoneheart",name:"Stoneheart Relic",slot:"Relic",level:40,resolve:4,vitality:12,focus:2), 
        Gear(id:"everlight",name:"Everlight Talisman",slot:"Trinket",level:45,resolve:8,vitality:3,focus:9), 
        Gear(id:"deepwood",name:"Deepwood Talisman",slot:"Trinket",level:45,resolve:3,vitality:9,focus:8), 
        Gear(id:"ageblade",name:"Blade of the Last Dawn",slot:"Weapon",level:50,resolve:18,vitality:3,focus:5), 
        Gear(id:"ageplate",name:"Armour of the First Light",slot:"Armour",level:50,resolve:3,vitality:18,focus:5), 
    ]
}
struct ArenaBattle {
    let level:Int,maxHP:Int,maxBoss:Int,resolve:Int,vitality:Int,focus:Int
    var hp:Int,bossHP:Int,turn=0
    var log=""
    var stance:String{["Exposed","Charging","Warded"][(turn+level/5-1)%3]}
    var ended:Bool{hp==0 || bossHP==0}
    init(level:Int,resolve:Int,vitality:Int,focus:Int){
        self.level=level;self.resolve=resolve;self.vitality=vitality;self.focus=focus
        maxHP=30+vitality*2;hp=maxHP;maxBoss=16+level*2;bossHP=maxBoss
    }
    mutating func move(_ move:String){
        guard !ended else{return}
        let match=["Exposed":"strike","Charging":"guard","Warded":"focus"][stance]==move
        let base=move=="strike" ? 6+resolve:move=="focus" ? 5+focus:4+vitality/2
        let multiplier=match ? 1.65:stance=="Warded" && move=="strike" ? 0.55:1
        let damage=max(1,Int((Double(base)*multiplier).rounded()))
        bossHP=max(0,bossHP-damage)
        log=(match ? "Perfect counter! ":"")+move.capitalized+" deals "+String(damage)+" damage."
        if bossHP==0{log+=" Victory!";turn+=1;return}
        let attack=5+level/5+(stance=="Charging" ? 4:0)
        let block=move=="guard" ? (match ? attack:Int(ceil(Double(attack)*0.55))):0
        let hurt=max(0,attack-vitality/4-block-(match && move=="focus" ? 3:0))
        hp=max(0,hp-hurt);turn+=1;log+=hurt>0 ? " Guardian deals "+String(hurt)+" damage.":" You deflect the attack."
    }
}
struct AdventurePage:View {
    @EnvironmentObject var model:Workspace
    @State private var battle:ArenaBattle?
    @State private var expanded=false
    let bosses=["The Briar Warden","Hollowstone Sentinel","Keeper of the Frost Pass","The Cinder Knight","The Ironwood Colossus","Wyrm of the Sunken Halls","The Starless Regent","The Northwind Giant","The Dusk Herald","Dragon of the Last Dawn"]
    var claims:Object{model.state["adventureClaims"] as? Object ?? [:]}
    var victories:Object{model.state["adventureVictories"] as? Object ?? [:]}
    var equipped:Object{model.state["adventureEquipped"] as? Object ?? [:]}
    var owned:[Gear]{Gear.all.filter{claims[String($0.level)] as? String==$0.id}}
    var active:[Gear]{owned.filter{equipped[$0.slot] as? String==$0.id}}
    var stats:(Int,Int,Int){let base=5+(model.level-1)/5;return(base+active.reduce(0){$0+$1.resolve},base+active.reduce(0){$0+$1.vitality},base+active.reduce(0){$0+$1.focus})}
    var body:some View{
        VStack(alignment:.leading,spacing:10){
            DisclosureGroup("Character & adventure",isExpanded:$expanded){
                HStack{stat("Resolve",stats.0);stat("Vitality",stats.1);stat("Focus",stats.2)}
                ForEach(["Weapon","Armour","Relic","Trinket"],id:\.self){slot in HStack{Text(slot).font(.caption);Spacer();Text(active.first{$0.slot==slot}?.name ?? "Empty").font(.caption).foregroundStyle(Theme.muted)}}
                if let b=battle{
                    VStack(alignment:.leading,spacing:8){
                        Text(bosses[b.level/5-1]).font(.headline)
                        Text(b.bossHP==0 ? "Victory":b.hp==0 ? "Defeat — free retry":"Round "+String(b.turn+1)+" · "+b.stance).foregroundStyle(Theme.gold)
                        Text("Health "+String(b.hp)+" / "+String(b.maxHP)).font(.caption);ProgressView(value:Double(b.hp),total:Double(b.maxHP)).tint(.green)
                        Text("Guardian "+String(b.bossHP)+" / "+String(b.maxBoss)).font(.caption);ProgressView(value:Double(b.bossHP),total:Double(b.maxBoss)).tint(.orange)
                        if !b.ended{HStack{ForEach(["strike","guard","focus"],id:\.self){move in Button(move.capitalized){Task{await hit(move)}}.buttonStyle(.bordered).disabled(!model.canWrite)}}}
                        Text(b.log).font(.caption)
                        Button("Close battle"){battle=nil}
                    }.padding(.vertical,8)
                }
                ForEach(Array(stride(from:5,through:50,by:5)),id:\.self){level in
                    let choices=Gear.all.filter{$0.level==level}
                    VStack(alignment:.leading,spacing:4){
                        Text("Level "+String(level)+" · "+bosses[level/5-1]).font(.subheadline.bold())
                        if let claim=owned.first(where:{$0.level==level}){Text(claim.name).foregroundStyle(Theme.gold).font(.caption)}
                        else if victories[String(level)] != nil && model.level>=level{ForEach(choices){gear in Button("Claim "+gear.name){Task{await claim(gear)}}.disabled(!model.canWrite)}}
                        else if model.level>=level{Button("Fight guardian"){let s=stats;battle=ArenaBattle(level:level,resolve:s.0,vitality:s.1,focus:s.2)}.disabled(!model.canWrite)}
                        else{Text(String(max(0,(level-1)*100-model.xp))+" XP to unlock").font(.caption).foregroundStyle(Theme.muted)}
                    }.padding(.vertical,4)
                }
                Text("Inventory").font(.headline)
                ForEach(owned){gear in HStack{Text(gear.name).font(.caption);Spacer();Button(equipped[gear.slot] as? String==gear.id ? "Unequip":"Equip"){Task{await equip(gear)}}.font(.caption).disabled(!model.canWrite)}}
            }
        }.skyCard()
    }
    func stat(_ name:String,_ value:Int)->some View{VStack{Text(String(value)).font(.headline);Text(name).font(.caption)}.frame(maxWidth:.infinity)}
    func hit(_ move:String)async{
        guard var b=battle,!b.ended,model.level>=b.level,victories[String(b.level)]==nil,claims[String(b.level)]==nil else{return}
        b.move(move)
        if b.bossHP==0{
            let good=await model.modify{s in
                var victories=s["adventureVictories"] as? Object ?? [:]
                guard DataRules.xp(s,today:model.today)/100+1>=b.level,victories[String(b.level)]==nil,(s["adventureClaims"] as? Object ?? [:])[String(b.level)]==nil else{throw APIError.invalidChange("Guardian status changed.")}
                victories[String(b.level)]=["date":model.today,"turns":b.turn];s["adventureVictories"]=victories
            }
            if !good{battle=nil;return}
        }
        battle=b
    }
    func claim(_ g:Gear)async{
        _ = await model.modify{s in var claims=s["adventureClaims"] as? Object ?? [:],eq=s["adventureEquipped"] as? Object ?? [:];guard claims[String(g.level)]==nil,(s["adventureVictories"] as? Object ?? [:])[String(g.level)] != nil,DataRules.xp(s,today:model.today)/100+1>=g.level else{throw APIError.invalidChange("Reward unavailable.")};claims[String(g.level)]=g.id;eq[g.slot]=g.id;s["adventureClaims"]=claims;s["adventureEquipped"]=eq}
    }
    func equip(_ g:Gear)async{
        _ = await model.modify{s in guard (s["adventureClaims"] as? Object ?? [:])[String(g.level)] as? String==g.id else{throw APIError.invalidData};var eq=s["adventureEquipped"] as? Object ?? [:];if eq[g.slot] as? String==g.id{eq.removeValue(forKey:g.slot)}else{eq[g.slot]=g.id};s["adventureEquipped"]=eq}
    }
}
