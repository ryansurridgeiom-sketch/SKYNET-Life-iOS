// Actual V1.1.7 workspace functions with a mock DOM, two independently authenticated
// HTTPS clients and the real temporary Python server. No production credentials/data.
const vm=require('vm'),fs=require('fs'),https=require('https'),assert=require('node:assert/strict');
const origin=process.env.SKYNET_TEST_ORIGIN;
const source=fs.readFileSync(process.env.SKYNET_TEST_JS,'utf8').replace(/boot\(\);\s*\}\)\(\);\s*$/,"render=()=>{if(vault&&vaultKey)stageVault()};refreshServer=()=>{};refreshFiles=()=>{};globalThis.t={companionRoute,folder:()=>noteCatFilter,boot,flushSave,refreshWorkspaceIfClean,snapshot,applyState,xpTotal,day,go,renderShopping,renderCalendar,renderFood,habitRow,shiftDay,resetAdventure,renderSettings,renderContacts,renderVault,chromeVaultPair,chromeVaultRevoke,monthEvents,foodDay:()=>foodDay,calView:()=>calView,selectedDay:()=>selectedDay,totalFood,foodMacroSummary,mobileChrome,sidebarMarkup,dashboardCatalog,dashboardPicker,mobileQuick,phoneStatus,views,unlockVault,changeVaultPIN,deriveVaultKey,decryptVault,vaultBytes,stageVault,items:()=>vaultItems,isVaultOpen:()=>vault,tab:()=>tab,status:()=>mobileSync,search:globalSearch};})();");
assert(source.includes('globalThis.t='));
function client(width,hash=""){
 let cookie='';
 const nodes={},handlers={};
 function node(id){return nodes[id]??={innerHTML:'',textContent:'',style:{},addEventListener(n,f){if(id==='root')(handlers[n]??=[]).push(f)},querySelector:s=>node(s),querySelectorAll:()=>[],contains:()=>true,scrollIntoView(){}}}
 function fetch(path,options={}){
  return new Promise((resolve,reject)=>{
   const req=https.request(origin+path,{method:options.method||'GET',rejectUnauthorized:false,headers:{...(options.body?{'Content-Length':Buffer.byteLength(options.body)}:{}),...options.headers,...(cookie?{Cookie:cookie}:{}),...(options.method==='POST'&&!options.headers?.Origin?{Origin:origin}:{})}},res=>{
    const chunks=[];res.on('data',x=>chunks.push(x));res.on('end',()=>{
      if(res.headers['set-cookie'])cookie=res.headers['set-cookie'][0].split(';')[0];
      const body=Buffer.concat(chunks).toString();resolve({status:res.statusCode,ok:res.statusCode>=200&&res.statusCode<300,json:async()=>JSON.parse(body),text:async()=>body});
    });});req.on('error',reject);if(options.body)req.write(options.body);req.end();
  })
 }
 const ctx={location:{hash,pathname:"/",search:""},history:{replaceState(){}},crypto:require('crypto').webcrypto,TextEncoder,TextDecoder,btoa,atob,window:{innerWidth:width,addEventListener(){}},document:{getElementById:()=>node('root'),activeElement:null},console,setInterval(){},setTimeout(){return 1},clearTimeout(){},confirm:()=>true,FormData:class{constructor(f){this.f=f}*[Symbol.iterator](){yield*Object.entries(this.f.fields).flatMap(([k,v])=>Array.isArray(v)?v.map(x=>[k,x]):[[k,v]])}getAll(k){const v=this.f.fields[k];return Array.isArray(v)?v:v===undefined?[]:[v]}},fetch};
 vm.createContext(ctx);vm.runInContext(source,ctx);
 return {fetch,t:ctx.t,nodes,input(a,value){handlers.input[0]({target:{dataset:{a},value}})},click(a,v=''){handlers.click[0]({target:{closest:()=>({dataset:{a,v}})}})},submit(name){handlers.submit[0]({preventDefault(){},target:{dataset:{kind:'shopping-add'},fields:{name}}})},submitForm(kind,ctx,fields){handlers.submit[0]({preventDefault(){},target:{dataset:{kind,ctx},fields}})},select(a,value,v=''){handlers.change[0]({target:{dataset:{a,v},value}})},status:()=>ctx.t.status(),change(a,v,checked){handlers.change[0]({target:{closest:()=>({dataset:{a,v},checked}),dataset:{a,v},checked}})},state:()=>JSON.parse(JSON.stringify(ctx.t.snapshot()))};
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
 // Verify the new contextual controls and reduced habit character header.
 phone.t.go('Habit Tracker');let habitMarkup=phone.t.views['Habit Tracker']();
 assert(habitMarkup.includes('phone-xp-summary')&&habitMarkup.includes('aria-expanded="false"')&&!habitMarkup.includes('adventure-panel'));
 assert(habitMarkup.includes('habit-completion-panel')&&habitMarkup.includes('aria-label="New habit"'));
 phone.click('adventure-toggle');habitMarkup=phone.t.views['Habit Tracker']();assert(habitMarkup.includes('adventure-panel')&&habitMarkup.includes('aria-expanded="true"'));
 phone.click('adventure-toggle');assert(!phone.t.views['Habit Tracker']().includes('adventure-panel'));
 phone.click('mobile-menu','options');assert(phone.nodes['#mobile-overlay'].innerHTML.includes('habit-customise')&&!phone.nodes['#mobile-overlay'].innerHTML.includes('add-habit'));
 phone.click('mobile-menu','');phone.click('add-habit','Daily');assert(phone.nodes['#sky-form'].innerHTML.includes('New habit'));phone.click('cancel');
 phone.t.go('Notes');phone.t.views['Notes']();phone.click('mobile-menu','options');assert(phone.nodes['#mobile-overlay'].innerHTML.includes('note-customise')&&!phone.nodes['#mobile-overlay'].innerHTML.includes('habit-customise'));
 phone.click('mobile-menu','search');assert(phone.nodes['#mobile-overlay'].innerHTML.includes('workspace-search'));phone.input('workspace-search','Fixture vitamin');assert(phone.nodes['#workspace-results']?.innerHTML?.includes('Fixture vitamin')||phone.t.search('Fixture vitamin').some(r=>r.kind==='habits'));
 phone.click('mobile-menu','');phone.t.go('Overview');assert(!phone.t.views.Overview().includes('mobile-overview-head'));
 phone.t.mobileChrome();assert((phone.nodes['#mobile-top'].innerHTML.match(/<button /g)||[]).length===6); // brand + five controls
 phone.click('mobile-menu','quick');assert(phone.nodes['#mobile-overlay'].innerHTML.includes('mobile-add-widgets'));phone.click('mobile-add-widgets');assert(phone.t.views.Overview().includes('Add widgets'));
 console.log('PASS: contextual per-page options, five header controls, global search, collapsed/expanded character, inline habit add, and home widget picker');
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
 console.log('PASS: all 14 pages render in phone and desktop modes; compact header and calendar/habit/task actions retained');
 // Actual mobile markup: a single inline SVG per card add button, never an icon fallback.
 for(const [page,action] of [['My Tasks','add-task'],['Contacts','contact-add'],['Bookmarks','add-bookmark'],['Habit Tracker','add-habit']]){
  phone.t.go(page);
  const markup=phone.t.views[page]();
  const buttons=[...markup.matchAll(/<button[^>]*class="[^"]*phone-card-plus[^"]*"[^>]*>[\s\S]*?<\/button>/g)].map(x=>x[0]);
  const add=buttons.find(x=>x.includes('data-a="'+action+'"'));
  assert(add&&add.includes('<svg')&&!add.includes('<i '),page);
  assert.equal((add.match(/<path /g)||[]).length,1,page);
 }
 phone.t.go('Server');let serverMarkup=phone.t.views.Server();assert(serverMarkup.includes('phone-server-toolbar')&&serverMarkup.includes('data-v="inventory"'));assert(!serverMarkup.includes('Ubuntu host inventory'));
 phone.click('server-phone-section','inventory');serverMarkup=phone.t.views.Server();assert(serverMarkup.includes('Ubuntu host inventory')&&serverMarkup.includes('Open file manager'));phone.click('server-phone-section','inventory');
 desktop.t.go('Server');assert(desktop.t.views.Server().includes('Ubuntu host inventory'));assert(!desktop.t.views.Server().includes('phone-server-toolbar'));
 console.log('PASS: task/contact/bookmark/habit add controls contain one SVG, mobile Server sections toggle and keep their original controls, desktop inventory stays visible');

 // Rotate the real encrypted vault through the authenticated state API.
 phone.t.go('Password Vault');
 await phone.t.unlockVault({pass:'Fixture long password',confirm:'Fixture long password'});
 assert(phone.t.isVaultOpen());
 phone.t.items().push({id:1001,name:'Fixture login',user:'test',secret:'fixture-secret',category:'Other',kind:'login',url:'https://example.test'});
 phone.t.stageVault();assert(await phone.t.flushSave());
 const original=phone.state().vaultCipher;assert(original&&original.data);
 const pin='583620917452';
 assert.equal(await phone.t.changeVaultPIN({current:'wrong credential',pin,confirm:pin}),false);
 assert.equal(phone.state().vaultCipher.data,original.data);
 assert.equal(await phone.t.changeVaultPIN({current:'Fixture long password',pin:'12345678',confirm:'12345678'}),false);
 assert.equal(await phone.t.changeVaultPIN({current:'Fixture long password',pin,confirm:'wrong'}),false);
 assert.equal(await phone.t.changeVaultPIN({current:'Fixture long password',pin,confirm:pin}),true);
 assert(!phone.t.isVaultOpen());
 const rotated=phone.state().vaultCipher;assert.notEqual(rotated.salt,original.salt);assert.notEqual(rotated.data,original.data);
 const saved=await (await desktop.fetch('/api/state')).json();assert.equal(saved.state.vaultCipher.data,rotated.data);assert.equal(saved.state.vaultItems.length,0);assert(!JSON.stringify(saved).includes('fixture-secret'));
 await assert.rejects(async()=>phone.t.decryptVault(await phone.t.deriveVaultKey('Fixture long password',phone.t.vaultBytes(rotated.salt)),rotated));
 await desktop.t.refreshWorkspaceIfClean();desktop.t.go('Password Vault');
 await desktop.t.unlockVault({pass:pin});assert(desktop.t.isVaultOpen());assert(desktop.t.items().some(x=>x.secret==='fixture-secret'));
 desktop.click('vault-toggle');desktop.t.go('Overview');phone.t.go('Overview');assert(await phone.t.flushSave());await desktop.t.refreshWorkspaceIfClean();
 console.log('PASS: vault PIN rotation rejects wrong current password, short PIN and mismatched confirmation; fresh salt, encrypted storage, old password rejected, new PIN works on desktop');
 // New phone actions: direct and quick contact creation, settings token pairing.
 await phone.t.mobileQuick('Contacts|contact-add');
 assert(phone.nodes['#sky-form'].innerHTML.includes('data-kind="contact"'));
 assert(phone.t.renderContacts().includes('phone-card-plus'));
 phone.submitForm('contact','',{name:'Phone fixture contact',birthday:'2000-06-15'});
 assert(await phone.t.flushSave());
 assert(phone.state().contacts.some(x=>x.name==='Phone fixture contact'));
 assert(phone.state().events.some(x=>x.name==='Phone fixture contact birthday'));
 await desktop.t.refreshWorkspaceIfClean();
 assert(desktop.state().contacts.some(x=>x.name==='Phone fixture contact'));
 phone.t.go('Password Vault');assert(!phone.t.renderVault().includes('chrome-vault-pair'));assert(!phone.t.renderVault().includes('chrome-vault-revoke'));
 phone.t.go('Settings');phone.click('setting-select','companion');
 const extensionSettings=phone.t.renderSettings();assert(extensionSettings.includes('chrome-vault-pair')&&extensionSettings.includes('companion-pair'));
 await phone.t.chromeVaultPair('wrong PIN');assert(phone.nodes['#sky-message'].textContent.includes('Unable to pair'));
 assert(!phone.nodes['#sky-form'].innerHTML.includes('Connection token'));
 await phone.t.chromeVaultPair(pin);assert(phone.nodes['#sky-form'].innerHTML.includes('Connection token'));
 assert(!phone.t.isVaultOpen());
 await phone.t.chromeVaultRevoke();assert(phone.nodes['#sky-message'].textContent.includes('revoked'));
 phone.t.go('Overview');assert(await phone.t.flushSave());await desktop.t.refreshWorkspaceIfClean();
 console.log('PASS: phone contact add and linked birthday synced to desktop; extension Settings renders both pair actions, wrong vault PIN rejected, valid PIN pairs without unlocking vault, revoke succeeds');


 // Test the real Chrome Vault worker against the real HTTPS server (Chrome APIs mocked).
 const ext=client(390),webHeaders={'Content-Type':'application/json','X-Skynet':'1'};
 const catState=await (await desktop.fetch('/api/state')).json();
 catState.state.vcats=['Personal','Work','SKYNET','Finance','Other','Empty custom category','Fitness'];
 catState.state.prefs.vaultDefault='Fitness';
 assert.equal((await desktop.fetch('/api/state',{method:'POST',headers:webHeaders,body:JSON.stringify(catState)})).status,200);
 const pair=await desktop.fetch('/api/chrome-vault/pair',{method:'POST',headers:webHeaders,body:'{}'});
 assert.equal(pair.status,201);const {token}=await pair.json();
 const extHeaders={Authorization:'Bearer '+token,'X-Skynet-Extension':'1',Origin:'chrome-extension://'+ 'a'.repeat(32)};
 assert.equal((await ext.fetch('/api/state',{headers:extHeaders})).status,401);
 assert.equal((await ext.fetch('/api/chrome-vault')).status,401);
 assert.equal((await ext.fetch('/api/chrome-vault',{headers:{...extHeaders,Origin:'https://evil.example'}})).status,401);
 assert.equal((await ext.fetch('/api/chrome-vault/pair',{method:'POST',headers:webHeaders,body:'{}'})).status,401);
 const core=await import('../skynet_chrome_vault/core.js');
 const initial=await (await ext.fetch('/api/chrome-vault',{headers:extHeaders})).json();
 const key=await core.derive(pin,core.unb64(initial.cipher.salt));
 const initialRecords=await core.decrypt(key,initial.cipher);
 assert(initialRecords.some(x=>x.secret==='fixture-secret'));assert(initial.categories.includes('Empty custom category'));assert.equal(initial.defaultCategory,'Fitness');
 const newEntry={id:core.newId(initialRecords),name:'Chrome test',user:'demo',secret:'dummy-only',url:'https://example.org',kind:'login',category:'Empty custom category'};
 let offline=false,lost=false,legacyPair=true,handler,alarmHandler;
 const store=()=>{let data={};return {get:async k=>({[k]:structuredClone(data[k])}),set:async x=>{Object.assign(data,structuredClone(x))},remove:async k=>{delete data[k]},setAccessLevel:async()=>{},clear:async()=>{data={}}}};
 const local=store(),session=store();
 globalThis.chrome={storage:{local,session},runtime:{id:'a'.repeat(32),getURL:p=>'chrome-extension://'+ 'a'.repeat(32)+'/'+p,onMessage:{addListener:f=>handler=f},onInstalled:{addListener(){}},onStartup:{addListener(){}}},alarms:{onAlarm:{addListener:f=>alarmHandler=f},get:async()=>null,create:async()=>{}}};
 globalThis.fetch=async(url,opts)=>{assert.equal(url,core.ORIGIN+'/api/chrome-vault');assert.equal(opts.credentials,'omit');if(offline)throw Error('Offline fixture');const result=await ext.fetch('/api/chrome-vault',{...opts,headers:{...opts.headers,Origin:extHeaders.Origin}});if(lost&&opts.method==='POST'){lost=false;throw Error('Lost response after commit')}if(legacyPair&&opts.method==='GET'){legacyPair=false;const body=await result.json();return {...result,json:async()=>({cipher:body.cipher,etag:body.etag})}}return result};
 await import('../skynet_chrome_vault/worker.js');
 const send=async(type,data={})=>{const r=await new Promise(resolve=>handler({type,...data},{id:chrome.runtime.id,url:chrome.runtime.getURL('popup.html')},resolve));if(!r.ok)throw Error(r.error);return r.value};
 const paired=await send('pair',{token,pass:pin});assert(paired.records.some(r=>r.name==='Fixture login'));assert(!paired.categoriesKnown);const upgraded=await send('sync');assert.deepEqual(upgraded.categories,catState.state.vcats);assert.equal(upgraded.defaultCategory,'Fitness');assert(upgraded.categoriesKnown);
 assert.equal((await local.get('vaultEnvelope')).vaultEnvelope.version,1);
 assert(!JSON.stringify(await local.get('vaultEnvelope')).includes(token));
 offline=true;let st=await send('edit',{action:'save',record:newEntry});assert(st.pending);st=await send('sync');assert(st.pending&&st.status.includes('Offline'));
 assert(!JSON.stringify(await local.get('vaultEnvelope')).includes('dummy-only'));
 await session.clear();assert((await send('peek')).locked);await assert.rejects(send('unlock',{pass:'wrong'}));
 st=await send('unlock',{pass:pin});assert(st.pending&&st.records.some(r=>r.name==='Chrome test'));assert(st.categories.includes('Empty custom category'));offline=false;
 // Independent web edit while Chrome was offline must survive vault update.
 const fresh=await (await desktop.fetch('/api/state')).json();fresh.state.notes.push({id:99001,name:'Server note during offline',cat:'Personal',body:'fixture'});
 assert.equal((await desktop.fetch('/api/state',{method:'POST',headers:webHeaders,body:JSON.stringify(fresh)})).status,200);
 lost=true;st=await send('sync');assert(st.pending);st=await send('sync');assert(!st.pending&&st.status==='Synced');
 let remote=await (await ext.fetch('/api/chrome-vault',{headers:extHeaders})).json();let records=await core.decrypt(key,remote.cipher);
 assert.equal(records.filter(r=>r.name==='Chrome test').length,1);assert.equal(records.find(r=>r.name==='Chrome test').category,'Empty custom category');
 assert((await (await desktop.fetch('/api/state')).json()).state.notes.some(n=>n.id===99001));
 const newCatalog=await (await desktop.fetch('/api/state')).json();
 newCatalog.state.vcats.push('Brand new empty');
 newCatalog.state.prefs.vaultDefault='Brand new empty';
 assert.equal((await desktop.fetch('/api/state',{method:'POST',headers:webHeaders,body:JSON.stringify(newCatalog)})).status,200);
 st=await send('sync');assert(st.categories.includes('Brand new empty'));assert.equal(st.defaultCategory,'Brand new empty');
 await assert.rejects(send('edit',{action:'save',record:{...newEntry,category:'Invented'}}),/Choose a category/);
 offline=true;let pending=await send('edit',{action:'save',record:{...newEntry,name:'Offline category',url:'https://example.net',category:'Brand new empty'}});
 const gone=await (await desktop.fetch('/api/state')).json();gone.state.vcats=gone.state.vcats.filter(c=>c!=='Brand new empty');gone.state.prefs.vaultDefault='Fitness';
 assert.equal((await desktop.fetch('/api/state',{method:'POST',headers:webHeaders,body:JSON.stringify(gone)})).status,200);
 offline=false;st=await send('sync');assert(st.pending&&st.status.includes('Category changed'));assert(!st.categories.includes('Brand new empty'));
 const pendingId=st.records.find(r=>r.name==='Offline category').id;
 await send('edit',{action:'save',id:pendingId,record:{...newEntry,name:'Offline category',url:'https://example.net',category:'Fitness'}});
 st=await send('sync');assert(!st.pending);remote=await (await ext.fetch('/api/chrome-vault',{headers:extHeaders})).json();records=await core.decrypt(key,remote.cipher);
 assert.equal(records.find(r=>r.id===pendingId).category,'Fitness');
 const newer=records.find(r=>r.name==='Chrome test');
 offline=true;await send('edit',{action:'save',id:newer.id,record:{...newer,secret:'device-change'}});
 const otherCipher=await core.encrypt(key,core.unb64(remote.cipher.salt),records.map(r=>r.id===newer.id?{...r,secret:'server-change'}:r));
 const write=async(base,cipher)=>ext.fetch('/api/chrome-vault',{method:'POST',headers:{...extHeaders,'Content-Type':'application/json'},body:JSON.stringify({base,cipher})});
 assert.equal((await write(remote.etag,otherCipher)).status,200);
 assert.equal((await write(remote.etag,otherCipher)).status,200);
 assert.equal((await write(remote.etag,remote.cipher)).status,409);
 assert.equal((await write(remote.etag,{...otherCipher,data:'bad'})).status,400);
 offline=false;st=await send('sync');assert.equal(st.conflicts.length,1);assert.equal(st.conflicts[0].id,newer.id);
 const compared=await send('conflictRecord',{id:newer.id});assert.equal(compared.local.secret,'device-change');assert.equal(compared.remote.secret,'server-change');
 st=await send('resolve',{choices:{[newer.id]:'local'}});assert(!st.pending&&!st.conflicts.length);
 remote=await (await ext.fetch('/api/chrome-vault',{headers:extHeaders})).json();records=await core.decrypt(key,remote.cipher);assert.equal(records.find(r=>r.id===newer.id).secret,'device-change');
 assert.equal(core.matching(records,'https://example.org/account').length,1);assert.equal(core.matching(records,'https://example.org.evil.test').length,0);assert.equal(core.matching(records,'https://example.org:444').length,0);assert.equal(core.matching(records,'http://example.org').length,0);
 assert.equal(core.generate().length,24);
 const backup=await send('backup');assert(!JSON.stringify(backup).includes('device-change'));
 await send('lock');assert((await send('peek')).locked);
 assert.equal((await desktop.fetch('/api/chrome-vault/revoke',{method:'POST',headers:webHeaders,body:'{}'})).status,200);
 assert.equal((await ext.fetch('/api/chrome-vault',{headers:extHeaders})).status,401);
 await desktop.t.refreshWorkspaceIfClean();await phone.t.refreshWorkspaceIfClean();
 desktop.t.go('Password Vault');await desktop.t.unlockVault({pass:pin});assert(desktop.t.items().some(x=>x.secret==='device-change'));desktop.click('vault-toggle');desktop.t.go('Overview');
 await desktop.t.flushSave();await phone.t.refreshWorkspaceIfClean();
 console.log('PASS: Full custom category catalogue, default and offline selection; Chrome pairing, token scope and origin checks, encryption compatibility, offline persistence across restart, lost response recovery, non-vault data preserved, conflict review and resolution, exact-origin matching, revoke and website reads extension edits');

 // New independent Companion token and actual encrypted worker against fixture server.
 const companionClient=client(390);
 const cpair=await desktop.fetch('/api/chrome-companion/pair',{method:'POST',headers:webHeaders,body:'{}'});assert.equal(cpair.status,201);
 const {token:ctoken}=await cpair.json();const ch={Authorization:'Bearer '+ctoken,'X-Skynet-Companion':'1',Origin:'chrome-extension://'+ 'b'.repeat(32)};
 assert.equal((await companionClient.fetch('/api/chrome-companion')).status,401);
 assert.equal((await companionClient.fetch('/api/chrome-companion',{headers:{...ch,Origin:'https://evil.example'}})).status,401);
 assert.equal((await companionClient.fetch('/api/state',{headers:ch})).status,401);
 assert.equal((await companionClient.fetch('/api/chrome-vault',{headers:{Authorization:ch.Authorization,'X-Skynet-Extension':'1',Origin:ch.Origin}})).status,401);
 assert.equal((await companionClient.fetch('/api/chrome-companion',{headers:{Authorization:'Bearer '+token,'X-Skynet-Companion':'1',Origin:ch.Origin}})).status,401);
 assert.equal((await companionClient.fetch('/api/chrome-companion/pair',{method:'POST',headers:webHeaders,body:'{}'})).status,401);
 let cstate=await (await companionClient.fetch('/api/chrome-companion',{headers:ch})).json();
 assert(!JSON.stringify(cstate).includes('vaultCipher')&&!JSON.stringify(cstate).includes('device-change')&&!JSON.stringify(cstate).includes('"money"'));
 let cHandler,cOffline=false,cLost=false;
 const cLocal=store(),cSession=store();
 globalThis.chrome={storage:{local:cLocal,session:cSession},runtime:{id:'b'.repeat(32),getURL:p=>'chrome-extension://'+ 'b'.repeat(32)+'/'+p,onMessage:{addListener:f=>cHandler=f},onInstalled:{addListener(){}},onStartup:{addListener(){}}},alarms:{onAlarm:{addListener(){}},get:async()=>null,create:async()=>{}},contextMenus:{onClicked:{addListener(){}},removeAll:async()=>{},create(){}},action:{setBadgeText:async()=>{}}};
 globalThis.fetch=async(url,opts)=>{assert(url.startsWith(core.ORIGIN+'/api/chrome-companion'));assert.equal(opts.credentials,'omit');if(cOffline)throw Error('Offline fixture');const r=await companionClient.fetch(url.slice(core.ORIGIN.length),{...opts,headers:{...opts.headers,Origin:ch.Origin}});if(cLost&&opts.method==='POST'){cLost=false;throw Error('Lost response after commit')}return r};
 const cpCore=await import('../skynet_companion_018/core.js');
 await import('../skynet_companion_018/worker-v018.js');
 const csend=async(type,data={})=>{const r=await new Promise(resolve=>cHandler({type,...data},{id:chrome.runtime.id,url:chrome.runtime.getURL('popup.html')},resolve));if(!r.ok)throw Error(r.error);return r.value};
 const pass='Fixture companion passphrase only';let cs=await csend('pair',{token:ctoken,pass});assert(!cs.locked);
 const originalFinance=(await (await desktop.fetch('/api/state')).json()).state.money;
 const note={name:'Companion fixture note',cat:cs.defaults.note,body:'https://example.com/fixture\nDummy note',urgent:false};
 const shop={name:'Companion fixture shopping',done:false};
 const task={name:'Companion fixture task',cat:cs.defaults.task,urgent:false,done:false};
 const event={name:'Companion fixture event',cat:cs.defaults.event,date:'2027-01-03',type:'Event',repeat:'One-off'};
 const reading={name:'Companion fixture reading',cat:'Reading List',body:'https://example.com/read',urgent:false};
 const watch={name:'Companion fixture watch',cat:'Watch List',body:'https://example.com/video',urgent:false};
 const bookmark={name:'Companion fixture bookmark',body:'https://example.com/bookmark'};
 cOffline=true;
 for(const [kind,value] of [['note',note],['shopping',shop],['task',task],['event',event],['note',reading],['bookmark',bookmark]])cs=await csend('edit',{kind,value});
 const project=cs.projects[0];if(project)cs=await csend('edit',{kind:'projectLink',projectId:project.id,value:{name:'Fixture project link',body:'https://example.com/project'}});
 assert(cs.pending>=6);assert(!JSON.stringify(await cLocal.get('companionEnvelope')).includes('companion passphrase')&&!JSON.stringify(await cLocal.get('companionEnvelope')).includes(ctoken)&&!JSON.stringify(await cLocal.get('companionEnvelope')).includes('Dummy note'));
 await csend('sync');await cSession.clear();assert((await csend('peek')).locked);await assert.rejects(csend('unlock',{pass:'bad'}));cs=await csend('unlock',{pass});assert(cs.pending>=6);
 cOffline=false;cLost=true;cs=await csend('sync');assert(cs.pending>=1&&cs.inflight);cs=await csend('sync');assert.equal(cs.pending,0);
 let web=await (await desktop.fetch('/api/state')).json();assert.equal(web.state.notes.filter(n=>n.name===note.name).length,1);assert(web.state.tasks.some(x=>x.name===task.name));assert(web.state.shopping.some(x=>x.name===shop.name));assert(web.state.events.some(x=>x.name===event.name));assert(web.state.ncats.includes('Reading List')&&!web.state.ncats.includes('Watch List')&&!web.state.ncats.includes('Bookmarks')&&web.state.bookmarks.some(b=>b.name===bookmark.name));assert.deepEqual(web.state.money,originalFinance);
 if(project)assert(web.state.projects.find(p=>p.id===project.id).projectNotes.some(x=>x.name==='Fixture project link'));
 await assert.rejects(csend('edit',{kind:'note',value:{...reading,name:'Duplicate'}}),/already saved/);
 const target=cs.records.find(x=>x.value.name===note.name);cOffline=true;await csend('edit',{key:cpCore.keyOf(target),value:{...target.value,body:'Device edit'}});
 web.state.notes.find(x=>x.id===target.id).body='Server edit';
 assert.equal((await desktop.fetch('/api/state',{method:'POST',headers:webHeaders,body:JSON.stringify(web)})).status,200);
 cOffline=false;cs=await csend('sync');assert.equal(cs.conflicts.length,1);assert.equal(cs.conflicts[0].remote.body,'Server edit');
 cs=await csend('resolve',{key:cpCore.keyOf(target),choice:'local'});assert(!cs.pending&&!cs.conflicts.length);
 web=await (await desktop.fetch('/api/state')).json();assert.equal(web.state.notes.find(x=>x.id===target.id).body,'Device edit');
 web=await (await desktop.fetch('/api/state')).json();web.state.notes.push({id:87654321,name:"Legacy film",cat:"Watch List",body:"Keep this",urgent:false});web.state.ncats.push("Watch List");assert.equal((await desktop.fetch('/api/state',{method:'POST',headers:webHeaders,body:JSON.stringify(web)})).status,200);cs=await csend("sync");assert(cs.records.some(r=>r.value.name==="Legacy film"&&r.value.cat==="Personal"));assert(cs.extended&&cs.contactsEnabled);
 // Actual website records with steps, substeps and extra metadata.
 web=await (await desktop.fetch('/api/state')).json();
 const nested=[{name:"Parent step",done:false,instructions:"Details",review:true,substeps:[{name:"Child step",done:false,instructions:"Child details",custom:"preserve"}]}];
 web.state.tasks.push({id:987654321,name:"Nested task fixture",cat:cs.defaults.task,urgent:false,done:false,steps:structuredClone(nested)});
 web.state.projects.push({id:987654322,name:"Nested project fixture",cat:"SKYNET",body:"Project details",steps:structuredClone(nested),projectNotes:[],extra:"preserve"});
 assert.equal((await desktop.fetch('/api/state',{method:'POST',headers:webHeaders,body:JSON.stringify(web)})).status,200);
 cs=await csend("sync");assert(cs.checklists);
 const nestedTask=cs.records.find(r=>r.id===987654321),nestedProject=cs.records.find(r=>r.id===987654322);
 assert.equal(nestedTask.value.steps[0].substeps[0].name,"Child step");assert.equal(nestedProject.value.steps[0].instructions,"Details");
 cOffline=true;
 for(const r of [nestedTask,nestedProject]){const value=structuredClone(r.value);value.steps[0].substeps[0].done=true;await csend("edit",{key:cpCore.keyOf(r),value})}
 cOffline=false;cs=await csend("sync");assert.equal(cs.pending,0);
 web=await (await desktop.fetch('/api/state')).json();
 for(const r of [web.state.tasks.find(r=>r.id===987654321),web.state.projects.find(r=>r.id===987654322)]){assert(r.steps[0].substeps[0].done);assert(!r.steps[0].done);assert.equal(r.steps[0].substeps[0].custom,"preserve");assert.equal(r.steps[0].instructions,"Details")}
 const checklistLegacy=await (await companionClient.fetch("/api/chrome-companion",{headers:{...ch,"X-Skynet-Companion":"2"}})).json();assert(!checklistLegacy.checklists);assert(!checklistLegacy.records.some(r=>r.kind==="project"));assert(!Object.hasOwn(checklistLegacy.records.find(r=>r.id===987654321).value,"steps"));
 console.log("PASS: task and project nested checklist reads, offline ticks, metadata preservation and previous protocol compatibility");
 const habit=cs.records.find(r=>r.kind==="habit"&&r.value.freq==="Daily");
 assert(habit);const oldDone=!!habit.value.checks[desktop.t.day];
 cOffline=true;await csend("edit",{key:cpCore.keyOf(habit),value:{...habit.value,checks:{...habit.value.checks,[desktop.t.day]:!oldDone}}});
 const food={name:"Fixture companion food",date:desktop.t.day,meal:cs.foodMeals[0],kcal:200,protein:10,carbs:null,fat:null,fibre:null};
 await csend("edit",{kind:"food",value:food});cOffline=false;cs=await csend("sync");assert(!cs.pending);
 const expandedState=(await (await desktop.fetch("/api/state")).json()).state;
 assert.equal(!!expandedState.habits.find(h=>h.id===habit.id).checks[desktop.t.day],!oldDone);assert(expandedState.foods.some(x=>x.name===food.name&&x.kcal===200));
 const foodRow=cs.records.find(r=>r.kind==="food"&&r.value.name===food.name);await csend("edit",{key:cpCore.keyOf(foodRow),value:{...foodRow.value,kcal:210}});cs=await csend("sync");assert(cs.records.some(r=>r.id===foodRow.id&&r.value.kcal===210));await csend("edit",{key:cpCore.keyOf(foodRow),remove:true,confirm:"DELETE"});cs=await csend("sync");assert(!cs.records.some(r=>r.id===foodRow.id));
 const plain=await (await companionClient.fetch("/api/chrome-companion",{headers:{...ch,"X-Skynet-Companion":"2"}})).json();assert(!plain.financeAllowed&&!Object.hasOwn(plain,"finance"));
 const grant=await desktop.fetch("/api/chrome-companion/pair",{method:"POST",headers:webHeaders,body:'{"finance":true}'});assert.equal(grant.status,400);assert(!Object.hasOwn(cs,"finance"));assert.deepEqual((await (await desktop.fetch("/api/state")).json()).state.money,originalFinance);
 // Contact create, edit, remove and linked birthday through actual encrypted worker.
 const person={name:"Fixture Contact",email:"fixture@example.test",phone:"12345",company:"Test",address:"Test address",notes:"Test notes",birthday:"1990-12-30"};
 cOffline=true;cs=await csend("edit",{kind:"contact",value:person});assert(cs.pending);assert(cs.records.some(r=>r.kind==="event"&&r.value.contactId&&r.value.name==="Fixture Contact birthday"));cOffline=false;cs=await csend("sync");assert(!cs.pending);let cr=cs.records.find(r=>r.kind==="contact"&&r.value.name===person.name);assert(cr);
 let contactBirthday=cs.records.find(r=>r.kind==="event"&&r.value.contactId===cr.id);assert(contactBirthday&&contactBirthday.value.type==="Birthday"&&contactBirthday.value.repeat==="Yearly"&&contactBirthday.value.cat==="Birthdays");
 await assert.rejects(csend("edit",{key:cpCore.keyOf(contactBirthday),remove:true,confirm:"DELETE"}),/Contacts/);
 await csend("edit",{key:cpCore.keyOf(cr),value:{...person,birthday:"1990-12-31",phone:"6789"}});cs=await csend("sync");assert.equal(cs.records.find(r=>r.kind==="event"&&r.value.contactId===cr.id).value.date,"1990-12-31");
 const linkedId=cs.records.find(r=>r.kind==="event"&&r.value.contactId===cr.id).id;
 web=await (await desktop.fetch("/api/state")).json();assert.equal(web.state.contacts.find(c=>c.id===cr.id).phone,"6789");assert.equal(web.state.events.filter(e=>e.contactId===cr.id).length,1);
 // Website/mobile receive and display the same contact, then edit via website state.
 const renderDesktop=client(1400),renderPhone=client(390);renderDesktop.t.applyState(web.state);renderPhone.t.applyState(web.state);assert(renderDesktop.t.views.Contacts().includes("Fixture Contact"));assert(renderPhone.t.views.Contacts().includes("6789"));
 web.state.contacts.find(c=>c.id===cr.id).birthday="1990-01-02";assert.equal((await desktop.fetch("/api/state",{method:"POST",headers:webHeaders,body:JSON.stringify(web)})).status,200);cs=await csend("sync");assert.equal(cs.records.find(r=>r.kind==="event"&&r.value.contactId===cr.id).id,linkedId);assert.equal(cs.records.find(r=>r.kind==="event"&&r.value.contactId===cr.id).value.date,"1990-01-02");
 // Older clients preserve contacts when saving a workspace without a contacts field.
 web=await (await desktop.fetch("/api/state")).json();delete web.state.contacts;assert.equal((await desktop.fetch("/api/state",{method:"POST",headers:webHeaders,body:JSON.stringify(web)})).status,200);cs=await csend("sync");assert(cs.records.some(r=>r.kind==="contact"&&r.id===cr.id));
 await csend("edit",{key:cpCore.keyOf(cr),remove:true,confirm:"DELETE"});cs=await csend("sync");assert(!cs.records.some(r=>r.id===cr.id||r.value.contactId===cr.id));
 // Migrate a legacy imported note and preserve a real written note.
 web=await (await desktop.fetch('/api/state')).json();
 web.state.ncats.push('Bookmarks');web.state.notes.push({id:809123,name:'Legacy imported bookmark',cat:'Bookmarks',body:'https://example.test/legacy\n\nChrome folder: Bookmarks bar / Work',urgent:false},{id:809124,name:'Written note',cat:'Bookmarks',body:'My actual notes',urgent:true});
 assert.equal((await desktop.fetch('/api/state',{method:'POST',headers:webHeaders,body:JSON.stringify(web)})).status,200);
 web=await (await desktop.fetch('/api/state')).json();
 assert(web.state.bookmarks.some(b=>b.id===809123&&b.body.includes('Bookmarks bar / Work'))&&!web.state.notes.some(b=>b.id===809123));assert(web.state.notes.some(b=>b.id===809124&&b.body==='My actual notes'));
 const olderBookmark=structuredClone(web);delete olderBookmark.state.bookmarks;assert.equal((await desktop.fetch('/api/state',{method:'POST',headers:webHeaders,body:JSON.stringify(olderBookmark)})).status,200);
 cs=await csend('sync');assert(cs.records.some(r=>r.kind==='bookmark'&&r.id===809123));assert(!cs.records.some(r=>r.kind==='note'&&r.id===809123));
 web=await (await desktop.fetch('/api/state')).json();renderPhone.t.applyState(web.state);assert(renderPhone.t.views.Bookmarks().includes('Legacy imported bookmark'));assert(!renderPhone.t.views.Notes().includes('Legacy imported bookmark'));
 const oldProtocol=await(await companionClient.fetch('/api/chrome-companion',{headers:{...ch,'X-Skynet-Companion':'4'}})).json();assert(!oldProtocol.records.some(r=>r.kind==='bookmark'||r.id===809123));
 console.log('PASS: legacy bookmark migration, exact folder preservation, ordinary notes untouched, old client state preservation, independent website/phone section');
 // Opt-in Chrome bookmarks: duplicate-safe, automatic new entries, preserve website bookmarks.
 chrome.permissions={contains:async()=>true};let bookmarkTree=[{title:"Bookmarks bar",children:[{title:"Fixture bookmark A",url:"https://example.test/a"},{title:"Duplicate",url:"https://example.test/a"}]}];chrome.bookmarks={getTree:async()=>bookmarkTree};
 cs=await csend("sync");assert(cs.records.filter(r=>r.kind==="bookmark"&&r.value.body?.startsWith("https://example.test/a")).length===1);
 bookmarkTree[0].children.push({title:"Fixture bookmark B",url:"https://example.test/b"});cs=await csend("sync");assert(cs.records.some(r=>r.value.name==="Fixture bookmark B"));bookmarkTree=[];cs=await csend("sync");assert(cs.records.some(r=>r.value.name==="Fixture bookmark A"));
 console.log("PASS: Contact create/edit/delete, annual linked birthdays, old-client preservation, Chrome bookmark backup/deduplication, finance access removed, legacy Watch migration");
 const shopRecord=cs.records.find(x=>x.value.name===shop.name);await csend('edit',{key:cpCore.keyOf(shopRecord),value:{...shopRecord.value,done:true}});cs=await csend('sync');assert(cs.records.find(x=>x.id===shopRecord.id).value.done);
 await csend('edit',{key:cpCore.keyOf(shopRecord),remove:true,confirm:'DELETE'});cs=await csend('sync');assert(!cs.records.some(x=>x.id===shopRecord.id));assert.equal((await (await desktop.fetch('/api/state')).json()).state.shopping.find(x=>x.id===shopRecord.id),undefined);
 assert.equal((await desktop.fetch('/api/chrome-companion/revoke',{method:'POST',headers:webHeaders,body:'{}'})).status,200);assert.equal((await companionClient.fetch('/api/chrome-companion',{headers:ch})).status,401);
 await desktop.t.refreshWorkspaceIfClean();await phone.t.refreshWorkspaceIfClean();
 console.log('PASS: Companion isolated token, origin checks, encrypted offline edits across restart, real workspace writes and links, exact idempotent retry, duplicate links, conflict resolution, completion, deletion, revoke and vault/finance isolation');
 // Launcher routes only to fixed pages. Test authenticated direct navigation and Watch folder.
 const routeCases={overview:"Overview",calendar:"Calendar",tasks:"My Tasks",projects:"Projects",notes:"Notes",habits:"Habit Tracker",food:"Food Diary",finances:"Finances",vault:"Password Vault",server:"Server",shopping:"Shopping List",settings:"Settings",contacts:"Contacts",bookmarks:"Bookmarks"};
 for(const [hash,page] of Object.entries(routeCases))assert.equal(desktop.t.companionRoute("#"+hash).tab,page);
 assert.equal(desktop.t.companionRoute("#__proto__"),null);assert.equal(desktop.t.companionRoute("#https://example.com"),null);
 assert.equal(desktop.t.companionRoute("#watch"),null);
 const contactClient=client(390,"#contacts");assert.equal((await contactClient.fetch('/login',{method:'POST',headers:{'Content-Type':'application/json','X-Skynet':'1'},body:JSON.stringify({pin:'12345678'})})).status,200);await contactClient.t.boot();assert.equal(contactClient.t.tab(),'Contacts');
 console.log('PASS: fixed website routes and authenticated phone Contacts landing');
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
