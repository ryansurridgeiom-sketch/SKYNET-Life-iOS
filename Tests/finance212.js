// Actual V1.1.7 workspace functions with a mock DOM, two independently authenticated
// HTTPS clients and the real temporary Python server. No production credentials/data.
const vm=require('vm'),fs=require('fs'),https=require('https'),assert=require('node:assert/strict');
const origin=process.env.SKYNET_TEST_ORIGIN;
const source=fs.readFileSync(process.env.SKYNET_TEST_JS,'utf8').replace(/boot\(\);\s*\}\)\(\);\s*$/,"render=()=>{if(vault&&vaultKey)stageVault()};refreshServer=()=>{};refreshFiles=()=>{};globalThis.t={unlockFinance,changeFinancePIN,lockFinance,financePayload,renderMoney,financeOpen:()=>!financePrivate,financeDirty,decryptFinance,stageFinance,tileVariants,folder:()=>noteCatFilter,boot,flushSave,refreshWorkspaceIfClean,snapshot,applyState,xpTotal,day,go,renderShopping,renderCalendar,renderFood,habitRow,shiftDay,resetAdventure,renderSettings,monthEvents,foodDay:()=>foodDay,calView:()=>calView,selectedDay:()=>selectedDay,totalFood,foodMacroSummary,mobileChrome,sidebarMarkup,dashboardCatalog,dashboardPicker,mobileQuick,phoneStatus,views,unlockVault,changeVaultPIN,deriveVaultKey,decryptVault,vaultBytes,stageVault,items:()=>vaultItems,isVaultOpen:()=>vault,tab:()=>tab,status:()=>mobileSync};})();");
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
 return {fetch,t:ctx.t,nodes,click(a,v=''){handlers.click[0]({target:{closest:()=>({dataset:{a,v}})}})},submit(name){handlers.submit[0]({preventDefault(){},target:{dataset:{kind:'shopping-add'},fields:{name}}})},submitForm(kind,ctx,fields){handlers.submit[0]({preventDefault(){},target:{dataset:{kind,ctx},fields}})},select(a,value,v=''){handlers.change[0]({target:{dataset:{a,v},value}})},status:()=>ctx.t.status(),change(a,v,checked){handlers.change[0]({target:{closest:()=>({dataset:{a,v},checked}),dataset:{a,v},checked}})},state:()=>JSON.parse(JSON.stringify(ctx.t.snapshot()))};
}

(async()=>{
 const phone=client(390),desktop=client(1400);
 const pin='583620917452',newPIN='951726304882',marker='FinanceTestUnique_84a239_payment',cat='FinanceTestUnique_category_71';
 const headers={'Content-Type':'application/json','X-Skynet':'1'};
 const get=async c=>await (await c.fetch('/api/state')).json();
 const post=(c,data)=>c.fetch('/api/state',{method:'POST',headers,body:JSON.stringify(data)});
 for(const c of [phone,desktop])assert.equal((await c.fetch('/login',{method:'POST',headers,body:JSON.stringify({pin:'12345678'})})).status,200);
 await desktop.t.boot();assert(await desktop.t.flushSave());
 let state=desktop.state();const record={id:9211,name:marker,amount:123.45,type:'Direct debit',cat,date:'2026-12-30',repeat:'Monthly',payDay:30,payments:{'2026-12-30':{paid:true,amount:123.45}},note:'private test memo'};
 state.money=[record];state.fcats.push(cat);state.financeTiles.push('category:'+cat);state.prefs.financeCategory=cat;state.next=9300;
 desktop.t.applyState(state);assert(await desktop.t.flushSave());
 desktop.t.go('Finances');assert(desktop.t.renderMoney().includes('Set finance PIN'));assert(!desktop.t.renderMoney().includes(marker));assert(!JSON.stringify(desktop.t.dashboardCatalog()).includes(marker));
 desktop.click('finance-privacy');assert(desktop.nodes['#sky-form'].innerHTML.includes('inputmode="numeric"'));
 assert.equal(await desktop.t.unlockFinance({pin:'12345678',confirm:'12345678'}),false);
 assert.equal(await desktop.t.unlockFinance({pin,confirm:'wrong'}),false);
 assert.equal(await desktop.t.unlockFinance({pin,confirm:pin}),true);
 assert(desktop.t.financeOpen());assert.deepEqual(JSON.parse(JSON.stringify(desktop.t.financePayload().money)),[record]);
 let migrated=await get(desktop);assert(migrated.state.financeCipher?.data);assert.deepEqual(migrated.state.money,[]);assert.deepEqual(migrated.state.fcats,[]);assert(!JSON.stringify(migrated).includes(marker));assert(!JSON.stringify(migrated).includes(cat));
 const exported=await (await desktop.fetch('/api/export')).json();assert(!JSON.stringify(exported).includes(marker));assert(!JSON.stringify(exported).includes(cat));
 let bad=structuredClone(migrated);delete bad.state.financeCipher;assert.equal((await post(desktop,bad)).status,409);
 bad=structuredClone(migrated);bad.state.money=[record];assert.equal((await post(desktop,bad)).status,400);
 bad=structuredClone(migrated);bad.state.financeCipher.data='bad';assert.equal((await post(desktop,bad)).status,400);
 console.log('PASS: legacy migration, short/mismatched PIN refused, encrypted state/export, old-client and malformed/plaintext write rejected');
 assert(await desktop.t.lockFinance());assert(!desktop.t.financeOpen());assert.equal(desktop.t.financePayload().money.length,0);assert(!desktop.t.renderMoney().includes(marker));
 await phone.t.boot();phone.t.go('Finances');assert.equal(await phone.t.unlockFinance({pin:'123456789012'}),false);assert(!phone.t.financeOpen());
 assert(await phone.t.unlockFinance({pin}));assert.deepEqual(JSON.parse(JSON.stringify(phone.t.financePayload().money)),[record]);
 // Real form handler with a normal transaction.
 phone.submitForm('money','',{name:'FinanceTestNewTransaction_58',amount:'55.12',type:'Expense',cat,repeat:'Never',date:'2026-12-30',note:'test'});
 assert(phone.t.financePayload().money.some(r=>r.name==='FinanceTestNewTransaction_58'));
 assert(await phone.t.flushSave());assert(await phone.t.lockFinance());const updated=await get(phone);assert.notEqual(updated.state.financeCipher.data,migrated.state.financeCipher.data);assert(!JSON.stringify(updated).includes('FinanceTestNewTransaction_58'));
 console.log('PASS: separate device unlock, wrong PIN rejected, real add form, lock clears plaintext, encrypted edits');
 await desktop.t.refreshWorkspaceIfClean();desktop.t.go('Finances');assert(await desktop.t.unlockFinance({pin}));assert(desktop.t.financePayload().money.some(r=>r.name==='FinanceTestNewTransaction_58'));
 assert.equal(await desktop.t.changeFinancePIN({current:'bad PIN',pin:newPIN,confirm:newPIN}),false);assert(await desktop.t.changeFinancePIN({current:pin,pin:newPIN,confirm:newPIN}));
 const rotated=await get(desktop);assert.notEqual(rotated.state.financeCipher.salt,updated.state.financeCipher.salt);
 await assert.rejects(async()=>desktop.t.decryptFinance(await desktop.t.deriveVaultKey(pin,desktop.t.vaultBytes(rotated.state.financeCipher.salt)),rotated.state.financeCipher));
 assert(await desktop.t.unlockFinance({pin:newPIN}));const data=JSON.parse(JSON.stringify(desktop.t.financePayload()));assert.deepEqual(data.money.find(r=>r.name===marker),record);assert(data.money.some(r=>r.name==='FinanceTestNewTransaction_58'));assert(data.fcats.includes(cat));assert(data.financeTiles.includes('category:'+cat));assert.equal(data.prefs.financeCategory,cat);
 await desktop.t.go('Overview');assert(!desktop.t.financeOpen());assert.equal(desktop.t.financePayload().money.length,0);
 await phone.t.refreshWorkspaceIfClean();const unrelated=phone.state();unrelated.notes.push({id:9981,name:'Unrelated test',cat:'Personal',body:'Fixture'});phone.t.applyState(unrelated);assert(await phone.t.flushSave());
 assert.deepEqual((await get(phone)).state.financeCipher,rotated.state.financeCipher);
 console.log('PASS: PIN rotation, old PIN fails, exact original payment history and category/layout settings intact, navigation lock, unrelated writes preserve cipher');
})().catch(e=>{console.error(e);process.exitCode=1});
