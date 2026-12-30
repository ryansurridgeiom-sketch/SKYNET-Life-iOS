// Actual V1.1.7 workspace functions with a mock DOM, two independently authenticated
// HTTPS clients and the real temporary Python server. No production credentials/data.
const vm=require('vm'),fs=require('fs'),https=require('https'),assert=require('node:assert/strict');
const origin=process.env.SKYNET_TEST_ORIGIN;
const source=fs.readFileSync(process.env.SKYNET_TEST_JS,'utf8').replace(/boot\(\);\s*\}\)\(\);\s*$/,"render=()=>{};refreshServer=()=>{};refreshFiles=()=>{};globalThis.t={boot,flushSave,refreshWorkspaceIfClean,snapshot,applyState,xpTotal,day,go,renderShopping,renderCalendar,renderFood,habitRow,shiftDay,resetAdventure,renderSettings,monthEvents,foodDay:()=>foodDay,calView:()=>calView,selectedDay:()=>selectedDay,totalFood,foodMacroSummary,mobileChrome,sidebarMarkup,dashboardCatalog,dashboardPicker,mobileQuick,phoneStatus,views,tab:()=>tab,status:()=>mobileSync};})();");
assert(source.includes('globalThis.t='));
function client(width){
 let cookie='';
 const nodes={},handlers={};
 function node(id){return nodes[id]??={innerHTML:'',textContent:'',style:{},addEventListener(n,f){if(id==='root')(handlers[n]??=[]).push(f)},querySelector:s=>node(s),querySelectorAll:()=>[],contains:()=>true,scrollIntoView(){}}}
 function fetch(path,options={}){
  return new Promise((resolve,reject)=>{
   const req=https.request(origin+path,{method:options.method||'GET',rejectUnauthorized:false,headers:{...(options.body?{'Content-Length':Buffer.byteLength(options.body)}:{}),...options.headers,...(cookie?{Cookie:cookie}:{}),...(options.method==='POST'?{Origin:origin}:{})}},res=>{
    const chunks=[];res.on('data',x=>chunks.push(x));res.on('end',()=>{
      if(res.headers['set-cookie'])cookie=res.headers['set-cookie'][0].split(';')[0];
      const body=Buffer.concat(chunks).toString();resolve({status:res.statusCode,ok:res.statusCode>=200&&res.statusCode<300,json:async()=>JSON.parse(body),text:async()=>body});
    });});req.on('error',reject);if(options.body)req.write(options.body);req.end();
  })
 }
 const ctx={window:{innerWidth:width,addEventListener(){}},document:{getElementById:()=>node('root'),activeElement:null},console,setInterval(){},setTimeout(){return 1},clearTimeout(){},confirm:()=>true,FormData:class{constructor(f){this.f=f}*[Symbol.iterator](){yield*Object.entries(this.f.fields).flatMap(([k,v])=>Array.isArray(v)?v.map(x=>[k,x]):[[k,v]])}getAll(k){const v=this.f.fields[k];return Array.isArray(v)?v:v===undefined?[]:[v]}},fetch};
 vm.createContext(ctx);vm.runInContext(source,ctx);
 return {fetch,t:ctx.t,nodes,click(a,v=''){handlers.click[0]({target:{closest:()=>({dataset:{a,v}})}})},submit(name){handlers.submit[0]({preventDefault(){},target:{dataset:{kind:'shopping-add'},fields:{name}}})},submitForm(kind,ctx,fields){handlers.submit[0]({preventDefault(){},target:{dataset:{kind,ctx},fields}})},select(a,value,v=''){handlers.change[0]({target:{dataset:{a,v},value}})},status:()=>ctx.t.status(),change(a,v,checked){handlers.change[0]({target:{closest:()=>({dataset:{a,v},checked}),dataset:{a,v},checked}})},state:()=>JSON.parse(JSON.stringify(ctx.t.snapshot()))};
}
(async()=>{
 const phone=client(390),desktop=client(1400);
 for(const c of [phone,desktop])assert.equal((await c.fetch('/login',{method:'POST',headers:{'Content-Type':'application/json','X-Skynet':'1'},body:JSON.stringify({pin:'12345678'})})).status,200);
 await phone.t.boot();assert(await phone.t.flushSave());
 let s=phone.state();s.habits=[{id:700,name:'Fixture vitamin',categories:['Health'],cat:'Health',freq:'Daily',days:[],time:'Anytime',checks:{},steps:[]}];s.foods=[];s.adventureReset=null;
 phone.t.applyState(s);assert(await phone.t.flushSave());
 await desktop.t.boot();assert(await desktop.t.flushSave());
 await phone.t.refreshWorkspaceIfClean();
 const markup=desktop.t.habitRow(desktop.state().habits[0]);assert(markup.indexOf('habit-summary')<markup.indexOf('habit-history-strip'));assert(markup.includes('habit-history-check'));
 const before=phone.t.xpTotal();
 phone.change('mobile-habit-check','700',true);assert.equal(phone.t.xpTotal(),before+10);assert(await phone.t.flushSave());
 const committed=await (await phone.fetch('/api/state')).json();assert(committed.state.habits[0].checks[phone.t.day]);
 await desktop.t.refreshWorkspaceIfClean();assert(desktop.state().habits[0].checks[phone.t.day]);assert.equal(desktop.t.xpTotal(),before+10);
 desktop.change('mobile-habit-check','700',false);assert(await desktop.t.flushSave());
 await phone.t.refreshWorkspaceIfClean();assert(!phone.state().habits[0].checks[phone.t.day]);assert.equal(phone.t.xpTotal(),before);
 console.log('PASS: independent sessions, live habit check and undo, server persistence, XP update both directions on clean refresh');
 // Regression: a legacy reset must not suppress new historical habit checkmarks.
 const legacy=phone.state(),past=phone.t.shiftDay(phone.t.day,-3),pastNext=phone.t.shiftDay(past,1),oldTick=phone.t.shiftDay(past,-5);
 legacy.adventureReset={date:phone.t.day,skipCurrent:[],skipFoodToday:false};
 legacy.habits[0].checks={[oldTick]:true};
 phone.t.applyState(legacy);assert.equal(phone.t.xpTotal(),0);assert(await phone.t.flushSave());
 await desktop.t.refreshWorkspaceIfClean();assert.equal(desktop.t.xpTotal(),0);
 phone.t.go('Habit Tracker');
 phone.change('habit-history-check','700:'+past,true);assert.equal(phone.t.xpTotal(),10);
 phone.change('habit-history-check','700:'+past,true);assert.equal(phone.t.xpTotal(),10);
 phone.change('habit-history-check','700:'+pastNext,true);assert.equal(phone.t.xpTotal(),22);
 phone.change('habit-history-check','700:'+phone.t.shiftDay(phone.t.day,1),true);assert.equal(phone.t.xpTotal(),22);
 assert(await phone.t.flushSave());
 await desktop.t.refreshWorkspaceIfClean();assert.equal(desktop.t.xpTotal(),22);assert(desktop.state().habits[0].checks[past]);
 desktop.t.go('Habit Tracker');desktop.change('habit-history-check','700:'+pastNext,false);assert.equal(desktop.t.xpTotal(),10);assert(await desktop.t.flushSave());
 await phone.t.refreshWorkspaceIfClean();assert.equal(phone.t.xpTotal(),10);
 // A past selected date works through the main tick as well.
 phone.select('habit-date',pastNext);phone.change('habit-check','700',true);assert.equal(phone.t.xpTotal(),22);
 // Reset again: all existing ticks stay, but their XP is excluded.
 phone.t.resetAdventure();assert.equal(phone.t.xpTotal(),0);assert(phone.state().habits[0].checks[pastNext]);
 phone.change('habit-history-check','700:'+pastNext,false);phone.change('habit-history-check','700:'+pastNext,true);assert.equal(phone.t.xpTotal(),10);
 assert(await phone.t.flushSave());await desktop.t.refreshWorkspaceIfClean();assert.equal(desktop.t.xpTotal(),10);
 console.log('PASS: historical XP after legacy reset, duplicate-safe, streak bonus, invalid future date blocked, both tick controls, undo, reset and cross-device persistence');

 // Weekly and monthly habits must award exactly once per scheduled period.
 const periodState=phone.state();
 periodState.habits.push({id:701,name:'Weekly fixture',freq:'Weekly',checks:{},days:[]},{id:702,name:'Monthly fixture',freq:'Monthly',checks:{},days:[]});
 phone.t.applyState(periodState);
 const oldPeriod=phone.t.shiftDay(phone.t.day,-70);
 phone.change('habit-history-check','701:'+oldPeriod,true);assert.equal(phone.t.xpTotal(),40);
 phone.change('habit-history-check','701:'+oldPeriod,true);assert.equal(phone.t.xpTotal(),40);
 phone.change('habit-history-check','702:'+oldPeriod,true);assert.equal(phone.t.xpTotal(),115);
 phone.change('habit-history-check','702:'+oldPeriod,false);assert.equal(phone.t.xpTotal(),40);
 phone.change('habit-history-check','701:'+oldPeriod,false);assert.equal(phone.t.xpTotal(),10);
 console.log('PASS: historical weekly and monthly XP, undo and deduplication');
 // Restore original test habit before other independent tests.
 const clean=phone.state();clean.adventureReset=null;clean.habits=clean.habits.filter(h=>h.id===700);clean.habits[0].checks={};phone.t.applyState(clean);assert(await phone.t.flushSave());await desktop.t.refreshWorkspaceIfClean();

 // Shopping: actual UI handlers, authenticated server, desktop and phone.
 desktop.t.go('Shopping List');assert(desktop.t.renderShopping().includes('Your shopping list is empty.'));
 assert(desktop.t.sidebarMarkup().includes('Shopping List'));assert(desktop.t.dashboardPicker(desktop.t.dashboardCatalog()).includes('Shopping List'));
 desktop.submit('  Milk & <bread>  ');desktop.submit('Apples');desktop.submit('   ');assert.equal(desktop.state().shopping.length,2);
 assert(desktop.t.renderShopping().includes('Milk &amp; &lt;bread&gt;'));assert(await desktop.t.flushSave());
 await phone.t.refreshWorkspaceIfClean();assert.equal(phone.state().shopping.length,2);
 const [milk,apples]=phone.state().shopping;phone.t.go('Shopping List');
 phone.change('shopping-check',String(milk.id),true);assert(phone.t.renderShopping().includes('Checked off · 1'));assert(await phone.t.flushSave());
 await desktop.t.refreshWorkspaceIfClean();assert.equal(desktop.state().shopping[0].done,true);
 desktop.change('shopping-check',String(milk.id),false);assert(await desktop.t.flushSave());
 await phone.t.refreshWorkspaceIfClean();assert.equal(phone.state().shopping[0].done,false);
 phone.change('shopping-check',String(milk.id),true);phone.click('shopping-clear');assert.equal(phone.state().shopping.length,1);assert.equal(phone.state().shopping[0].id,apples.id);assert(await phone.t.flushSave());
 await desktop.t.refreshWorkspaceIfClean();assert.deepEqual(desktop.state().shopping,phone.state().shopping);
 // Older browser state without shopping must preserve shopping.
 const older=await (await desktop.fetch('/api/state')).json();delete older.state.shopping;
 assert.equal((await desktop.fetch('/api/state',{method:'POST',headers:{'Content-Type':'application/json','X-Skynet':'1'},body:JSON.stringify(older)})).status,200);
 await desktop.t.refreshWorkspaceIfClean();assert.equal(desktop.state().shopping.length,1);
 await phone.t.refreshWorkspaceIfClean();assert.equal(phone.state().shopping.length,1);
 desktop.click('shopping-remove',String(apples.id));assert(await desktop.t.flushSave());
 await phone.t.refreshWorkspaceIfClean();assert.equal(phone.state().shopping.length,0);
 phone.t.mobileChrome();assert(phone.nodes['#mobile-top'].innerHTML.includes('data-v="Overview"'));phone.click('nav','Overview');assert.equal(phone.t.tab(),'Overview');
 phone.click('mobile-menu','quick');assert(phone.nodes['#mobile-overlay'].innerHTML.includes('Shopping List|shopping-add'));phone.t.mobileQuick('Shopping List|shopping-add');assert.equal(phone.t.tab(),'Shopping List');
 console.log('PASS: shopping add, safe markup, tick/untick, clear checked, delete, old client preservation, Home logo, quick add, dashboard picker, two-way live sync');
 // Calendar controls and recurrence; real workspace API cross-device.
 desktop.t.go('Calendar');desktop.click('calendar-birthday');assert(desktop.nodes['#sky-form'].innerHTML.includes('Yearly'));
 desktop.submitForm('event','',{name:'Fixture birthday',date:'2027-03-05',type:'Birthday',cat:'Personal',repeat:'One-off'});
 desktop.submitForm('event','',{name:'Fixture race',date:'2027-03-06',type:'Event',cat:'Training',repeat:'Yearly'});
 desktop.submitForm('event','',{name:'Invalid date',date:'2027-02-30',type:'Event',cat:'Training',repeat:'One-off'});
 assert.equal(desktop.state().events.length,2);assert.equal(desktop.t.monthEvents(2028,2).length,2);
 desktop.click('cal-view','Agenda');assert(desktop.t.renderCalendar().includes('Fixture race'));
 desktop.click('cal-next');assert(!desktop.t.renderCalendar().split('Calendar widgets')[0].includes('Fixture race'));
 desktop.click('cal-prev');assert(desktop.t.renderCalendar().includes('Fixture race'));
 desktop.select('cal-category','Training');assert(!desktop.t.renderCalendar().split('Calendar widgets')[0].includes('Fixture birthday'));
 desktop.select('cal-category','All categories');assert(await desktop.t.flushSave());
 await phone.t.refreshWorkspaceIfClean();phone.t.go('Calendar');phone.select('cal-year','2027');phone.select('cal-month','2');
 phone.click('cal-day','2027-03-05');assert(phone.t.renderCalendar().includes('Fixture birthday'));assert(phone.t.renderCalendar().includes('cal-day-detail'));
 const birthday=phone.state().events.find(x=>x.type==='Birthday');phone.submitForm('edit-event',String(birthday.id),{name:'Updated birthday',date:'2027-03-07',type:'Birthday',cat:'Personal',repeat:'Yearly'});
 assert(await phone.t.flushSave());await desktop.t.refreshWorkspaceIfClean();assert(desktop.state().events.some(x=>x.name==='Updated birthday'));
 phone.click('page-settings','calendar');assert(phone.t.renderSettings().includes('Quick add calendar entries'));phone.click('settings-return');
 console.log('PASS: calendar birthdays, annual events, invalid date validation, agenda, navigation, filters, phone day panel, editing, quick-entry settings, cross-device');
 // Food controls, manual and saved meals, moving diary entries and totals.
 phone.t.go('Food Diary');assert(phone.t.renderFood().includes('Add food'));assert(!phone.t.renderFood().includes('food-meal-actions'));assert(!phone.t.renderFood().includes('food-shortcuts'));phone.click('food-customise');assert(phone.t.renderFood().includes('Saved meal'));assert(phone.t.renderFood().includes('food-meal-actions'));phone.click('food-customise');assert(!phone.t.renderFood().includes('food-meal-actions'));assert(phone.t.renderFood().includes('Add food'));phone.click('food-quick');assert(phone.t.renderFood().includes('Breakfast'));phone.click('food-quick');
 const today=phone.t.foodDay();
 phone.submitForm('food','Breakfast',{name:'Oats',kcal:'300',protein:'10',carbs:'45',fat:'6',fibre:'5'});
 phone.submitForm('food','Tea',{name:'Invalid',kcal:'',protein:'',carbs:'',fat:'',fibre:''});
 assert.equal(phone.state().foods.length,1);assert.equal(phone.t.totalFood(today),300);
 assert(await phone.t.flushSave());await desktop.t.refreshWorkspaceIfClean();assert.equal(desktop.t.totalFood(today),300);
 desktop.t.go('Food Diary');assert(!desktop.t.renderFood().includes('food-entry-actions'));desktop.click('food-customise');assert(desktop.t.renderFood().includes('food-entry-actions'));const oats=desktop.state().foods[0];desktop.click('food-edit-entry',String(oats.id));assert(desktop.nodes['#sky-form'].innerHTML.includes('Diary date'));
 desktop.submitForm('foodedit',String(oats.id),{name:'Oats edited',kcal:'350',protein:'12',carbs:'50',fat:'8',fibre:'5',meal:'Dinner',date:today});
 desktop.click('food-day-shift','-1');assert.equal(desktop.t.totalFood(desktop.t.foodDay()),0);desktop.click('food-today');assert.equal(desktop.t.totalFood(desktop.t.foodDay()),350);
 desktop.click('food-customise');assert(!desktop.t.renderFood().includes('food-entry-actions'));assert(!desktop.t.renderFood().includes('food-meal-actions'));desktop.click('food-customise');desktop.click('settings-meals');desktop.submitForm('savedmeal','',{name:'Fixture meal',ingredient:['Milk','Banana'],ingredientKcal:['100','90'],ingredientprotein:['6','1'],ingredientcarbs:['10','20'],ingredientfat:['4','0'],ingredientfibre:['0','2']});
 const meal=desktop.state().savedMeals[0];desktop.click('settings-return');desktop.submitForm('logmeal','Snacks',{mealId:String(meal.id)});
 assert.equal(desktop.t.totalFood(today),540);assert(await desktop.t.flushSave());await phone.t.refreshWorkspaceIfClean();assert.equal(phone.t.totalFood(today),540);
 phone.click('food-customise');phone.click('del-food',String(oats.id));phone.click('food-customise');assert.equal(phone.t.totalFood(today),190);assert(await phone.t.flushSave());await desktop.t.refreshWorkspaceIfClean();assert.equal(desktop.t.totalFood(today),190);
 phone.click('scan','Breakfast');assert(!phone.nodes['#sky-form'].innerHTML.includes('Example cereal bar'));phone.click('cancel');
 console.log('PASS: food manual add, validation, editing/moving, date navigation, saved meals, ingredient macros, removal, barcode manual fallback, cross-device totals');
 // Exercise all actual page render functions for phone and desktop.
 for(const c of [phone,desktop]){
   for(const [name,view] of Object.entries(c.t.views)){
     c.t.go(name);const content=view();assert(content.includes('<h1>'),name+' missing page title');
     if(c===phone){
       c.t.mobileChrome();const top=c.nodes['#mobile-top'].innerHTML;
       assert(top.includes('class="mobile-utility"')&&top.includes('data-a="mobile-lock"')&&top.includes('data-a="theme-toggle"')&&top.includes('data-v="Overview"'),name+' missing compact header controls');
       assert.equal((top.match(/class="app-page-title"/g)||[]).length,1);
       if(name==='Habit Tracker'){assert(content.includes('habit-period-row')&&content.includes('habit-date-row'));assert(content.includes('data-a="habit-date"')&&content.includes('data-a="habit-today"'))}
       if(name==='Calendar'){assert(content.includes('calendar-view-row')&&content.includes('calendar-mobile-filters'));for(const a of ['cal-today','cal-prev','cal-next','cal-type','cal-category','calendar-birthday','calendar-training','page-settings'])assert(content.includes('data-a="'+a+'"'),a)}
       if(name==='My Tasks'){assert(content.includes('task-cat-filter')&&content.includes('filter-task')&&content.includes('task-show-all'))}
     }else if(name==='Calendar'){assert(!content.includes('calendar-mobile-filters'))}
   }
 }
 assert.equal(phone.t.phoneStatus('Saved to SKYNET'),'online');assert.equal(phone.t.phoneStatus('Not saved · connection error'),'offline');assert.equal(phone.t.phoneStatus('Saving…'),'pending');
 console.log('PASS: all 13 pages render in phone and desktop modes; compact header and calendar/habit/task actions retained');
 // Conflict must reject and leave the newer server state intact.
 const p=phone.state();p.notes.push({id:801,name:'Phone note',cat:'Personal',body:'fixture'});
 phone.t.applyState(p);
 const d=desktop.state();d.notes.push({id:802,name:'Desktop note',cat:'Personal',body:'fixture'});
 desktop.t.applyState(d);assert(await desktop.t.flushSave());assert.equal(await phone.t.flushSave(),false);
 console.log('Conflict message:',phone.status());assert(phone.status().includes('Changed on another device'));
 const final=await (await desktop.fetch('/api/state')).json();
 assert(final.state.notes.some(x=>x.id===802)&&!final.state.notes.some(x=>x.id===801));
 console.log('PASS: concurrent stale write refused, newer change retained and conflict reported');
 // The restored header uses the existing website logout API. Verify that
 // a phone logout revokes its session without signing the desktop out.
 assert.equal((await phone.fetch('/logout',{method:'POST',headers:{'Content-Type':'application/json','X-Skynet':'1'},body:'{}'})).status,200);
 assert.equal((await phone.fetch('/api/session')).status,401);
 assert.equal((await desktop.fetch('/api/session')).status,200);
 console.log('PASS: phone logout revokes only its authenticated session');
})().catch(e=>{console.error(e);process.exitCode=1});
