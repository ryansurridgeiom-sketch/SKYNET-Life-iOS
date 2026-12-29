// App-only chrome behavior fixture. Uses synthetic DOM nodes and a mocked session
// check, not a browser layout engine or production data. Run with Node.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const js=fs.readFileSync(path.join(__dirname,'phone-chrome.js'),'utf8');
const swift=fs.readFileSync(path.join(__dirname,'../SKYNETLife/LiveWorkspace.swift'),'utf8');
assert.equal(swift.match(/private static let phoneChrome = #"""\n([\s\S]*?)\n"""#/)[1],js.trimEnd());
class Element {
  constructor(tag='div',text=''){this.tag=tag;this.textContent=text;this.children=[];this.dataset={};this.attrs={};this.handlers={};this.className='';this.lookups={};this.classList={add:n=>{this.className+=' '+n},toggle:()=>{}}}
  append(...nodes){for(const x of nodes){this.children.push(x);x.parentElement=this}}
  querySelector(q){return this.lookups[q]||this.children.find(n=>q.startsWith('.')&&n.className.split(' ').includes(q.slice(1)))||null}
  addEventListener(n,fn){this.handlers[n]=fn}
  setAttribute(k,v){this.attrs[k]=v}
  click(){this.handlers.click?.()}
  after(n){this.parentElement.append(n)}
  remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(x=>x!==this)}
}
(async()=>{
 const root=new Element(),top=new Element(),title=new Element('h1','Overview'),brand=new Element(),sync=new Element('span','Saved to SKYNET'),lock=new Element('button'),head=new Element(),quick=new Element(),custom=new Element('button','Customise'),picker=new Element('button','Add widgets'),close=new Element('button'),serverRow=new Element(),dashboard=new Element('a'),external=[];
 let locked=0,openedPicker=0,customised=0,dismissed=0,observer,queued=[],online=true;
 root.lookups={'#mobile-top':top,'#sky-page h1':title,'#sky-lock':lock,'#mobile-overlay:not([hidden]) .mobile-sheet[aria-label="Quick add"] .mobile-menu-grid':quick,'#sky-page [data-a="mobile-edit"]':custom,'#mobile-overlay [data-a="mobile-menu"][data-v=""]':close,'a.server-link[href="http://192.168.1.52:3000"]':null};
 top.lookups={'.mobile-brand':brand,'#mobile-sync':sync};
 top.append(brand,sync);
 lock.handlers.click=()=>locked++;
 custom.handlers.click=()=>{customised++;root.lookups['[data-a="mobile-picker"]']=picker};
 picker.handlers.click=()=>openedPicker++;
 close.handlers.click=()=>{dismissed++;delete root.lookups['#mobile-overlay:not([hidden]) .mobile-sheet[aria-label="Quick add"] .mobile-menu-grid']};
 dashboard.href='http://192.168.1.52:3000/';serverRow.append(dashboard);
 const document={head,hidden:false,getElementById:()=>root,createElement:t=>new Element(t),addEventListener(){}};
 const window={addEventListener(){},webkit:{messageHandlers:{skynetExternal:{postMessage:v=>external.push(v)}}}};
 const ctx={document,window,navigator:{onLine:true},fetch:async()=>({ok:online}),AbortController,setTimeout:()=>1,clearTimeout(){},setInterval(){},requestAnimationFrame:f=>queued.push(f),MutationObserver:class{constructor(fn){observer=fn}observe(){}}};
 vm.runInNewContext(js,ctx);
 async function refresh(){await new Promise(setImmediate);while(queued.length)queued.shift()()}
 await refresh();
 assert.equal(top.querySelector('.app-page-title').textContent,'Home');
 assert.equal(brand.querySelector('.app-status-dot').dataset.state,'online');
 assert.equal(top.querySelector('.app-logout').attrs['aria-label'],'Lock and log out');
 top.querySelector('.app-logout').click();assert.equal(locked,1);
 quick.querySelector('.app-add-widget').click();assert.deepEqual([dismissed,customised,openedPicker],[1,1,1]);
 assert.equal(root.lookups['[data-a="mobile-picker"]'],picker);
 title.textContent='Finances';observer();await refresh();
 assert.equal(top.querySelector('.app-page-title').textContent,'Finances');
 sync.textContent='Saving…';observer();await refresh();assert.equal(brand.querySelector('.app-status-dot').dataset.state,'pending');
 ctx.navigator.onLine=false;observer();await refresh();assert.equal(brand.querySelector('.app-status-dot').dataset.state,'offline');
 root.lookups['a.server-link[href="http://192.168.1.52:3000"]']=dashboard;title.textContent='Server';observer();await refresh();
 assert(serverRow.querySelector('.app-server-link-note').textContent.includes('routed VPN'));
 let prevented=false,stopped=false;
 root.handlers.click({target:{closest:s=>s==='a.server-link,a.server-service-card'?dashboard:null},preventDefault(){prevented=true},stopPropagation(){stopped=true}});
 assert(prevented&&stopped);assert.deepEqual(external,[dashboard.href]);
 assert(swift.includes('trusted(message.frameInfo.request.url)'));
 assert(swift.includes('message.name=="skynetExternal"')&&swift.includes('isLocalService(url)'));
 assert(swift.includes('"http://192.168.1.52:3000/"'));
 // Repeated website renders must update, not accumulate, chrome.
 observer();await refresh();assert.equal(top.children.filter(n=>n.className==='app-logout').length,1);
 const css=head.children[0].textContent;
 assert(css.includes('background:rgba(0,0,0,.46)!important'));
 assert(css.includes('grid-template-areas:"prev month next" "today today today"'));
 assert(css.includes('grid-template-areas:"prev range next" "date date today"'));
 assert(css.includes('min-inline-size:0!important'));
 console.log('PASS: injected source parity; brand/title/connection states; logout delegates to website lock; widget picker; allowlisted service handoff; repeated render; responsive CSS guards');
})().catch(e=>{console.error(e);process.exitCode=1});
