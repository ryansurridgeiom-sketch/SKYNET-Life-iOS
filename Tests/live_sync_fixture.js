// Actual V1.1.7 workspace functions with a mock DOM, two independently authenticated
// HTTPS clients and the real temporary Python server. No production credentials/data.
const vm=require('vm'),fs=require('fs'),https=require('https'),assert=require('node:assert/strict');
const origin=process.env.SKYNET_TEST_ORIGIN;
const source=fs.readFileSync(process.env.SKYNET_TEST_JS,'utf8').replace(/boot\(\);\s*\}\)\(\);\s*$/,"render=()=>{};refreshServer=()=>{};refreshFiles=()=>{};globalThis.t={boot,flushSave,refreshWorkspaceIfClean,snapshot,applyState,xpTotal,day,go,status:()=>mobileSync};})();");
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
 const ctx={window:{innerWidth:width,addEventListener(){}},document:{getElementById:()=>node('root'),activeElement:null},console,setInterval(){},setTimeout(){return 1},clearTimeout(){},confirm:()=>true,fetch};
 vm.createContext(ctx);vm.runInContext(source,ctx);
 return {fetch,t:ctx.t,status:()=>ctx.t.status(),change(a,v,checked){handlers.change[0]({target:{closest:()=>({dataset:{a,v},checked}),dataset:{a,v},checked}})},state:()=>JSON.parse(JSON.stringify(ctx.t.snapshot()))};
}
(async()=>{
 const phone=client(390),desktop=client(1400);
 for(const c of [phone,desktop])assert.equal((await c.fetch('/login',{method:'POST',headers:{'Content-Type':'application/json','X-Skynet':'1'},body:JSON.stringify({pin:'12345678'})})).status,200);
 await phone.t.boot();assert(await phone.t.flushSave());
 let s=phone.state();s.habits=[{id:700,name:'Fixture vitamin',categories:['Health'],cat:'Health',freq:'Daily',days:[],time:'Anytime',checks:{},steps:[]}];s.foods=[];s.adventureReset=null;
 phone.t.applyState(s);assert(await phone.t.flushSave());
 await desktop.t.boot();assert(await desktop.t.flushSave());
 await phone.t.refreshWorkspaceIfClean();
 const before=phone.t.xpTotal();
 phone.change('mobile-habit-check','700',true);assert.equal(phone.t.xpTotal(),before+10);assert(await phone.t.flushSave());
 const committed=await (await phone.fetch('/api/state')).json();assert(committed.state.habits[0].checks[phone.t.day]);
 await desktop.t.refreshWorkspaceIfClean();assert(desktop.state().habits[0].checks[phone.t.day]);assert.equal(desktop.t.xpTotal(),before+10);
 desktop.change('mobile-habit-check','700',false);assert(await desktop.t.flushSave());
 await phone.t.refreshWorkspaceIfClean();assert(!phone.state().habits[0].checks[phone.t.day]);assert.equal(phone.t.xpTotal(),before);
 console.log('PASS: independent sessions, live habit check and undo, server persistence, XP update both directions on clean refresh');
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
