
(()=>{
function localDay(){const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const get=t=>parts.find(x=>x.type===t).value;return get('year')+'-'+get('month')+'-'+get('day')}
const root=document.getElementById('sky-life-clean-vault'), $=id=>root.querySelector('#'+id);
const nav=[['Overview','layout-dashboard'],['Calendar','calendar-days'],['My Tasks','list-todo'],['Projects','folder'],['Notes','notebook-pen'],['Contacts','contact'],['Bookmarks','bookmark'],['Habit Tracker','list-checks'],['Food Diary','utensils'],['Finances','wallet'],['Password Vault','shield-check'],['Server','layout-dashboard'],['Project Files','folder'],['Shopping List','shopping-cart'],['Settings','settings']];
// Fixed allowlist for Companion website shortcuts. No credentials or free-form navigation.
const companionRoutes=Object.freeze({'overview':'Overview','calendar':'Calendar','tasks':'My Tasks','projects':'Projects','notes':'Notes','habits':'Habit Tracker','food':'Food Diary','finances':'Finances','vault':'Password Vault','server':'Server','shopping':'Shopping List','settings':'Settings','contacts':'Contacts','bookmarks':'Bookmarks'});
function companionRoute(hash){const key=String(hash||'').replace(/^#/,'');return Object.hasOwn(companionRoutes,key)?{tab:companionRoutes[key],folder:null}:null}
function noteFoldersForView(){return [...new Set([...ncats,...(noteCatFilter==='Bookmarks'?[noteCatFilter]:[])])]}
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon=n=>'<i data-lucide="'+n+'" aria-hidden="true"></i>';
const btn=(label,a,v='',cl='',ico='')=>'<button type="button" class="cursor-interaction '+cl+'" data-a="'+a+'" data-v="'+e(v)+'">'+(ico?icon(ico)+' ':'')+e(label)+'</button>';
const cardGlyph=n=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="'+(n==='minus'?'M5 12h14':'M12 5v14M5 12h14')+'"/></svg>';
const ib=(n,a,v,label,cl='')=>'<button type="button" class="iconbtn cursor-interaction '+cl+'" data-a="'+a+'" data-v="'+e(v)+'" aria-label="'+e(label)+'" data-tooltip="'+e(label)+'">'+(cl.split(' ').includes('phone-card-plus')?cardGlyph(n):icon(n))+'</button>';
let next=30, tab='Overview',selectedNote=null,selectedProject=null,selectedSetting=null,wideDetail=false,habitFreqFilters=new Set(),habitCatFilters=new Set(),habitEdit=false,habitHistory=false,expanded=new Set(),taskEdit=false,noteEdit=false,filter=false,nfilter=false,day=localDay(),month=new Date(day.slice(0,7)+'-01T12:00:00'),habitDay=day,foodDay=day,foodEdit=false,foodPicker=false,foodMeal='',financeEdit=false,financeImport=false,importRows=[],importError='',importSource='',importRun=0,goal='',vault=false,vaultEdit=false,vaultManage=false,vaultFilters=new Set(),shown=new Set(),drag=null;
const defaultTiles=['tasks','habits','food','projects','calendar','urgent'];
let activeLayout='home',dashboardTiles=[...defaultTiles],dashEdit=false,dashAdd=false,dashWidths={},dashViews={},dashScopes={},dashPickType='';
let layouts=[{id:'home',name:'Home',tiles:[...defaultTiles],widths:{}},{id:'work',name:'Work',tiles:['tasks','calendar','urgent','projects','notes'],widths:{tasks:2,projects:2}}];
function saveLayout(){const l=layouts.find(x=>x.id===activeLayout);if(l){l.tiles=[...dashboardTiles];l.widths={...dashWidths};l.views={...dashViews};l.scopes={...dashScopes}}}
function loadLayout(id){const l=layouts.find(x=>x.id===id);if(!l)return;saveLayout();activeLayout=id;dashboardTiles=[...l.tiles];dashWidths={...l.widths};dashViews={...(l.views||{})};dashScopes={...(l.scopes||{})};dashPickType='';dashEdit=false;dashAdd=false;closeForm();render();msg('Loaded '+l.name+' layout.');if(ready&&needsServer())refreshServer();if(ready&&needsFiles())refreshFiles()}
function resetDashboard(){dashboardTiles=[...defaultTiles];dashWidths={};dashViews={};dashScopes={};dashPickType='';dashAdd=false;closeForm();render();msg('Original tile arrangement restored for '+layouts.find(x=>x.id===activeLayout).name+'. Press Done to save.')}

let shopping=[],contacts=[],bookmarks=[];
let tasks=[];
let notes=[];
let projects=[];
let events=[];
let habits=[];
let savedMeals=[];
let foods=[];
let money=[];
let vaultRotating=false,vaultRotationUncertain=false;
let financeCipher=null,financeKey=null,financeSalt=null,financeLast="",financePending=null,financeBusy=false,financeError=false,financeGeneration=0,financeLastActivity=0,financeFailures=0,financeRetryAt=0;
let vaultItems=[],financePrivate=true,vaultCipher=null,vaultLegacy=[],vaultKey=null,vaultSalt=null,vaultLast="",vaultPending=null,vaultError=false,vaultBusy=false,vaultImport=false,vaultPreview=[],vaultImportError="",vaultImportRun=0;
const cats=['Personal','SKYNET','Training','Work'], ncats=['Personal','Server','Training','Work'], meals=['Breakfast','Dinner','Tea','Snacks'], freqs=['Daily','Selected days','Weekly','Monthly'];
const vcats=['Personal','Work','SKYNET','Finance','Other'];
const pcats=['Home','Work','Personal','SKYNET','Training','Photography'], ecats=['Personal','SKYNET','Training','Work'], hcats=['Health','Home','Personal'], fcats=['Income','Utilities','Insurance','Groceries','Other','Bills','Rent'];
projects.forEach((p,i)=>p.cat=['Home','Training','Photography'][i]||'Personal');
let projectCatFilter='All categories',projectEdit=false;
let archivedRecords=[],archiveView=false,taskExpanded=new Set(),habitTimeFilters=new Set();
events.forEach((p,i)=>p.cat=['SKYNET','Training','Personal','Personal'][i]||'Personal');
habits.forEach((p,i)=>p.cat=i===0?'Health':'Home');
money.forEach((p,i)=>p.cat=['Income','Utilities','Utilities','Insurance','Groceries'][i]||'Other');
let profileName='Ryan',accent='Blue',hiddenTabs=new Set(),taskDefault='Personal',noteDefault='Personal',habitDefault='Daily',calendarStart='Monday',taskCatFilter='All categories',noteCatFilter='All folders';
const moneyTypes=['Income','Bill','Direct debit','Standing order','Subscription','Expense'],repeatTypes=['Never','Weekly','Monthly','Yearly'];
const defaultPrefs={taskPriority:'Normal',projectCategory:'Home',calendarCategory:'Personal',calendarType:'Event',habitCategory:'Health',financeType:'Expense',financeCategory:'Other',financeRepeat:'Monthly',historyPeriods:'7',showXP:'Yes',startPage:'Overview',serverRefresh:'30',vaultDefault:'Other'};
let prefs={...defaultPrefs};
function prefCategory(k,list){return list.includes(prefs[k])?prefs[k]:list[0]}
function countRecords(){return [['Tasks',tasks.length],['Projects',projects.length],['Notes',notes.length],['Events',events.length],['Habits',habits.length],['Food entries',foods.length],['Saved meals',savedMeals.length],['Transactions',financePrivate?'Hidden':money.length],['Vault',vaultCipher?'Encrypted':vaultLegacy.length]]}
const accentColors={Blue:'#82c4ed',Teal:'#68d4ad',Purple:'#bca5f3',Amber:'#e9c27a'};
const lightAccentColors={Blue:'#17638e',Teal:'#16734c',Purple:'#7551ad',Amber:'#8a5b17'};
function applyThemeAccent(){root.style.setProperty('--blue',(themeMode()==='light'?lightAccentColors:accentColors)[accent]||accentColors.Blue)}
const habitCategories=h=>Array.isArray(h.categories)&&h.categories.length?h.categories:[h.cat].filter(Boolean);
const archiveKind={'My Tasks':'tasks','Projects':'projects','Notes':'notes','Habit Tracker':'habits','Calendar':'events'};
function recordsFor(kind){return {tasks,projects,notes,habits,events}[kind]}
function allCategoryRecords(k,c){const kind=k==='calendar'?'events':k;return [...c.records(),...archivedRecords.filter(a=>a.kind===kind).map(a=>a.record)]}
function categoryHas(k,c,x,name){return k==='habits'?habitCategories(x).includes(name):x[c.key]===name}
function archiveButton(kind,id){return btn('Archive','archive-record',kind+':'+id,'mini','folder')}
function archiveToggle(kind){const n=archivedRecords.filter(a=>a.kind===kind).length;return btn(archiveView?'Back to active':'Archive'+(n?' ('+n+')':''),'archive-view',kind,'mini','folder')}
function archiveList(kind){const list=archivedRecords.filter(a=>a.kind===kind);return '<div class="panel section"><h2>Archived '+e(kind)+'</h2><p class="sub">Hidden from active lists. Restore any item with its original details.</p>'+list.map(a=>'<div class="row line"><div class="grow"><b>'+e(a.record.name)+'</b><div class="sub">'+e(a.record.cat||'')+' · '+e(a.date)+'</div></div>'+btn('Restore','restore-record',kind+':'+a.record.id,'mini','rotate-ccw')+btn('Delete','archive-delete',kind+':'+a.record.id,'mini red','trash-2')+'</div>').join('')+(list.length?'':'<p class="sub">Nothing archived.</p>')+'</div>'}
const categoryConfig={vault:{label:'Password categories',list:vcats,records:()=>vaultItems,key:'category'},tasks:{label:'Task categories',list:cats,records:()=>tasks,key:'cat'},notes:{label:'Note folders',list:ncats,records:()=>notes,key:'cat'},projects:{label:'Project categories',list:pcats,records:()=>projects,key:'cat'},calendar:{label:'Calendar categories',list:ecats,records:()=>events,key:'cat'},habits:{label:'Habit categories',list:hcats,records:()=>habits,key:'cat'},finances:{label:'Finance categories',list:fcats,records:()=>money,key:'cat'},nutrition:{label:'Meal sections',list:meals,records:()=>foods,key:'meal'}};
function categoryPanel(k){const c=categoryConfig[k];return '<div class="row spread"><h3>'+c.label+'</h3>'+btn('Add','category-add',k,'primary mini','plus')+'</div><div class="stack section">'+c.list.map((x,i)=>{const n=allCategoryRecords(k,c).filter(y=>categoryHas(k,c,y,x)).length;return '<div class="item row"><div class="grow"><b>'+e(x)+'</b><div class="sub">'+n+' '+(n===1?'item':'items')+'</div></div>'+ib('chevron-up','category-order',k+':'+i+':-1','Move category up')+ib('chevron-down','category-order',k+':'+i+':1','Move category down')+ib('pencil','category-rename',k+':'+i,'Rename '+x)+ib('trash-2','category-delete',k+':'+i,'Remove '+x)+'</div>'}).join('')+'</div><p class="sub section">Renaming updates existing items. '+(k==='vault'?'Removing a used category moves its logins to a category you choose.':'Categories in use cannot be removed.')+'</p>'}
function categoryEditor(k,i){const c=categoryConfig[k];form(i==null?'Add category':'Rename category','category',field('Name',input('name',i==null?'':c.list[i],'text','required maxlength="40"'),'full'),k+':'+(i==null?'new':i))}
function categoryChange(k,i,name){const c=categoryConfig[k];const old=i==='new'?null:c.list[Number(i)];if(!name||['all categories','all folders'].includes(name.toLowerCase())||c.list.some(x=>x!==old&&x.toLowerCase()===name.toLowerCase()))return false;
 if(old===null)c.list.push(name);else{const keys={projects:'projectCategory',calendar:'calendarCategory',habits:'habitCategory',finances:'financeCategory'};if(keys[k]&&prefs[keys[k]]===old)prefs[keys[k]]=name;c.list[Number(i)]=name;allCategoryRecords(k,c).forEach(x=>{if(k==='habits')x.categories=habitCategories(x).map(a=>a===old?name:a);if(x[c.key]===old)x[c.key]=name});if(k==='tasks'){if(taskDefault===old)taskDefault=name;if(taskCatFilter===old)taskCatFilter=name}if(k==='notes'){if(noteDefault===old)noteDefault=name;if(noteCatFilter===old)noteCatFilter=name}if(k==='calendar'){if(calCategory===old)calCategory=name;calendarWidgets.forEach(w=>{if(w.cat===old)w.cat=name})}if(k==='projects'&&projectCatFilter===old)projectCatFilter=name;if(k==='habits'&&habitCatFilters.delete(old))habitCatFilters.add(name);if(k==='vault'){if(vaultFilters.delete(old))vaultFilters.add(name);if(prefs.vaultDefault===old)prefs.vaultDefault=name;vaultPreview=[];vaultImport=false;shown.clear()}if(k==='finances'){financeTiles=financeTiles.map(x=>x==='category:'+old?'category:'+name:x);if(financeFilter==='category:'+old)financeFilter='category:'+name}}
 return true
}
function deleteCategory(k,i){const c=categoryConfig[k],old=c.list[i];if(c.list.length<2||allCategoryRecords(k,c).some(x=>categoryHas(k,c,x,old))){msg('Category is in use or is the last category. Move those items first.');return false}c.list.splice(i,1);const keys={projects:'projectCategory',calendar:'calendarCategory',habits:'habitCategory',finances:'financeCategory'};if(keys[k]&&prefs[keys[k]]===old)prefs[keys[k]]=c.list[0];if(k==='tasks'){if(taskDefault===old)taskDefault=c.list[0];if(taskCatFilter===old)taskCatFilter='All categories'}if(k==='notes'){if(noteDefault===old)noteDefault=c.list[0];if(noteCatFilter===old)noteCatFilter='All folders'}if(k==='calendar'){if(calCategory===old)calCategory='All categories';calendarWidgets.forEach(w=>{if(w.cat===old)w.cat='All categories'})}if(k==='projects'&&projectCatFilter===old)projectCatFilter='All categories';if(k==='habits')habitCatFilters.delete(old);if(k==='vault'){vaultFilters.delete(old);if(prefs.vaultDefault===old)prefs.vaultDefault=c.list[0];vaultPreview=[];vaultImport=false;shown.clear()}if(k==='finances'){const i=financeTiles.indexOf('category:'+old);if(i>=0)financeTiles[i]=financeTileCatalog().find(x=>!financeTiles.includes(x[0]))[0]}return true}
function settingForm(kind,fields){return '<form class="section" data-kind="'+kind+'"><div class="fields">'+fields+'</div><button class="primary section" type="submit">Save preferences</button></form>'}

const val=(n,t)=>'<span class="'+(t||'')+'">'+e(n)+'</span>';
const pct=(v,m)=>m?Math.max(0,Math.min(100,100*v/m)):0;
const bar=(v,m)=>'<div class="track" role="progressbar" aria-valuenow="'+Math.round(pct(v,m))+'" aria-valuemin="0" aria-valuemax="100"><div class="fill" style="width:'+pct(v,m)+'%"></div></div>';
const gbp=x=>Number(x).toLocaleString('en-GB',{style:'currency',currency:'GBP'});
const count=x=>Number(x).toLocaleString('en-GB');
const dateLabel=s=>new Date(s+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
const opts=(a,b)=>a.map(x=>'<option'+(x===b?' selected':'')+'>'+e(x)+'</option>').join('');
const select=(name,arr,v)=>'<select name="'+name+'">'+opts(arr,v)+'</select>';
const input=(name,v='',type='text',extra='')=>'<input name="'+name+'" type="'+type+'" value="'+e(v)+'" '+extra+'>';
const field=(label,control,cl='')=>'<label class="field '+cl+'">'+e(label)+control+'</label>';
const pageSettings={'Overview':'dashboard','Calendar':'calendar','My Tasks':'tasks','Projects':'projects','Notes':'notes','Habit Tracker':'habits','Food Diary':'nutrition','Finances':'finances','Password Vault':'vault','Server':'server','Project Files':'files'};
let settingsReturn='';
let phonePageOptions='',phonePageAdds='';
function phoneActions(markup){
 if(!isMobile())return markup;
 const visible=[],options=[],adds=[];
 const controls=markup.match(/<button\b[^>]*>[\s\S]*?<\/button>|<select\b[^>]*>[\s\S]*?<\/select>|<a\b[^>]*>[\s\S]*?<\/a>/g)||[];
 for(const control of controls){
  const action=control.match(/data-a="([^"]+)"/)?.[1]||'';
  // Keep local security controls and back navigation immediately accessible.
  if(['finance-privacy','vault-toggle','settings-return'].includes(action)||action==='archive-view'&&control.includes('Back to active'))visible.push(control);
  else if(/^add-/.test(action)||action==='contact-add')adds.push(control);
  else options.push(control);
 }
 phonePageAdds=adds.join('');phonePageOptions=options.join('');
 return '<div class="phone-page-action-source" hidden>'+phonePageOptions+phonePageAdds+'</div>'+(visible.length?'<div class="phone-retained-actions">'+visible.join('')+'</div>':'');
}
function phoneTool(mode,label,svg,active=false){
 return '<button type="button" class="phone-tool phone-tool-'+mode+'" data-a="mobile-menu" data-v="'+mode+'" aria-label="'+e(label)+'" title="'+e(label)+'" aria-expanded="'+(mobileSheet===mode)+'" '+(active?'data-active="true"':'')+'>'+svg+'</button>';
}
function phoneOptionsActive(){
 return ({'Overview':mobileEdit,'My Tasks':taskEdit,'Notes':noteEdit,'Projects':projectEdit,'Habit Tracker':habitEdit,'Food Diary':foodEdit,'Finances':financeEdit,'Password Vault':vaultEdit,'Project Files':fileCustom})[tab]===true;
}
const themeMode=()=>window.skyTheme?.get()==='light'?'light':'dark';
function themeButton(cl){const light=themeMode()==='light',label=light?'Switch to dark mode':'Switch to light mode';return '<button type="button" class="theme-toggle '+cl+'" data-a="theme-toggle" data-v="" aria-label="'+label+'" title="'+label+'"><span aria-hidden="true">'+(light?'☾':'☀')+'</span></button>'}
function toggleTheme(){const mode=themeMode()==='light'?'dark':'light';window.skyTheme?.set(mode);applyThemeAccent();root.querySelectorAll('[data-a="theme-toggle"]').forEach(b=>{const label=mode==='light'?'Switch to dark mode':'Switch to light mode';b.setAttribute('aria-label',label);b.title=label;b.innerHTML='<span aria-hidden="true">'+(mode==='light'?'☾':'☀')+'</span>'})}
const heading=(title,sub,action='')=>'<div class="head"><div><h1>'+title+'</h1><p class="sub">'+sub+'</p></div><div class="page-head-actions">'+phoneActions(action+(pageSettings[title]?btn('Settings','page-settings',pageSettings[title],'mini','settings'):title==='Settings'&&settingsReturn?btn('Back to '+settingsReturn,'settings-return','','mini','chevron-left'):''))+themeButton('desktop-theme')+'</div></div>';
const panel=(title,body)=>'<div class="panel"><h2>'+title+'</h2><div class="section">'+body+'</div></div>';
const stat=(label,num,sub='')=>'<div class="panel"><div class="sub">'+label+'</div><div class="stat">'+num+'</div><div class="sub">'+sub+'</div></div>';
const check=(a,id,done,label)=>'<input type="checkbox" data-a="'+a+'" data-v="'+e(id)+'" '+(done?'checked ':'')+'aria-label="'+e(label)+'">';
const msg=s=>{$('sky-message').textContent=s;const local=$('finance-form-message');if(local)local.textContent=s};
function redrawIcons(){const symbols={'menu':'☰','search':'⌕','hexagon':'⬡','layout-dashboard':'▦','calendar-days':'▦','list-todo':'☷','folder':'▱','notebook-pen':'▤','contact':'♙','list-checks':'☑','utensils':'♧','wallet':'▣','shield-check':'◇','settings':'⚙','plus':'+','minus':'−','x':'×','trash-2':'×','pencil':'✎','chevron-up':'↑','chevron-down':'↓','chevron-left':'‹','chevron-right':'›','arrow-up-right':'↗','sliders-horizontal':'☷','lock':'▣','unlock':'◇','eye':'◉','eye-off':'◌','flag':'⚑','history':'↶','upload':'↑','check':'✓','copy':'▧','rotate-ccw':'↶','book-open':'▤','scan-barcode':'▥','grip-vertical':'⋮','arrow-up':'↑','arrow-down':'↓','maximize-2':'↗','minimize-2':'↙','sparkles':'✦','shopping-cart':'🛒'};root.querySelectorAll('i[data-lucide]').forEach(el=>{el.textContent=symbols[el.dataset.lucide]||'·';el.style.fontStyle='normal';el.style.display='inline-block';el.style.textAlign='center';el.style.width='16px';el.style.flex='none'})}
// The original password fields remain in the form and retain validation and submission.
function enhancePhonePIN(form){
 if(!isMobile()||!form||!['vault-access','finance-access','finance-change','vault-change-pin','chrome-vault-pair'].includes(form.dataset?.kind)||!form.querySelectorAll||!form.classList)return false;
 if(form.dataset.phonePin)return true;
 const inputs=[...form.querySelectorAll('input[type=password]')];if(!inputs.length)return false;
 const wrap=document.createElement('div');wrap.className='full phone-pin-wrap';form.dataset.phonePin='true';
 const fields=inputs.map(input=>{
  const field=input.closest('label');if(!field)return null;
  const title=[...field.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim()||input.name;
  const button=document.createElement('button');button.type='button';button.className='phone-pin-field';
  const label=document.createElement('span');label.className='phone-pin-field-label';label.textContent=title;
  const dots=document.createElement('span');dots.className='phone-pin-dots';dots.setAttribute('role','status');
  for(let i=0;i<8;i++)dots.append(document.createElement('span'));
  const more=document.createElement('small');dots.append(more);
  button.append(label,dots);wrap.append(button);field.classList.add('phone-pin-original');field.hidden=true;
  return {input,field,button,dots,more};
 }).filter(Boolean);
 if(!fields.length)return false;
 let chosen=0,keyboard=false;
 const pad=document.createElement('div');pad.className='app-vault-keypad phone-pin-keypad';pad.setAttribute('role','group');pad.setAttribute('aria-label','PIN number pad');
 const error=document.createElement('p');error.className='sub red';error.setAttribute('role','alert');error.hidden=true;
 const canUseKeyboard=form.dataset.kind!=='finance-access'&&form.dataset.kind!=='finance-change';
 function update(){
  fields.forEach((f,i)=>{const n=f.input.value.length;f.button.setAttribute('aria-pressed',String(chosen===i));f.dots.querySelectorAll('span').forEach((d,j)=>d.classList.toggle('filled',j<n));f.more.textContent=n>8?'+'+(n-8):'';f.dots.setAttribute('aria-label',n+' characters entered');f.field.hidden=!keyboard;f.button.hidden=keyboard});
  pad.hidden=keyboard;error.hidden=true;
 }
 function select(i){chosen=i;update()}
 fields.forEach((f,i)=>{
  f.button.addEventListener('click',()=>select(i));
  f.input.addEventListener('input',update);
  f.input.addEventListener('invalid',event=>{if(keyboard)return;event.preventDefault();select(i);error.textContent=f.input.validationMessage||'Enter a valid PIN.';error.hidden=false;f.button.focus()});
 });
 for(const key of ['1','2','3','4','5','6','7','8','9','Clear','0','⌫']){
  const b=document.createElement('button');b.type='button';b.textContent=key;if(key==='Clear'||key==='⌫')b.className='phone-pin-small';if(key==='⌫')b.setAttribute('aria-label','Delete last digit');
  b.addEventListener('click',()=>{
   const input=fields[chosen].input,max=input.maxLength>0?input.maxLength:256;
   if(key==='Clear')input.value='';else if(key==='⌫')input.value=input.value.slice(0,-1);else if(input.value.length<max)input.value+=key;update();
  });pad.append(b);
 }
 wrap.append(pad,error);
 if(canUseKeyboard){const toggle=document.createElement('button');toggle.type='button';toggle.className='mini phone-pin-keyboard';toggle.textContent='Use keyboard instead';toggle.addEventListener('click',()=>{keyboard=!keyboard;toggle.textContent=keyboard?'Use number pad':'Use keyboard instead';update();if(keyboard)fields[chosen].input.focus();else fields.forEach(f=>f.input.blur())});wrap.append(toggle)}
 if(fields.length>1){const note=document.createElement('p');note.className='sub';note.textContent='Tap a PIN field to enter or confirm it.';wrap.prepend(note)}
 fields[0].field.before(wrap);
 const submit=form.querySelector('button[type=submit]');if(submit&&(form.dataset.kind==='vault-access'||form.dataset.kind==='finance-access')&&fields.length===1)submit.textContent='Unlock';
 update();return true;
}

function form(title,kind,fields,ctx='',host='sky-form'){closeForm();const target=$(host)||$('sky-form');target.innerHTML='<form class="formbox" data-kind="'+kind+'" data-ctx="'+e(ctx)+'"><div class="row spread"><h2>'+e(title)+'</h2>'+ib('x','cancel','','Close form')+'</div><div class="fields section">'+fields+'</div><div class="row section"><button class="primary" type="submit">'+(kind==='explorer-file-move-form'?'Move files':kind==='finance-access'?(financeCipher?'Unlock':'Encrypt and save'):kind==='finance-change'?'Change PIN':'Save')+'</button>'+btn('Cancel','cancel')+'</div></form>';redrawIcons();const keypad=enhancePhonePIN(target.querySelector?.('form'));target.scrollIntoView?.({block:'start',behavior:'smooth'});if(!keypad)target.querySelector?.('input:not([type=hidden]):not([type=file])')?.focus?.();}
function closeForm(){$('sky-form').innerHTML='';const inline=$('finance-add-form');if(inline)inline.innerHTML=''}
function keyFor(h,d){if(h.freq==='Daily'||h.freq==='Selected days')return d;if(h.freq==='Monthly')return d.slice(0,7);const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()-((x.getUTCDay()+6)%7));return x.toISOString().slice(0,10)}
const checked=(h,d)=>!!h.checks[keyFor(h,d)];
function totalFood(d){return foods.filter(f=>f.date===d).reduce((s,f)=>s+f.kcal,0)}
function foodActions(m){return btn('Add food','add-food',m,'mini','plus')+btn('Saved meal','choose-meal',m,'mini','book-open')+btn('Barcode (manual)','scan',m,'mini','scan-barcode')}
function foodQuickPicker(){
 if(!foodPicker)return '';
 return '<div class="food-picker section"><div class="row spread"><h2>Add food</h2>'+ib('x','food-quick','','Close add food')+'</div><div class="sub section">Choose a meal</div><div class="row food-meal-choices">'+meals.map(m=>'<button type="button" class="mini filterpill '+(foodMeal===m?'active':'')+'" data-a="food-choose-section" data-v="'+e(m)+'" aria-pressed="'+(foodMeal===m)+'">'+e(m)+'</button>').join('')+'</div>'+(foodMeal?'<div class="sub section">Add to '+e(foodMeal)+'</div><div class="row food-meal-choices">'+foodActions(foodMeal)+'</div>':'')+'</div>'
}
const macroKeys=['protein','carbs','fat','fibre'];
let foodWidgets=[{id:1,metric:'split',width:3},{id:2,metric:'protein',width:1},{id:3,metric:'carbs',width:1},{id:4,metric:'fat',width:1}];
const foodMetrics={split:'Macro breakdown',protein:'Protein',carbs:'Carbohydrates',fat:'Fat',fibre:'Fibre',calories:'Calories logged',logging:'Logging XP'};
function macroFields(x={},prefix=''){return macroKeys.map(k=>field(foodMetrics[k]+' (g)',input(prefix?prefix+k:k,x[k]??'','number','min="0" step="0.1"'))).join('')}
function readMacros(d){const m={};for(const k of macroKeys){const v=d[k];if(v!==undefined&&v!==''){const n=Number(v);if(!Number.isFinite(n)||n<0)throw Error('Enter valid macro amounts.');m[k]=n}else m[k]=null}return m}
function macroText(f){return macroKeys.map(k=>foodMetrics[k]+' '+(f[k]==null?'—':count(f[k])+'g')).join(' · ')}
function foodMacroSummary(list){return Object.fromEntries(macroKeys.map(k=>[k,{grams:list.reduce((n,x)=>n+(Number(x[k])||0),0),complete:list.length>0&&list.every(x=>x[k]!=null)}]))}
function foodWidgetSection(){const list=foods.filter(f=>f.date===foodDay),m=foodMacroSummary(list),kcal=totalFood(foodDay);const energy=m.protein.grams*4+m.carbs.grams*4+m.fat.grams*9,complete=['protein','carbs','fat'].every(k=>m[k].complete);
return '<div class="row spread section"><h2>Nutrition insights</h2>'+(foodEdit?btn('Add tile','food-widget-add','','mini','plus'):'')+'</div><div class="food-widget-grid section">'+foodWidgets.map(w=>{let body='';if(w.metric==='split'){body=complete&&energy>0?'<div class="macro-track">'+['protein','carbs','fat'].map((k,i)=>'<span style="width:'+(m[k].grams*(i===2?9:4)/energy*100)+'%;background:'+['#64b5e8','#5ac7a5','#e4ab68'][i]+'"></span>').join('')+'</div><div class="row wrap section">'+['protein','carbs','fat'].map((k,i)=>'<span class="tag">'+foodMetrics[k]+' '+Math.round(m[k].grams*(i===2?9:4)/energy*100)+'%</span>').join('')+'</div><p class="sub">Share of energy from entered protein, carbs and fat.</p>':'<p class="sub">Enter protein, carbs and fat for every logged item to see the breakdown.</p>'}else if(w.metric==='calories')body='<div class="stat">'+count(kcal)+' kcal</div>';else if(w.metric==='logging')body='<div class="stat">' +foodXPForDate(foodDay)+' XP</div><span class="sub">Awarded for logging, not calorie intake.</span>';else{const v=m[w.metric];body=v?'<div class="stat">'+(list.some(x=>x[w.metric]!=null)?count(v.grams)+' g':'—')+'</div><span class="sub">'+(v.complete?'All entries included':'Incomplete macro data')+'</span>':''}
return '<div class="panel food-widget span-'+w.width+'"><div class="row spread"><h3>'+e(foodMetrics[w.metric])+'</h3>'+(foodEdit?orderTools('foodWidget',w.id)+ib('trash-2','food-widget-remove',w.id,'Remove tile'):'')+'</div>'+body+(foodEdit?'<div class="fields section"><label class="field">Metric<select data-a="food-widget-metric" data-v="'+w.id+'">'+Object.entries(foodMetrics).map(([k,v])=>'<option value="'+k+'" '+(w.metric===k?'selected':'')+'>'+e(v)+'</option>').join('')+'</select></label><label class="field">Width<select data-a="food-widget-width" data-v="'+w.id+'">'+opts(['1','2','3'],String(w.width))+'</select></label></div>':'')+'</div>'}).join('')+'</div>'}
function foodForm(meal,x={}){form(x.id?'Edit food':'Add '+meal.toLowerCase()+' food',x.id?'foodedit':'food',field('Food name',input('name',x.name||'','text','required maxlength="300"'))+field('Calories (kcal)',input('kcal',x.kcal??'','number','min="0" step="1" required'))+(x.id?field('Meal',select('meal',meals,x.meal))+field('Diary date',input('date',x.date,'date','required')):'')+macroFields(x),x.id||meal)}
function progress(){const tot=totalFood(foodDay),g=Number(goal);return '<div class="panel"><div class="food-overview"><div><div class="sub">Logged</div><div class="stat blue">'+count(tot)+'</div></div><div><div class="sub">Daily goal</div><div class="stat">'+(g?count(g):'Not set')+'</div></div><div><div class="sub">'+'Remaining'+'</div><div class="stat">'+(g?count(Math.max(0,g-tot)):'Not set')+'</div></div><div class="food-add-main">'+btn(foodPicker?'Close':'Add food','food-quick','','primary',foodPicker?'x':'plus')+'</div></div>'+(g>0?bar(tot,g):'')+'<div class="row spread"><span class="sub">'+(g?Math.round(tot/g*100)+'% of personal goal · kcal':'Set your personal goal using the button')+'</span>'+btn(g?'Edit goal':'Set goal','food-goal','','mini')+'</div>'+foodQuickPicker()+'</div>'}
let countdowns=[],serverStatus=null,serverBusy=false,serverError='',fileStatus=null,fileBusy=false,fileError='',fileCustom=false,fileSearch='',fileFilter='All',fileUploading=false;
function countdownDays(date){return Math.round((Date.parse(date+'T00:00:00Z')-Date.parse(localDay()+'T00:00:00Z'))/86400000)}
function countdownText(c){const n=countdownDays(c.date);return n===0?'Today!':n>0?n+' '+(n===1?'day':'days'):Math.abs(n)+' '+(n===-1?'day':'days')+' ago'}
function sortedCountdowns(){return [...countdowns].sort((a,b)=>(countdownDays(a.date)<0)-(countdownDays(b.date)<0)||a.date.localeCompare(b.date))}
function countdownForm(c){form(c?'Edit countdown':'New countdown','countdown',field('Event name',input('name',c?.name||'','text','required maxlength="100"'))+field('Target date',input('date',c?.date||day,'date','required')),String(c?.id||''))}
function countdownPanel(){return '<div class="row spread"><h3>Countdowns</h3>'+btn('Add countdown','countdown-add','','primary','plus')+'</div><div class="stack section">'+(sortedCountdowns().map(c=>'<div class="item row"><div class="grow"><b>'+e(c.name)+'</b><div class="sub">'+dateLabel(c.date)+' · '+e(countdownText(c))+'</div></div>'+btn('Edit','countdown-edit',c.id,'mini','pencil')+ib('trash-2','countdown-remove',c.id,'Remove countdown')+'</div>').join('')||'<p class="sub">Add a holiday, driving test, race or other date, then add its widget to Overview.</p>')+'</div>'}
const serviceNames={jellyfin:'Jellyfin',proxmox:'Proxmox',idrac:'iDRAC',portainer:'Portainer',pihole:'Pi-hole',router:'Router','uptime-kuma':'Uptime Kuma',cockpit:'Cockpit'};
const serviceURLs={jellyfin:'http://192.168.1.52:8096',proxmox:'https://192.168.1.50:8006',idrac:'https://192.168.1.51',portainer:'https://192.168.1.52:9443',pihole:'http://192.168.1.52/admin/',router:'http://192.168.1.1','uptime-kuma':'http://192.168.1.52:3001',cockpit:'https://192.168.1.52:9090'};
function serverServiceCards(rows){
 return '<div class="server-services">'+rows.map(([name,state])=>{const key=Object.keys(serviceNames).find(k=>serviceNames[k]===name),url=serviceURLs[key];return '<a class="panel row spread server-service-card" href="'+e(url)+'" target="_blank" rel="noopener noreferrer" aria-label="Open '+e(name)+' in a new tab"><b>'+e(name)+'</b><span class="row"><span class="'+(state==='Reachable'?'green':state==='Offline'?'red':'sub')+'">'+e(state)+'</span><span class="sub">'+icon('arrow-up-right')+'</span></span></a>'}).join('')+'</div>'
}
function serverFresh(){return !!serverStatus&&Number.isFinite(serverStatus.sampled)&&Math.abs(Date.now()/1000-serverStatus.sampled)<120}
function serviceRows(){return Object.entries(serviceNames).map(([k,n])=>[n,serverFresh()&&serverStatus.services?.[k]===true?'Reachable':serverFresh()&&serverStatus.services?.[k]===false?'Offline':'Unknown'])}
function serverSummary(){const rows=serviceRows();return {rows,up:rows.filter(x=>x[1]==='Reachable').length,known:rows.filter(x=>x[1]!=='Unknown').length}}
function serverMetric(label,obj){return obj&&Number.isFinite(obj.free)&&Number.isFinite(obj.total)?stat(label,formatBytes(obj.free)+' free',formatBytes(obj.total)+' total'):'<div class="panel"><div class="sub">'+e(label)+'</div><div class="stat">—</div></div>'}
function formatBytes(n){if(!Number.isFinite(n)||n<0)return '—';if(n>=1024**3)return (n/1024**3).toFixed(1)+' GiB';if(n>=1024**2)return (n/1024**2).toFixed(1)+' MiB';if(n>=1024)return (n/1024).toFixed(1)+' KiB';return n+' B'}
function validMonitor(x){return x?.state==='ok'&&(!x.sampled||Math.abs(Date.now()/1000-x.sampled)<180)}
function monitorState(x){return validMonitor(x)?'Live':x?.state==='ok'?'Stale':x?.state==='not_configured'?'Awaiting setup':'Unavailable'}
function serverBackupLabel(x,key,m){if(x?.state!=='ok'||!Number.isFinite(x.timestamp))return 'Unavailable';if(x.status==='success'){if(Math.abs(Date.now()/1000-x.timestamp)>36*3600)return 'Stale';if(key==='windows'&&m.proxmox?.archive&&x.archive!==m.proxmox.archive)return 'Awaiting latest copy';return key==='windows'?'Verified':'Successful'}return x.status==='failed'?'Failed':'Pending'}
function monitorRow(label,value){return '<div class="line row spread"><span class="sub">'+e(label)+'</span><b>'+e(value??'—')+'</b></div>'}
let hostInventory=null,hostInventoryBusy=false,hostInventoryError='',serverExpanded=new Set(),attachmentExpanded=new Set();
function currentInventory(){return hostInventory?.state==='ok'&&Number.isFinite(hostInventory.sampled)&&Math.abs(Date.now()/1000-hostInventory.sampled)<180?hostInventory:null}
function inventoryStatus(){return currentInventory()?'Live':hostInventoryBusy?'Checking…':hostInventory?.state==='ok'?'Stale · collector not recently updated':hostInventory?.state==='not_configured'?'Host collector not installed':hostInventoryError||'Unavailable'}
async function refreshInventory(){
 if(hostInventoryBusy||!ready||leaving)return;hostInventoryBusy=true;
 try{const r=await fetch('/api/server-inventory',{cache:'no-store'});if(!r.ok)throw Error('Host inventory unavailable');hostInventory=await r.json();hostInventoryError=''}catch(err){hostInventory=null;hostInventoryError=err?.message||'Inventory unavailable'}
 finally{hostInventoryBusy=false;if(tab==='Server'||tab==='Settings'&&selectedSetting==='server'||quietOverview()||tab==='Overview'&&dashEdit&&dashAdd&&isServerWidget(dashPickType)&&!$('sky-form')?.innerHTML)render()}
}
function collapseList(rows,key,limit=5){const expanded=serverExpanded.has(key);return rows.slice(0,expanded?rows.length:limit).join('')+(rows.length>limit?'<div class="row section">'+btn(expanded?'Show less':'Show '+(rows.length-limit)+' more','server-expand',key,'mini',expanded?'chevron-up':'chevron-down')+'</div>':'')}
function attachmentPreview(files,key,limit=5){const expanded=attachmentExpanded.has(key);return fileListMarkup(files.slice(0,expanded?files.length:limit),true)+(files.length>limit?'<div class="row attachment-more">'+btn(expanded?'Show fewer files':'Show '+(files.length-limit)+' more files','attachment-expand',key,'mini',expanded?'chevron-up':'chevron-down')+'<span class="sub">'+(expanded?files.length:limit)+' of '+files.length+' files</span></div>':'')}
function uptimeText(seconds){return Number.isFinite(seconds)?Math.floor(seconds/86400)+'d '+Math.floor(seconds%86400/3600)+'h '+Math.floor(seconds%3600/60)+'m':'Unavailable'}
function hostSummaryRows(i=currentInventory()){const h=i?.host,m=h?.memory||{};return h?[['Hostname',h.name],['OS',h.os],['Kernel',h.kernel],['vCPUs',h.cpu_count],['Uptime',uptimeText(h.uptime)],['Load (1 / 5 / 15m)',Array.isArray(h.load)?h.load.map(x=>Number(x).toFixed(2)).join(' / '):'—'],['Swap',Number.isFinite(m.SwapTotal)&&Number.isFinite(m.SwapFree)?formatBytes(m.SwapTotal-m.SwapFree)+' used / '+formatBytes(m.SwapTotal):'—'],['Life database size',formatBytes(h.database_bytes)]]:[]}
function inventoryWidgetVariants(id){
 const i=currentInventory(),caption=inventoryStatus(),v=(label,number,rows)=>[summaryVariant('Summary',number,caption,rows.slice(0,3)),fullVariant(label,number,caption,rows)];
 if(id==='server-host')return v('Host details',i?.host?.name||'Unavailable',hostSummaryRows(i));
 if(id==='server-containers'){const a=i?.containers;return v('Container list',Array.isArray(a)?a.filter(x=>x.state==='running').length+'/'+a.length+' running':'Unavailable',(a||[]).map(x=>[x.name,x.status,x.image]))}
 if(id==='server-disks'){const a=i?.volumes;return v('Mount capacity',Array.isArray(a)?a.filter(x=>x.mounted).length+'/'+a.length+' mounted':'Unavailable',(a||[]).map(x=>[x.label,x.mounted?formatBytes(x.free)+' free':'Not mounted',x.path]))}
 if(id==='server-network'){const a=i?.network;return v('Network interfaces',Array.isArray(a)?a.length+' interfaces':'Unavailable',(a||[]).map(x=>[x.name,(x.addresses||[]).join(', ')||'No IPv4',x.state]))}
 if(id==='server-file-library'){const files=fileRows();return [summaryVariant('File library',fileStatus?.available?files.length+' files':'Unavailable','Project storage',fileStatus?.available?[['Used',formatBytes(fileStatus.used)],['Free',formatBytes(fileStatus.free)]]:[]),fullVariant('Project file overview',fileStatus?.available?files.length+' files':'Unavailable','Project storage',projectDirectoryRows().map(x=>[x.name,x.files.length+' files',formatBytes(x.size)]))]}
 return null
}
function projectDirectoryRows(){const map=new Map();for(const f of fileRows()){if(!map.has(f.projectKey))map.set(f.projectKey,{key:f.projectKey,name:projectFileName(f),category:projectFileCategory(f),files:[],size:0});const x=map.get(f.projectKey);x.files.push(f);x.size+=f.size}return [...map.values()].sort((a,b)=>a.name.localeCompare(b.name))}
function serverFileInventory(){
 const groups=projectDirectoryRows(),f=fileStatus;
 const head='<div class="row spread"><h2>Project files & directories</h2>'+btn('Open file manager','server-open-files','All','mini','folder')+'</div>';
 if(!f?.available)return '<div class="panel">'+head+'<p class="sub section">Project storage unavailable.</p></div>';
 const rows=groups.map(g=>'<div class="line row spread"><div class="grow"><b>'+e(g.name)+'</b><div class="sub">'+e(g.category)+' · '+g.files.length+' files · '+formatBytes(g.size)+'</div></div>'+btn('View files','server-open-files',g.key,'mini','folder')+'</div>');
 return '<div class="panel">'+head+'<div class="row spread section"><b>'+fileRows().length+' files across '+groups.length+' projects</b><span class="sub">'+formatBytes(f.used)+' stored · '+formatBytes(f.limit)+' app limit</span></div>'+bar(f.used,f.limit)+'<div class="sub section">Project folders · /srv/skynet-projects/files/folders</div>'+collapseList(rows,'project-folders',5)+(rows.length?'':'<p class="sub">No project files yet.</p>')+'<h3 class="section">Recent uploads</h3>'+collapseList(fileRows().map(x=>'<div class="line row spread"><div class="grow"><b>'+e(x.name)+'</b><div class="sub">'+e(projectFileName(x))+' · '+formatBytes(x.size)+'</div></div>'+btn('Download','project-file-download',x.id,'mini','arrow-down')+'</div>'),'recent-uploads',5)+'</div>'
}
function serverInventoryPanels(){
 const i=currentInventory(),status=inventoryStatus(),host=hostSummaryRows(i),arr=(a,render,key,n=6)=>Array.isArray(a)?(a.length?collapseList(a.map(render),key,n):'<p class="sub">None reported.</p>'):'<p class="sub">Unavailable.</p>';
 const row=(label,value,sub='')=>'<div class="line row spread"><div class="grow"><b>'+e(label)+'</b>'+(sub?'<div class="sub">'+e(sub)+'</div>':'')+'</div><span class="sub">'+e(value)+'</span></div>';
 const units=arr(i?.units,x=>row(x.name,x.state),'host-units');
 const network=arr(i?.network,x=>row(x.name,(x.addresses||[]).join(', ')||'No IPv4',x.state),'host-network');
 const disks=arr(i?.devices,x=>row('  '.repeat(x.depth||0)+x.name,formatBytes(x.size),[x.type,x.fs,...(x.mounts||[])].filter(Boolean).join(' · ')),'host-disks',8);
 const volumes=arr(i?.volumes,x=>'<div class="item"><div class="row spread"><b>'+e(x.label)+'</b><span class="'+(x.mounted?'green':'red')+'">'+(x.mounted?'Mounted':'Not mounted')+'</span></div><div class="sub">'+e(x.path)+'</div>'+(x.mounted?'<div class="row spread"><span class="sub">'+formatBytes(x.free)+' free</span><b>'+formatBytes(x.total)+' total</b></div>'+bar(x.used,x.total):'')+'</div>','host-volumes');
 const containers=arr(i?.containers,x=>'<div class="line row spread"><div class="grow"><b>'+e(x.name)+'</b><div class="sub">'+e(x.image)+'</div>'+(x.ports?'<div class="sub">'+e(x.ports)+'</div>':'')+'</div><span class="'+(x.state==='running'?'green':'amber')+'">'+e(x.status)+'</span></div>','host-containers',8);
 const media=arr(i?.media_dirs,x=>row(x.path,'Directory'),'media-dirs',8);
 return '<div class="row spread section"><h2>Ubuntu host inventory</h2><span class="tag '+(i?'green':'')+'">'+e(status)+'</span></div>'+(!i?'<div class="panel sub">Install the optional read-only host collector to see live disk, Docker, directory and network details. Existing server monitoring continues independently.</div>':'<p class="sub">Last collected '+e(new Date(i.sampled*1000).toLocaleString('en-GB'))+'</p>')+
 '<div class="server-expanded-grid section">'+panel('System information',host.length?host.map(x=>monitorRow(...x)).join(''):'<p class="sub">Unavailable.</p>')+panel('Mounted storage',volumes)+panel('Docker containers',containers)+panel('Host services',units)+panel('Disks & partitions',disks)+panel('Network interfaces',network)+panel('Media directories · SSD',i&&!i.volumes?.find(x=>x.path==='/srv/data')?.mounted?'<p class="sub">Media disk not mounted.</p>':media+(i?.media_limited?'<p class="sub">Directory preview capped at 100 folders / two levels.</p>':''))+serverFileInventory()+'</div>'
}

const phoneServerOpen=new Set(['backups']);
function phoneServerGroup(key,title,body,summary=''){
 const open=phoneServerOpen.has(key);
 return '<section class="phone-server-group"><button type="button" class="phone-server-toggle" aria-expanded="'+open+'" data-a="server-phone-section" data-v="'+key+'"><span><b>'+e(title)+'</b>'+(summary?'<span class="sub" style="display:block">'+e(summary)+'</span>':'')+'</span>'+icon(open?'chevron-up':'chevron-down')+'</button>'+(open?'<div class="phone-server-detail">'+body+'</div>':'')+'</section>';
}
function renderServer(){
 const sum=serverSummary(),d=serverFresh()?serverStatus:{},m=d.monitoring||{},h=m.hardware,p=m.pihole,j=m.jellyfin;
 const header=heading('Server','Live monitoring · Ubuntu, storage & services','<div class="row">'+btn('Refresh','server-refresh','','mini','rotate-ccw')+'<a class="server-link" href="http://192.168.1.52:3000" target="_blank" rel="noopener noreferrer">Open shared dashboard ↗</a></div>');
 const status='<div class="row spread section"><h2>Service reachability</h2><span class="tag '+(sum.up===8?'green':sum.known?'red':'')+'">'+(sum.known?sum.up+'/8 reachable':'Unknown')+'</span></div>';
 const cards=serverServiceCards(sum.rows);
 const resource='<div class="server-metrics section">'+stat('CPU usage',Number.isFinite(d.cpu)?e(d.cpu)+'%':'—',Number.isFinite(d.load)?'Load '+e(d.load):'')+serverMetric('Memory',d.memory)+serverMetric('System disk',d.system)+serverMetric('Media storage',d.media)+projectStoragePanel()+'</div>';
 const monitors='<div class="server-monitors section">'+panel('Dell hardware · '+monitorState(h),monitorRow('Health',validMonitor(h)?h.health:null)+monitorRow('CPU temperature',validMonitor(h)?(h.temperature||[]).map(x=>x.value+'°C').join(' / '):null)+monitorRow('Fans',validMonitor(h)?(h.fans||[]).map(x=>x.value+' '+x.unit).join(' / '):null)+monitorRow('RAID',validMonitor(h)?(h.volumes||[]).map(x=>x.name+' · '+x.health).join('; '):null))+panel('Pi-hole · '+monitorState(p),monitorRow('Blocked DNS',validMonitor(p)?count(p.blocked):null)+monitorRow('Total queries',validMonitor(p)?count(p.total):null)+monitorRow('Blocked',validMonitor(p)&&Number.isFinite(p.percent)?p.percent.toFixed(1)+'%':null))+panel('Jellyfin · '+monitorState(j),monitorRow('Active streams',validMonitor(j)&&Array.isArray(j.active)?j.active.length:null)+(validMonitor(j)&&Array.isArray(j.active)?j.active.map(x=>monitorRow(x.user,x.title+' · '+x.method)).join(''):''))+'</div>';
 const sample=(!serverFresh()?'<div class="panel sub">'+e(serverBusy?'Checking server…':serverError||'Waiting for a current server sample.')+'</div>':'<p class="sub">Last sampled '+e(new Date(d.sampled*1000).toLocaleString('en-GB'))+' · Uptime '+Math.floor((d.uptime||0)/3600)+' hours</p>'),backups='<div class="server-monitors section">'+['proxmox','windows'].map(k=>panel(k==='proxmox'?'Proxmox VM backup':'Windows verification',monitorRow('Status',serverBackupLabel(m[k],k,m))+monitorRow('Last report',Number.isFinite(m[k]?.timestamp)?new Date(m[k].timestamp*1000).toLocaleString('en-GB'):null)+monitorRow('Archive',m[k]?.archive))).join('')+'</div>';
 if(isMobile())return header+'<div class="phone-server"><div class="phone-server-toolbar"><a class="server-link" href="http://192.168.1.52:3000" target="_blank" rel="noopener noreferrer">Shared dashboard '+icon('arrow-up-right')+'</a>'+ib('rotate-ccw','server-refresh','','Refresh server')+'</div>'+sample+resource+status+cards+phoneServerGroup('backups','Backups',backups)+phoneServerGroup('health','Hardware & service details',monitors)+phoneServerGroup('inventory','Host inventory & project files',serverInventoryPanels(),inventoryStatus())+'</div>';
 return header+sample+resource+status+cards+monitors+backups+serverInventoryPanels()
}
function quietOverview(){return tab==='Overview'&&!mobileEdit&&!mobileSheet&&!dashEdit&&!searchQuery&&!$('sky-form')?.innerHTML&&document.activeElement?.dataset?.a!=='workspace-search'}
async function refreshServer(manual=false){refreshInventory();if(serverBusy||!ready||leaving)return;serverBusy=true;try{const r=await fetch('/api/server-status',{cache:'no-store'});if(!r.ok){const detail=await r.json().catch(()=>({}));throw Error(detail.error||'Unable to connect to the dashboard')}serverStatus=await r.json();serverError=serverFresh()?'':'Dashboard sample is missing or stale'}catch(err){serverStatus=null;serverError=err?.message||'Server dashboard unavailable'}finally{serverBusy=false;if(tab==='Server'||tab==='Settings'&&selectedSetting==='server'||quietOverview()||tab==='Overview'&&dashEdit&&dashAdd&&isServerWidget(dashPickType)&&!$('sky-form')?.innerHTML)render()}}
function projectFileKey(p){if(!p.fileKey){p.fileKey=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')}return p.fileKey}
function projectFileName(f){return projects.find(x=>x.fileKey===f.projectKey)?.name||archivedRecords.find(x=>x.kind==='projects'&&x.record.fileKey===f.projectKey)?.record.name||f.projectName+' (historical)'}
function fileRows(){return fileStatus?.available?fileStatus.files||[]:[]}
function fileListMarkup(files,edit=false){return files.map(f=>'<div class="line row project-file '+(fileSelected.has(f.id)?'file-selected':'')+'">'+check('project-file-select',f.id,fileSelected.has(f.id),'Select '+f.name)+'<div class="grow"><b>'+e(f.name)+'</b><div class="sub">'+e(projectFileName(f))+' · '+e(projectFileCategory(f))+' · '+e(f.folder||'Project root')+' · '+formatBytes(f.size)+' · '+e(new Date(f.uploaded*1000).toLocaleDateString('en-GB'))+'</div></div>'+btn('Download','project-file-download',f.id,'mini','arrow-down')+(edit?btn('Move to folder','explorer-file-move',f.id,'mini','folder')+ib('trash-2','project-file-delete',f.id,'Delete file','red'):'')+'</div>').join('')||'<p class="sub">No files here yet.</p>'}
function projectFilesPanel(p){return '<div class="section project-files"><div class="row spread"><h3>Project files</h3>'+btn('Open file explorer','explorer-project-id',p.id,'mini','folder')+'</div>'+renderProjectFiles(p)+'</div>'}
function ensureProjectExplorer(p){
 const key=p.fileKey||'new:'+p.id;
 if(fileFilter!==key){fileFilter=key;fileFolder='';fileSearch='';fileSelected.clear()}
 fileCategory='All';
}
let fileFolder='',fileActionBusy=false;
const pathParent=s=>s.split('/').slice(0,-1).join('/');
const folderRows=()=>fileStatus?.available?fileStatus.folders||[]:[];
function explorerProjects(){
 const map=new Map();
 for(const p of projects)map.set(p.fileKey||'new:'+p.id,{key:p.fileKey||'new:'+p.id,name:p.name,cat:p.cat,active:true,id:p.id});
 for(const a of archivedRecords.filter(a=>a.kind==='projects'&&a.record.fileKey)){const p=a.record;if(!map.has(p.fileKey))map.set(p.fileKey,{key:p.fileKey,name:p.name,cat:p.cat,active:false})}
 for(const f of fileRows())if(!map.has(f.projectKey))map.set(f.projectKey,{key:f.projectKey,name:projectFileName(f),cat:projectFileCategory(f),active:false});
 for(const f of folderRows())if(!map.has(f.projectKey))map.set(f.projectKey,{key:f.projectKey,name:(f.projectName||'Historical project '+f.projectKey.slice(0,8)),cat:f.projectCategory||'Uncategorised',active:false});
 return [...map.values()].sort((a,b)=>a.name.localeCompare(b.name))
}
function explorerFiles(){
 const all=filteredProjectFiles();
 return fileSearch||fileFilter==='All'?all:all.filter(f=>(f.folder||'')===fileFolder)
}
function explorerRoot(key){
 const p=projects.find(p=>'new:'+p.id===key||p.fileKey===key);
 return p?projectFileKey(p):key
}
function explorerOpen(key,preserve=false){const next=explorerRoot(key);if(!preserve||next!==fileFilter){fileFolder='';fileSearch=''}fileFilter=next;fileCategory='All';fileSelected.clear();return go('Project Files')}
function explorerFolder(path){fileFolder=path;fileSearch='';fileSelected.clear();return render()}
function explorerFileRow(f){return '<div class="explorer-file-row '+(fileSelected.has(f.id)?'file-selected':'')+'">'+check('project-file-select',f.id,fileSelected.has(f.id),'Select '+f.name)+'<div class="explorer-entry">'+icon('file-text')+'<div class="grow"><b>'+e(f.name)+'</b><div class="sub">'+(fileSearch||fileFilter==='All'?e(projectFileName(f)+' / '+(f.folder||'Root'))+' · ':'')+formatBytes(f.size)+' · '+e(new Date(f.uploaded*1000).toLocaleDateString('en-GB'))+'</div></div></div><div class="row explorer-row-actions">'+ib('arrow-down','project-file-download',f.id,'Download '+f.name)+ib('pencil','explorer-file-rename',f.id,'Rename '+f.name)+btn('Move to folder','explorer-file-move',f.id,'mini','folder')+ib('trash-2','project-file-delete',f.id,'Delete '+f.name,'red')+'</div></div>'}
function renderProjectFiles(embedded=null){
 if(embedded)ensureProjectExplorer(embedded);
 const files=fileRows(),entries=explorerProjects(),current=entries.find(p=>p.key===fileFilter);
 if(fileFilter!=='All'&&!current){fileFilter='All';fileFolder=''}
 if(fileStatus?.available&&fileFolder&&!folderRows().some(f=>f.projectKey===fileFilter&&f.path===fileFolder))fileFolder='';
 const currentProject=entries.find(p=>p.key===fileFilter), scoped=explorerFiles(),categories=[...new Set([...pcats,...entries.map(p=>p.cat)])];
 const header=embedded?'':heading('Project Files','', '<div class="row">'+btn('Projects','nav','Projects','mini','folder')+btn('Refresh','project-file-refresh','','mini','rotate-ccw')+'</div>');
 if(!fileStatus?.available)return header+'<div class="panel"><p class="sub">'+e(fileError||'Project file storage is not mounted.')+'</p></div>';
 const search='<div class="row explorer-filters"><label class="field grow">Search files<input data-a="project-file-search" value="'+e(fileSearch)+'" placeholder="Filename or folder"></label>'+(!currentProject?'<label class="field">Category<select data-a="project-file-category">'+opts(['All',...categories],fileCategory)+'</select></label>':'')+(fileSearch?btn('Clear search','explorer-clear-search','','mini','x'):'')+'</div>';
 const nav='<div class="explorer-crumbs">'+(embedded?'':btn('All projects','explorer-home','','mini','folder'))+(currentProject?(embedded?'':'<span>›</span>')+btn(currentProject.name,'explorer-folder','','mini')+fileFolder.split('/').filter(Boolean).map((part,i)=>'<span>›</span>'+btn(part,'explorer-folder',fileFolder.split('/').slice(0,i+1).join('/'),'mini')).join(''):'')+'</div>';
 const folders=currentProject&&!fileSearch?folderRows().filter(f=>f.projectKey===fileFilter&&pathParent(f.path)===fileFolder).sort((a,b)=>a.path.localeCompare(b.path)):[];
 const projectList=!currentProject&&!fileSearch?entries.filter(p=>fileCategory==='All'||p.cat===fileCategory).map(p=>'<button class="explorer-project" data-a="explorer-project" data-v="'+e(p.key)+'">'+icon('folder')+'<span class="grow"><b>'+e(p.name)+'</b><span class="sub">'+e(p.cat)+' · '+files.filter(f=>f.projectKey===p.key).length+' files'+(!p.active?' · Historical':'')+'</span></span>'+icon('chevron-right')+'</button>').join(''):'';
 const folderList=folders.map(f=>'<div class="explorer-folder-row"><button class="explorer-folder-link" data-a="explorer-folder" data-v="'+e(f.path)+'">'+icon('folder')+'<span class="grow">'+e(f.path.split('/').pop())+'</span>'+icon('chevron-right')+'</button><div class="row explorer-row-actions">'+ib('pencil','explorer-folder-rename',f.path,'Rename folder')+ib('trash-2','explorer-folder-delete',f.path,'Delete empty folder','red')+'</div></div>').join('');
 const tools=currentProject?'<div class="row explorer-tools">'+(fileFolder?btn('Up','explorer-folder',pathParent(fileFolder),'mini','chevron-up'):'')+(currentProject.active?btn('New folder','explorer-folder-new','','mini','folder')+'<label class="explorer-upload">'+icon('upload')+' Upload files<input type="file" multiple data-a="explorer-upload" data-v="'+currentProject.id+'" '+(fileUploading?'disabled':'')+'></label>':'')+btn(fileFolder?'Download folder':'Download project','project-files-bulk','tree','mini','arrow-down')+'</div>':'';
 const visible=currentProject||fileSearch?scoped:[];
 const previewKey=embedded?'explorer:'+embedded.id+':'+fileFolder+':'+fileSearch:'';
 const expanded=!embedded||attachmentExpanded.has(previewKey),shown=expanded?visible:visible.slice(0,5);
 const more=embedded&&visible.length>5?'<div class="row attachment-more">'+btn(expanded?'Show fewer files':'Show '+(visible.length-5)+' more files','attachment-expand',previewKey,'mini',expanded?'chevron-up':'chevron-down')+'</div>':'';
 const summary=embedded?'<div class="row spread"><b>'+visible.length+' files · '+folders.length+' folders</b>'+btn('Refresh','project-file-refresh','','mini','rotate-ccw')+'</div>':'<div class="row spread"><b>'+files.length+' files · '+folderRows().length+' folders</b><span class="sub">'+formatBytes(fileStatus.used)+' stored · '+formatBytes(fileStatus.free)+' drive free</span></div>'+bar(fileStatus.used,fileStatus.limit);
 return header+'<div class="panel explorer'+(embedded?' embedded-explorer':'')+'">'+summary+search+nav+tools+(!currentProject&&!fileSearch?'<div class="explorer-projects">'+(projectList||'<p class="sub">No matching projects.</p>')+'</div>':'<div class="explorer-list">'+folderList+(visible.length?fileSelectionTools(visible)+shown.map(explorerFileRow).join('')+more:!folders.length?'<p class="sub section">This folder is empty.</p>':'')+'</div>')+'</div>'
}
async function explorerMutation(endpoint,data){
 if(fileActionBusy)return;fileActionBusy=true;
 try{
  if(!await flushSave())throw Error('Workspace could not be saved. Try again.');
  const r=await fetch('/api/project-files/'+endpoint,{method:'POST',headers:{'Content-Type':'application/json','X-Skynet':'1'},body:JSON.stringify(data)});
  if(!r.ok)throw Error((await r.json()).error||'File operation failed.');
  const result=await r.json();closeForm();fileSelected.clear();await refreshFiles(true);if(tab==='Project Files'||tab==='Projects')render();msg(typeof result.moved==='number'?result.moved+' file(s) moved.':'Saved to project storage.');
 }catch(err){msg(err.message)}finally{fileActionBusy=false}
}
function moveFileForm(files){
 if(!files.length){msg('Select files to move first.');return}
 if(new Set(files.map(f=>f.projectKey)).size!==1){msg('Select files from the same project.');return}
 const key=files[0].projectKey,paths=['',...folderRows().filter(x=>x.projectKey===key).map(x=>x.path).sort()];
 if(paths.length===1&&!files.some(f=>f.folder)){msg('Create a folder in this project first.');return}
 const destinations='<select name="folder" required><option value="" disabled selected>Choose a destination…</option>'+paths.map(path=>'<option value="'+e(JSON.stringify(path))+'">'+e(path||'Project root')+'</option>').join('')+'</select>';
 return form(files.length===1?'Move '+files[0].name:'Move '+files.length+' files','explorer-file-move-form',field('Destination in '+projectFileName(files[0]),destinations,'full')+'<p class="sub full">Selected files will be moved, not copied or deleted.</p>',JSON.stringify(files.map(f=>f.id)))
}
function explorerClick(a,v){
 if(a==='explorer-move-selected')return moveFileForm(selectedVisibleFiles(currentFileList()));
 if(a==='explorer-file-move'){const f=fileRows().find(x=>x.id===v);if(f)return moveFileForm([f]);return}
 if(a==='explorer-home'){fileFilter='All';fileFolder='';fileSearch='';fileCategory='All';fileSelected.clear();return render()}
 if(a==='explorer-project')return explorerOpen(v);
 if(a==='explorer-project-id'){const p=projects.find(x=>x.id===Number(v));if(p)return explorerOpen(p.fileKey||'new:'+p.id,tab==='Projects');return}
 if(a==='explorer-folder')return explorerFolder(v);
 if(a==='explorer-clear-search'){fileSearch='';fileSelected.clear();return render()}
 if(a==='explorer-folder-new'){const key=explorerRoot(fileFilter);fileFilter=key;return form('New folder','explorer-folder-form',field('Folder name',input('name','','text','required maxlength="120"'),'full'),JSON.stringify([key,fileFolder,'create']))}
 if(a==='explorer-folder-rename')return form('Rename folder','explorer-folder-form',field('Folder name',input('name',v.split('/').pop(),'text','required maxlength="120"'),'full'),JSON.stringify([fileFilter,v,'rename']));
 if(a==='explorer-folder-delete')return form('Delete empty folder?','explorer-folder-form','<p class="sub full">Only empty folders can be deleted.</p><label class="row full"><input type="checkbox" name="confirmation" value="yes" required> Confirm deletion</label>',JSON.stringify([fileFilter,v,'delete']));
 const f=fileRows().find(x=>x.id===v);if(!f)return;
 if(a==='explorer-file-rename')return form('Rename file','explorer-file-form',field('Filename',input('name',f.name,'text','required maxlength="255"'),'full'),JSON.stringify([v,'rename']));
}
function projectNotesPanel(p){
 const notes=Array.isArray(p.projectNotes)?p.projectNotes:[];
 return '<div class="section project-notes-panel"><div class="row spread"><h3>Project notes</h3>'+btn('New note','project-note-add',p.id,'mini','plus')+'</div><label class="field section">General notes<textarea class="wideinput" data-a="project-body" data-v="'+p.id+'" placeholder="Project ideas, decisions and reminders…">'+e(p.body||'')+'</textarea></label><div class="project-note-list">'+notes.map(n=>'<div class="item project-note-card"><div class="row spread"><b>'+e(n.name)+'</b><div class="row">'+ib('pencil','project-note-edit',p.id+':'+n.id,'Edit note')+ib('trash-2','project-note-delete',p.id+':'+n.id,'Delete note','red')+'</div></div><div class="project-note-text">'+e(n.body||'')+'</div></div>').join('')+'</div></div>'
}
function projectNoteClick(a,v){
 const [pid,nid]=v.split(':').map(Number),p=projects.find(x=>x.id===pid);if(!p)return;
 const n=(p.projectNotes||[]).find(x=>x.id===nid);
 if(a==='project-note-delete'&&n)return form('Delete note?','project-note-delete','<label class="row full"><input type="checkbox" name="confirmation" value="yes" required> Delete this project note</label>',v);
 if(a==='project-note-add'||n)return form(n?'Edit project note':'New project note','project-note',field('Title',input('name',n?.name||'','text','required maxlength="150"'),'full')+field('Note','<textarea name="body" rows="7" maxlength="20000">'+e(n?.body||'')+'</textarea>','full'),v)
}
async function refreshFiles(force=false){if(fileBusy||!ready||leaving)return;fileBusy=true;try{const r=await fetch('/api/project-files',{cache:'no-store'});if(!r.ok)throw Error('Project storage unavailable');fileStatus=await r.json();fileError='';if(tab==='Overview'&&searchQuery)updateSearchResults()}catch(err){fileStatus=null;fileError='Project storage unavailable'}finally{fileBusy=false;if(tab==='Server'||tab==='Settings'&&['server','files'].includes(selectedSetting)||tab==='Overview'&&dashEdit&&dashAdd&&['server-all','server-resources','server-project-storage','project-files','files-all','projects-all','server-file-library'].includes(dashPickType)||tab==='Project Files'&&!$('sky-form')?.innerHTML&&!document.activeElement?.matches?.('textarea,input,select')||quietOverview()||tab==='Projects'&&(force||!projectEdit)&&!$('sky-form')?.innerHTML&&!document.activeElement?.matches?.('textarea,input,select'))render()}}
async function uploadProjectFiles(id,files,folder=''){
 if(fileUploading||!fileStatus?.available||!files.length)return;const p=projects.find(x=>x.id===id);if(!p)return;
 fileUploading=true;let uploaded=0,uploadError='';try{const key=projectFileKey(p);if(!await flushSave())throw Error('Save the project before uploading.');
 for(const f of files){if(f.size<1||f.size>fileStatus.maxFile)throw Error(f.name+' exceeds the file size limit or is empty.');msg('Uploading '+f.name+'…');const r=await fetch('/api/project-files/upload',{method:'POST',headers:{'Content-Type':'application/octet-stream','X-Skynet':'1','X-Project-Key':key,'X-File-Name':encodeURIComponent(f.name),'X-Project-Folder':encodeURIComponent(folder)},body:f});if(!r.ok){const j=await r.json();throw Error(j.error||'Upload failed')}uploaded++}
 }catch(err){msg(err.message+' · '+uploaded+' uploaded.');uploadError=err.message}finally{fileUploading=false;await refreshFiles(true);if(tab==='Project Files'||tab==='Projects')render();msg(uploadError?uploadError+' · '+uploaded+' uploaded.':uploaded+' file(s) uploaded. Earlier versions are retained.')}
}
async function deleteProjectFile(id){try{const r=await fetch('/api/project-files/delete',{method:'POST',headers:{'Content-Type':'application/json','X-Skynet':'1'},body:JSON.stringify({id,confirm:'DELETE'})});if(!r.ok)throw Error('File could not be deleted');await refreshFiles(true);if(tab==='Project Files'||tab==='Projects')render();msg('File deleted.')}catch(err){msg(err.message)}}
function moveDashboardTile(id,to){const from=dashboardTiles.indexOf(id);if(!dashEdit||from<0||!Number.isInteger(to)||to<0||to>=dashboardTiles.length)return false;dashboardTiles.splice(from,1);dashboardTiles.splice(to,0,id);return true}
function extraWidgetVariants(x){
 const combined=combinedWidgets(x.id)||serverOverviewVariants(x.id);if(combined)return combined;const server=serverWidgetVariants(x.id);if(server)return server;
 const v=(label,number,caption,rows=[],sizes)=>({label,number,caption,rows,sizes,empty:'',detail:'',progress:''});
 if(x.id==='server-status'){const sum=serverSummary();return [v('Service summary',sum.known?sum.up+'/8 reachable':'Unknown','Live server reachability'),v('All services',sum.known?sum.up+'/8 reachable':'Unknown','Service checks',sum.rows,[1,2,4])]}
 if(x.id==='shopping'){const rest=shopping.filter(x=>!x.done);return [v('Summary',rest.length+' to buy',shopping.length-rest.length+' checked off'),v('List preview',rest.length+' to buy','Shopping list',rest.slice(0,12).map(x=>[x.name]),[1,2,4])]}
 if(x.id==='project-files')return [v('File count',fileStatus?.available?fileRows().length+' files':'Unavailable','Project file library'),v('Recent files',fileStatus?.available?fileRows().length+' files':'Unavailable','Latest uploads',fileRows().slice(0,12).map(f=>[f.name,formatBytes(f.size),projectFileName(f)]))];
 if(x.id==='countdowns'){const list=sortedCountdowns();return [v('Next countdown',list[0]?countdownText(list[0]):'No countdowns',list[0]?list[0].name:'Add a date in Settings'),v('Countdown list',list.length+' dates','Upcoming and completed',list.map(c=>[c.name,countdownText(c),dateLabel(c.date)]))]}
 if(x.id.startsWith('countdown-')){const c=countdowns.find(c=>'countdown-'+c.id===x.id);if(!c)return [v('Countdown','No date','')];return [v('Days remaining',countdownText(c),dateLabel(c.date)),v('Date & weeks',countdownText(c),dateLabel(c.date)+(countdownDays(c.date)>0?' · '+Math.floor(countdownDays(c.date)/7)+'w '+countdownDays(c.date)%7+'d':''))]}
}

let sidebarOrder=nav.map(([n])=>n),fileCategory='All',fileSelected=new Set(),searchQuery='',vaultImportRequested=false;
let sidebarEditing=false;
function sidebarVisible(){return orderedNav().filter(([label])=>!hiddenTabs.has(label))}
function sidebarMarkup(){return sidebarVisible().filter(([label])=>label!=='Project Files').map(([label,ic])=>btn(label,'nav',label,'navitem '+(tab===label?'active':''),ic)).join('')}
function renderSidebar(){const n=$('sky-nav');if(n)n.innerHTML=sidebarMarkup();mobileChrome();redrawIcons()}
function saveSidebarOrder(){if(ready)queueSave();if(tab==='Settings'&&selectedSetting==='appearance')render();else renderSidebar()}
function moveVisibleSidebar(name,delta){const items=sidebarVisible().map(([label])=>label),i=items.indexOf(name),other=items[i+delta];if(i>=0&&other!==undefined)moveSidebar(name,sidebarOrder.indexOf(other))}
function orderedNav(){const names=[...new Set([...sidebarOrder,...nav.map(([n])=>n)])];return names.map(n=>nav.find(([label])=>label===n)).filter(Boolean)}
function moveSidebar(name,to){const from=sidebarOrder.indexOf(name);if(from<0||!Number.isInteger(to)||to<0||to>=sidebarOrder.length)return;sidebarOrder.splice(from,1);sidebarOrder.splice(to,0,name)}
function sidebarSettings(){return '<div class="section"><div class="row spread"><h3>Sidebar tabs</h3>'+btn('Reset order','sidebar-reset','','mini','rotate-ccw')+'</div><p class="sub">Choose which tabs are visible and move them into your preferred order.</p><div class="stack section">'+orderedNav().map(([n,ic],i)=>'<div class="item row sidebar-order" draggable="true" data-kind="sidebar" data-id="'+e(n)+'"><span class="row grow">'+(!['Overview','Settings'].includes(n)?check('sidebar-toggle',n,!hiddenTabs.has(n),'Show '+n):'<span class="tag">Always visible</span>')+icon(ic)+e(n)+'</span><label class="field">Position<select data-a="sidebar-position" data-v="'+e(n)+'" aria-label="Position of '+e(n)+'">'+sidebarOrder.map((_,j)=>'<option value="'+j+'" '+(i===j?'selected':'')+'>'+(j+1)+'</option>').join('')+'</select></label>'+ib('chevron-up','sidebar-move-up',n,'Move '+n+' up')+ib('chevron-down','sidebar-move-down',n,'Move '+n+' down')+'</div>').join('')+'</div></div>'}
function relatedProject(f){return projects.find(p=>p.fileKey===f.projectKey)||archivedRecords.find(a=>a.kind==='projects'&&a.record.fileKey===f.projectKey)?.record}
function projectFileCategory(f){return relatedProject(f)?.cat||f.projectCategory||'Uncategorised'}
function filteredProjectFiles(){return fileRows().filter(f=>(fileFilter==='All'||f.projectKey===fileFilter)&&(fileCategory==='All'||projectFileCategory(f)===fileCategory)&&(!fileSearch||(f.name+' '+(f.folder||'')+' '+projectFileName(f)+' '+projectFileCategory(f)).toLowerCase().includes(fileSearch.toLowerCase())))}
function selectedVisibleFiles(files){return files.filter(f=>fileSelected.has(f.id))}
function fileSelectionTools(files){const selection=selectedVisibleFiles(files),n=selection.length,oneProject=new Set(selection.map(f=>f.projectKey)).size===1;return '<div class="row spread section"><div class="row">'+btn('Select all','project-files-select-all','','mini','check')+btn('Clear selection','project-files-clear','','mini','x')+'<span class="sub">'+n+' selected of '+files.length+'</span></div><div class="row">'+(n&&oneProject?btn('Move selected ('+n+')','explorer-move-selected','','primary','folder'):'')+(n?btn('Download selected ('+n+')','project-files-bulk','selected','mini','arrow-down'):'')+(files.length?btn('Download all ('+files.length+')','project-files-bulk','all','mini','arrow-down'):'')+'</div></div>'}
function currentFileList(){if(tab==='Project Files')return explorerFiles();if(tab==='Projects'){const p=projects.find(x=>x.id===selectedProject);if(p){ensureProjectExplorer(p);return explorerFiles()}}return []}
async function bulkDownload(mode){const files=currentFileList(),chosen=mode==='tree'?fileRows().filter(f=>f.projectKey===fileFilter&&(!fileFolder||f.folder===fileFolder||(f.folder||'').startsWith(fileFolder+'/'))):mode==='all'?files:selectedVisibleFiles(files);if(!chosen.length){msg('Select files first.');return}try{const response=await fetch('/api/project-files/bulk',{method:'POST',headers:{'Content-Type':'application/json','X-Skynet':'1'},body:JSON.stringify({ids:chosen.map(f=>f.id)})});if(!response.ok)throw Error('Unable to prepare ZIP. Refresh the list and retry.');const data=await response.json();if(!/^[a-f0-9]{48}$/.test(data.token))throw Error('Invalid download response.');location.assign('/api/project-files/bulk/'+data.token)}catch(err){msg(err.message)}}
function projectStoragePanel(){const f=fileStatus;if(!f?.available)return '<div class="panel"><div class="sub">Project storage</div><div class="stat">—</div><div class="sub">Unavailable</div></div>';return '<div class="panel"><div class="sub">Project storage · RAID</div><div class="stat">'+formatBytes(f.free)+' free</div>'+bar(f.driveUsed,f.total)+'<div class="sub">'+formatBytes(f.total)+' total · '+Math.round(pct(f.driveUsed,f.total))+'% used</div><div class="sub">'+formatBytes(f.used)+' files · '+formatBytes(f.limit)+' upload limit</div></div>'}
const serverWidgetDefs=[['server-all','Complete server overview'],['server-resources','All VM resources'],['server-cpu','CPU usage'],['server-memory','Memory'],['server-system','System disk'],['server-media','Media storage'],['server-project-storage','Project storage'],['server-hardware','Dell hardware'],['server-pihole','Pi-hole protection'],['server-jellyfin','Jellyfin activity'],['server-backups','Backup status'],['server-host','Ubuntu host details'],['server-containers','Docker containers'],['server-disks','Mounted disks'],['server-network','Network interfaces'],['server-file-library','Server project file library']];
function isServerWidget(id){return id.startsWith('server-')}
function needsServer(){return (isMobile()?mobileConfig.tiles:dashboardTiles).some(isServerWidget)}
function needsFiles(){return (isMobile()?mobileConfig.tiles:dashboardTiles).some(id=>['project-files','files-all','projects-all','server-project-storage','server-all','server-resources','server-file-library'].includes(id))}
function serverWidgetVariants(id){
 const inventory=inventoryWidgetVariants(id);if(inventory)return inventory;
 const d=serverFresh()?serverStatus:{},m=d.monitoring||{},v=(label,number,caption,rows=[],progress='')=>({label,number,caption,rows,progress,detail:'',empty:''});
 if(id==='server-cpu')return [v('CPU usage',Number.isFinite(d.cpu)?d.cpu+'%':'Unknown','Ubuntu VM'),v('CPU and uptime',Number.isFinite(d.cpu)?d.cpu+'%':'Unknown','Load '+(d.load??'—'),[],Number.isFinite(d.cpu)?bar(d.cpu,100):'')];
 const disks={'server-memory':d.memory,'server-system':d.system,'server-media':d.media,'server-project-storage':fileStatus?.available?{free:fileStatus.free,total:fileStatus.total,used_pct:pct(fileStatus.driveUsed,fileStatus.total)}:null};
 if(Object.hasOwn(disks,id)){const x=disks[id],ok=x&&Number.isFinite(x.free)&&Number.isFinite(x.total),n=ok?formatBytes(x.free)+' free':'Unavailable';const used=ok?(Number.isFinite(x.used_pct)?x.used_pct:pct(x.total-x.free,x.total)):0;return [v('Free space',n,ok?formatBytes(x.total)+' total':'No current data'),v('Usage bar',ok?Math.round(used)+'% used':'Unavailable',n,[],ok?bar(used,100):'')]}
 if(id==='server-hardware'){const h=m.hardware,ok=validMonitor(h),temp=ok&&Array.isArray(h.temperature)?h.temperature.map(x=>x.value+'°C').join(' / '):'—';return [v('System health',ok?h.health||'Unknown':monitorState(h),'Dell iDRAC'),v('Temperature and fans',temp,'Hardware sensors',ok?[['System health',h.health],...(h.fans||[]).map(f=>[f.name,f.value+' '+f.unit]),...(h.volumes||[]).map(f=>[f.name,f.health])]:[])]}
 if(id==='server-pihole'){const p=m.pihole,ok=validMonitor(p);return [v('Blocked queries',ok?count(p.blocked):'Unknown',monitorState(p)),v('DNS protection',ok&&Number.isFinite(p.percent)?p.percent.toFixed(1)+'%':'Unknown','Queries blocked',ok?[['Total queries',count(p.total)],['Blocked',count(p.blocked)]]:[],ok?bar(p.percent||0,100):'')]}
 if(id==='server-jellyfin'){const j=m.jellyfin,ok=validMonitor(j),active=ok&&Array.isArray(j.active)?j.active:[];return [v('Playback count',ok?active.length+' active':'Unknown',monitorState(j)),v('Now playing',ok?active.length+' active':'Unknown','Playback sessions',active.map(x=>[x.title,x.user,x.method]))]}
 if(id==='server-backups'){const a=serverBackupLabel(m.proxmox,'proxmox',m),b=serverBackupLabel(m.windows,'windows',m);return [v('Backup summary',a==='Successful'&&b==='Verified'?'Verified':a==='Failed'||b==='Failed'?'Failed':'Check backups','VM and Windows copy',[['Proxmox',a],['Windows',b]]),v('Backup details',b,'Latest reported archives',[['Proxmox',a,m.proxmox?.archive||''],['Windows',b,m.windows?.archive||'']])]}
 return null
}
const recordPages={tasks:'My Tasks',projects:'Projects',notes:'Notes',habits:'Habit Tracker',events:'Calendar'};
function searchSteps(steps=[]){return steps.flatMap(s=>[s.name,s.instructions,...(s.substeps||[]).flatMap(x=>[x.name,x.instructions])]).filter(Boolean).join(' ')}
function searchData(){
 const entries=[],add=(kind,id,title,sub,content='',archive=false)=>entries.push({kind,id:String(id),title:String(title||''),sub:String(sub||''),content:String(content||''),archive});
 for(const [kind,records] of Object.entries({tasks,projects,notes,habits,events})){for(const x of records){const sub=[x.cat,x.type,x.date,x.freq,x.time,...(x.categories||[])].filter(Boolean).join(' · ');add(kind,x.id,x.name,sub,[x.body,...(x.projectNotes||[]).map(n=>n.name+' '+n.body),searchSteps(x.steps)].filter(Boolean).join(' '))}}
 for(const a of archivedRecords){const x=a.record;add(a.kind,x.id,x.name,'Archived · '+(x.cat||'')+' · '+(x.type||''),[x.body,...(x.projectNotes||[]).map(n=>n.name+' '+n.body),searchSteps(x.steps),x.date,x.freq].filter(Boolean).join(' '),true)}
 for(const x of bookmarks)add('bookmark',x.id,x.name,'Bookmark',x.body);
 for(const x of contacts)add('contact',x.id,x.name,[x.company,x.email,x.phone].filter(Boolean).join(' · '),[x.address,x.notes,x.birthday].filter(Boolean).join(' '));
 for(const x of shopping)add('shopping',x.id,x.name,x.done?'Checked off':'To buy');
 for(const x of countdowns)add('countdown',x.id,x.name,countdownText(x)+' · '+dateLabel(x.date),'countdown');
 for(const x of savedMeals)add('meal',x.id,x.name,'Saved meal',(x.items||[]).map(y=>y.name).join(' '));
 for(const x of foods)add('food',x.id,x.name,x.meal+' · '+x.date,'Food diary');
 if(!financePrivate)for(const x of money)add('money',x.id,x.name,x.type+' · '+x.cat,'Finance '+x.note);
 for(const f of fileRows())add('file',f.id,f.name,projectFileName(f)+' · '+projectFileCategory(f),'project document '+(f.folder||''));
 for(const [n] of nav)add('page',n,n,'Page');
 for(const [id,name] of Object.entries(serviceNames))add('service',id,name,'Server service');
 for(const [id,title] of serverWidgetDefs)add('page','Server',title,'Server monitoring');
 return entries
}
const searchLabels={tasks:'Task',projects:'Project',notes:'Note',habits:'Habit',events:'Calendar',countdown:'Countdown',meal:'Saved meal',food:'Food diary',contact:'Contact',bookmark:'Bookmark',shopping:'Shopping',money:'Finances',file:'Project file',page:'Page',service:'Server'};
function globalSearch(q){const words=q.trim().toLowerCase().split(/\s+/).filter(Boolean);if(!words.length)return [];return searchData().map(r=>{const title=r.title.toLowerCase(),label=searchLabels[r.kind]||r.kind,all=(r.title+' '+r.sub+' '+r.content+' '+label).toLowerCase();return {...r,label,match:words.every(w=>all.includes(w)),score:words.reduce((n,w)=>n+(title.includes(w)?4:0),0)}}).filter(r=>r.match).sort((a,b)=>b.score-a.score).slice(0,100)}
function renderSearchResults(){if(!searchQuery.trim())return '';const results=globalSearch(searchQuery);return '<div class="panel section"><div class="row spread"><h2>Search results</h2><span class="sub">'+results.length+' matches'+(results.length===100?' (first 100)':'')+'</span></div>'+results.map(r=>'<button class="workspace-result" data-a="workspace-result" data-v="'+e(JSON.stringify([r.kind,r.id,r.archive]))+'"><div class="grow"><b>'+e(r.title)+'</b><div class="sub">'+e(r.sub)+'</div></div><span class="tag">'+e(r.label)+'</span>'+icon('arrow-up-right')+'</button>').join('')+(results.length?'':'<p class="sub">No matching records.</p>')+'<p class="sub">Searches saved record text and filenames, not file contents or locked passwords.</p></div>'}
function workspaceSearchBox(){return '<div class="workspace-search row"><label class="field grow"><input type="search" data-a="workspace-search" aria-label="Search your workspace" placeholder="Search your workspace…" value="'+e(searchQuery)+'"></label>'+ib('x','workspace-search-clear','','Clear search')+'</div>'}
function updateSearchResults(){const el=$('workspace-results');if(el){el.innerHTML=renderSearchResults();redrawIcons()}}
function openSearchResult(raw){let args;try{args=JSON.parse(raw)}catch{return}const [kind,id,archive]=args,n=Number(id),page=recordPages[kind];if(financeKey&&kind!=='money'&&!(kind==='page'&&id==='Finances'))return lockFinance().then(ok=>{if(ok)openSearchResult(raw)});searchQuery='';
 if(page){go(page);if(archive){archiveView=true;render();return}archiveView=false;
  if(kind==='tasks'){taskCatFilter='All categories';filter=false;selectTask(n)}
  if(kind==='projects'){projectCatFilter='All categories';selectedProject=n}
  if(kind==='notes'){noteCatFilter='All folders';nfilter=false;selectedNote=n}
  if(isMobile()&&['tasks','notes','projects'].includes(kind))wideDetail=true;
  if(kind==='habits'){habitFreqFilters.clear();habitCatFilters.clear();habitTimeFilters.clear();habitDay=day}
  if(kind==='events'){const x=events.find(y=>y.id===n);if(x){const occurrences=x.type==='Birthday'?dateRangeEvents(day,shiftDay(day,366),'Birthday').filter(y=>y.id===n):[];const date=occurrences[0]?.occurrence||x.date;month=new Date(date.slice(0,7)+'-01T12:00:00');selectedDay=date;calView='Month';calType='All types';calCategory='All categories';calDayOpen=true}}
  return render()}
 if(kind==='file'){const f=fileRows().find(x=>x.id===id);if(f){fileFolder='';fileFilter=f.projectKey;fileCategory='All';fileSearch=f.name;fileSelected.clear();go('Project Files')}return}
 if(kind==='money'&&!financePrivate){const x=money.find(x=>x.id===n);if(x){go('Finances');financeResetFilters();financeMode='month';financeMonth=x.date.slice(0,7);financeSearch=x.name;render()}return}
 if(kind==='food'){const x=foods.find(x=>x.id===n);if(x){go('Food Diary');foodDay=x.date;render()}return}
 if(kind==='bookmark'){go('Bookmarks');const x=bookmarks.find(b=>b.id===n);if(x)bookmarkForm(x);return}
 if(kind==='contact'){go('Contacts');const x=contacts.find(c=>c.id===n);if(x)contactForm(x);return}
 if(kind==='shopping')return go('Shopping List');
 if(kind==='countdown'||kind==='meal'){selectedSetting=kind==='countdown'?'countdowns':'meals';return go('Settings')}
 if(kind==='service')return go('Server');if(kind==='page'&&nav.some(([label])=>label===id))return go(id)
}

const overviewWidgetDefs=[
 ['tasks-all','All tasks','list-todo','My Tasks'],['projects-all','All projects','folder','Projects'],['notes-all','All notes','notebook-pen','Notes'],
 ['habits-all','Habits & adventure','list-checks','Habit Tracker'],['food-all','Food diary overview','utensils','Food Diary'],['calendar-all','Calendar overview','calendar-days','Calendar'],
 ['finance-all','Finance overview','wallet','Finances'],['files-all','Project files overview','folder','Project Files'],['countdowns-all','All countdowns','calendar-days','Settings'],
 ['meals-all','Saved meals overview','book-open','Settings'],['vault-all','Vault overview','shield-check','Password Vault'],['settings-all','Workspace overview','settings','Settings']
];
function fullVariant(label,number,caption,rows,detail='',progress=''){return {label,number,caption,rows,detail,progress,showAll:true,sizes:[2,4],preferredWidth:4,empty:'Nothing to show'}}
function summaryVariant(label,number,caption,rows){return {label,number,caption,rows,sizes:[1,2,4],preferredWidth:2,empty:'',detail:'',progress:''}}
function combinedWidgets(id){
 const groups=(cats,records,key='cat')=>cats.map(c=>[c,records.filter(x=>x[key]===c).length+' items']);
 const archiveCount=k=>archivedRecords.filter(a=>a.kind===k).length;
 const steps=p=>(p.steps||[]).flatMap(s=>[s,...(s.substeps||[])]);
 const completion=p=>{const a=steps(p);return a.filter(s=>s.done).length+'/'+a.length+' steps'};
 const all=(number,caption,summary,records,detail='',progress='')=>[summaryVariant('Summary by category',number,caption,summary),fullVariant('All-in-one overview',number,caption,[...summary,...records],detail,progress)];
 if(id==='tasks-all'){const open=tasks.filter(t=>!t.done);return all(open.length+' open',tasks.length+' active-list tasks',[['Completed',tasks.length-open.length],['Urgent',open.filter(t=>t.urgent).length],['Archived',archiveCount('tasks')],...groups(cats,tasks)],tasks.map(t=>[t.name,t.done?'Done':t.urgent?'Urgent':'Open',t.cat+' · '+completion(t)]),'',bar(tasks.length-open.length,tasks.length))}
 if(id==='projects-all'){const a=projects.flatMap(steps);return all(projects.length+' projects',a.filter(s=>s.done).length+'/'+a.length+' checklist steps',[['Archived',archiveCount('projects')],...groups(pcats,projects)],projects.map(p=>[p.name,completion(p),p.cat+' · '+fileRows().filter(f=>f.projectKey===p.fileKey).length+' files']),'',bar(a.filter(s=>s.done).length,a.length))}
 if(id==='notes-all')return all(notes.length+' notes','By folder and priority',[['Urgent',notes.filter(n=>n.urgent).length],['Archived',archiveCount('notes')],...groups(ncats,notes)],noteRows(notes));
 if(id==='habits-all'){const due=habits.filter(h=>habitScheduled(h,day)),done=due.filter(h=>checked(h,day)).length;return all(done+'/'+due.length+' complete','Level '+adventureLevel()+' · '+count(xpTotal())+' XP',[['Equipment',equippedGear().length+'/4 equipped'],['Boss victories',Object.keys(adventureVictories).length],['Archived',archiveCount('habits')],...freqs.map(f=>[f,habits.filter(h=>h.freq===f).length+' habits']),...hcats.map(c=>[c,habits.filter(h=>habitCategories(h).includes(c)).length+' habits'])],[...habitRows(habits),...gearRows(equippedGear())],characterStatsHTML(),bar(done,due.length))}
 if(id==='food-all'){const fs=foods.filter(f=>f.date===day),n=totalFood(day),g=Number(goal);return all(count(n)+' kcal',dateLabel(day),[['Personal goal',g?count(g)+' kcal':'Not set'],['Remaining',g?count(Math.max(0,g-n))+' kcal':'Not set'],...meals.map(m=>[m,count(fs.filter(f=>f.meal===m).reduce((a,f)=>a+f.kcal,0))+' kcal'])],fs.map(f=>[f.name,count(f.kcal)+' kcal',f.meal]),macroDashboard('grams'),g?bar(n,g):'')}
 if(id==='calendar-all'){const upcoming=dateRangeEvents(day,shiftDay(day,30)),today=upcoming.filter(x=>x.occurrence===day);return all(today.length+' today',upcoming.length+' events in the next 30 days',[['Archived',archiveCount('events')],...eventTypes.map(t=>[t,upcoming.filter(x=>x.type===t).length+' upcoming']),...ecats.map(c=>[c,upcoming.filter(x=>x.cat===c).length+' upcoming'])],upcoming.map(x=>[x.name,dateLabel(x.occurrence),x.type+' · '+x.cat]),calendarMini())}
 if(id==='finance-all'){const l=periodEntries(day.slice(0,7)),f=financeMetrics(l);return all(gbp(f.net),'Expected difference this month',[['Expected income',gbp(f.income)],['Bills',gbp(f.bills)],['Total outgoings',gbp(f.outgoings)],['Estimated cash flow',gbp(f.estimated)],['Unpaid bills',gbp(currencySum(f.unpaid))],...fcats.map(c=>[c,gbp(currencySum(f.out.filter(x=>x.cat===c)))])],financeRows(l),financeCategoryChart(l))}
 if(id==='files-all'){const files=fileRows(),f=fileStatus;return all(f?.available?files.length+' files':'Unavailable','Project file library',f?.available?[['Storage used',formatBytes(f.used)],['Drive free',formatBytes(f.free)],...([...new Set(files.map(projectFileCategory))]).map(c=>[c,files.filter(x=>projectFileCategory(x)===c).length+' files'])]:[],files.map(x=>[x.name,formatBytes(x.size),projectFileName(x)]),'',f?.available?bar(f.used,f.limit):'')}
 if(id==='countdowns-all'){const list=sortedCountdowns();return all(list.length+' dates','Upcoming and past',[['Upcoming',list.filter(c=>countdownDays(c.date)>=0).length],['Past',list.filter(c=>countdownDays(c.date)<0).length]],list.map(c=>[c.name,countdownText(c),dateLabel(c.date)]))}
 if(id==='meals-all')return all(savedMeals.length+' meals','Saved meal library',[['Ingredients',savedMeals.reduce((n,m)=>n+m.items.length,0)]],savedMeals.map(m=>[m.name,count(mealTotal(m))+' kcal',m.items.map(x=>x.name).join(', ')]));
 if(id==='vault-all')return all('Locked','Open vault separately',[['Storage',vaultCipher?'Encrypted':'Not configured'],['Import','CSV supported'] ],[]); // No entry names, counts or category data outside the vault.
 if(id==='settings-all')return all(layouts.length+' layouts','Workspace preferences',[['Sidebar tabs',orderedNav().filter(([n])=>!hiddenTabs.has(n)).length],['Archived records',archivedRecords.length],['Tasks',tasks.length],['Projects',projects.length],['Notes',notes.length],['Habits',habits.length],['Calendar entries',events.length],['Saved meals',savedMeals.length]],[]);
 return null
}
function serverCombinedRows(){
 const d=serverFresh()?serverStatus:{},m=d.monitoring||{},h=m.hardware,p=m.pihole,j=m.jellyfin,f=fileStatus;
 const disk=(label,x)=>[label,x&&Number.isFinite(x.free)&&Number.isFinite(x.total)?formatBytes(x.free)+' free · '+Math.round(pct(x.total-x.free,x.total))+'% used':'Unavailable',x&&Number.isFinite(x.total)?formatBytes(x.total)+' total':''];
 const rows=[['CPU',Number.isFinite(d.cpu)?d.cpu+'%':'Unavailable'],['Load',Number.isFinite(d.load)?String(d.load):'Unavailable'],['Uptime',Number.isFinite(d.uptime)?Math.floor(d.uptime/3600)+' hours':'Unavailable'],disk('Memory',d.memory),disk('System disk',d.system),disk('Media storage',d.media),disk('Project storage',f?.available?f:null),['File library',f?.available?formatBytes(f.used)+' stored':'Unavailable'],...serviceRows(),['Dell health',validMonitor(h)?h.health||'Unknown':monitorState(h)],['CPU temperature',validMonitor(h)?(h.temperature||[]).map(x=>x.value+'°C').join(' / ')||'Unavailable':'Unavailable'],['Fans',validMonitor(h)?(h.fans||[]).map(x=>x.value+' '+x.unit).join(' / ')||'Unavailable':'Unavailable'],['Power',validMonitor(h)&&Number.isFinite(h.watts)?h.watts+' W':'Unavailable'],...(validMonitor(h)?(h.volumes||[]).map(x=>[x.name,x.health||'Unknown',x.raid||'']):[]),['Pi-hole blocked',validMonitor(p)?count(p.blocked):monitorState(p)],['DNS queries',validMonitor(p)?count(p.total):'Unavailable'],['DNS blocked %',validMonitor(p)&&Number.isFinite(p.percent)?p.percent.toFixed(1)+'%':'Unavailable'],['Jellyfin',validMonitor(j)&&Array.isArray(j.active)?j.active.length+' active':monitorState(j)],...(validMonitor(j)&&Array.isArray(j.active)?j.active.map(x=>[x.title,x.user,x.method]):[]),...['proxmox','windows'].map(k=>[k==='proxmox'?'Proxmox backup':'Windows verification',serverBackupLabel(m[k],k,m),m[k]?.archive||''])];
 return rows;
}
function serverOverviewVariants(id){const sum=serverSummary(),d=serverFresh()?serverStatus:{},rows=serverCombinedRows(),caption=serverFresh()?'Sampled '+new Date(d.sampled*1000).toLocaleTimeString('en-GB'):serverBusy?'Checking server…':serverError||'Waiting for live data',headline=sum.known?sum.up+'/'+sum.rows.length+' reachable':'Unavailable';
 if(id==='server-all')return [summaryVariant('Health summary',headline,caption,[...rows.slice(0,8),...rows.filter(r=>['Dell health','Pi-hole blocked','Jellyfin','Proxmox backup','Windows verification'].includes(r[0]))]),{...fullVariant('All server readings',headline,caption,[...rows,...hostSummaryRows(),...((currentInventory()?.containers||[]).map(x=>['Container · '+x.name,x.status])),...((currentInventory()?.volumes||[]).map(x=>[x.label,x.mounted?formatBytes(x.free)+' free':'Not mounted'])),['Project files',fileStatus?.available?fileRows().length+' files':'Unavailable']]),showAll:true}];
 if(id==='server-resources')return [summaryVariant('VM resources',Number.isFinite(d.cpu)?d.cpu+'% CPU':'Unavailable',caption,rows.slice(0,7)),{...fullVariant('All resources',headline,caption,rows.slice(0,8)),showAll:true}];
 return null
}
function serverSettingsPanel(){return '<p class="sub">Live data comes from the shared SKYNET dashboard. The living room page is unchanged.</p><div class="section">'+monitorRow('Dashboard connection',serverFresh()?'Live':serverBusy?'Checking…':serverError||'Not checked')+monitorRow('Last sample',serverStatus?.sampled?new Date(serverStatus.sampled*1000).toLocaleString('en-GB'):'—')+monitorRow('Host inventory',inventoryStatus())+monitorRow('Project storage',fileStatus?.available?'Mounted':fileError||'Awaiting check')+'</div><div class="row section">'+btn('Refresh readings','server-refresh','','mini','rotate-ccw')+btn('Open server status','nav','Server','primary')+'</div><h3 class="section">Refresh preferences</h3>'+settingForm('serverprefs',field('Refresh interval',select('interval',['15','30','60'],prefs.serverRefresh))+'<span class="sub full">Interval in seconds, while viewing server readings.</span>')}
function projectFilesSettings(){return '<h3>Project file storage</h3>'+projectStoragePanel()+'<p class="sub section">Files inherit their project category. Edit categories in Project settings; storage limits are configured on the server.</p><div class="row">'+btn('Open project files','nav','Project Files','primary')+btn('Project categories','setting-select','projects','mini')+btn('Refresh storage','project-file-refresh','','mini','rotate-ccw')+'</div>'}
function vaultCategoryRemove(i){if(!vault||!vaultEdit||tab!=='Password Vault'||!vcats[i])return;if(vcats.length<2){msg('Keep at least one category.');return}const old=vcats[i],n=vaultItems.filter(x=>x.category===old).length;if(!n){deleteCategory('vault',i);render();msg('Category removed.');return}form('Remove '+old,'vault-category-remove','<p class="sub full">Move '+n+' saved login(s) to another category. No passwords will be deleted.</p>'+field('Move logins to',select('target',vcats.filter(c=>c!==old),vcats.find(c=>c!==old)),'full'),String(i))}
let vaultCategoriesRequested=false;
function openVaultCategories(){vaultCategoriesRequested=true;go('Password Vault');if(vault){vaultEdit=true;vaultManage=true;vaultCategoriesRequested=false;render()}else vaultUnlockForm()}

function dashboardCatalog(){
 const open=tasks.filter(t=>!t.done),urgent=open.filter(t=>t.urgent),daily=habits.filter(h=>(h.freq==='Daily'||h.freq==='Selected days')&&habitScheduled(h,day)),done=daily.filter(h=>checked(h,day)).length,upcoming=dateRangeEvents(day,shiftDay(day,365)),cal=totalFood(day),g=Number(goal),allSteps=projects.flatMap(p=>p.steps.flatMap(s=>[s,...(s.substeps||[])])),complete=allSteps.filter(x=>x.done).length;
 const current=periodEntries(day.slice(0,7)),fin=financeMetrics(current),inc=fin.income,out=fin.outgoings,bills=fin.unpaid;
 return [
 ...overviewWidgetDefs.map(([id,title,ico,page])=>({id,title,ico,page})),
 {id:'shopping',title:'Shopping List',ico:'shopping-cart',page:'Shopping List',number:shopping.filter(x=>!x.done).length+' to buy',caption:shopping.length?shopping.filter(x=>x.done).length+' checked off':'Shopping list empty'},
 {id:'tasks',title:'My Tasks',ico:'list-todo',page:'My Tasks',number:open.length+' open',caption:urgent.length+' urgent'},
 {id:'habits',title:'Daily habits',ico:'list-checks',page:'Habit Tracker',number:done+' / '+daily.length,caption:'Completed today',progress:bar(done,daily.length)},
 {id:'food',title:'Food Diary',ico:'utensils',page:'Food Diary',number:count(cal)+' kcal',caption:g?(cal<=g?count(g-cal)+' kcal remaining':count(cal-g)+' kcal above goal'):'Personal goal not set',progress:g?bar(cal,g):''},
 {id:'projects',title:'Projects',ico:'folder',page:'Projects',number:projects.length+' active',caption:complete+' of '+allSteps.length+' checklist steps completed',progress:bar(complete,allSteps.length)},
 {id:'calendar',title:'Upcoming events',ico:'calendar-days',page:'Calendar',number:upcoming.length+' upcoming',caption:upcoming.length?upcoming[0].name+' · '+dateLabel(upcoming[0].occurrence):'No upcoming events'},
 {id:'urgent',title:'Urgent tasks',ico:'flag',page:'My Tasks',number:urgent.length+' urgent',caption:urgent.length?urgent[0].name:'No urgent tasks'},
 {id:'notes',title:'Notes',ico:'notebook-pen',page:'Notes',number:notes.length+' notes',caption:notes.filter(n=>n.urgent).length+' flagged urgent'},
 {id:'finances',title:'Finances',ico:'wallet',page:'Finances',number:financePrivate?'Locked':gbp(inc-out),caption:financePrivate?'Open Finances separately':'Expected difference this month'},
 {id:'bills',title:'Upcoming bills',ico:'credit-card',page:'Finances',number:financePrivate?'Locked':bills.length+' unpaid',caption:financePrivate?'Open Finances separately':bills.length?bills[0].name+' · '+gbp(bills[0].amount):'No pending bills'},
 {id:'meals',title:'Saved meals',ico:'book-open',page:'Settings',number:savedMeals.length+' meals',caption:'Manage reusable recipes'},
 {id:'vault',title:'Password Vault',ico:'shield-check',page:'Password Vault',number:'Locked',caption:'Open vault separately'},
 {id:'settings',title:'Settings',ico:'settings',page:'Settings',number:'Preferences',caption:'Manage your workspace'},
 {id:'habit-xp',title:'Adventure XP',ico:'sparkles',page:'Habit Tracker',number:'Level '+adventureLevel(),caption:adventureRank()},
 {id:'habit-gear',title:'Character & gear',ico:'shield-check',page:'Habit Tracker',number:equippedGear().length+' / 4',caption:'Equipment slots'},
 {id:'habit-milestones',title:'Adventure milestones',ico:'flag',page:'Habit Tracker',number:availableBosses().length+' bosses',caption:claimableMilestones().length+' rewards ready'},
 {id:'habit-streaks',title:'Habit streaks',ico:'list-checks',page:'Habit Tracker',number:habits.length+' habits',caption:'Current consistency'},
 {id:'food-ring',title:'Calorie goal ring',ico:'utensils',page:'Food Diary',number:count(cal)+' kcal',caption:g?'Logged against personal goal':'Personal goal not set'},
 {id:'food-macros',title:'Macro breakdown',ico:'utensils',page:'Food Diary',number:'Macros',caption:'Protein, carbs & fat'},
 {id:'food-meals',title:'Today’s meals',ico:'book-open',page:'Food Diary',number:count(cal)+' kcal',caption:'Meal-by-meal log'},
 {id:'food-log',title:'Food logging',ico:'list-checks',page:'Food Diary',number:'Daily log',caption:'Logging consistency'},
 {id:'calendar-today',title:'Today’s calendar',ico:'calendar-days',page:'Calendar'},
 {id:'calendar-week',title:'Calendar week',ico:'calendar-days',page:'Calendar'},
 {id:'calendar-month',title:'Calendar month',ico:'calendar-days',page:'Calendar'},
 {id:'calendar-birthdays',title:'Birthdays',ico:'calendar-days',page:'Calendar'},
 {id:'calendar-upcoming',title:'Upcoming schedule',ico:'calendar-days',page:'Calendar'},
 {id:'task-progress',title:'Task progress',ico:'list-todo',page:'My Tasks'},
 {id:'project-progress',title:'Project progress',ico:'folder',page:'Projects'},
 {id:'note-folders',title:'Note folders',ico:'notebook-pen',page:'Notes'},
 {id:'habit-bosses',title:'Boss encounters',ico:'sparkles',page:'Habit Tracker'},
 {id:'finance-income',title:'Monthly income',ico:'wallet',page:'Finances'},
 {id:'finance-spending',title:'Monthly spending',ico:'wallet',page:'Finances'},
 {id:'finance-flow',title:'Monthly cash flow',ico:'wallet',page:'Finances'},
 {id:'finance-due',title:'Bills due',ico:'wallet',page:'Finances'},
 {id:'server-status',title:'Server status',ico:'layout-dashboard',page:'Server'},
 ...serverWidgetDefs.map(([id,title])=>({id,title,ico:'layout-dashboard',page:'Server'})),
 {id:'project-files',title:'Project files',ico:'folder',page:'Project Files'},
 {id:'countdowns',title:'Countdowns',ico:'calendar-days',page:'Settings'},
 ...countdowns.map(c=>({id:'countdown-'+c.id,title:c.name,ico:'calendar-days',page:'Settings'}))
 ];
}
function tileList(rows,empty='Nothing to show'){return {rows,empty}}
function widgetWidths(v){if(v.sizes)return v.sizes;const n=v.rows?.length||0;return v.calendar||n>=3?[1,2,4]:n>=2?[1,2]:[1]}
function widgetFit(v,w){const sizes=widgetWidths(v);return sizes.filter(n=>n<=Number(w||1)).at(-1)||1}
function widgetDefaultWidth(v,i){return widgetFit(v,v.preferredWidth||[1,2,4][Math.min(i,2)])}
function widgetRows(v,width,server=false){const rows=v.rows||[];if(!rows.length)return v.empty?'<p class="sub">'+e(v.empty)+'</p>':'';
 if(width===1&&v.summary)return '';
 const limit=v.showAll?rows.length:width===4?16:width===2?8:3,shown=rows.slice(0,limit);
 return '<div class="dashboard-detail detail-cols-'+width+(server?' server-widget-readings':'')+'">'+shown.map(([name,value,preview])=>'<div class="widget-record"><div class="row spread"><b class="grow">'+e(name)+'</b><span class="sub">'+e(value)+'</span></div>'+(width>1&&preview?'<span class="widget-preview">'+e(preview)+'</span>':'')+'</div>').join('')+'</div>'+(rows.length>limit?'<span class="sub">'+(rows.length-limit)+' more · open page to view all</span>':'')}
function widgetBody(v,width){return '<div class="dashboard-number">'+e(v.number)+'</div>'+(v.progress||'')+'<div class="dashboard-caption">'+e(v.caption)+'</div>'+(v.detail||'')+widgetRows(v,width)}
function noteRows(list){return list.map(n=>[n.name,n.cat+(n.urgent?' · Urgent':''),String(n.body||'').trim().slice(0,240)])}
function habitRows(list){return list.map(h=>[h.name,checked(h,day)?'✓ Done':'Pending',h.freq+' · '+habitStreak(h)+' period streak · '+habitPoints(h)+' XP'])}
function shiftDay(date,delta){const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+delta);return d.toISOString().slice(0,10)}
function dateRangeEvents(start,end,type='All types',cat='All categories'){
 const fromYear=Number(start.slice(0,4)),toYear=Number(end.slice(0,4));
 return events.filter(x=>(type==='All types'||x.type===type)&&(cat==='All categories'||x.cat===cat)).flatMap(x=>{
  if(!eventYearly(x))return x.date>=start&&x.date<=end?[{...x,occurrence:x.date}]:[];
  const [sy,sm,sd]=x.date.split('-').map(Number),out=[];
  for(let y=Math.max(sy,fromYear);y<=toYear;y++){if(sd>new Date(y,sm,0).getDate())continue;const date=calDate(y,sm-1,sd);if(date>=start&&date<=end)out.push({...x,occurrence:date})}return out
 }).sort((a,b)=>a.occurrence.localeCompare(b.occurrence)||a.name.localeCompare(b.name))
}
function calendarMini(){const y=Number(day.slice(0,4)),m=Number(day.slice(5,7))-1,first=(new Date(y,m,1).getDay()+(calendarStart==='Monday'?6:0))%7,last=new Date(y,m+1,0).getDate(),matches=dateRangeEvents(calDate(y,m,1),calDate(y,m,last));return '<div class="mini-month">'+(calendarStart==='Monday'?['M','T','W','T','F','S','S']:['S','M','T','W','T','F','S']).map(k=>'<span class="sub">'+k+'</span>').join('')+Array(first).fill('<span></span>').join('')+Array.from({length:last},(_,i)=>{const date=calDate(y,m,i+1);return '<span class="'+(date===day?'current ':'')+(matches.some(x=>x.occurrence===date)?'has-event':'')+'">'+(i+1)+'</span>'}).join('')+'</div>'}
function ringChart(value,max,headline,caption,color='#82c4ed'){
 const percent=max>0?Math.max(0,Math.min(100,value/max*100)):0;
 return '<div class="viz-ring-block"><div class="viz-donut" style="--ring:conic-gradient('+color+' '+percent+'%,var(--sky-c-2c3b49,#2c3b49) 0)"><div class="viz-donut-center"><b>'+e(headline)+'</b><span class="sub">'+e(caption)+'</span></div></div></div>'
}
function macroDashboard(variant='donut'){
 const fs=foods.filter(f=>f.date===day),mac=foodMacroSummary(fs),ks=['protein','carbs','fat'],colors=['#70b9ed','#71c9ad','#e2b46c'],labels=['Protein','Carbs','Fat'];
 const known=ks.map(k=>fs.some(f=>f[k]!=null)),complete=ks.every(k=>mac[k].complete),energies=ks.map((k,i)=>mac[k].grams*(i===2?9:4)),total=energies.reduce((a,b)=>a+b,0),pct=energies.map(x=>total>0?x/total*100:0);
 const legend='<div class="macro-legend">'+ks.map((k,i)=>'<div class="row spread"><span class="row"><span class="macro-swatch" style="background:'+colors[i]+'"></span>'+labels[i]+'</span><b>'+(known[i]?count(Math.round(mac[k].grams*10)/10)+' g':'—')+(complete&&total>0?' · '+Math.round(pct[i])+'%':'')+'</b></div>').join('')+'</div>';
 if(variant==='grams')return legend+'<p class="sub">'+(complete?'All logged macros included':'Missing macro values shown as —; totals may be incomplete')+'</p>';
 if(!complete||!total)return legend+'<p class="sub">'+(fs.length?'Enter complete protein, carbs and fat to see the energy split.':'Log food with macros to see your breakdown.')+'</p>';
 if(variant==='bar')return '<div class="macro-track">'+pct.map((p,i)=>'<span style="width:'+p+'%;background:'+colors[i]+'"></span>').join('')+'</div>'+legend;
 const gradient='conic-gradient('+colors[0]+' 0 '+pct[0]+'%,'+colors[1]+' '+pct[0]+'% '+(pct[0]+pct[1])+'%,'+colors[2]+' '+(pct[0]+pct[1])+'% 100%)';
 return '<div class="macro-viz"><div class="viz-donut macro-donut" style="--ring:'+gradient+'"><div class="viz-donut-center"><b>Macros</b><span class="sub">Energy split</span></div></div>'+legend+'</div>'
}
function foodRingDetail(){const cal=totalFood(day),g=Number(goal);return ringChart(cal,g,count(cal),'kcal logged')+'<div class="row spread"><span class="sub">Personal goal</span><b>'+(g?count(g)+' kcal':'Not set')+'</b></div>'+(g?'<div class="sub">'+Math.round(cal/g*100)+'% of goal</div>':'')}
function mealDetail(){const cal=totalFood(day);return '<div class="meal-bars">'+meals.map(m=>{const n=foods.filter(f=>f.date===day&&f.meal===m).reduce((a,x)=>a+x.kcal,0);return '<div><div class="row spread"><span>'+e(m)+'</span><b>'+count(n)+' kcal</b></div>'+bar(n,cal)+'</div>'}).join('')+'</div>'}
function logWeekDetail(){const ds=Array.from({length:7},(_,i)=>shiftDay(day,i-6));return '<div class="logging-week">'+ds.map(d=>'<div class="history-chip '+(foods.some(f=>f.date===d)?'complete':'')+'"><span>'+e(weekday(d))+'</span><b>'+(foods.some(f=>f.date===d)?'✓':'–')+'</b></div>').join('')+'</div>'}
function milestoneRows(){return adventureRewards.map(r=>[ 'Level '+r.level,adventureClaims[r.level]?'Claimed':adventureLevel()>=r.level?'Ready':'Locked',r.choices.map(c=>c[1]).join(' or ')])}
function nextRewardDetail(){const r=nextMilestone();if(!r)return '<span class="sub">All current milestones claimed.</span>';const left=Math.max(0,(r.level-1)*100-xpTotal());return '<div class="row spread"><b>Level '+r.level+' · '+e(bossName(r.level))+'</b><span class="tag">'+(left?count(left)+' XP to unlock':adventureVictories[r.level]?'Ready to claim':'Boss ready')+'</span></div>'+bar(xpTotal(),(r.level-1)*100)+'<div class="gear-grid">'+r.choices.map(c=>gearCard(adventureItems.find(x=>x.id===c[0]))).join('')+'</div>'}
function unmaskedTileVariants(x){
 const open=tasks.filter(t=>!t.done),urgent=open.filter(t=>t.urgent),daily=habits.filter(h=>h.freq==='Daily'),done=daily.filter(h=>checked(h,day)).length,upcoming=events.filter(y=>y.date>=day).sort((a,b)=>a.date.localeCompare(b.date)),cal=totalFood(day),g=Number(goal),finList=periodEntries(day.slice(0,7)),fin=financeMetrics(finList),bills=fin.unpaid,inc=fin.income,out=fin.outgoings;
 const variant=(label,number,caption,detail='',progress='')=>({label,number,caption,detail:typeof detail==='string'?detail:'',rows:detail?.rows||[],empty:detail?.empty||'',progress});
 let initial={...x,label:'Summary',summary:true,rows:[]};const scope=dashScopes.habits||'All';const scoped=habits.filter(h=>(scope==='All'||h.freq===scope)&&habitScheduled(h,day)),scopedDone=scoped.filter(h=>checked(h,day)).length;
 if(x.id==='habits')initial=variant('Progress',scopedDone+' / '+scoped.length,scope+' habits completed',tileList(habitRows(scoped),'No habits'),bar(scopedDone,scoped.length));
 if(x.id==='habits')initial.summary=true;
 const summaryRows={
 tasks:open.map(t=>[t.name,t.cat,t.steps.length?t.steps.filter(s=>s.done).length+'/'+t.steps.length+' subtasks completed':'No subtasks']),
 notes:noteRows(notes),urgent:open.filter(t=>t.urgent).map(t=>[t.name,t.cat]),
 projects:projects.map(p=>[p.name,p.cat,p.steps.filter(s=>s.done).length+'/'+p.steps.length+' steps completed']),
 food:meals.filter(m=>foods.some(f=>f.date===day&&f.meal===m)).map(m=>[m,count(foods.filter(f=>f.date===day&&f.meal===m).reduce((n,f)=>n+f.kcal,0))+' kcal']),
 finances:financeRows(finList),bills:bills.map(m=>[m.name,gbp(m.amount),dateLabel(m.date)]),
 meals:savedMeals.map(m=>[m.name,m.items.length+' items',m.items.map(y=>y.name).join(', ')])
 };
 if(summaryRows[x.id])initial.rows=summaryRows[x.id];
 const todayEvents=dateRangeEvents(day,day),weekEvents=dateRangeEvents(day,shiftDay(day,6));
 const y=Number(day.slice(0,4)),m=Number(day.slice(5,7))-1,monthEventsNow=dateRangeEvents(calDate(y,m,1),calDate(y,m,new Date(y,m+1,0).getDate()));
 if(x.id==='calendar')initial=variant('Today',todayEvents.length+' today',dateLabel(day),tileList(todayEvents.map(y=>[y.name,y.type]),'No events today',3));
 const by={
 tasks:[variant('Open task list',open.length+' open','Next tasks',tileList(open.map(y=>[y.name,y.urgent?'Urgent':y.cat]),'No open tasks')),variant('Completion',tasks.filter(y=>y.done).length+' / '+tasks.length,'Tasks completed',tileList(tasks.map(t=>[t.name,t.done?'Done':'Open',t.cat])),bar(tasks.filter(y=>y.done).length,tasks.length))],
 habits:[variant('Checklist',scopedDone+' / '+scoped.length,scope+' routines',tileList(habitRows(scoped),'No habits')),variant('Streaks & XP',scoped.length+' habits',scope+' · current streaks',tileList(habitRows(scoped),'No habits'))],
 food:[variant('Calories remaining',g?count(Math.abs(g-cal))+' kcal':'Goal not set',g?(g>=cal?'Remaining today':'Above goal'):'Set a personal goal in Settings',tileList(summaryRows.food),g?bar(cal,g):''),variant('Meal breakdown',count(cal)+' kcal','Logged today',tileList(summaryRows.food,'No meals logged'))],
 projects:[variant('Project list',projects.length+' projects','Checklist progress',tileList(projects.map(y=>[y.name,y.steps.filter(z=>z.done).length+'/'+y.steps.length]))),variant('Next actions',projects.flatMap(y=>y.steps).filter(y=>!y.done).length+' open','Steps to complete',tileList(projects.flatMap(y=>y.steps.filter(z=>!z.done).map(z=>[z.name,y.name]))))],
 calendar:[variant('Week',weekEvents.length+' upcoming','Next seven days',tileList(weekEvents.map(y=>[y.name,dateLabel(y.occurrence)]),'No events this week',7)),{...variant('Month',monthEventsNow.length+' events',monthNames[m]+' '+y,tileList(monthEventsNow.map(e=>[e.name,dateLabel(e.occurrence),e.type]))),detail:calendarMini(),calendar:true}],
 urgent:[variant('Urgent list',urgent.length+' urgent','Open urgent tasks',tileList(urgent.map(y=>[y.name,y.cat]))),variant('Urgent categories',urgent.length+' urgent','By category',tileList(cats.map(c=>[c,urgent.filter(y=>y.cat===c).length]).filter(y=>y[1]>0)))],
 notes:[variant('Note titles',notes.length+' notes','Your notes',tileList(noteRows(notes),'No notes')),variant('Note previews',notes.length+' notes','Full note previews · urgent notes marked',tileList(noteRows(notes),'No notes'))],
 finances:[variant('Income',gbp(inc),'This month',tileList(financeRows(fin.inbound))),variant('Outgoings',gbp(out),'This month',tileList(financeRows(fin.out)))],
 bills:[variant('Amount due',gbp(bills.reduce((a,y)=>a+y.amount,0)),'Unpaid recurring bills',tileList(summaryRows.bills)),variant('Next bills',bills.length+' unpaid','Next scheduled',tileList(bills.map(y=>[y.name,gbp(y.amount)])))],
 meals:[variant('Meal names',savedMeals.length+' meals','Reusable meals',tileList(savedMeals.map(y=>[y.name,y.items.length+' items']))),variant('Meal calories',savedMeals.length+' meals','Saved recipe calories',tileList(savedMeals.map(y=>[y.name,count(mealTotal(y))+' kcal'])))],
 vault:[variant('Lock status','Locked','Open vault separately'),variant('Vault shortcut','Open vault','Protected with a separate passphrase')],
 settings:[variant('Profile',profileName,'Appearance and preferences'),variant('Layouts',layouts.length+' layouts','Manage saved dashboard layouts')]
 };
 const chart=(label,num,caption,detail,preferredWidth=2,sizes=[1,2])=>({...variant(label,num,caption,detail),preferredWidth,sizes});
 const fs=foods.filter(f=>f.date===day),foodLogCount=new Set(foods.filter(f=>f.date>=shiftDay(day,-6)&&f.date<=day).map(f=>f.date)).size;
 const taskDone=tasks.filter(y=>y.done).length,stepsDone=projects.flatMap(y=>y.steps).filter(s=>s.done).length,stepsTotal=projects.flatMap(y=>y.steps).length,rank=adventureRank(),lvl=adventureLevel(),xp=xpTotal(),r=nextMilestone(),claimable=claimableMilestones().length;
 const streaks=[...habits].sort((a,b)=>habitStreak(b)-habitStreak(a)),best=streaks.length?habitStreak(streaks[0]):0;
 const foodR=chart('Calorie progress ring',count(cal)+' kcal','Today’s total',foodRingDetail());
 const macroR=chart('Macro split donut', 'Today','Energy split from logged macros',macroDashboard());
 const macroB=chart('Macro split bar','Today','Energy share',macroDashboard('bar'));
 const macroG=chart('Macro totals','Today','Grams logged',macroDashboard('grams'),1);
 const mealsR=chart('Meal bars',count(cal)+' kcal','Today by meal',mealDetail(),2,[1,2,4]);
 const gearDetail=chart('Equipped gear',equippedGear().length+' / 4','Character equipment',equippedGear().map(y=>gearCard(y)).join('')||'<span class="sub">Unlock your first item at level 5.</span>',2,[1,2]);
 const statsDetail=chart('Character stats','Level '+lvl,rank,characterStatsHTML(),2,[1,2]);
 const fullGear=chart('Character card','Level '+lvl,rank,'<div class="widget-char">'+characterArt()+characterStatsHTML()+'</div>'+equippedGear().map(y=>gearCard(y)).join(''),4,[2,4]);
 const xpRing=chart('Level progress ring','Level '+lvl,rank,ringChart(xp%100,100,''+xp%100,'XP / 100','#dab46a'),2);
 const nextMilestoneCard=chart('Next reward',r?'Level '+r.level:'All claimed',claimable?claimable+' available':'Milestone progress',nextRewardDetail(),2,[1,2,4]);
 const streakList=variant('Best streaks',best+' periods','Current streaks',tileList(streaks.map(h=>[h.name,habitStreak(h)+' streak',habitPoints(h)+' XP']),'No habits'));
 const xpProgress=variant('XP progress',count(xp)+' XP','Level '+lvl+' · '+rank,'',bar(xp%100,100));
 const extra={
 tasks:[variant('By category',open.length+' open','Open tasks by category',tileList(cats.map(c=>[c,open.filter(t=>t.cat===c).length+' open']).filter(x=>x[1]!=='0 open'))),chart('Completion ring',taskDone+' / '+tasks.length,'Tasks completed',ringChart(taskDone,tasks.length,taskDone+' / '+tasks.length,'completed')),variant('Subtask progress',tasks.flatMap(t=>t.steps).filter(s=>s.done).length+' completed','Checklist status',tileList(tasks.filter(t=>t.steps.length).map(t=>[t.name,t.steps.filter(s=>s.done).length+'/'+t.steps.length+' steps']))),variant('Urgent first',urgent.length+' urgent','Prioritised task list',tileList([...open].sort((a,b)=>Number(b.urgent)-Number(a.urgent)).map(t=>[t.name,t.urgent?'Urgent':t.cat])))],
 habits:[xpProgress,xpRing,gearDetail,statsDetail,fullGear,nextMilestoneCard,streakList,chart('Daily completion ring',scopedDone+' / '+scoped.length,'Scheduled today',ringChart(scopedDone,scoped.length,scopedDone+' / '+scoped.length,'completed','#68d4ad')),variant('Due next',scoped.filter(h=>!checked(h,day)).length+' due','Incomplete scheduled habits',tileList(scoped.filter(h=>!checked(h,day)).map(h=>[h.name,h.time||'Anytime']))),variant('By category',scoped.length+' scheduled','Habit categories',tileList(hcats.map(c=>[c,scoped.filter(h=>habitCategories(h).includes(c)&&checked(h,day)).length+'/'+scoped.filter(h=>habitCategories(h).includes(c)).length]).filter(x=>x[1]!=='0/0')))],
 food:[foodR,macroR,macroB,macroG,mealsR,chart('Logging week',foodLogCount+' / 7','Days with food logged',logWeekDetail(),2,[1,2]),variant('Recent foods',fs.length+' entries','Today’s food entries',tileList(fs.map(f=>[f.name,count(f.kcal)+' kcal',f.meal])))],
 projects:[chart('Project completion ring',stepsDone+' / '+stepsTotal,'Checklist completion',ringChart(stepsDone,stepsTotal,stepsDone+' / '+stepsTotal,'steps')),variant('By category',projects.length+' active','Project categories',tileList(pcats.map(c=>[c,projects.filter(p=>p.cat===c).length+' projects']).filter(x=>x[1]!=='0 projects'))),variant('Review flags',projects.flatMap(p=>p.steps).filter(s=>s.review).length+' flagged','Steps marked for review',tileList(projects.flatMap(p=>p.steps.filter(s=>s.review).map(s=>[s.name,p.name]))))],
 calendar:[variant('Birthdays',dateRangeEvents(day,shiftDay(day,365),'Birthday').length+' upcoming','Next 12 months',tileList(dateRangeEvents(day,shiftDay(day,365),'Birthday').map(e=>[e.name,dateLabel(e.occurrence)]))),variant('Next 30 days',dateRangeEvents(day,shiftDay(day,30)).length+' upcoming','Upcoming events',tileList(dateRangeEvents(day,shiftDay(day,30)).map(e=>[e.name,dateLabel(e.occurrence),e.type])))],
 notes:[variant('Flagged notes',notes.filter(n=>n.urgent).length+' urgent','Urgent note previews',tileList(noteRows(notes.filter(n=>n.urgent)))),variant('Folders',ncats.length+' folders','Notes by folder',tileList(ncats.map(c=>[c,notes.filter(n=>n.cat===c).length+' notes'])))],
 urgent:[variant('Urgent checklist',urgent.length+' urgent','Steps remaining',tileList(urgent.map(t=>[t.name,t.steps.filter(s=>!s.done).length+' steps',t.cat])))],
 finances:[variant('Paid transactions',gbp(fin.estimated),'Estimated by date this month',tileList(financeRows(finList.filter(m=>m.paid)))),chart('Expense categories',gbp(out),'This month',financeCategoryChart(finList)),variant('Recurring commitments',gbp(currencySum(fin.out.filter(recurring))),'This month',tileList(financeRows(fin.out.filter(recurring))))],
 bills:[variant('Overdue bills',bills.filter(b=>b.date<day).length+' overdue','Unpaid past due dates',tileList(bills.filter(b=>b.date<day).map(b=>[b.name,gbp(b.amount),dateLabel(b.date)]))),variant('Next 14 days',bills.filter(b=>b.date>=day&&b.date<=shiftDay(day,14)).length+' due','Unpaid upcoming bills',tileList(bills.filter(b=>b.date>=day&&b.date<=shiftDay(day,14)).map(b=>[b.name,gbp(b.amount),dateLabel(b.date)])))],
 meals:[variant('Ingredients',savedMeals.reduce((n,m)=>n+m.items.length,0)+' items','Ingredients per meal',tileList(savedMeals.map(m=>[m.name,m.items.length+' ingredients',m.items.map(y=>y.name).join(', ')])))],
 'habit-xp':[xpProgress,xpRing,fullGear,nextMilestoneCard],
 'habit-gear':[gearDetail,statsDetail,fullGear,variant('Inventory',ownedGear().length+' items','Unlocked equipment',tileList(gearRows(ownedGear()),'No gear unlocked'))],
 'habit-milestones':[nextMilestoneCard,variant('Reward roadmap',claimable+' ready','All milestone levels',tileList(milestoneRows())),variant('Claimed rewards',ownedGear().length+' claimed','Your milestone choices',tileList(gearRows(ownedGear()),'No rewards claimed'))],
 'habit-streaks':[streakList,variant('XP by habit',xp+' total XP','Habit contributions',tileList([...habits].sort((a,b)=>habitPoints(b)-habitPoints(a)).map(h=>[h.name,habitPoints(h)+' XP',habitStreak(h)+' streak']))),variant('Frequency overview',habits.length+' habits','By reset frequency',tileList(freqs.map(f=>[f,habits.filter(h=>h.freq===f).length+' habits'])))],
 'food-ring':[foodR,variant('Progress bar',count(cal)+' kcal',g?'Personal goal '+count(g)+' kcal':'Goal not set','',g?bar(cal,g):''),variant('Goal & logged',count(cal)+' kcal',g?count(g)+' kcal goal':'Set personal goal')],
 'food-macros':[macroR,macroB,macroG],
 'food-meals':[mealsR,variant('Meal totals',count(cal)+' kcal','By section',tileList(meals.map(m=>[m,count(fs.filter(f=>f.meal===m).reduce((a,f)=>a+f.kcal,0))+' kcal']))),variant('Food entries',fs.length+' logged','Today’s foods',tileList(fs.map(f=>[f.name,count(f.kcal)+' kcal',f.meal])))],
 'food-log':[chart('Logging week',foodLogCount+' / 7','Days logged',logWeekDetail(),2,[1,2]),variant('Today’s log',fs.length+' entries','No target-based rewards',tileList(fs.map(f=>[f.name,f.meal])))]
 };
 const independent=['habit-xp','habit-gear','habit-milestones','habit-streaks','food-ring','food-macros','food-meals','food-log'];
 const calRows=list=>tileList(list.map(z=>[z.name,dateLabel(z.occurrence),z.type]),'No events');
 const birthdays=dateRangeEvents(day,shiftDay(day,365),'Birthday'),up30=dateRangeEvents(day,shiftDay(day,30));
 const independentMore={
 'calendar-today':[initialCalendarToday(),variant('Today’s event details',todayEvents.length+' events',dateLabel(day),calRows(todayEvents))],
 'calendar-week':[{...by.calendar[0],preferredWidth:2,sizes:[1,2,4]},variant('Weekly list',weekEvents.length+' events','Next seven days',calRows(weekEvents))],
 'calendar-month':[{...by.calendar[1],preferredWidth:4,sizes:[2,4]},variant('Month agenda',monthEventsNow.length+' events',monthNames[m]+' '+y,calRows(monthEventsNow))],
 'calendar-birthdays':[variant('Birthday list',birthdays.length+' upcoming','Next 12 months',calRows(birthdays)),variant('Next birthday',birthdays[0]?.name||'No birthdays',birthdays[0]?dateLabel(birthdays[0].occurrence):'Add birthdays in Calendar',calRows(birthdays.slice(0,3)))],
 'calendar-upcoming':[variant('Next 30 days',up30.length+' events','Upcoming',calRows(up30)),variant('By event type',up30.length+' events','Next 30 days',tileList(eventTypes.map(type=>[type,up30.filter(z=>z.type===type).length+' events'])))],
 'task-progress':[by.tasks[1],extra.tasks[1],extra.tasks[2]],
 'project-progress':[extra.projects[0],by.projects[0],by.projects[1]],
 'note-folders':[extra.notes[1],by.notes[1]],
 'habit-bosses':[variant('Boss roadmap',Object.keys(adventureVictories).length+' / '+adventureRewards.length,'Defeated guardians',tileList(bossRoadmap())),chart('Next boss',r?'Level '+r.level:'All defeated','Adventure progress',nextRewardDetail(),2,[1,2,4]),variant('Victories',Object.keys(adventureVictories).length+' won','Boss encounters',tileList(bossRoadmap().filter(r=>r[2]==='Defeated'),'No victories yet'))],
 'finance-income':[variant('Expected income',gbp(fin.income),'This month',tileList(financeRows(fin.inbound))),variant('Received income',gbp(fin.paidIn),'Confirmed or assumed this month',tileList(financeRows(fin.inbound.filter(z=>z.paid))))],
 'finance-spending':[chart('Spending categories',gbp(fin.outgoings),'Monthly outgoings',financeCategoryChart(finList),2,[1,2,4]),variant('Outgoing entries',gbp(fin.outgoings),'This month',tileList(financeRows(fin.out)))],
 'finance-flow':[chart('Monthly cash flow',gbp(fin.net),'Expected difference',financeFlow(finList),2,[1,2,4]),variant('Estimated cash flow',gbp(fin.estimated),'Confirmed or assumed by date',tileList(financeRows(finList.filter(z=>z.paid))))],
 'finance-due':[variant('Unpaid bills',gbp(currencySum(fin.unpaid)),'This month',tileList(financeRows(fin.unpaid))),variant('Overdue bills',gbp(currencySum(fin.unpaid.filter(z=>z.date<day))),'Past due dates',tileList(financeRows(fin.unpaid.filter(z=>z.date<day))))]
 };
 function initialCalendarToday(){return variant('Today',todayEvents.length+' today',dateLabel(day),calRows(todayEvents))}
 return independentMore[x.id]|| (independent.includes(x.id)?extra[x.id]:[initial,...(by[x.id]||[]),...(extra[x.id]||[])]);
}
function tileVariants(x){
 const variants=extraWidgetVariants(x)||unmaskedTileVariants(x);
 return financePrivate&&x.page==='Finances'?variants.map(v=>({label:v.label,number:'••••',caption:'Finance locked',sizes:widgetWidths(v),preferredWidth:v.preferredWidth})):variants;
}
function widgetVariant(x){const variants=tileVariants(x);return variants[Number(dashViews[x.id]||0)]||variants[0]}
function widgetWidth(x){return widgetFit(widgetVariant(x),dashWidths[x.id]||1)}
function tileContent(x){
 const v=widgetVariant(x),width=widgetWidth(x),title=x.id==='habits'?(Number(dashViews[x.id]||0)>=3?v.label:(dashScopes.habits&&dashScopes.habits!=='All'?dashScopes.habits+' habits':'Habits')):x.title;
 return '<div class="dash-widget-head '+(width===1?'compact':'wide')+'"><div class="dash-widget-title"><span class="tileicon">'+icon(x.ico)+'</span><span class="dashboard-label">'+e(title)+'</span></div><div class="dash-widget-metric"><span class="dashboard-number">'+e(v.number)+'</span><span class="dashboard-caption">'+e(v.caption)+'</span></div><span class="dash-open-icon sub">'+icon('arrow-up-right')+'</span></div>'+(v.progress||'')+(v.detail||'')+widgetRows(v,width,isServerWidget(x.id))
}
function tileViewControl(x){const variants=tileVariants(x);return '<label class="field dashboard-view">Widget style<select data-a="dash-view" data-v="'+e(x.id)+'" aria-label="Choose view for '+e(x.title)+'">'+variants.map((v,i)=>'<option value="'+i+'" '+(Number(dashViews[x.id]||0)===i?'selected':'')+'>'+e(v.label)+' · '+widgetDefaultWidth(v,i)+' spaces</option>').join('')+'</select></label>'+(x.id==='habits'?'<label class="field dashboard-view">Show habits<select data-a="dash-scope" aria-label="Habit widget frequency">'+opts(['All',...freqs],dashScopes.habits||'All')+'</select></label>':'')}
function overviewCapacity(width){return width>=1350?5:width>=1000?4:width>=740?3:width>=450?2:1}
function overviewAvailableWidth(){return $('sky-content').clientWidth||Math.max(320,(window.innerWidth||1200)-220)}
function packOverview(items,capacity){
 const rows=[];let group=[];
 function flush(){
  if(!group.length)return;
  const n=group.length,dp=Array(n+1).fill(Infinity),next=Array(n);dp[n]=0;
  for(let i=n-1;i>=0;i--){let sum=0;for(let j=i;j<n;j++){
   sum+=Math.min(capacity,group[j].width);if(sum>capacity)break;
   const single=(j===i&&n>1&&capacity>1&&group[j].width===1)?20:0;
   const cost=100+Math.pow(capacity-sum,2)+single+dp[j+1];
   if(cost<dp[i]){dp[i]=cost;next[i]=j+1}
  }}
  for(let i=0;i<n;){const j=next[i]||i+1;rows.push(group.slice(i,j));i=j}
  group=[];
 }
 for(const item of items){if(item.width===4){flush();rows.push([item])}else group.push(item)}
 flush();return rows;
}
function renderPackedOverview(items,width=overviewAvailableWidth()){
 const cap=overviewCapacity(width);
 return '<div class="overview-grid">'+packOverview(items,cap).map(row=>'<div class="overview-row" style="grid-template-columns:'+row.map(item=>'minmax(0,'+Math.min(cap,item.width)+'fr)').join(' ')+'">'+row.map(item=>item.html).join('')+'</div>').join('')+'</div>';
}
function dashboardPicker(available){
 const groups=[['Habits & adventure',['habits-all','habits','habit-xp','habit-gear','habit-milestones','habit-streaks','habit-bosses']],['Food & nutrition',['food-all','meals-all','food','food-ring','food-macros','food-meals','food-log','meals']],['Calendar',['calendar-all','calendar','calendar-today','calendar-week','calendar-month','calendar-birthdays','calendar-upcoming']],['Tasks, projects & notes',['tasks-all','projects-all','notes-all','tasks','urgent','task-progress','projects','project-progress','notes','note-folders']],['Finance',['finance-all','finances','bills','finance-income','finance-spending','finance-flow','finance-due']],['Countdowns',['countdowns-all','countdowns',...countdowns.map(c=>'countdown-'+c.id)]],['Server monitoring',['server-status',...serverWidgetDefs.map(([id])=>id)]],['Workspace',['vault-all','settings-all','files-all','vault','settings','project-files','shopping']]];
 return groups.map(([title,ids])=>{const list=ids.map(id=>available.find(x=>x.id===id)).filter(Boolean);return list.length?'<div class="picker-group"><h3>'+e(title)+'</h3><div class="picker-options">'+list.map(x=>'<button data-a="dash-pick-type" data-v="'+e(x.id)+'"><span class="row">'+icon(x.ico)+' '+e(x.title)+'</span><span class="sub">'+tileVariants(x).length+' styles</span></button>').join('')+'</div></div>':''}).join('')
}
let lastOverviewCapacity=0,overviewResizeTimer=null;
const mobileDefaults=()=>({tiles:['habit-xp','habits','food','tasks','calendar-today','projects','server-status'],widths:{'habit-xp':2,habits:2,food:1,tasks:1,'calendar-today':2,projects:1,'server-status':1},styles:{},scope:'Daily',nav:['Overview','Habit Tracker','Food Diary','My Tasks']});
let mobileConfig=mobileDefaults(),mobileEdit=false,mobileSheet='',mobileSearch=false,mobilePicker=false,mobileSync='Connecting…';
const isMobile=()=>Number(window.innerWidth||1200)<=700;
function mobileNormalize(raw){
 const d=mobileDefaults();if(!raw||typeof raw!=='object')return d;
 const valid=new Set(dashboardCatalog().map(x=>x.id));const clean=Array.isArray(raw.tiles)?[...new Set(raw.tiles.filter(x=>valid.has(x)))].slice(0,60):d.tiles;
 const widths={},styles={};for(const id of clean){if([1,2].includes(raw.widths?.[id]))widths[id]=raw.widths[id];if(Number.isInteger(raw.styles?.[id])&&raw.styles[id]>=0&&raw.styles[id]<40)styles[id]=raw.styles[id]}
 const names=nav.map(x=>x[0]);const shortcuts=[...new Set([...(Array.isArray(raw.nav)?raw.nav.filter(x=>names.includes(x)&&x!=='Project Files'):[]),...d.nav,...names])].slice(0,4);
 return {tiles:clean,widths,styles,scope:['All',...freqs].includes(raw.scope)?raw.scope:d.scope,nav:shortcuts}
}
function phoneTabs(){return sidebarVisible().filter(([n])=>n!=='Project Files')}
function mobileNavMarkup(){
 const shortcuts=phoneTabs().slice(0,4).map(([n])=>n);
 const title=(n)=>({'Overview':'Home','Habit Tracker':'Habits','Food Diary':'Food','My Tasks':'Tasks','Password Vault':'Vault'}[n]||n);
 return shortcuts.map(n=>'<button type="button" class="mobile-nav-button '+(tab===n?'active':'')+'" data-a="nav" data-v="'+e(n)+'" aria-label="'+e(n)+'" '+(tab===n?'aria-current="page"':'')+'>'+icon(nav.find(x=>x[0]===n)?.[1]||'layout-dashboard')+'<span>'+e(title(n))+'</span></button>').join('')+'<button type="button" class="mobile-nav-button '+(!shortcuts.includes(tab)?'active':'')+'" data-a="mobile-menu" data-v="more" aria-label="More pages">'+icon('menu')+'<span>More</span></button>'
}
const compactPhoneTitles={'Overview':'Home','Habit Tracker':'Habits','Food Diary':'Food','My Tasks':'Tasks','Password Vault':'Vault','Project Files':'Files','Shopping List':'Shopping'};
function phoneStatus(t){return t==='Saved to SKYNET'?'online':t.startsWith('Not saved')||t==='Offline'?'offline':'pending'}
function mobileChrome(){
 const shell=$('mobile-top');if(!shell)return;
 shell.innerHTML='<button type="button" class="mobile-brand" data-a="nav" data-v="Overview" aria-label="SKYNET Life home">'+ '<svg class="skynet-emblem" viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M16 2 30 10v12l-14 8L2 22V10Z" stroke="currentColor" stroke-width="2"/><path d="m6 11 10 5 10-5-5 8-5 4-5-4Z" fill="currentColor"/><path d="M10 25h12M16 4v6" stroke="currentColor" stroke-width="1.5"/></svg>'+' <b>SKYNET <span>LIFE</span></b><span class="app-status-dot" id="mobile-status-dot" role="img" data-state="'+phoneStatus(mobileSync)+'" aria-label="'+e(mobileSync)+'" title="'+e(mobileSync)+'"></span></button><span class="mobile-sync" id="mobile-sync" aria-live="polite">'+e(mobileSync)+'</span><div class="app-page-title">'+e(compactPhoneTitles[tab]||tab)+'</div><div class="mobile-utility" role="group" aria-label="Workspace controls">'+themeButton('mobile-theme')+phoneTool('search','Search workspace','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>')+phoneTool('options','Page options','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16M9 3v6M15 9v6M8 15v6"/></svg>',phoneOptionsActive())+'<button type="button" class="mobile-plus" data-a="mobile-menu" data-v="quick" aria-label="Quick add"><span class="mobile-plus-sign" aria-hidden="true"></span></button><button type="button" class="app-logout" data-a="mobile-lock" aria-label="Lock and log out" title="Lock and log out"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V6a4 4 0 0 1 8 0v4"/></svg></button></div>';
 $('mobile-nav').innerHTML=mobileNavMarkup();const overlay=$('mobile-overlay');overlay.hidden=!mobileSheet;
 if(!mobileSheet){overlay.innerHTML='';return}
 const pages=phoneTabs().map(([n,ic])=>btn(n,'nav',n,'mobile-option '+(tab===n?'active':''),ic)).join('');
 const quick=[['Task','My Tasks|add-task','list-todo'],['Note','Notes|add-note','notebook-pen'],['Event','Calendar|add-event','calendar-days'],['Habit','Habit Tracker|add-habit','list-checks'],['Food','Food Diary|food','utensils'],['Project','Projects|add-project','folder'],['Transaction','Finances|add-money','wallet'],['Shopping item','Shopping List|shopping-add','shopping-cart'],['Contact','Contacts|contact-add','user-round'],['Bookmark','Bookmarks|add-bookmark','bookmark']].filter(([n,v])=>v.split('|')[0]!==tab).map(([n,v,ic])=>btn(n,'mobile-quick',v,'mobile-option',ic)).join('');
 const title=mobileSheet==='quick'?'Quick add':mobileSheet==='options'?(compactPhoneTitles[tab]||tab)+' options':mobileSheet==='search'?'Search workspace':'Workspace';
 let body='';
 if(mobileSheet==='search')body='<div class="phone-search-sheet">'+workspaceSearchBox()+'<div id="workspace-results">'+renderSearchResults()+'</div></div>';
 else if(mobileSheet==='options'){
  const fallback=tab==='Settings'?btn('Appearance & navigation','setting-select','appearance','mini','settings'):btn('Workspace settings','nav','Settings','mini','settings');
  body='<div class="phone-sheet-actions">'+(phonePageOptions||fallback)+'</div>';
 }else if(mobileSheet==='quick'){
  const lockedFinance=tab==='Finances'&&financePrivate,lockedVault=tab==='Password Vault'&&!vault;
  const local=phonePageAdds||(tab==='Overview'?btn('Add widgets','mobile-add-widgets','','primary','plus'):tab==='Food Diary'?btn('Add food','mobile-quick','Food Diary|food','primary','plus'):tab==='Shopping List'?btn('Shopping item','mobile-quick','Shopping List|shopping-add','primary','plus'):lockedFinance?btn('Unlock Finances','finance-privacy','','primary','lock'):lockedVault?btn(vaultCipher?'Unlock vault':'Set up vault',vaultCipher?'vault-unlock':'vault-setup','','primary','lock'):'');
  body=(local?'<div class="phone-sheet-actions phone-current-add">'+local+'</div><div class="sub phone-sheet-label">Quick add to another page</div>':'')+'<div class="mobile-menu-grid">'+quick+'</div>';
 }else body='<div class="mobile-menu-grid">'+pages+'</div><div class="row section">'+btn('Customise phone','mobile-config','','mini','settings')+btn('Lock app','mobile-lock','','mini','shield-check')+'</div>';
 overlay.innerHTML='<button class="mobile-backdrop" type="button" data-a="mobile-menu" data-v="" aria-label="Close menu"></button><section role="dialog" aria-modal="true" aria-label="'+e(mobileSheet==='more'?'All pages':title)+'" class="mobile-sheet"><div class="row spread"><h2>'+e(title)+'</h2>'+ib('x','mobile-menu','','Close menu')+'</div>'+body+'</section>';

}
function mobileTileVariants(x){const prev=dashScopes;try{dashScopes={...dashScopes,habits:mobileConfig.scope};return tileVariants(x)}finally{dashScopes=prev}}
function mobileHabitPreview(){
 const eligible=habits.filter(h=>(mobileConfig.scope==='All'||h.freq===mobileConfig.scope)&&habitScheduled(h,day));
 if(!eligible.length)return '<div class="mobile-habit-list"><span class="sub">No habits due today.</span></div>';
 return '<div class="mobile-habit-list">'+eligible.slice(0,4).map(h=>{const done=checked(h,day);return '<label class="mobile-habit-row '+(done?'completed':'')+'">'+check('mobile-habit-check',h.id,done,'Complete '+h.name)+'<span class="mobile-habit-box" aria-hidden="true"></span><span class="grow"><b>'+e(h.name)+'</b><small class="sub">'+e(h.freq)+' · '+habitStreak(h)+' period streak</small></span><span class="mobile-habit-state">'+(done?'Done':'')+'</span></label>'}).join('')+(eligible.length>4?btn('View all '+eligible.length+' habits','mobile-open-widget','habits','mini','chevron-down'):'')+'</div>'
}
function mobileTile(x){
 const vars=mobileTileVariants(x),v=vars[mobileConfig.styles[x.id]||0]||vars[0];const width=mobileConfig.widths[x.id]||1,span=width===2||!widgetWidths(v).includes(1)?2:1;
 const inlineHabits=x.id==='habits'&&v.label==='Progress'&&span===2&&!mobileEdit;
 const title='<span class="tileicon">'+icon(x.ico)+'</span><span>'+e(x.title)+'</span><span class="mobile-widget-arrow">'+icon('arrow-up-right')+'</span>';
 const main=inlineHabits?'<div class="mobile-habit-card"><button type="button" class="mobile-habit-heading mobile-widget-title" data-a="mobile-open-widget" data-v="'+e(x.id)+'" aria-label="Open habit tracker">'+title+'</button><div class="mobile-habit-metrics"><b class="dashboard-number">'+e(v.number)+'</b><span class="dashboard-caption">'+e(v.caption)+'</span></div><div class="mobile-habit-progress">'+(v.progress||'')+'</div>'+mobileHabitPreview()+'</div>':'<button type="button" class="dashboard-tile mobile-widget" data-a="mobile-open-widget" data-v="'+e(x.id)+'"><div class="mobile-widget-title">'+title+'</div>'+widgetBody(v,span)+'</button>';
 const controls=mobileEdit?'<div class="mobile-widget-controls"><label class="field">Style<select data-a="mobile-style" data-v="'+e(x.id)+'">'+vars.map((z,i)=>'<option value="'+i+'" '+(v===z?'selected':'')+'>'+e(z.label)+'</option>').join('')+'</select></label><div class="row">'+btn('1 space','mobile-width',x.id+':1','mini')+btn('2 spaces','mobile-width',x.id+':2','mini')+'</div><div class="row">'+ib('chevron-up','mobile-move',x.id+':-1','Move earlier')+ib('chevron-down','mobile-move',x.id+':1','Move later')+ib('trash-2','mobile-remove',x.id,'Remove tile')+'</div></div>':'';
 return '<div class="mobile-widget-wrap mobile-span-'+(mobileEdit?2:span)+(x.id==='habit-xp'?' mobile-adventure':'')+(inlineHabits?' mobile-habit-wrap':'')+'">'+main+controls+'</div>'
}
function renderMobileOverview(){
 const catalog=dashboardCatalog(),active=mobileConfig.tiles.map(id=>catalog.find(x=>x.id===id)).filter(Boolean);
 const actions=btn(mobileEdit?'Done':'Customise','mobile-edit','','mini',mobileEdit?'check':'sliders-horizontal');
 const custom=mobileEdit?'<div class="panel mobile-config"><h2>Phone layout</h2><p class="sub">Independent of your desktop layouts.</p><div class="row">'+btn(mobilePicker?'Close picker':'Add widgets','mobile-picker','','primary','plus')+btn('Reset','mobile-reset','','mini','rotate-ccw')+'</div><div class="row spread section"><span class="sub">Tabs follow your desktop order.</span>'+btn('Change tab order','mobile-tab-order','','mini','settings')+'</div><label class="field section">Habit preview<select data-a="mobile-scope">'+opts(['All',...freqs],mobileConfig.scope)+'</select></label></div>':'';
 const picker=mobileEdit&&mobilePicker?'<div class="panel section"><h2>Add widgets</h2><div class="mobile-menu-grid">'+catalog.filter(x=>!mobileConfig.tiles.includes(x.id)).map(x=>btn(x.title,'mobile-add',x.id,'mobile-option',x.ico)).join('')+'</div></div>':'';
 return heading('Overview','',actions)+custom+picker+'<div class="mobile-widget-grid">'+active.map(mobileTile).join('')+'</div>'+(!active.length&&!mobileEdit?btn('Add widgets','mobile-edit','','primary','plus'):'')
}
async function mobileQuick(v){
 const [page,action]=v.split('|');if(!nav.some(x=>x[0]===page))return;await go(page);if(tab!==page)return;
 if(page==='Finances'&&financePrivate)return financeAccessForm();
 if(action==='shopping-add'){return $('shopping-name')?.focus?.()}
 if(action==='contact-add')return contactForm();
 if(action==='food'){foodDay=day;foodPicker=true;return render()}
 if(action==='add-event')selectedDay=day;
 const target=root.querySelector('button[data-a="'+action+'"]');if(target)target.click();
}

function renderOverview(){
 if(isMobile())return renderMobileOverview();
 const catalog=dashboardCatalog(),active=dashboardTiles.map(id=>catalog.find(x=>x.id===id)).filter(Boolean),available=catalog.filter(x=>!dashboardTiles.includes(x.id));
 const layoutSelect='<select id="sky-layout-select" class="layout-select" data-a="layout-select" aria-label="Dashboard layout">'+layouts.map(l=>'<option value="'+e(l.id)+'" '+(l.id===activeLayout?'selected':'')+'>'+e(l.name)+'</option>').join('')+'</select>';
 const header=heading('Overview',dateLabel(day)+' · '+e(profileName)+'’s workspace','<div class="row overview-actions">'+layoutSelect+workspaceSearchBox()+btn(dashEdit?'Done':'Customise','dash-edit','','primary',dashEdit?'check':'sliders-horizontal')+'</div>').replace('class="head"','class="head overview-head"');
 const toolbar=dashEdit?'<div class="layout-toolbar"><span class="sub">Drag tiles or choose a position · '+active.length+' tiles</span><div class="row">'+btn('New countdown','countdown-add','','mini','plus')+btn(dashAdd?'Close tile picker':'Add tiles','dash-picker','','mini',dashAdd?'x':'plus')+btn('Save as new layout','layout-new','','mini','copy')+btn('Reset to default','layout-reset','','mini','rotate-ccw')+'</div></div>':'';
 const tools='';
 const picker=dashEdit&&dashAdd?'<div class="panel" style="margin-bottom:14px"><div class="row spread"><h2>Add tiles</h2>'+ib('x','dash-picker','','Close tile picker')+'</div><div class="dashboard-catalog section">'+(available.length?dashboardPicker(available):'<div class="sub">All available tiles are on your dashboard.</div>')+'</div></div>':'';
 const picked=available.find(x=>x.id===dashPickType);const styles=dashEdit&&dashAdd&&picked?'<div class="panel section"><div class="row spread"><h2>'+e(picked.title)+' widget styles</h2>'+btn('Back','dash-pick-type','','mini')+'</div><div class="widget-style-grid section">'+tileVariants(picked).map((v,i)=>'<button class="widget-style" data-a="dash-add-style" data-v="'+e(picked.id)+':'+i+'"><span class="tag">'+widgetDefaultWidth(v,i)+' spaces</span><b>'+e(v.label)+'</b>'+widgetBody(v,widgetDefaultWidth(v,i))+'<span class="blue">Add widget +</span></button>').join('')+'</div></div>':'';
 const tiles=active.map((x,i)=>({width:widgetWidth(x),html:'<div class="dashboard-item span-'+widgetWidth(x)+'" '+(dashEdit?'draggable="true" data-kind="dashboard" data-id="'+e(x.id)+'"':'')+'><button class="dashboard-tile cursor-interaction" data-a="overview-open" data-v="'+x.id+'" aria-label="Open '+e(x.title)+'">'+tileContent(x)+'</button>'+(dashEdit?'<div class="dashboard-actions"><div class="row"><span class="drag">'+icon('grip-vertical')+'</span><label class="field grow">Position<select data-a="dash-position" data-v="'+e(x.id)+'" aria-label="Move widget to position">'+Array.from({length:active.length},(_,n)=>'<option value="'+n+'" '+(i===n?'selected':'')+'>'+(n+1)+'</option>').join('')+'</select></label></div>'+tileViewControl(x)+'<div class="size-controls"><span class="sub">Width</span>'+widgetWidths(widgetVariant(x)).map(n=>'<button type="button" data-a="dash-size" data-v="'+x.id+':'+n+'" aria-pressed="'+(widgetWidth(x)===n)+'" aria-label="'+n+' '+(n===1?'space':'spaces')+' for '+e(x.title)+'">'+n+' '+(n===1?'space':'spaces')+'</button>').join('')+'</div><div class="row">'+ib('chevron-left','dash-up',x.id,'Move '+x.title+' earlier')+ib('chevron-right','dash-down',x.id,'Move '+x.title+' later')+'</div>'+btn('Remove','dash-remove',x.id,'mini','x')+'</div>':'')+'</div>'}));
 const addCard=dashEdit?'<button class="dashboard-add" data-a="dash-picker" data-v=""><span>'+icon('plus')+'<br>Add tile</span></button>':'';
 if(addCard)tiles.push({width:1,html:addCard});lastOverviewCapacity=overviewCapacity(overviewAvailableWidth());
 return header+'<div id="workspace-results">'+renderSearchResults()+'</div>'+toolbar+tools+picker+styles+renderPackedOverview(tiles)+(!active.length&&!dashEdit?'<div class="panel"><p class="sub">Your dashboard is empty.</p>'+btn('Add tiles','dash-start','','mini','plus')+'</div>':'')
}
function openDashboardTile(id){
 const t=dashboardCatalog().find(x=>x.id===id);if(!t)return;
 if(['urgent','tasks','task-progress','tasks-all'].includes(id)){filter=id==='urgent';taskCatFilter='All categories';taskPanelMode='auto';expanded.clear()}
 if(id==='habits-all'){habitFreqFilters.clear();habitCatFilters.clear();habitTimeFilters.clear();habitDay=day;habitHistory=false;adventureOpen=false}if(id==='habits'){adventureOpen=!isMobile()&&Number(dashViews.habits||0)>=3&&Number(dashViews.habits||0)<=8;const scope=isMobile()?mobileConfig.scope:dashScopes.habits;habitFreqFilters=new Set(scope&&scope!=='All'?[scope]:[]);habitCatFilters.clear();habitDay=day;habitHistory=false}
 if(id==='food'||id.startsWith('food-'))foodDay=day;
 if(id.startsWith('habit-')){habitFreqFilters.clear();habitCatFilters.clear();habitTimeFilters.clear();habitDay=day;adventureOpen=!isMobile()&&id!=='habit-streaks'}
 if(id==='calendar'||id.startsWith('calendar-')){calDayOpen=id==='calendar-today';selectedDay=day;month=new Date(day.slice(0,7)+'-01T12:00:00');calView='Month';calType=id==='calendar-birthdays'?'Birthday':'All types';calCategory='All categories'}
 if(['projects','project-progress','projects-all'].includes(id)){selectedProject=null;projectCatFilter='All categories'}
 if(['notes','note-folders','notes-all'].includes(id)){selectedNote=null;noteCatFilter='All folders'}
 if(['meals','meals-all'].includes(id))selectedSetting='meals';else if(['settings','settings-all'].includes(id))selectedSetting=null;else if(['countdowns','countdowns-all'].includes(id)||id.startsWith('countdown-'))selectedSetting='countdowns';
 if(id==='vault')resetVault();
 if(t.page==='Finances'){financeMonth=day.slice(0,7);financeMode='month';financeResetFilters();financeFilter=({'finance-income':'income','finance-spending':'outgoings','finance-flow':'all','finance-due':'unpaid',bills:'unpaid'})[id]||'all'}
 go(t.page)
}
function reorderTools(type,id,urgent){return '<span class="drag" aria-hidden="true">'+icon('grip-vertical')+'</span>'+ib('flag','flag-'+type,id,'Toggle urgent',urgent?'red':'')+ib('chevron-up','up-'+type,id,'Move up')+ib('chevron-down','down-'+type,id,'Move down')}
function visibleTasks(){return tasks.filter(t=>(!filter||t.urgent)&&(taskCatFilter==='All categories'||t.cat===taskCatFilter))}
let taskPanelMode='auto';
function taskSelection(visible){
 if(taskPanelMode==='hidden')return [];
 if(taskPanelMode==='all')return visible;
 let active=visible.find(t=>expanded.has(String(t.id)));
 if(!active&&visible.length){active=visible[0];expanded.clear();expanded.add(String(active.id))}
 return active?[active]:[];
}
function selectTask(id){taskPanelMode='single';expanded.clear();expanded.add(String(id))}
function taskCard(t,open){
 const complete=t.steps.filter(s=>s.done).length,hasSteps=t.steps.length>0;
 return '<div class="item task-list-tile '+(open?'selected ':'')+(t.urgent?'urgent':'')+'" '+(taskEdit?'draggable="true"':'')+' data-kind="task" data-id="'+t.id+'"><div class="row task-summary">'+(taskEdit?'<span class="drag">'+icon('grip-vertical')+'</span>':'')+check('task-done',t.id,t.done,'Complete '+t.name)+'<button type="button" class="task-heading grow" data-a="expand" data-v="'+t.id+'" aria-pressed="'+open+'"><span class="'+(t.done?'done':'')+'">'+e(t.name)+'</span><span class="sub">'+e(t.cat)+(hasSteps?' · '+complete+'/'+t.steps.length+' steps':'')+'</span></button>'+(t.urgent?'<span class="tag red">Urgent</span>':'')+ib('chevron-right','expand',t.id,'Open '+t.name)+'</div>'+
 (taskEdit?'<div class="task-edit-row row"><label class="field grow">Category<select aria-label="Move task to category" data-a="task-cat" data-v="'+t.id+'">'+opts(cats,t.cat)+'</select></label><div class="row">'+btn(t.urgent?'Unflag':'Flag urgent','flag-task',t.id,'mini '+(t.urgent?'red':''),'flag')+ib('chevron-up','up-task',t.id,'Move task up')+ib('chevron-down','down-task',t.id,'Move task down')+ib('pencil','rename-task',t.id,'Rename task')+archiveButton('tasks',t.id)+ib('trash-2','remove-record','tasks:'+t.id,'Delete task')+'</div></div>':'')+'</div>'
}
function checklistStep(p,s,i,kind,editing){
 const key=p.id+':'+i,set=kind==='project'?projectExpanded:taskExpanded,open=set.has(key),subs=s.substeps||[],done=subs.filter(x=>x.done).length;
 return '<div class="item"><div class="row">'+check(kind+'-step',key,s.done,'Complete '+s.name)+'<button class="task-heading grow" data-a="'+kind+'-expand" data-v="'+key+'" aria-expanded="'+open+'"><span class="'+(s.done?'done':'')+'">'+e(s.name)+'</span>'+(subs.length?'<span class="sub">'+done+'/'+subs.length+' substeps</span>':'')+'</button>'+(s.review?'<span class="tag amber">Review again</span>':'')+(editing?stepOrderTools(kind,key):'')+ib(open?'chevron-up':'chevron-down',kind+'-expand',key,open?'Collapse step':'Expand step')+'</div>'+
 (open?'<div class="task-subtasks">'+(editing?labelInstructions(s,key,kind):s.instructions?'<p style="white-space:pre-wrap">'+e(s.instructions)+'</p>':'')+
 subs.map((x,j)=>'<div class="row line">'+check(kind+'-substep',key+':'+j,x.done,'Complete '+x.name)+'<span class="grow '+(x.done?'done':'')+'">'+e(x.name)+'</span>'+(editing?stepOrderTools(kind,key+':'+j):'')+'</div>').join('')+
 (editing?'<form class="inline-substep" data-kind="'+kind+'substep" data-ctx="'+e(key)+'"><input type="text" name="name" placeholder="Add a substep…" required maxlength="300"><button class="mini primary" type="submit">+ Add</button></form>':'')+
 (editing||s.review?'<div class="row section">'+btn(s.review?'Clear review flag':'Review again',kind+'-review',key,'mini '+(s.review?'amber':''),'flag')+'</div>':'')+'</div>':'')+'</div>'
}
function labelInstructions(s,key,kind){return '<label class="field">Instructions<textarea data-a="'+kind+'-instructions" data-v="'+key+'" placeholder="How to complete this step">'+e(s.instructions||'')+'</textarea></label>'}
function taskDetail(t,inline=false){
 const complete=t.steps.filter(s=>s.done).length;
 return '<div class="task-detail-card '+(inline?'phone-task-inline':'')+'"><div class="row spread"><div class="row">'+check('task-done',t.id,t.done,'Complete '+t.name)+'<h2 class="'+(t.done?'done':'')+'">'+e(t.name)+'</h2>'+(!isMobile()||taskEdit?ib('pencil','rename-task',t.id,'Rename task'):'')+'</div><span class="tag">'+e(t.cat)+'</span></div><div class="task-subtasks"><div class="row spread"><b>Checklist</b><span class="sub">'+complete+'/'+t.steps.length+' complete</span></div>'+bar(complete,t.steps.length)+t.steps.map((s,i)=>checklistStep(t,s,i,'task',taskEdit)).join('')+(taskEdit?'<form class="inline-substep" data-kind="step" data-ctx="'+e(t.id)+'"><input type="text" name="name" placeholder="Add a checklist step…" required maxlength="300"><button type="submit" class="mini primary">+ Add</button></form>':'')+'</div></div>'
}
function renderTasks(){
 const visible=visibleTasks(),selected=taskSelection(visible);
 const controls='<div class="row">'+btn(taskEdit?'Done':'Customise','task-customise','','mini',taskEdit?'check':'sliders-horizontal')+archiveToggle('tasks')+btn('New task','add-task','','primary','plus')+'</div>';
 const filters='<div class="row spread phone-task-filters"><div class="'+(isMobile()?'phone-list-toolbar':'sub')+'"><span class="sub">'+visible.length+' '+(visible.length===1?'task':'tasks')+(taskEdit?' · Drag to reorder':'')+'</span>'+(isMobile()?ib('plus','add-task','','New task','primary phone-card-plus'):'')+'</div><div class="row"><select data-a="task-cat-filter" aria-label="Filter task category">'+opts(['All categories',...cats],taskCatFilter)+'</select>'+btn(filter?'All priorities':'Urgent only','filter-task','','mini '+(filter?'primary':''),'flag').replace('<button','<button aria-pressed="'+filter+'"')+(isMobile()?btn(taskPanelMode==='all'?'Hide all':'Show all',taskPanelMode==='all'?'task-hide-all':'task-show-all','','mini '+(taskPanelMode==='all'?'primary':''),taskPanelMode==='all'?'chevron-up':'chevron-down').replace('<button','<button aria-pressed="'+(taskPanelMode==='all')+'"'):btn('Show all','task-show-all','','mini '+(taskPanelMode==='all'?'primary':''),'chevron-down')+btn('Hide all','task-hide-all','','mini '+(taskPanelMode==='hidden'?'primary':''),'chevron-up'))+'</div></div>';
 const list='<div class="task-list-rail">'+(visible.map(t=>taskCard(t,selected.includes(t))).join('')||'<div class="panel sub">No tasks match these filters.</div>')+'</div>';
 const detail='<div class="panel task-detail '+(wideDetail?'detailwide':'')+'">'+(selected.length?detailBar(taskPanelMode==='all'?'All matching tasks':'Task details',true)+'<div class="task-detail-stack">'+selected.map(taskDetail).join('')+'</div>':'<div class="row spread"><h2>Task details</h2>'+(wideDetail?btn('Back','detail-back','','mini','arrow-left'):'')+'</div><p class="sub section">'+(visible.length?'Select a task to view its checklist.':'No tasks match these filters.')+'</p>')+'</div>';
 if(isMobile()){
  const title=heading('My Tasks','',controls);
  if(wideDetail&&selected.length)return title+detail;
  const inline=taskPanelMode==='all';
  return title+filters+'<div class="task-list-rail section">'+(visible.map(t=>taskCard(t,false)+(inline?'<div class="panel phone-inline-task">'+taskDetail(t,true)+'</div>':'')).join('')||'<div class="panel sub">No tasks match these filters.</div>')+'</div>'
 }
 return heading('My Tasks','Organise tasks and subtasks',controls)+filters+'<div class="section">'+(wideDetail?detail:'<div class="task-split">'+list+detail+'</div>')+'</div>'
}
function visibleNotes(){return notes.filter(x=>(!nfilter||x.urgent)&&(noteCatFilter==='All folders'||x.cat===noteCatFilter))}
function renderNotes(){
 const visible=visibleNotes();if(!visible.some(x=>x.id===selectedNote)){selectedNote=visible[0]?.id??null;wideDetail=false}const n=visible.find(x=>x.id===selectedNote);
 const list='<div class="tilegrid compact">'+(visible.map(x=>{
 const tile='<button class="tile '+(selectedNote===x.id&&(!isMobile()||wideDetail)?'selected':'')+'" data-a="note-select" data-v="'+x.id+'" '+(x.urgent?'style="border-left:3px solid var(--red)"':'')+'><span class="tileicon">'+icon('notebook-pen')+'</span><b>'+e(x.name)+'</b><div class="row spread"><span class="sub">'+e(x.cat)+'</span>'+(x.urgent?'<span class="tag red">Urgent</span>':'')+'</div></button>';
 return noteEdit?'<div class="item tilewrap '+(x.urgent?'urgent':'')+'" draggable="true" data-kind="note" data-id="'+x.id+'">'+tile+'<div class="row note-actions">'+reorderTools('note',x.id,x.urgent)+'</div></div>':tile
 }).join('')||'<div class="panel sub">No notes match these filters.</div>')+'</div>';
 const detail=n?'<div class="panel '+(wideDetail?'detailwide':'')+'">'+detailBar(n.name,true)+'<div class="row"><span class="tag">'+e(n.cat)+'</span>'+(n.urgent?'<span class="tag red">Urgent</span>':'')+'</div>'+(noteEdit?'<div class="row section"><span class="sub">Folder</span><select data-a="note-cat" data-v="'+n.id+'" aria-label="Move note to folder">'+opts(ncats,n.cat)+'</select>'+'</div>':'')+(!isMobile()||noteEdit?'<div class="row section">'+btn('Rename','rename-note',n.id,'mini','pencil')+archiveButton('notes',n.id)+btn('Delete','remove-record','notes:'+n.id,'mini red','trash-2')+'</div>':'') +companionNoteLink(n.body)+'<textarea class="noteedit section" style="'+(wideDetail?'min-height:300px':'')+'" data-a="note-body" data-v="'+n.id+'" aria-label="Note content">'+e(n.body)+'</textarea><div class="sub">Changes save automatically</div></div>':'';
 const actions='<div class="row">'+btn(noteEdit?'Done':'Customise','note-customise','','mini',noteEdit?'check':'sliders-horizontal')+archiveToggle('notes')+btn('New note','add-note','','primary','plus')+'</div>';
 const filters='<div class="row spread phone-note-filters" style="margin-bottom:12px"><span class="sub">'+visible.length+' '+(visible.length===1?'note':'notes')+(noteEdit?' · Drag to reorder':'')+'</span><div class="row"><select data-a="note-cat-filter" aria-label="Filter note folders">'+opts(['All folders',...noteFoldersForView()],noteCatFilter)+'</select>'+btn(nfilter?'Show all':'Urgent only','filter-note','','mini','flag')+'</div></div>';
 return heading('Notes',isMobile()?'': 'Keep ideas organised',actions)+(isMobile()&&wideDetail?'':filters)+detailLayout(list,detail||'<div class="panel sub">Select or create a note.</div>',true)
}
let projectExpanded=new Set();
function projectStep(p,s,i){return checklistStep(p,s,i,'project',projectEdit)}
function visibleProjects(){return projects.filter(x=>projectCatFilter==='All categories'||x.cat===projectCatFilter)}
function renderProjects(){
 const visible=visibleProjects();
 if(!visible.some(x=>x.id===selectedProject)){selectedProject=visible[0]?.id??null;wideDetail=false}
 const p=visible.find(x=>x.id===selectedProject);
 const list='<div class="tilegrid compact project-rail">'+(visible.map(x=>{const tile='<button class="tile '+(x.id===selectedProject&&(!isMobile()||wideDetail)?'selected':'')+'" data-a="project-select" data-v="'+x.id+'"><span class="tileicon">'+icon('folder')+'</span><b>'+e(x.name)+'</b><span class="sub">'+e(x.cat)+'</span>'+bar(x.steps.filter(s=>s.done).length,x.steps.length)+'<span class="sub">'+Math.round(pct(x.steps.filter(s=>s.done).length,x.steps.length))+'% complete · '+x.steps.length+' steps</span></button>';
 return projectEdit?'<div class="item tilewrap" draggable="true" data-kind="project" data-id="'+x.id+'">'+tile+'<div class="row"><span class="drag">'+icon('grip-vertical')+'</span>'+orderTools('project',x.id)+'</div></div>':tile}).join('')||'<div class="panel sub">No projects in this category.</div>')+'</div>';
 const detail=p?'<div class="panel '+(wideDetail?'detailwide':'')+'">'+detailBar(p.name,true)+(projectEdit?'<div class="row section">'+btn('Rename','rename-project',p.id,'mini','pencil')+archiveButton('projects',p.id)+btn('Delete project','remove-record','projects:'+p.id,'mini red','trash-2')+'</div><label class="field">Category<select data-a="project-cat" data-v="'+p.id+'">'+opts(pcats,p.cat)+'</select></label>':'<span class="tag">'+e(p.cat)+'</span>')+'<div class="section">'+bar(p.steps.filter(s=>s.done).length,p.steps.length)+'<div class="sub">'+p.steps.filter(s=>s.done).length+' of '+p.steps.length+' steps complete</div></div>'+'<div class="row spread section"><h3>Checklist</h3><div class="row">'+btn('Show all','project-expand-all',p.id,'mini')+btn('Hide all','project-collapse-all',p.id,'mini')+'</div></div><div class="section">'+p.steps.map((s,i)=>projectStep(p,s,i)).join('')+(projectEdit?btn('Add step','add-project-step',p.id,'mini','plus'):'')+'</div>'+projectNotesPanel(p)+projectFilesPanel(p)+'</div>':'<div class="panel sub">Select or create a project.</div>';
 const actions='<div class="row"><select data-a="project-cat-filter" aria-label="Filter projects by category">'+opts(['All categories',...pcats],projectCatFilter)+'</select>'+btn(projectEdit?'Done':'Customise','project-customise','','mini',projectEdit?'check':'sliders-horizontal')+archiveToggle('projects')+btn('Project files','nav','Project Files','mini','folder')+btn('Import project','project-import','','mini','upload')+btn('New project','add-project','','primary','plus')+'</div>';
 return heading('Projects',visible.length+' projects',actions)+detailLayout(list,detail,true)
}
function parseProjectText(raw){
 if(typeof raw!=='string'||raw.length>200000)throw Error('Project text must be under 200 KB.');
 let title='',desc=[],steps=[],current=null;for(const line of raw.replace(/^\uFEFF/,'').split(/\r?\n/)){
  const t=line.trim();if(!t||t==='---')continue;
  if(/^#\s+/.test(t)&&!title){title=t.replace(/^#\s+(Project:\s*)?/i,'');continue}
  const heading=t.match(/^#{2,6}\s+(.*)$/),box=line.match(/^(\s*)[-*]\s+\[([ xX])\]\s+(.+)$/);
  if(heading){current={name:heading[1].replace(/^\d+\.\s*/,''),done:false,substeps:[],fromHeading:true};steps.push(current);continue}
  if(box){const item={name:box[3],done:box[2].toLowerCase()==='x'};if(box[1].length||current&&current.fromHeading){if(!current)throw Error('Substep needs a parent.');current.substeps.push(item)}else{current={...item,substeps:[]};steps.push(current)}continue}
  if(current&&/^[-*]\s+/.test(t)){current.substeps.push({name:t.slice(2),done:false});continue}
  if(!title){title=t}else if(!steps.length){desc.push(t)}
 }
 if(!title||!steps.length)throw Error('Add a title and at least one checklist step.');
 if(steps.length>500||steps.some(x=>!x.name||x.name.length>300||x.substeps.length>500||x.substeps.some(y=>y.name.length>300)))throw Error('Too many steps or a name is too long.');
 return {name:title.slice(0,300),body:desc.join('\n'),steps:steps.map(x=>{if(x.fromHeading&&x.substeps.length)x.done=x.substeps.every(y=>y.done);delete x.fromHeading;return x})}
}
function projectImportForm(){return form('Import project','projectimport','<p class="sub full">Paste a Markdown checklist or choose a .txt/.md file. Existing projects are not replaced.</p>'+field('Category',select('cat',pcats,prefCategory('projectCategory',pcats)))+'<label class="field full">Text file<input type="file" accept=".txt,.md,text/plain,text/markdown" data-a="project-file"></label>'+field('Project checklist','<textarea name="text" rows="14" required placeholder="# Project name&#10;- [ ] Main task&#10;  - [x] Finished subtask"></textarea>','full'))}
function detailBar(title,keepOpen=false){return '<div class="detailbar"><h2>'+e(title)+'</h2><div class="row">'+(wideDetail?btn('Back','detail-back','','mini','arrow-left'):btn('Full workspace','detail-expand','','mini','maximize-2')+(keepOpen?'':ib('x','detail-close','','Close detail')))+'</div></div>'}
function detailLayout(list,detail,open){if(isMobile()&&['Notes','Projects','Settings'].includes(tab))return wideDetail&&open?detail:list;return open?(wideDetail?detail:'<div class="split">'+list+detail+'</div>'):list}
const monthNames=['January','February','March','April','May','June','July','August','September','October','November','December'];
function eventYearly(x){return x.repeat ? x.repeat==='Yearly' : x.type==='Birthday'}
const eventTypes=['Event','Birthday','To-do','Appointment','Reminder'];
let calType='All types',calCategory='All categories',calView='Month',calDayOpen=false,calEdit=false;
let calendarWidgets=[{id:1,title:'Upcoming birthdays',type:'Birthday',cat:'All categories',days:365,width:2},{id:2,title:'Training events',type:'All types',cat:'Training',days:90,width:2}];
function calendarWidgetForm(x={}){form(x.id?'Edit calendar tile':'Add calendar tile','calendarwidget',field('Tile title',input('name',x.title||'','text','required'))+field('Event type',select('type',['All types',...eventTypes],x.type||'All types'))+field('Category',select('cat',['All categories',...ecats],x.cat||'All categories'))+field('Look ahead',select('days',['7','30','90','365'],String(x.days||30)))+field('Width',select('width',['1','2','4'],String(x.width||1))),x.id||'')}
function calendarWidgetSection(){return '<div class="row spread section"><h2>Calendar widgets</h2><div class="row">'+btn(calEdit?'Done':'Customise','cal-customise','','mini','sliders-horizontal')+(calEdit?btn('Add tile','cal-widget-add','','mini','plus'):'')+'</div></div><div class="dashboard-grid section">'+calendarWidgets.map(x=>{const list=dateRangeEvents(day,shiftDay(day,Number(x.days)),x.type,x.cat);return '<div class="panel dashboard-item span-'+x.width+'"><div class="row spread"><h3>'+e(x.title)+'</h3><span class="tag">'+list.length+'</span></div><p class="sub">Next '+e(x.days)+' days</p><div class="section">'+(list.slice(0,8).map(y=>'<div class="row line"><span class="grow">'+e(y.name)+'</span><span class="sub">'+dateLabel(y.occurrence)+'</span></div>').join('')||'<span class="sub">No upcoming events.</span>')+(list.length>8?'<span class="sub">+'+(list.length-8)+' more</span>':'')+'</div>'+(calEdit?'<div class="row section">'+orderTools('calendarWidget',x.id)+btn('Edit','cal-widget-edit',x.id,'mini','pencil')+btn('Remove','cal-widget-remove',x.id,'mini','x')+'</div>':'')+'</div>'}).join('')+'</div>'}

const calDate=(y,m,d)=>String(y).padStart(4,'0')+'-'+String(m+1).padStart(2,'0')+'-'+String(d).padStart(2,'0');
function gotoMonth(y,m){month=new Date(y,m,1,12);selectedDay=calDate(month.getFullYear(),month.getMonth(),1);calDayOpen=false}
function monthEvents(y,m){return dateRangeEvents(calDate(y,m,1),calDate(y,m,new Date(y,m+1,0).getDate()),calType,calCategory)}
function calendarEntry(x){if(x.contactId)return '<div class="line calendar-entry"><div class="calendar-entry-info"><b>'+e(x.name)+'</b><div class="sub">Birthday · Yearly · Birthdays</div></div>'+btn('Edit contact','contact-from-calendar',x.contactId,'mini','pencil')+'</div>';return '<div class="line calendar-entry"><div class="calendar-entry-info"><b>'+e(x.name)+'</b><div class="sub">'+e(x.type)+(eventYearly(x)?' · Yearly':'')+' · '+e(x.cat)+'</div></div><div class="row calendar-entry-actions">'+ib('pencil','edit-event',x.id,'Edit '+x.name)+archiveButton('events',x.id)+ib('trash-2','remove-record','events:'+x.id,'Delete '+x.name)+'</div><label class="field calendar-entry-category">Category<select data-a="event-cat" data-v="'+x.id+'" aria-label="Event category">'+opts(ecats,x.cat)+'</select></label></div>'}
function calendarEventFields(x={},type=prefs.calendarType,cat=prefCategory('calendarCategory',ecats),date=selectedDay){return field('Title',input('name',x.name||'','text','required maxlength="300"'))+field('Date',input('date',x.date||date,'date','required'))+field('Type',select('type',eventTypes,x.type||type))+field('Category',select('cat',ecats,x.cat||cat))+field('Repeat',select('repeat',['One-off','Yearly'],x.id?(eventYearly(x)?'Yearly':'One-off'):type==='Birthday'?'Yearly':'One-off'))+'<p class="sub full">Birthdays repeat annually. Choose Yearly for other annual events.</p>'}
function validCalendarEntry(d){return !!d.name?.trim()&&d.name.trim().length<=300&&!!importDate(String(d.date||''))&&eventTypes.includes(d.type)&&ecats.includes(d.cat)&&['One-off','Yearly'].includes(d.repeat||'One-off')}
function calOptions(arr,value){return arr.map(x=>'<option value="'+e(x)+'" '+(String(x)===String(value)?'selected':'')+'>'+e(x)+'</option>').join('')}
function renderCalendar(){
 const y=month.getFullYear(),m=month.getMonth(),prefix=calDate(y,m,1).slice(0,7),matches=monthEvents(y,m);
 const yearOptions=Array.from({length:Math.max(2050,y)-Math.min(1990,y)+1},(_,i)=>Math.min(1990,y)+i);
 const jump='<div class="calendar-tools calendar-polished"><div class="calendar-period-controls">'+ib('chevron-left','cal-prev','','Previous '+(calView==='Year'?'year':'month'))+(calView!=='Year'?'<select data-a="cal-month" aria-label="Jump to month">'+monthNames.map((n,i)=>'<option value="'+i+'" '+(i===m?'selected':'')+'>'+n+'</option>').join('')+'</select>':'')+'<select data-a="cal-year" aria-label="Jump to year">'+calOptions(yearOptions,y)+'</select>'+ib('chevron-right','cal-next','','Next '+(calView==='Year'?'year':'month'))+(isMobile()?'':btn('Today','cal-today','','mini'))+'</div>'+(isMobile()?'<div class="calendar-view-row">':'')+'<div class="calendar-mode">'+['Month','Agenda','Year'].map(v=>'<button type="button" class="mini" data-a="cal-view" data-v="'+v+'" aria-pressed="'+(v===calView)+'">'+v+'</button>').join('')+'</div>'+(isMobile()?btn('Today','cal-today','','mini')+'</div></div>':'')+'<div class="calendar-filter-row"><label class="field">Type<select data-a="cal-type" aria-label="Filter by event type">'+opts(['All types',...eventTypes],calType)+'</select></label><label class="field">Category<select data-a="cal-category" aria-label="Filter by category">'+opts(['All categories',...ecats],calCategory)+'</select></label></div></div>';
 const filters='<div class="calendar-quick-actions">'+btn('Birthday','calendar-birthday','','mini','plus')+btn('Training event','calendar-training','','mini','plus')+btn('Quick-entry lists','page-settings','calendar','mini','list-todo')+'</div>';
 const header=heading('Calendar',isMobile()?'':'Plan your days, birthdays and events',archiveToggle('events')+btn('Add event','add-event','','primary','plus'));
 let body='';
 if(calView==='Year'){
   body='<div class="year-grid">'+monthNames.map((name,i)=>{const list=monthEvents(y,i);return '<button class="year-month '+(i===m?'active':'')+'" data-a="cal-open-month" data-v="'+i+'"><b>'+name+'</b><span class="sub">'+list.length+' '+(list.length===1?'event':'events')+'</span>'+(list.length?'<span class="blue">'+e(list[0].name)+(list.length>1?' +'+(list.length-1)+' more':'')+'</span>':'')+'</button>'}).join('')+'</div>';
 }else if(calView==='Agenda'){
   const groups=[...new Set(matches.map(x=>x.occurrence))];
   body='<div class="panel"><div class="row spread"><h2>'+monthNames[m]+' '+y+'</h2><span class="sub">'+matches.length+' events</span></div>'+(groups.length?groups.map(d=>'<section class="section calendar-agenda-day"><h3>'+dateLabel(d)+'</h3>'+matches.filter(x=>x.occurrence===d).map(calendarEntry).join('')+'</section>').join(''):'<p class="sub section">No matching events this month.</p>')+'</div>';
 }else{
   const first=calendarStart==='Sunday'?month.getDay():(month.getDay()+6)%7,days=new Date(y,m+1,0).getDate();let cells='';
   for(let i=0;i<first;i++)cells+='<div></div>';
   for(let i=1;i<=days;i++){const d=prefix+'-'+String(i).padStart(2,'0'),ev=matches.filter(x=>x.occurrence===d);cells+='<button class="day '+(d===day?'today ':'')+(calDayOpen&&d===selectedDay?'sel':'')+'" data-a="cal-day" data-v="'+d+'" aria-label="'+dateLabel(d)+(ev.length?' · '+ev.length+' matching events':'')+'">'+i+(isMobile()?[]:ev.slice(0,3)).map(x=>'<small class="'+(x.type==='Birthday'?'birthday':x.type==='Appointment'?'appointment':x.type==='To-do'?'todo':'')+'">'+e(x.name)+'</small>').join('')+(isMobile()&&ev.length?'<span class="cal-event-count" aria-hidden="true">'+ev.length+'</span>':ev.length>3?'<small>+'+(ev.length-3)+' more</small>':'')+'</button>'}
   const selected=matches.filter(x=>x.occurrence===selectedDay);
   body='<div class="panel"><div class="row spread"><h2>'+monthNames[m]+' '+y+'</h2><span class="sub">'+matches.length+' matching '+(matches.length===1?'event':'events')+'</span></div><div class="calendar section">'+(calendarStart==='Sunday'?['Sun','Mon','Tue','Wed','Thu','Fri','Sat']:['Mon','Tue','Wed','Thu','Fri','Sat','Sun']).map(x=>'<div class="weekday">'+x+'</div>').join('')+cells+'</div></div>'+(calDayOpen?'<div class="panel section" id="cal-day-detail"><div class="row spread"><h2>'+dateLabel(selectedDay)+'</h2><div class="row">'+btn('Add event','add-event','','mini','plus')+ib('x','cal-close-day','','Close day')+'</div></div><div class="section">'+(selected.map(calendarEntry).join('')||'<p class="sub">No matching events on this day.</p>')+'</div></div>':'');
 }
 if(isMobile()){
   const split=jump.indexOf('<div class="calendar-filter-row">');
   const main=jump.slice(0,split)+'</div>';
   const fields=jump.slice(split,-6);
   const active=calType!=='All types'||calCategory!=='All categories';
   return header+main+'<details class="calendar-mobile-filters"'+(active?' open':'')+'><summary>'+icon('sliders-horizontal')+' Filters &amp; shortcuts'+(active?' · Active':'')+'</summary><div class="calendar-tools">'+fields+filters+'</div></details>'+body+calendarWidgetSection();
 }
 return header+jump+filters+body+calendarWidgetSection()
}
let selectedDay=day;
const habitFilterMatch=(set,value)=>!set.size||set.has(value);
let habitView='Week',habitFiltersOpen=false;
const weekDays=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],habitTimes=['Anytime','Morning','Afternoon','Evening','Night'];
function weekday(d){return weekDays[(new Date(d+'T12:00:00Z').getUTCDay()+6)%7]}
function habitScheduled(h,d){return h.freq!=='Selected days'||(h.days||[]).includes(weekday(d))}
const visibleHabits=()=>habits.filter(h=>habitFilterMatch(habitFreqFilters,h.freq)&&(!habitCatFilters.size||habitCategories(h).some(c=>habitCatFilters.has(c)))&&habitFilterMatch(habitTimeFilters,h.time||'Anytime'));
function multiFields(name,options,selected){return '<div class="row wrap">'+options.map(x=>'<label class="row"><input type="checkbox" name="'+name+'" value="'+e(x)+'" '+(selected.includes(x)?'checked':'')+'>'+e(x)+'</label>').join('')+'</div>'}
function habitForm(h={},freq=habitDefault){const selected=h.id?habitCategories(h):habitCatFilters.size?[...habitCatFilters]:[prefCategory('habitCategory',hcats)];
 return form(h.id?'Edit habit':'New habit','habit',field('Habit',input('name',h.name||'','text','required'))+field('Frequency',select('freq',freqs,h.freq||freq))+field('Time of day',select('time',habitTimes,h.time||'Anytime'))+'<div class="full"><b>Categories</b>'+multiFields('categories',hcats,selected)+'</div><div class="full"><b>Days of week</b><p class="sub">Used only with Selected days.</p>'+multiFields('days',weekDays,h.days||[])+'</div>',h.id||'')
}
function toggleHabitFilter(set,value){if(value==='__all__')set.clear();else if(set.has(value))set.delete(value);else set.add(value)}
function habitChips(options,set,action,allLabel){return '<button type="button" class="mini filterpill '+(!set.size?'active':'')+'" aria-pressed="'+(!set.size)+'" data-a="'+action+'" data-v="__all__">'+allLabel+'</button>'+options.map(x=>'<button type="button" class="mini filterpill '+(set.has(x)?'active':'')+'" aria-pressed="'+set.has(x)+'" data-a="'+action+'" data-v="'+e(x)+'">'+e(x)+'</button>').join('')}
function habitBase(h){return {Daily:10,Weekly:30,Monthly:75}[h.freq]||10}
function periodBefore(h,key){if(h.freq==='Monthly'){const d=new Date(key+'-01T12:00:00Z');d.setUTCMonth(d.getUTCMonth()-1);return d.toISOString().slice(0,7)}if(h.freq==='Selected days'){for(let i=1;i<=7;i++){const d=shiftDay(key,-i);if(habitScheduled(h,d))return d}}return shiftDay(key,h.freq==='Weekly'?-7:-1)}
function habitKeys(h){return Object.keys(h.checks||{}).filter(k=>h.checks[k]&&k<=keyFor(h,day)&&(h.freq==='Monthly'?/^\d{4}-\d{2}$/.test(k):/^\d{4}-\d{2}-\d{2}$/.test(k))).sort()}
function habitStreak(h){const keys=new Set(habitKeys(h));let k=keyFor(h,day);if(!habitScheduled(h,k))k=periodBefore(h,k);else if(!keys.has(k))k=periodBefore(h,k);let n=0;while(keys.has(k)&&n<10000){n++;k=periodBefore(h,k)}return n}
function pointsForFrequency(h){let last='',streak=0,total=0;for(const key of adventureXPKeys(h)){streak=last===periodBefore(h,key)?streak+1:1;total+=habitBase(h)+Math.min(20,Math.max(0,streak-1)*2);last=key}return total}
function habitPoints(h){return pointsForFrequency(h)+Object.entries(h.historyByFreq||{}).filter(([f])=>f!==h.freq).reduce((n,[freq,checks])=>n+pointsForFrequency({...h,freq,checks}),0)}
let adventureOpen=false,adventureClaims={},adventureEquipped={};
let adventureReset=null;
function adventureHabits(){return [...habits,...archivedRecords.filter(a=>a.kind==='habits').map(a=>a.record)]}
function resetAdventure(clearChecks=false){
 // Optional explicit clearing affects active habits only, never definitions or archives.
 if(clearChecks)for(const h of habits){h.checks={};h.historyByFreq={}}
 const skipCurrent=[];
 for(const h of adventureHabits()){
  const histories={...(h.historyByFreq||{}),[h.freq]:h.checks||{}};
  for(const [freq,checks] of Object.entries(histories)){
   const k=keyFor({...h,freq},day);
   if(checks?.[k])skipCurrent.push(h.id+':'+freq);
  }
 }
 adventureReset={date:day,skipCurrent:[...new Set(skipCurrent)],skipFoodToday:foods.some(x=>x.date===day),habitBackfills:[]};
 adventureVictories={};adventureClaims={};adventureEquipped={};battle=null;adventureOpen=false;
}
function habitCompletionId(h,key){return h.id+':'+h.freq+':'+key}
function setHabitCompletion(h,date,done){
 if(!h||typeof date!=='string'||importDate(date)!==date||date>day||!habitScheduled(h,date))return;
 h.checks??={};
 const key=keyFor(h,date),wasDone=!!h.checks[key];
 h.checks[key]=!!done;
 if(!adventureReset||wasDone===!!done)return;
 const reset=adventureReset,current=keyFor(h,reset.date),skip=reset.skipCurrent.includes(h.id+':'+h.freq);
 if(key>current||key===current&&!skip)return;
 const credits=new Set(reset.habitBackfills||[]),id=habitCompletionId(h,key);
 if(done)credits.add(id);else credits.delete(id);
 reset.habitBackfills=[...credits];
}
function adventureXPKeys(h){
 const keys=habitKeys(h),reset=adventureReset;if(!reset)return keys;
 const current=keyFor(h,reset.date),skip=reset.skipCurrent.includes(h.id+':'+h.freq),credits=new Set(reset.habitBackfills||[]);
 return keys.filter(k=>k>current||k===current&&!skip||credits.has(habitCompletionId(h,k)))
}
function foodXPForDate(d){
 if(d>day||!foods.some(x=>x.date===d))return 0;
 if(adventureReset&&(d<adventureReset.date||d===adventureReset.date&&adventureReset.skipFoodToday))return 0;
 return 5
}
function adventureResetForm(){
 return form('Reset adventure progress','adventure-reset','<div class="full mutedbox">Your character will return to <b>Level 1 · 0 XP</b>. All earned gear, equipped items and boss victories will be removed. Your habits, categories, schedules, food diary and other personal records stay in place.</div><label class="row full"><input type="checkbox" name="clearChecks" value="yes"> Also clear active habit checkmarks and streak history (optional — for test data)</label><p class="sub full">Existing completions are excluded from new XP. Newly checked habit dates earn XP, even when recording a past date.</p>'+field('Type RESET to confirm',input('confirmation','','text','required'),'full'))
}

const adventureRewards=[
 {level:5,choices:[['trail-blade','Trailwarden Blade','Weapon','⚔',3,0,1],['wanderer-cloak','Wanderer’s Cloak','Armour','♜',0,3,1]]},
 {level:10,choices:[['oak-shield','Oakheart Shield','Relic','◈',1,4,0],['wayfinder-compass','Wayfinder Compass','Relic','✧',1,0,4]]},
 {level:15,choices:[['silver-lantern','Silver Lantern','Trinket','✦',2,0,5],['mountain-boots','Mountainkeeper Boots','Trinket','⌁',0,5,2]]},
 {level:20,choices:[['dawn-sword','Dawnbreak Blade','Weapon','⚔',7,0,2],['dusk-mail','Duskwarden Mail','Armour','♜',0,7,2]]},
 {level:25,choices:[['scholar-sigil','Scholar’s Sigil','Relic','✧',1,2,8],['iron-aegis','Ironroot Aegis','Relic','◈',2,8,1]]},
 {level:30,choices:[['sunstone','Sunstone of Resolve','Trinket','✦',5,2,6],['forest-charm','Forestheart Charm','Trinket','⌁',2,6,5]]},
 {level:35,choices:[['star-sword','Starforged Blade','Weapon','⚔',12,1,3],['moon-armour','Moonwoven Armour','Armour','♜',1,12,3]]},
 {level:40,choices:[['north-star','Northstar Relic','Relic','✧',4,2,12],['stoneheart','Stoneheart Relic','Relic','◈',4,12,2]]},
 {level:45,choices:[['everlight','Everlight Talisman','Trinket','✦',8,3,9],['deepwood','Deepwood Talisman','Trinket','⌁',3,9,8]]},
 {level:50,choices:[['ageblade','Blade of the Last Dawn','Weapon','⚔',18,3,5],['ageplate','Armour of the First Light','Armour','♜',3,18,5]]}
];
const adventureItems=adventureRewards.flatMap(r=>r.choices.map(c=>({id:c[0],name:c[1],slot:c[2],glyph:c[3],resolve:c[4],vitality:c[5],focus:c[6],level:r.level})));
const adventureSlots=['Weapon','Armour','Relic','Trinket'];
const adventureRanks=['Shire Wanderer','Trail Companion','Ranger of the Wild','Guardian of the Realm','Keeper of the Light','Legend of the Age'];
let adventureVictories={},battle=null;
const bossNames=['The Briar Warden','Hollowstone Sentinel','Keeper of the Frost Pass','The Cinder Knight','The Ironwood Colossus','Wyrm of the Sunken Halls','The Starless Regent','The Northwind Giant','The Dusk Herald','Dragon of the Last Dawn'];
const bossGlyphs=['♜','◈','❄','♞','♜','♆','♛','✧','♝','♜'];
const battleMoves=[['strike','Strike','⚔','Best against Exposed'],['guard','Guard','◈','Best against Charging'],['focus','Focus','✦','Best against Warded']];
function bossName(level){return bossNames[level/5-1]||'Unknown guardian'}
function bossReady(level){return adventureRewards.some(r=>r.level===level)&&adventureLevel()>=level&&!adventureVictories[level]&&!adventureClaims[level]}
function availableBosses(){return adventureRewards.filter(r=>bossReady(r.level))}
function startBattle(level){
 if(!bossReady(level))return;
 const s=characterStats(),hp=30+s.vitality.total*2,bossHP=16+level*2;
 battle={level,hp,maxHP:hp,bossHP,maxBossHP:bossHP,turn:0,status:'active',log:['The '+bossName(level).replace(/^The /,'')+' challenges you.'],stats:s};
 adventureOpen=true;
}
function bossStance(b){return ['Exposed','Charging','Warded'][(b.turn+Math.floor(b.level/5)-1)%3]}
function battleTurn(move){
 const b=battle;if(!b||b.status!=='active'||!bossReady(b.level)||!battleMoves.some(m=>m[0]===move))return;
 const stance=bossStance(b),match={Exposed:'strike',Charging:'guard',Warded:'focus'}[stance]===move;
 const s=b.stats,base=move==='strike'?6+s.resolve.total:move==='focus'?5+s.focus.total:4+Math.floor(s.vitality.total/2);
 const damage=Math.max(1,Math.round(base*(match?1.65:stance==='Warded'&&move==='strike'?.55:1)));
 b.bossHP=Math.max(0,b.bossHP-damage);
 let log=(match?'Perfect counter! ':'')+battleMoves.find(m=>m[0]===move)[1]+' deals '+damage+' damage.';
 if(!b.bossHP){b.status='won';adventureVictories[b.level]={date:day,turns:b.turn+1};b.log.unshift(log+' Victory! Your reward choice is unlocked.');return}
 const attack=5+Math.floor(b.level/5)+(stance==='Charging'?4:0);
 const hurt=Math.max(0,attack-Math.floor(s.vitality.total/4)-(move==='guard'?(match?attack:Math.ceil(attack*.55)):0)-(match&&move==='focus'?3:0));
 b.hp=Math.max(0,b.hp-hurt);b.turn++;
 b.log.unshift(log+' '+(hurt?'The guardian deals '+hurt+' damage.':'You deflect the attack.'));
 if(!b.hp){b.status='lost';b.log.unshift('The guardian wins this round. Retry whenever you like; no XP or gear is lost.')}
}
function battlePanel(){
 const b=battle;if(!b)return '';const won=b.status==='won',lost=b.status==='lost',stance=bossStance(b);
 return '<div class="boss-arena section"><div class="row spread"><div><h3>Level '+b.level+' · '+e(bossName(b.level))+'</h3><span class="sub">'+(won?'Victory':lost?'Defeat — free retry':'Round '+(b.turn+1)+' · '+stance)+'</span></div>'+ib('x','boss-close','','Close battle')+'</div><div class="boss-duel section"><div class="boss-fighter"><div class="boss-emblem">⚔</div><b>'+e(adventureRank())+'</b><div class="row spread"><span class="sub">Health</span><b>'+b.hp+' / '+b.maxHP+'</b></div>'+bar(b.hp,b.maxHP)+'</div><span class="boss-versus">VS</span><div class="boss-fighter enemy"><div class="boss-emblem">'+bossGlyphs[b.level/5-1]+'</div><b>'+e(bossName(b.level))+'</b><div class="row spread"><span class="sub">Health</span><b>'+b.bossHP+' / '+b.maxBossHP+'</b></div>'+bar(b.bossHP,b.maxBossHP)+'</div></div>'+(won?btn('Choose your reward','gear-choose',b.level,'primary','sparkles'):lost?btn('Try again','boss-start',b.level,'primary','rotate-ccw'):'<div class="boss-moves">'+battleMoves.map(([id,name,glyph,desc])=>'<button data-a="boss-move" data-v="'+id+'"><b>'+glyph+' '+name+'</b><span class="sub">'+desc+'</span></button>').join('')+'</div>')+'<div class="boss-log section" aria-live="polite">'+b.log.slice(0,4).map(line=>'<div class="sub">'+e(line)+'</div>').join('')+'</div></div>'
}
function compactSlots(){
 return '<div class="xp-slots">'+adventureSlots.map(slot=>{const item=equippedGear().find(x=>x.slot===slot);return '<div class="xp-slot"><span class="gear-icon">'+e(item?.glyph||{Weapon:'⚔',Armour:'♜',Relic:'◈',Trinket:'✧'}[slot])+'</span><div><span class="sub">'+e(slot)+'</span><b>'+e(item?.name||'Empty')+'</b></div></div>'}).join('')+'</div>'
}
function bossRoadmap(){
 return adventureRewards.map(r=>[bossName(r.level),'Level '+r.level,adventureClaims[r.level]||adventureVictories[r.level]?'Defeated':bossReady(r.level)?'Ready':'Locked'])
}

function adventureLevel(){return Math.floor(xpTotal()/100)+1}
function adventureRank(){return adventureRanks[Math.min(adventureRanks.length-1,Math.floor((adventureLevel()-1)/5))]}
function ownedGear(){return adventureItems.filter(x=>adventureClaims[x.level]===x.id)}
function equippedGear(){return ownedGear().filter(x=>adventureEquipped[x.slot]===x.id)}
function characterStats(){
 const lvl=adventureLevel(),gear=equippedGear(),base=5+Math.floor((lvl-1)/5);
 return Object.fromEntries(['resolve','vitality','focus'].map(k=>[k,{base,bonus:gear.reduce((n,x)=>n+x[k],0),total:base+gear.reduce((n,x)=>n+x[k],0)}]))
}
function nextMilestone(){return adventureRewards.find(x=>!adventureClaims[x.level])}
function claimableMilestones(){return adventureRewards.filter(x=>!adventureClaims[x.level]&&adventureLevel()>=x.level&&adventureVictories[x.level])}
function gearBonus(x){return [x.resolve?('+'+x.resolve+' Resolve'):'',x.vitality?('+'+x.vitality+' Vitality'):'',x.focus?('+'+x.focus+' Focus'):''].filter(Boolean).join(' · ')}
function gearRows(list=equippedGear()){return list.map(x=>[x.name,x.slot,gearBonus(x)])}
function characterArt(){const gear=equippedGear(),weapon=gear.find(x=>x.slot==='Weapon'),armour=gear.find(x=>x.slot==='Armour'),relic=gear.find(x=>x.slot==='Relic'),trinket=gear.find(x=>x.slot==='Trinket'),power=Object.values(characterStats()).reduce((n,x)=>n+x.total,0);
 return '<div class="character-art '+(armour?'armoured ':'')+(adventureLevel()>=20?'heroic':'')+'" aria-label="Character equipment preview"><div class="character-portrait" aria-hidden="true"><span class="portrait-aura"></span><span class="portrait-cape"></span><span class="portrait-body"></span><span class="portrait-head"></span><span class="portrait-face"></span><span class="portrait-belt"></span>'+(weapon?'<span class="portrait-weapon" title="'+e(weapon.name)+'">⚔</span>':'')+(relic?'<span class="portrait-relic" title="'+e(relic.name)+'">'+e(relic.glyph)+'</span>':'')+(trinket?'<span class="portrait-trinket" title="'+e(trinket.name)+'">'+e(trinket.glyph)+'</span>':'')+'</div><div class="portrait-caption"><span>Power</span><b>'+power+'</b></div></div>'
}
function characterStatsHTML(){const stats=characterStats();return '<div class="char-stats">'+Object.entries(stats).map(([k,v])=>'<div class="char-stat"><span class="sub">'+e(k[0].toUpperCase()+k.slice(1))+'</span><b>'+v.total+'</b>'+(v.bonus?'<span class="green">+'+v.bonus+' gear</span>':'')+'</div>').join('')+'</div>'}
function gearCard(x,action=''){return '<div class="gear-card"><span class="gear-icon">'+e(x.glyph)+'</span><div class="grow"><b>'+e(x.name)+'</b><div class="sub">'+e(x.slot)+' · '+e(gearBonus(x))+'</div></div>'+action+'</div>'}
function renderAdventure(){
 const lvl=adventureLevel(),next=nextMilestone(),owned=ownedGear(),equipped=equippedGear(),claimable=claimableMilestones();
 const stats='<div class="character-summary"><div class="character-intro"><span class="sub">Level '+lvl+'</span><h2>'+e(adventureRank())+'</h2><b class="adventure-xp">'+count(xpTotal())+' XP</b>'+bar(xpTotal()%100,100)+'</div><div class="row spread"><h3>Attributes</h3><span class="sub">Base + equipment</span></div>'+characterStatsHTML()+'</div>';
 const slots='<div class="equipment-side"><div class="row spread"><h3>Equipped gear</h3><span class="sub">'+equipped.length+' / 4 slots</span></div><div class="equipment-slots">'+adventureSlots.map(slot=>{const x=equipped.find(g=>g.slot===slot);return x?gearCard(x,btn('Unequip','gear-equip',x.id,'mini')):'<div class="gear-card empty-slot"><span class="gear-icon">'+e({Weapon:'⚔',Armour:'♜',Relic:'◈',Trinket:'✧'}[slot])+'</span><div class="grow"><b>'+e(slot)+'</b><div class="sub">Empty slot</div></div></div>'}).join('')+'</div></div>';
 const milestones=adventureRewards.map(r=>{const claimed=owned.find(g=>g.level===r.level),ready=lvl>=r.level,won=!!adventureVictories[r.level],upcoming=next?.level===r.level;return '<div class="gear-milestone '+(ready?'available ':'')+(upcoming?'next-reward':'')+'"><div class="row spread"><b>Level '+r.level+'</b><span class="tag">'+(claimed?'Claimed':won?'Victory':ready?'Boss ready':upcoming?'Next boss':'Locked')+'</span></div><div class="boss-name">'+bossGlyphs[r.level/5-1]+' '+e(bossName(r.level))+'</div>'+(claimed?gearCard(claimed):'<div class="reward-option-list">'+r.choices.map(c=>'<div class="row reward-option"><span class="reward-icon">'+e(c[3])+'</span><span>'+e(c[1])+'</span></div>').join('')+'</div>')+(ready&&!claimed?(won?btn('Choose reward','gear-choose',r.level,'mini primary','sparkles'):btn('Fight boss','boss-start',r.level,'mini primary','sparkles')):upcoming?'<span class="sub">'+count(Math.max(0,(r.level-1)*100-xpTotal()))+' XP to unlock</span>':'')+'</div>'}).join('');
 const inventory=owned.length?'<div class="gear-grid section">'+owned.map(x=>gearCard(x,btn(equipped.some(y=>y.id===x.id)?'Unequip':'Equip','gear-equip',x.id,'mini'))).join('')+'</div>':'<div class="inventory-empty section"><span class="sub">Your first item unlocks at level 5.</span></div>';
 return '<section class="panel adventure-panel section"><div class="row spread adventure-title"><h2>Character &amp; adventure</h2>'+btn('Close','adventure-toggle','','mini','x')+'</div><div class="adventure-overview section">'+characterArt()+stats+slots+'</div><div class="row spread section"><h3>Milestone rewards</h3><span class="tag">'+claimable.length+' rewards · '+availableBosses().length+' bosses ready</span></div>'+battlePanel()+'<div class="milestone-grid section">'+milestones+'</div><div class="row spread section"><h3>Inventory</h3><span class="tag">'+owned.length+' items</span></div>'+inventory+'</section>'
}
function rewardForm(level){const r=adventureRewards.find(x=>x.level===level);if(!r||adventureClaims[level]||adventureLevel()<level||!adventureVictories[level])return;const options=r.choices.map(c=>adventureItems.find(x=>x.id===c[0]));return form('Choose level '+level+' reward','gear-claim','<p class="sub full">Choose one permanent item. It will be added to your inventory and equipped automatically. You can swap equipment later.</p><div class="full stack">'+options.map((x,i)=>'<label class="gear-card reward-choice"><input name="reward" type="radio" value="'+e(x.id)+'" '+(i===0?'checked':'')+'><span class="gear-icon">'+e(x.glyph)+'</span><span class="grow"><b>'+e(x.name)+'</b><span class="sub" style="display:block">'+e(x.slot)+' · '+e(gearBonus(x))+'</span></span></label>').join('')+'</div>',level)}
function xpTotal(){return adventureHabits().reduce((n,h)=>n+habitPoints(h),0)+new Set(foods.filter(x=>x.date<=day&&(!adventureReset||x.date>adventureReset.date||x.date===adventureReset.date&&!adventureReset.skipFoodToday)).map(x=>x.date)).size*5}
function habitRange(anchor=habitDay,view=habitView){const first=view==='Week'?shiftDay(anchor,-weekDays.indexOf(weekday(anchor))):anchor.slice(0,7)+'-01',end=view==='Week'?shiftDay(first,6):shiftDay(new Date(Date.UTC(Number(first.slice(0,4)),Number(first.slice(5,7)),1,12)).toISOString().slice(0,10),-1);return {first,end}}
function historyDates(h,anchor=habitDay,view=habitView){const {first,end}=habitRange(anchor,view),found=new Map();for(let date=first;date<=end;date=shiftDay(date,1)){if(!habitScheduled(h,date))continue;const key=keyFor(h,date);if(!found.has(key))found.set(key,date)}return [...found].map(([key,date])=>({key,date}))}
function historyChips(h){return '<div class="habit-history-strip '+(habitView==='Week'&&['Daily','Selected days'].includes(h.freq)?'phone-history-week':'')+'">'+historyDates(h).map(({key,date})=>{const future=date>day,done=!!h.checks?.[key],display=h.freq==='Monthly'?new Date(key+'-01T12:00:00').toLocaleDateString('en-GB',{month:'short'}):h.freq==='Weekly'?'Week '+key.slice(8)+'/'+key.slice(5,7):weekday(date)+' '+date.slice(8);return '<label class="history-chip '+(done?'complete ':'')+(future?'future':'')+'"><input type="checkbox" data-a="habit-history-check" data-v="'+h.id+':'+date+'" '+(done?'checked ':'')+(future?'disabled ':'')+'aria-label="'+e(h.name+' '+dateLabel(date))+'"><span>'+e(display)+'</span></label>'}).join('')+'</div>'}
function xpPanel(){
 const total=xpTotal(),level=adventureLevel(),rank=adventureRank(),next=nextMilestone(),ready=availableBosses(),claim=claimableMilestones();
 if(isMobile())return '<div class="panel phone-xp-summary"><div class="row spread"><div class="grow"><div class="xp-rank">✦ '+e(rank)+'</div><div class="row phone-xp-numbers"><b>Level '+level+'</b><b class="phone-xp-total">'+count(total)+' XP</b></div></div><button type="button" class="iconbtn phone-card-plus" data-a="adventure-toggle" data-v="" aria-expanded="'+adventureOpen+'" aria-label="'+(adventureOpen?'Collapse character and gear':'Expand character and gear')+'">'+cardGlyph(adventureOpen?'minus':'plus')+'</button></div>'+bar(total%100,100)+'<div class="row spread"><span class="sub">'+(100-total%100)+' XP to next level</span>'+(claim.length||ready.length?'<span class="tag">'+(claim.length?claim.length+' rewards':ready.length+' bosses')+'</span>':'')+'</div></div>';
 return '<div class="xpcompact xp-expanded"><div class="xp-overview"><div class="xp-rank">✦ '+e(rank)+'</div><div class="row spread"><b>Level '+level+'</b><b style="color:var(--amber)">'+count(total)+' XP</b></div>'+bar(total%100,100)+'<span class="sub">'+(100-total%100)+' XP to next level</span><div class="row section">'+btn(claim.length?'Claim reward ('+claim.length+')':ready.length?'Boss ready ('+ready.length+')':'Character & gear','adventure-toggle','','mini '+(claim.length||ready.length?'primary':''),'sparkles')+'</div>'+(next?'<div class="sub xp-next">Next: level '+next.level+' · '+e(bossName(next.level))+'</div>':'')+'</div><div class="xp-attributes"><h3>Attributes</h3>'+characterStatsHTML()+'</div><div class="xp-equipment"><div class="row spread"><h3>Equipped gear</h3><span class="sub">'+equippedGear().length+' / 4</span></div>'+compactSlots()+'</div></div>'
}
function habitRow(h){const due=habitScheduled(h,habitDay),completed=checked(h,habitDay);
 return '<div class="item habit-card" '+(habitEdit?'draggable="true" data-kind="habit" data-id="'+h.id+'"':'')+'><div class="row spread habit-summary"><div class="row grow">'+(due?check('habit-check',h.id,completed,'Complete '+h.name):'<span class="tag">Rest</span>')+'<b class="'+(completed?'done':'')+'">'+e(h.name)+'</b></div><div class="row habit-meta"><span>'+e(habitCategories(h).join(' · '))+'</span><span>· '+e(h.time||'Anytime')+'</span>'+(h.freq==='Selected days'?'<span>· '+e((h.days||[]).join(', '))+'</span>':'')+'<span>· '+habitStreak(h)+' streak</span><span class="tag">'+habitPoints(h)+' XP</span></div></div>'+historyChips(h)+(habitEdit?'<div class="row habit-settings"><span class="drag">'+icon('grip-vertical')+'</span>'+orderTools('habit',h.id)+btn('Edit habit','edit-habit',h.id,'mini','pencil')+archiveButton('habits',h.id)+ib('trash-2','remove-record','habits:'+h.id,'Delete habit')+'</div>':'')+'</div>'
}
function renderHabits(){
 const showing=visibleHabits(),due=showing.filter(h=>habitScheduled(h,habitDay)),n=due.filter(h=>checked(h,habitDay)).length,{first,end}=habitRange();
 const groups=freqs.filter(f=>habitFilterMatch(habitFreqFilters,f)).map(f=>{const hs=showing.filter(h=>h.freq===f),scheduled=hs.filter(h=>habitScheduled(h,habitDay)),done=scheduled.filter(h=>checked(h,habitDay)).length;if(!hs.length&&!habitFreqFilters.has(f))return '';
 return '<div class="panel habit-group"><div class="row spread"><h2>'+f+' habits</h2><span class="tag">'+done+' / '+scheduled.length+' completed</span></div>'+bar(done,scheduled.length)+'<div class="stack section">'+(hs.length?hs.map(habitRow).join(''):'<div class="sub">No matching habits.</div>')+'</div></div>'}).join('');
 const history='<div class="row spread habit-tools"><div class="row">'+btn('Week','habit-view','Week','mini '+(habitView==='Week'?'primary':''))+btn('Month','habit-view','Month','mini '+(habitView==='Month'?'primary':''))+btn((habitFiltersOpen?'Hide filters':'Filters')+((habitFreqFilters.size+habitCatFilters.size+habitTimeFilters.size)?' ('+(habitFreqFilters.size+habitCatFilters.size+habitTimeFilters.size)+')':''),'habit-filters-toggle','','mini '+(habitFiltersOpen?'primary':''),'sliders-horizontal')+'</div><div class="row habit-period-row">'+ib('chevron-left','habit-period','-1','Previous period')+'<b>'+e(habitView==='Week'?(isMobile()?new Date(first+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short'})+' – '+dateLabel(end):dateLabel(first)+' – '+dateLabel(end)):new Date(first+'T12:00:00').toLocaleDateString('en-GB',{month:'long',year:'numeric'}))+'</b>'+ib('chevron-right','habit-period','1','Next period')+(isMobile()?'</div><div class="row habit-date-row">':'')+btn('Today','habit-today','','mini')+'<input type="date" data-a="habit-date" max="'+day+'" value="'+e(habitDay)+'" aria-label="Habit history date"></div></div>';
 const filters='<div class="stack section"><div class="row"><span class="sub habit-filter-label">Frequency</span>'+habitChips(freqs,habitFreqFilters,'habit-filter','All')+'</div><div class="row"><span class="sub habit-filter-label">Category</span>'+habitChips(hcats,habitCatFilters,'habit-category-filter','All')+'</div><div class="row"><span class="sub habit-filter-label">Time</span>'+habitChips(habitTimes,habitTimeFilters,'habit-time-filter','All')+'</div></div>';
 const header='<div class="head habit-head"><div><h1>Habit Tracker</h1><p class="sub">Routines and streaks</p></div>'+(prefs.showXP==='Yes'?xpPanel():'<div class="phone-xp-fallback">'+btn('Character & gear','adventure-toggle','','mini','sparkles')+'</div>')+'<div class="row habit-actions">'+phoneActions(btn(habitEdit?'Done':'Customise','habit-customise','',habitEdit?'primary':'','sliders-horizontal')+archiveToggle('habits')+btn('Settings','page-settings','habits','mini','settings')+btn('New habit','add-habit',habitFreqFilters.size===1?[...habitFreqFilters][0]:habitDefault,'primary','plus'))+themeButton('desktop-theme')+'</div></div>';
 return header+(adventureOpen?renderAdventure():'')+'<div class="panel habit-completion-panel"><div class="row spread"><div><h2>'+n+' of '+due.length+' completed</h2><span class="sub">'+(habitDay===day?'Today':dateLabel(habitDay))+'</span></div>'+(isMobile()?ib('plus','add-habit',habitFreqFilters.size===1?[...habitFreqFilters][0]:habitDefault,'New habit','primary phone-card-plus'):'')+'</div>'+bar(n,due.length)+history+(habitFiltersOpen?filters:'')+'</div><div class="stack section">'+(groups||'<div class="panel sub">No habits match your filters.</div>')+'</div>'
}
function renderFood(){
 const dateNav='<div class="food-date-nav">'+ib('chevron-left','food-day-shift','-1','Previous diary day')+'<input type="date" data-a="food-date" aria-label="Food diary date" value="'+e(foodDay)+'">'+ib('chevron-right','food-day-shift','1','Next diary day')+btn('Today','food-today','','mini')+'</div>';
 return heading('Food Diary','Log meals and review your day',btn(foodEdit?'Done':'Customise','food-customise','',foodEdit?'primary':'','sliders-horizontal'))+dateNav+progress()+(foodEdit?'<div class="row food-shortcuts section">'+btn('Manage saved meals','settings-meals','','mini','book-open')+'</div>':'')+'<div class="stack section">'+meals.map(m=>{const fs=foods.filter(f=>f.date===foodDay&&f.meal===m);return '<div class="panel food-meal-panel"><div class="row spread"><h2>'+e(m)+'</h2><span class="blue amount">'+count(fs.reduce((s,f)=>s+Number(f.kcal||0),0))+' kcal</span></div><div class="section">'+(fs.map(f=>'<div class="food-entry line '+(foodEdit?'food-entry-edit':'')+'"><div class="food-entry-info"><b>'+e(f.name)+'</b><small class="sub macro-line">'+e(macroText(f))+'</small></div><span class="sub food-entry-kcal">'+count(f.kcal)+' kcal</span>'+(foodEdit?'<div class="row food-entry-actions">'+ib('pencil','food-edit-entry',f.id,'Edit '+f.name)+ib('trash-2','del-food',f.id,'Remove '+f.name)+'</div>':'')+'</div>').join('')||'<p class="sub">No foods logged</p>')+'</div>'+(foodEdit?'<div class="food-meal-actions">'+foodActions(m)+'</div>':'')+'</div>'}).join('')+'</div>'+foodWidgetSection()
}
const defaultFinanceTiles=['income','bills','rent','outgoings'];
const separatePaymentTiles=['debits','subscriptions','orders'];
function financeTileCatalog(){return financeCatalog().filter(x=>!separatePaymentTiles.includes(x[0]))}
function mergeBillTiles(tiles){const result=[];for(const key of tiles){let k=separatePaymentTiles.includes(key)?'bills':key;if(result.includes(k))k=['outgoings','remaining','unpaid','income','rent','bills'].find(x=>!result.includes(x));if(k)result.push(k)}return result}
let financeTiles=[...defaultFinanceTiles],financeFilter='all',financeMonth=day.slice(0,7),financeMode='month',financeStatus='All',financeCategory='All categories',financePaymentType='All types',financeSearch='';
const financeInsightLabels={flow:'Monthly cash flow',categories:'Spending by category',due:'Unpaid bills'};
let financeInsights=['flow','categories','due'];
const regularTypes=['Bill','Direct debit','Standing order','Subscription'];
const moneySum=fn=>money.filter(fn).reduce((total,x)=>total+Number(x.amount||0),0);
const currencySum=xs=>xs.reduce((n,x)=>n+Math.round(Number(x.amount||0)*100),0)/100;
function isRent(x){return x.type!=='Income'&&(/^(rent)$/i.test(x.cat)||/^(rent)$/i.test(x.name.trim()))}
function isBill(x){return x.type!=='Income'&&(regularTypes.includes(x.type)||x.repeat!=='Never'&&x.repeat!=null||/^(bills|utilities|insurance)$/i.test(x.cat)||isRent(x))}
function recurring(x){return ['Weekly','Monthly','Yearly'].includes(x.repeat)}
function monthShift(m,delta){const [y,n]=m.split('-').map(Number);return new Date(Date.UTC(y,n-1+delta,1,12)).toISOString().slice(0,7)}
function monthRange(m=financeMonth){return {start:m+'-01',end:shiftDay(monthShift(m,1)+'-01',-1)}}
function monthLabel(m){return new Date(m+'-01T12:00:00').toLocaleDateString('en-GB',{month:'long',year:'numeric'})}
function scheduleDates(x,start,end){
 if(!importDate(x.date)||start>end)return [];
 if(x.repeat==='Monthly'){
  const first=x.date.slice(0,7),last=end.slice(0,7),from=start.slice(0,7)>first?start.slice(0,7):first,dates=[];
  for(let m=from;m<=last;m=monthShift(m,1)){
   if(x.end&&m>x.end.slice(0,7))break;
   const paidDates=[...new Set([...Object.keys(x.payments||{}),x.date])].filter(at=>at.slice(0,7)===m&&importDate(at)&&paymentRecord(x,at));
   const candidates=paidDates.length?paidDates:[monthPayDate(m,monthlyDay(x))];
   for(const at of candidates)if(at>=start&&at<=end&&(!x.end||at<=x.end))dates.push(at);
  }
  return dates.sort()
 }
 if(x.date>end||x.end&&x.end<start)return [];
 if(!recurring(x))return x.date>=start&&x.date<=end?[x.date]:[];
 let dates=[];const anchor=x.date,limit=x.end&&x.end<end?x.end:end;
 if(x.repeat==='Weekly'){
  const diff=Math.round((Date.parse(start+'T12:00:00Z')-Date.parse(anchor+'T12:00:00Z'))/86400000);
  let at=shiftDay(anchor,Math.max(0,Math.ceil(diff/7))*7);
  while(at<=limit&&dates.length<60){dates.push(at);at=shiftDay(at,7)}
 }else{
  const [ay,am,ad]=anchor.split('-').map(Number),[sy,sm]=start.split('-').map(Number);
  let diff=(sy-ay)*12+sm-am,step=x.repeat==='Yearly'?12:1,offset=Math.max(0,Math.ceil(diff/step)*step);
  for(let i=0;i<60;i++,offset+=step){
   const d=new Date(Date.UTC(ay,am-1+offset,1,12)),y=d.getUTCFullYear(),m=d.getUTCMonth();
   const last=new Date(Date.UTC(y,m+1,0,12)).getUTCDate(),at=new Date(Date.UTC(y,m,Math.min(ad,last),12)).toISOString().slice(0,10);
   if(at>limit)break;if(at>=start&&at>=anchor)dates.push(at);
  }
 }
 return dates
}
function paymentRecord(x,date){const p=x.payments?.[date];if(p&&p.paid&&Number.isFinite(p.amount))return p;if(date===x.date&&x.paid&&!p)return {paid:true,amount:x.amount};return null}
function autoPaymentEligible(x){return recurring(x)||isBill(x)||x.type==='Income'}
function effectivePayment(x,date,today=localDay()){
 const receipt=paymentRecord(x,date),p=x.payments?.[date];
 const missed=p?.manualUnpaid===true||p?.paid===false&&date!==x.date&&p?.manualUnpaid!==false;
 const assumed=!receipt&&!missed&&autoPaymentEligible(x)&&date<=today;
 return {paid:!!receipt||assumed,confirmed:!!receipt,assumed,manualUnpaid:missed,amount:receipt?receipt.amount:x.amount}
}
function financeOccurrences(start,end){
 return money.flatMap(x=>scheduleDates(x,start,end).map(date=>({...x,sourceId:x.id,date,...effectivePayment(x,date)}))).sort((a,b)=>a.date.localeCompare(b.date)||a.sourceId-b.sourceId)
}
function paymentStatusForm(id,date){
 const x=money.find(m=>m.id===id);if(!x||!scheduleDates(x,date,date).includes(date))return;
 const p=effectivePayment(x,date),current=p.confirmed?'Confirmed paid / received':p.manualUnpaid?'Not paid / received':'Automatic by date';
 return form('Payment status · '+x.name,'finance-payment',field('Status',select('status',['Automatic by date','Confirmed paid / received','Not paid / received'],current),'full')+'<p class="sub full">'+dateLabel(date)+' · '+gbp(p.amount)+'. Automatic status is an assumption based on the date, not a bank confirmation. Choose not paid if a payment has been missed.</p>',id+':'+date,'finance-add-form')
}
function updatePaymentStatus(id,date,status){
 const x=money.find(m=>m.id===id);if(!x||!scheduleDates(x,date,date).includes(date))return false;
 if(!['Automatic by date','Confirmed paid / received','Not paid / received'].includes(status))return false;
 const p=paymentRecord(x,date);x.payments??={};
 if(date===x.date)x.paid=status==='Confirmed paid / received';
 if(status==='Automatic by date')delete x.payments[date];
 else if(status==='Confirmed paid / received')x.payments[date]={paid:true,amount:p?.amount??x.amount};
 else x.payments[date]={paid:false,manualUnpaid:true};
 return true
}
function periodEntries(m=financeMonth){const {start,end}=monthRange(m);return financeOccurrences(start,end)}
function financeMetrics(list=periodEntries()){
 const inbound=list.filter(x=>x.type==='Income'),out=list.filter(x=>x.type!=='Income'),bills=out.filter(isBill),paidIn=currencySum(inbound.filter(x=>x.paid)),paidOut=currencySum(out.filter(x=>x.paid)),income=currencySum(inbound),outgoings=currencySum(out);
 return {income,outgoings,bills:currencySum(bills),paidIn,paidOut,net:income-outgoings,estimated:paidIn-paidOut,actual:currencySum(inbound.filter(x=>x.confirmed))-currencySum(out.filter(x=>x.confirmed)),unpaid:bills.filter(x=>!x.paid),inbound,out}
}
function financeCatalog(list=periodEntries()){
 const f=financeMetrics(list),sum=fn=>currencySum(list.filter(fn));
 return [
 ['income','Income',f.income,'Expected this month'],['bills','Bills',f.bills,'Including rent and direct debits'],['rent','Rent',sum(isRent),'Due this month'],['debits','Direct debits',sum(x=>x.type==='Direct debit'),'Due this month'],
 ['regular','Recurring commitments',sum(x=>x.type!=='Income'&&recurring(x)),'Scheduled this month'],['spending','Other spending',sum(x=>x.type==='Expense'&&!isBill(x)),'Non-bill expenses'],['remaining','Expected leftover',f.net,'Income less all outgoings'],
 ['subscriptions','Subscriptions',sum(x=>x.type==='Subscription'),'Due this month'],['orders','Standing orders',sum(x=>x.type==='Standing order'),'Due this month'],['unpaid','Unpaid bills',currencySum(f.unpaid),'Not yet marked paid'],['paid','Paid outgoings',f.paidOut,'Confirmed or assumed'],['cashflow','Estimated cash flow',f.estimated,'By payment date · not bank balance'],
 ['outgoings','Total outgoings',f.outgoings,'All outgoing entries'],['received','Received income',f.paidIn,'Confirmed or assumed'],['overdue','Overdue bills',currencySum(f.unpaid.filter(x=>x.date<day)),'Unpaid past due dates'],
 ...fcats.map(c=>['category:'+c,c+' spending',sum(x=>x.type!=='Income'&&x.cat===c),'This month'])
 ]
}
function financeMatches(key,x){
 if(key==='income')return x.type==='Income';
 if(key==='bills')return isBill(x);
 if(key==='rent')return isRent(x);
 if(key==='regular')return x.type!=='Income'&&recurring(x);
 if(key==='spending')return x.type==='Expense'&&!isBill(x);
 if(key==='debits')return x.type==='Direct debit';
 if(key==='subscriptions')return x.type==='Subscription';
 if(key==='orders')return x.type==='Standing order';
 if(key==='unpaid')return isBill(x)&&!x.paid;
 if(key==='overdue')return isBill(x)&&!x.paid&&x.date<day;
 if(key==='paid')return x.paid&&x.type!=='Income';
 if(key==='received')return x.paid&&x.type==='Income';
 if(key==='outgoings')return x.type!=='Income';
 if(key==='cashflow')return x.paid;
 if(key.startsWith('category:'))return x.type!=='Income'&&x.cat===key.slice(9);
 return true
}
function financeCard(key,index){
 const items=financeTileCatalog(),item=items.find(x=>x[0]===key)||items[index]||items[0];
 return '<div class="panel finance-tile '+(financeMode==='month'&&financeFilter===item[0]?'finance-selected':'')+'"><button type="button" class="finance-tile-open" data-a="finance-open" data-v="'+e(item[0])+'"><div class="sub">'+e(item[1])+'</div><div class="stat '+(item[2]<0?'red':'')+'">'+gbp(item[2])+'</div><div class="sub">'+e(item[3])+'</div><div class="sub action">View entries ›</div></button>'+(financeEdit&&index===financeTiles.indexOf('income')&&item[0]==='income'?'<div class="row section">'+btn('Edit income','finance-edit-income','','mini','pencil')+'</div>':'')+(financeEdit?'<label class="field section">Show metric<select data-a="finance-tile" data-v="'+index+'" aria-label="Change tile '+(index+1)+'">'+items.map(x=>'<option value="'+e(x[0])+'" '+(x[0]===item[0]?'selected':'')+'>'+e(x[1])+'</option>').join('')+'</select></label><div class="row finance-move">'+ib('chevron-left','finance-left',index,'Move tile left')+ib('chevron-right','finance-right',index,'Move tile right')+'</div>':'')+'</div>'
}
function financeRows(list){
 return list.map(x=>[x.name,gbp(signedMoney(x)),dateLabel(x.date)+(x.assumed?' · '+(x.type==='Income'?'Assumed received':'Assumed paid'):x.confirmed?' · '+(x.type==='Income'?'Received':'Paid'):'')])
}
function financeCategoryChart(list){
 const out=list.filter(x=>x.type!=='Income'),total=currencySum(out);
 const cats=[...new Set(out.map(x=>x.cat))].map(c=>[c,currencySum(out.filter(x=>x.cat===c))]).sort((a,b)=>b[1]-a[1]);
 return cats.length?'<div class="finance-category-bars">'+cats.map(([c,n])=>'<div><div class="row spread"><span>'+e(c)+'</span><b>'+gbp(n)+'</b></div>'+bar(n,total)+'</div>').join('')+'</div>':'<p class="sub">No outgoing amounts for this month.</p>'
}
function financeFlow(list){
 const f=financeMetrics(list),max=Math.max(f.income,f.outgoings,1);
 return '<div class="finance-flow"><div><div class="row spread"><span>Expected income</span><b class="green">'+gbp(f.income)+'</b></div>'+bar(f.income,max)+'</div><div><div class="row spread"><span>Expected outgoings</span><b>'+gbp(f.outgoings)+'</b></div>'+bar(f.outgoings,max)+'</div><div class="row spread"><span class="sub">Expected difference</span><b class="'+(f.net<0?'red':'green')+'">'+gbp(f.net)+'</b></div><div class="row spread"><span class="sub">Estimated received minus paid</span><b>'+gbp(f.estimated)+'</b></div></div>'
}
function financeRow(x,schedule=false){
 const src=money.find(m=>m.id===(x.sourceId??x.id)),income=x.type==='Income',name=e(x.name),status=x.assumed?(income?'Received · auto':'Paid · auto'):x.confirmed?(income?'Received ✓':'Paid ✓'):x.manualUnpaid?'Not paid':x.date<=localDay()?'Unpaid':income?'Expected':'Upcoming';
 const detail=e(x.type)+' · '+e(x.cat)+' · '+e(schedule?recurringLabel(x):dateLabel(x.date))+(!schedule&&!x.paid&&x.date<day?' · Overdue':'')+(!schedule&&recurring(x)?' · '+e(x.repeat):'')+(x.note?' · '+e(x.note):'');
 return '<div class="finance-entry"><div class="row finance-entry-main"><div class="grow"><b>'+name+'</b><div class="sub">'+detail+(recurring(x)&&x.end?' · Ends '+dateLabel(x.end):'')+'</div></div><span class="amount '+(income?'green':'')+'">'+gbp(signedMoney(x))+'</span>'+(schedule?'<span class="tag">'+(x.end&&x.end<day?'Ended':recurring(x)?'Repeating':'One-off')+'</span>':btn(status,'finance-payment',(x.sourceId??x.id)+':'+x.date,'mini '+(x.paid?'green':x.date<localDay()?'red':'')))+(financeEdit?ib('pencil','edit-money',src.id,'Edit '+x.name)+ib('trash-2','finance-remove',src.id,'Delete entire entry or schedule','red'):'')+'</div>'+(financeEdit?'<div class="row task-edit-row"><label class="field grow">Category<select data-a="money-cat" data-v="'+src.id+'">'+opts(fcats,src.cat)+'</select></label>'+(recurring(src)?btn('Stop recurring','finance-stop',src.id,'mini'):'')+'</div>':'')+'</div>'
}
function financeIncomePanel(){
 const incomes=money.filter(x=>x.type==='Income').sort((a,b)=>b.date.localeCompare(a.date));
 return '<p class="sub section">Manage wages and other income. Monthly income repeats on your chosen payday.</p>'+(incomes.map(x=>financeRow(x,true)).join('')||'<p class="sub">No income added yet.</p>')
}
function signedMoney(x){return x.type==='Income'?x.amount:-x.amount}
function importKey(x){return x.date+'|'+x.name.trim().toLowerCase()+'|'+Math.round(signedMoney(x)*100)}
function csvRows(text){
 const rows=[];let row=[],field='',quoted=false,closed=false;
 const addField=()=>{row.push(field.trim());field='';closed=false};
 const addRow=()=>{addField();if(row.some(v=>v!==''))rows.push(row);row=[]};
 text=text.replace(/^\uFEFF/,'');
 for(let i=0;i<text.length;i++){const c=text[i];if(quoted){if(c==='"'){if(text[i+1]==='"'){field+='"';i++}else{quoted=false;closed=true}}else field+=c}
 else if(c===',' ){addField()}else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;addRow()}else if(c==='"'&&!field&&!closed){quoted=true}else if(closed&&!/\s/.test(c))throw Error('Unexpected character after quoted field.');else if(!closed)field+=c}
 if(quoted)throw Error('Unclosed CSV quotation.');if(row.length||field||closed)addRow();return rows
}
function importDate(value){let m=value.match(/^(\d{4})-(\d{2})-(\d{2})$/);let iso=m?value:'';if(!iso){m=value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);if(m)iso=m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0')}if(!iso)return '';const d=new Date(iso+'T12:00:00Z');return !Number.isNaN(+d)&&d.toISOString().slice(0,10)===iso?iso:''}
function guessCategory(name,amount){if(amount>0&&fcats.includes('Income'))return 'Income';if(/grocer|supermarket|tesco|aldi|lidl|food shop/i.test(name)&&fcats.includes('Groceries'))return 'Groceries';if(/insurance/i.test(name)&&fcats.includes('Insurance'))return 'Insurance';if(/electric|water bill|internet|broadband|mobile/i.test(name)&&fcats.includes('Utilities'))return 'Utilities';return fcats.includes('Other')?'Other':fcats[0]}
function parseStatement(text){
 const rows=csvRows(text);if(rows.length<2)throw Error('CSV must contain a header and transactions.');if(rows.length>251)throw Error('Preview supports up to 250 transactions per file.');
 const h=rows.shift().map(v=>v.toLowerCase());const di=h.indexOf('date'),ni=h.indexOf('description'),ai=h.indexOf('amount'),ci=h.indexOf('category');if([di,ni,ai].includes(-1))throw Error('Required CSV columns: Date, Description, Amount.');
 const known=new Set(money.map(importKey));return rows.map((r,i)=>{const date=importDate(r[di]||''),name=r[ni]||'',raw=(r[ai]||'').replace(/[£,]/g,'').trim(),signed=Number(raw);if(!date||!name||!raw||!/^[-+]?\d+(?:\.\d{1,2})?$/.test(raw)||!Number.isFinite(signed)||signed===0)throw Error('Invalid date, description or amount on row '+(i+2)+'.');
 const x={name,date,type:signed>0?'Income':'Expense',amount:Math.abs(signed),cat:fcats.includes(r[ci])?r[ci]:guessCategory(name,signed),repeat:'Never',paid:true};const key=importKey(x),duplicate=known.has(key)||financeOccurrences(date,date).some(y=>importKey(y)===key);known.add(key);return {...x,duplicate,selected:!duplicate}
 });
}
function loadStatement(text,source){importRows=[];importError='';importSource=source;try{importRows=parseStatement(text)}catch(err){importError=err.message}render()}
const demoStatement='Date,Description,Amount\n2026-12-26,Example supermarket,-36.40\n2026-12-27,Example broadband,-29.99\n2026-12-28,Example refund,12.50\n2026-12-28,Groceries,-85.00';
function renderImport(){
 if(!financeImport)return '';
 const selected=importRows.filter(x=>x.selected);
 return '<div class="panel section"><div class="row spread"><h2>Import bank statement</h2>'+ib('x','finance-import','','Close import')+'</div><div class="sub section">CSV only · Date, Description, Amount (negative = outgoing). Matching scheduled entries are flagged as possible duplicates; confirm them from the monthly list. Use fictional or non-sensitive data in this beta.</div><div class="row section"><label class="field grow">Select a sample CSV<input type="file" accept=".csv,text/csv" data-a="finance-file" aria-label="Select a sample CSV"></label>'+btn('Try example statement','finance-demo','','mini','file-spreadsheet')+'</div>'+(importError?'<div class="red section" role="alert">'+e(importError)+'</div>':'')+(importRows.length?'<div class="row spread section"><b>'+e(importSource)+'</b><span class="sub">'+selected.length+' selected of '+importRows.length+'</span></div><div class="stack section">'+importRows.map((x,i)=>'<div class="item"><div class="row">'+check('import-check',i,x.selected,'Import '+x.name)+'<div class="grow"><b>'+e(x.name)+'</b><div class="sub">'+dateLabel(x.date)+(x.duplicate?' · Possible duplicate':'')+'</div></div><b class="'+(x.type==='Income'?'green':'')+'">'+gbp(signedMoney(x))+'</b></div><div class="row section"><label class="field grow">Category<select data-a="import-category" data-v="'+i+'" aria-label="Category for '+e(x.name)+'">'+opts(fcats,x.cat)+'</select></label></div></div>').join('')+'</div><div class="row section"><button type="button" class="primary" data-a="finance-confirm" '+(!selected.length?'disabled':'')+'>Import '+selected.length+' transactions</button>'+btn('Cancel','finance-import')+'</div>':'')+'</div>'
}
const financePrefKeys=['financeType','financeCategory','financeRepeat'];
function financePayload(){return {money,fcats,financeTiles,financeInsights,prefs:Object.fromEntries(financePrefKeys.map(k=>[k,prefs[k]]))}}
function financePublicPrefs(){return {...prefs,...Object.fromEntries(financePrefKeys.map(k=>[k,defaultPrefs[k]]))}}
function financeDirty(){return !!financeKey&&(financeError||JSON.stringify(financePayload())!==financeLast)}
function financeDataValid(x){return x&&Array.isArray(x.money)&&x.money.every(r=>r&&typeof r==='object'&&!Array.isArray(r))&&Array.isArray(x.fcats)&&x.fcats.every(c=>typeof c==='string')&&Array.isArray(x.financeTiles)&&x.financeTiles.every(c=>typeof c==='string')&&Array.isArray(x.financeInsights)&&x.financeInsights.every(c=>typeof c==='string')&&x.prefs&&financePrefKeys.every(k=>typeof x.prefs[k]==='string')}
function loadFinancePayload(x){if(!financeDataValid(x))throw Error('Invalid finance data');money=x.money;fcats.splice(0,fcats.length,...x.fcats);financeTiles=x.financeTiles;financeInsights=x.financeInsights;for(const k of financePrefKeys)prefs[k]=x.prefs[k]}
const financeAAD=()=>new TextEncoder().encode('SKYNET Life finance v1');
async function encryptFinance(key,salt,serial){
 const bytes=new TextEncoder().encode(serial),iv=crypto.getRandomValues(new Uint8Array(12));
 if(bytes.length>800000)throw Error('Finance data too large');
 const raw=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:financeAAD()},key,bytes);
 return {version:1,salt:vaultB64(salt),iv:vaultB64(iv),data:vaultB64(new Uint8Array(raw))};
}
async function decryptFinance(key,cipher){
 if(cipher.version!==1)throw Error('Unsupported finance format');
 const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:vaultBytes(cipher.iv),additionalData:financeAAD()},key,vaultBytes(cipher.data));
 const data=JSON.parse(new TextDecoder().decode(raw));if(!financeDataValid(data))throw Error('Invalid finance data');return data;
}
function resetFinance(){
 financeGeneration++;financeKey=null;financeSalt=null;financeLast='';financePrivate=true;financeError=false;
 if(financeCipher){money=[];fcats.splice(0);financeTiles=[];financeInsights=[];for(const k of financePrefKeys)prefs[k]=defaultPrefs[k]}
 financeEdit=false;financeImport=false;importRows=[];importError='';importSource='';importRun++;financeResetFilters();financeMode='month';searchQuery='';
}
async function stageFinance(){
 if(!financeKey)return true;
 if(financePending){await financePending;return financeError?false:stageFinance()}
 if(!financeDirty())return true;
 const serial=JSON.stringify(financePayload()),key=financeKey,salt=financeSalt;
 const work=(async()=>{try{financeCipher=await encryptFinance(key,salt,serial);financeLast=serial;financeError=false;return true}catch{financeError=true;msg('Finance encryption failed. Keep this page open and retry saving.');return false}})();
 financePending=work;
 const ok=await work;if(financePending===work)financePending=null;
 return ok&&(financeDirty()?stageFinance():true);
}
function financePINField(label,name,setup=false){return field(label,input(name,'','password','required inputmode="numeric" pattern="[0-9]{12,64}" minlength="12" maxlength="64" autocomplete="'+(setup?'new-password':'off')+'"'),'full')}
function financeAccessForm(){
 if(!ready||financeBusy||conflict||!financePrivate)return;if(financeKey)return lockFinance();
 if(!vaultCryptoAvailable())return msg('Finance encryption requires trusted HTTPS.');
 form(financeCipher?'Unlock Finances':'Set finance PIN','finance-access',financePINField(financeCipher?'Finance PIN':'New finance PIN (12–64 digits)','pin',!financeCipher)+(!financeCipher?financePINField('Confirm finance PIN','confirm',true)+'<p class="sub full">Choose a random PIN different from your login and vault. Your existing financial records will be encrypted. There is no PIN recovery. Keep it safe.</p>':''));
}
async function unlockFinance(d){
 if(!ready||financeBusy||financeKey||!financePrivate||conflict||leaving||tab!=='Finances'||!vaultCryptoAvailable())return false;
 if(Date.now()<financeRetryAt){msg('Too many attempts. Wait a minute before trying again.');return false}
 if(!/^[0-9]{12,64}$/.test(d.pin||'')||!financeCipher&&d.pin!==d.confirm){msg('Enter matching 12–64 digit PINs when setting up.');return false}
 financeBusy=true;closeForm();msg('Checking encrypted finance storage…');
 const generation=financeGeneration;
 let attempted=false;
 try{
  // Save any legacy edits before migrating, and use the same revision check as normal saves.
  if(!await flushSave())throw Error('Save not confirmed');
  const existing=financeCipher,salt=existing?vaultBytes(existing.salt):crypto.getRandomValues(new Uint8Array(16)),key=await deriveVaultKey(d.pin,salt);
  const data=existing?await decryptFinance(key,existing):JSON.parse(JSON.stringify(financePayload()));
  if(generation!==financeGeneration||leaving||tab!=='Finances')return false;
  const serial=JSON.stringify(data);
  const cipher=existing||await encryptFinance(key,salt,serial);
  if(!existing&&JSON.stringify(await decryptFinance(key,cipher))!==serial)throw Error('Encryption verification failed');
  if(generation!==financeGeneration||leaving)return false;
  if(!existing){
   financeCipher=cipher;financeLast=serial;financeKey=key;financeSalt=salt;attempted=true;
   if(!await flushSave())throw Error('Migration save not confirmed');
  }
  if(generation!==financeGeneration||leaving)return false;
  loadFinancePayload(data);financeCipher=cipher;financeKey=key;financeSalt=salt;financeLast=JSON.stringify(financePayload());financePrivate=false;financeError=false;financeFailures=0;financeRetryAt=0;financeLastActivity=Date.now();
  if(document.hidden){resetFinance();render();return false}
  render();msg(existing?'Finances unlocked.':'Finances encrypted and saved to SKYNET.');return true;
 }catch{
  if(attempted){conflict=true;resetFinance();render();msg('Finance setup could not be confirmed. Keep your PIN and reopen SKYNET before retrying.')}
  else{financeFailures++;if(financeFailures>=5){financeRetryAt=Date.now()+60000;financeFailures=0}msg('Unable to unlock. Check your PIN, HTTPS and connection.')}
  return false;
 }finally{financeBusy=false;queueSave()}
}
async function lockFinance(){
 if(financeBusy)return false;
 if(!financeKey){closeForm();return true}
 financeBusy=true;
 try{
  // Mask immediately. Keep the encrypted pending state in memory if offline.
  financePrivate=true;closeForm();render();
  if(!await stageFinance()){financePrivate=false;render();msg('Finance encryption failed. Reduce oversized entries or retry before closing.');return false}
  resetFinance();render();
  const ok=await flushSave();
  msg(ok?'Finances locked.':'Finances locked locally. Changes are not confirmed saved; keep this workspace open.');
  return true;
 }finally{financeBusy=false;queueSave()}
}
function financeChangeForm(){
 if(financePrivate||financeBusy||!financeCipher)return;
 form('Change finance PIN','finance-change',financePINField('Current finance PIN','current')+financePINField('New finance PIN (12–64 digits)','pin',true)+financePINField('Confirm new PIN','confirm',true)+'<p class="sub full">Older backups still require their original PIN. Keep both until you have verified your new backup.</p>');
}
async function changeFinancePIN(d){
 if(financePrivate||financeBusy||!financeKey||conflict||leaving||tab!=='Finances')return false;
 if(!/^[0-9]{12,64}$/.test(d.pin||'')||d.pin!==d.confirm||d.current===d.pin)return !!msg('Enter matching new PINs, different from the current PIN.');
 financeBusy=true;closeForm();let attempted=false;
 try{
  if(!await flushSave())throw Error('Save failed');
  await decryptFinance(await deriveVaultKey(d.current,vaultBytes(financeCipher.salt)),financeCipher);
  const serial=JSON.stringify(financePayload()),salt=crypto.getRandomValues(new Uint8Array(16)),key=await deriveVaultKey(d.pin,salt),cipher=await encryptFinance(key,salt,serial);
  if(JSON.stringify(await decryptFinance(key,cipher))!==serial)throw Error('Verification failed');
  financeCipher=cipher;financeKey=key;financeSalt=salt;financeLast=serial;attempted=true;
  if(!await flushSave())throw Error('Save not confirmed');
  resetFinance();render();msg('Finance PIN changed. Unlock with your new PIN.');return true;
 }catch{
  if(attempted){conflict=true;resetFinance();render();msg('PIN change not confirmed. Keep both PINs and reopen SKYNET to check the saved finance data.')}
  else msg('PIN unchanged. Check your current PIN and connection.');
  return false;
 }finally{financeBusy=false;queueSave()}
}
function financePrivacyButton(){return btn(financePrivate?(financeCipher?'Unlock Finances':'Set finance PIN'):'Lock Finances','finance-privacy','',financePrivate?'primary':'',financePrivate?'unlock':'lock')}
function renderMoney(){
 if(financePrivate)return heading('Finances','Separate PIN · encrypted storage','')+'<div class="panel privacy-panel"><div class="row"><span class="blue">'+icon('shield-check')+'</span><h2>SKYNET Finances</h2><span class="tag">Locked</span></div><p class="sub section">'+(financeCipher?'Unlock with your independent finance PIN.':'Set a finance PIN to encrypt your existing records. Until setup completes, legacy records are not encrypted.')+'</p>'+financePrivacyButton()+'</div>';
 const list=periodEntries(),f=financeMetrics(list),metrics=financeCatalog(list),filter=financeFilter;
 const mode=financeMode,source=mode==='schedule'?money.filter(x=>x.type!=='Income'&&recurring(x)):list,filtered=source.filter(x=>financeMatches(filter,x)&&(financeCategory==='All categories'||x.cat===financeCategory)&&(financePaymentType==='All types'||x.type===financePaymentType)&&(mode==='schedule'||financeStatus==='All'||financeStatus==='Paid / received'&&x.paid||financeStatus==='Unpaid / expected'&&!x.paid||financeStatus==='Overdue'&&!x.paid&&x.date<day)&&(x.name+' '+x.cat+' '+(x.note||'')).toLowerCase().includes(financeSearch.toLowerCase())).sort((a,b)=>mode==='schedule'?a.date.localeCompare(b.date):b.date.localeCompare(a.date));
 const upcoming=f.unpaid.slice().sort((a,b)=>a.date.localeCompare(b.date));
 const header=heading('Finances','Monthly income and bills · scheduled payments are assumed settled on their due date','<div class="row finance-actions">'+financePrivacyButton()+btn('Change PIN','finance-change','','mini','lock')+btn(financeEdit?'Done':'Customise','finance-customise','',financeEdit?'primary':'','sliders-horizontal')+btn('Import statement','finance-import','','','upload')+btn('Add transaction','add-money','','primary','plus')+'</div>').replace('class="head"','class="head finance-head"');
 const tools=(isMobile()?'<p class="sub finance-timing-note">Scheduled payments are assumed settled on their due date.</p>':'')+'<div class="row spread finance-period"><div class="row">'+ib('chevron-left','finance-period','-1','Previous month')+'<input type="month" data-a="finance-month" value="'+e(financeMonth)+'" aria-label="Choose finance month">'+ib('chevron-right','finance-period','1','Next month')+btn('This month','finance-today','','mini')+'</div><div class="row">'+(financeEdit?btn('Edit income','finance-edit-income','','mini','pencil'):'')+btn('Add income','add-money','Income','mini','plus')+btn('Add bill','add-money','Bill','mini','plus')+'</div></div>';
 const insightCards={flow:'<div class="panel"><h3>Monthly cash flow</h3>'+financeFlow(list)+'</div>',categories:'<div class="panel"><h3>Spending by category</h3>'+financeCategoryChart(list)+'</div>',due:'<div class="panel"><div class="row spread"><h3>Unpaid bills</h3><b>'+gbp(currencySum(upcoming))+'</b></div>'+ (upcoming.slice(0,5).map(x=>'<button class="finance-due" data-a="finance-open" data-v="unpaid"><span>'+e(x.name)+'<small class="sub '+(x.date<day?'red':'')+'">'+dateLabel(x.date)+(x.date<day?' · overdue':'')+'</small></span><b>'+gbp(x.amount)+'</b></button>').join('')||'<p class="sub">No upcoming or unpaid bills this month.</p>')+(upcoming.length>5?btn('View all '+upcoming.length,'finance-open','unpaid','mini'):'')+'</div>'};
 const insightControls=financeEdit?'<div class="panel section"><div class="row spread"><h3>Finance insight tiles</h3>'+btn('Reset','finance-insight-reset','','mini','rotate-ccw')+'</div><div class="row section finance-insight-controls">'+Object.entries(financeInsightLabels).map(([id,label])=>'<div class="row"><label class="row">'+check('finance-insight',id,financeInsights.includes(id),'Show '+label)+e(label)+'</label>'+(financeInsights.includes(id)?ib('chevron-left','finance-insight-left',id,'Move '+label+' left')+ib('chevron-right','finance-insight-right',id,'Move '+label+' right'):'')+'</div>').join('')+'</div></div>':'';
 const insights=insightControls+(financeInsights.length?'<div class="finance-insights section" style="--finance-insight-count:'+financeInsights.length+'">'+financeInsights.map(id=>insightCards[id]).join('')+'</div>':'');
 const modeButtons='<div class="row finance-tabs">'+[['month','Transactions'],['schedule','Recurring outgoings'],['income','Income sources']].map(([id,label])=>btn(label,'finance-mode',id,'mini '+(mode===id?'primary':''))).join('')+'</div>';
 const filters='<div class="row finance-filters section"><label class="field">Show<select data-a="finance-filter">'+[['all','All entries'],...metrics.filter(a=>!separatePaymentTiles.includes(a[0])&&(mode!=='schedule'||!['income','received','cashflow','remaining'].includes(a[0]))).map(a=>[a[0],a[1]])].map(([id,label])=>'<option value="'+e(id)+'" '+(filter===id?'selected':'')+'>'+e(label)+'</option>').join('')+'</select></label><label class="field">Category<select data-a="finance-category">'+opts(['All categories',...fcats],financeCategory)+'</select></label><label class="field">Payment type<select data-a="finance-payment-type">'+opts(['All types',...moneyTypes.filter(t=>mode!=='schedule'||t!=='Income')],financePaymentType)+'</select></label>'+(mode==='month'?'<label class="field">Status<select data-a="finance-status">'+opts(['All','Paid / received','Unpaid / expected','Overdue'],financeStatus)+'</select></label>':'')+'<label class="field grow">Search<input data-a="finance-search" value="'+e(financeSearch)+'" placeholder="Name or category"></label>'+btn('Clear filters','finance-clear','','mini','x')+'</div>';
 return header+tools+'<div class="finance-grid">'+financeTiles.map(financeCard).join('')+'</div>'+renderImport()+insights+'<div class="panel section" id="finance-transactions"><div class="row spread"><h2>'+e(mode==='schedule'?'Recurring outgoings':mode==='income'?'Income sources':(filter==='all'?'':(metrics.find(x=>x[0]===filter)?.[1]||'Entries')+' · ')+monthLabel(financeMonth))+'</h2>'+modeButtons+'</div>'+(mode==='income'?financeIncomePanel():filters+'<div class="row spread section"><span class="sub">'+filtered.length+' '+(mode==='schedule'?'schedules':'entries')+'</span>'+(mode==='month'?'<b>'+gbp(filtered.reduce((n,x)=>n+Math.round(signedMoney(x)*100),0)/100)+'</b>':'')+'</div>'+(mode==='schedule'?'<p class="sub">Edit amounts or stop a schedule. Confirmed payments keep their original amounts.</p>':'<p class="sub">Auto-paid means the scheduled date has arrived, not that your bank has confirmed the payment. Click a status to correct it.</p>')+(filtered.map(x=>financeRow(x,mode==='schedule')).join('')||'<p class="sub">No matching entries.</p>'))+financeAddFooter()+'</div>'
}
function financeResetFilters(){financeFilter='all';financeCategory='All categories';financePaymentType='All types';financeStatus='All';financeSearch=''}
function setPayment(id,date){
 const x=money.find(m=>m.id===id);if(!x||!scheduleDates(x,date,date).includes(date))return;
 const paid=paymentRecord(x,date);if(date===x.date)x.paid=!paid;
 x.payments??={};x.payments[date]=paid?{paid:false,manualUnpaid:true}:{paid:true,amount:x.amount};
}

function vaultCryptoAvailable(){return typeof crypto!=='undefined'&&!!crypto.subtle}
function vaultB64(bytes){let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s)}
function vaultBytes(s){return Uint8Array.from(atob(s),c=>c.charCodeAt(0))}
async function deriveVaultKey(pass,salt){
 const material=await crypto.subtle.importKey('raw',new TextEncoder().encode(pass),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
async function encryptVault(key,salt,entries){
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const bytes=new TextEncoder().encode(JSON.stringify(entries));
 if(bytes.length>800000)throw Error('Vault too large');
 const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,bytes);
 return {version:1,salt:vaultB64(salt),iv:vaultB64(iv),data:vaultB64(new Uint8Array(encrypted))};
}
async function decryptVault(key,cipher){
 if(cipher.version!==1)throw Error('Unsupported vault format');
 const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:vaultBytes(cipher.iv)},key,vaultBytes(cipher.data));
 const entries=JSON.parse(new TextDecoder().decode(raw));if(!Array.isArray(entries)||entries.some(x=>!x||typeof x.secret!=='string'||typeof x.name!=='string'))throw Error('Invalid vault data');return entries;
}
function resetVault(){vault=false;vaultKey=null;vaultSalt=null;vaultItems=[];vaultLast='';vaultEdit=false;vaultManage=false;vaultFilters.clear();shown.clear();vaultImport=false;vaultPreview=[];vaultImportError='';vaultImportRun++}
function stageVault(){
 if(!vault||!vaultKey)return;
 const serial=JSON.stringify(vaultItems);
 if(serial===vaultLast&&!vaultError)return;
 vaultLast=serial;const key=vaultKey,salt=vaultSalt,previous=vaultPending;
 // Queue encryption in order; snapshots contain only ciphertext.
 const work=(async()=>{if(previous)await previous;try{vaultCipher=await encryptVault(key,salt,JSON.parse(serial));vaultError=false}catch(err){vaultError=true;msg('Vault encryption failed. Do not close this page. Remove oversized entries and retry.')}})();
 vaultPending=work;work.then(()=>{if(vaultPending===work){vaultPending=null;if(!vaultError)queueSave()}});
}
function vaultUnlockForm(){
 if(vaultRotationUncertain){msg('Reopen the workspace to check which vault PIN was saved.');return}
 if(!vaultCryptoAvailable()){msg('Encrypted vault requires a trusted HTTPS connection.');return}
 form(vaultCipher?'Unlock vault':'Set vault passphrase','vault-access',field('Passphrase',input('pass','','password','required autocomplete="off" '+(vaultCipher?'':'minlength="12"')),'full')+(!vaultCipher?field('Confirm passphrase',input('confirm','','password','required autocomplete="off" minlength="12"'),'full')+'<p class="sub full">Use a unique long passphrase, at least 12 characters. Keep it somewhere safe: there is no recovery if forgotten. Existing sample logins will be encrypted.</p>':''));
}
async function unlockVault(d){
 if(vaultBusy||vaultRotating||vaultRotationUncertain||vault||tab!=='Password Vault'||!vaultCryptoAvailable())return;
 const existing=vaultCipher;if(!existing&&(d.pass?.length<12||!d.pass||d.pass!==d.confirm)){msg('Passphrases must match and be at least 12 characters.');return}
 vaultBusy=true;msg('Unlocking encrypted vault…');
 try{
 const salt=existing?vaultBytes(existing.salt):crypto.getRandomValues(new Uint8Array(16));
 const key=await deriveVaultKey(d.pass,salt);
 const entries=existing?await decryptVault(key,existing):vaultLegacy.map(x=>({...x}));
 const cipher=existing||await encryptVault(key,salt,entries);
 if(tab!=='Password Vault'||leaving)return;
 for(const item of entries){if(typeof item.category!=='string'||!item.category.trim())item.category=vcats[0]||'Other';if(!vcats.includes(item.category))vcats.push(item.category)}vaultCipher=cipher;vaultLegacy=[];vaultItems=entries;vaultKey=key;vaultSalt=salt;vaultLast=JSON.stringify(entries);vault=true;vaultError=false;if(vaultImportRequested){vaultImport=true;vaultImportRequested=false}if(vaultCategoriesRequested){vaultEdit=true;vaultManage=true;vaultCategoriesRequested=false}closeForm();render();msg('Vault unlocked. Check save status before closing.');
 }catch(err){msg('Unable to unlock. Check your passphrase or HTTPS connection.')}
 finally{vaultBusy=false;queueSave()}
}
async function companionPair(){
 if(!ready||conflict||!confirm('Create a private Companion device token?'))return;
 if(!await flushSave()){msg('Save your workspace before pairing.');return}
 try{const r=await fetch('/api/chrome-companion/pair',{method:'POST',headers:{'Content-Type':'application/json','X-Skynet':'1'},body:JSON.stringify({})});if(!r.ok)throw Error('Pairing failed');const x=await r.json();if(tab!=='Settings'||document.hidden)return;closeForm();$('sky-form').innerHTML='<div class="formbox"><div class="row spread"><h2>Pair Chrome Companion</h2>'+ib('x','cancel','','Close')+'</div><p class="sub">Paste this private token into Companion. Do not share it.</p><label class="field">Connection token<input readonly autocomplete="off" spellcheck="false" value="'+e(x.token)+'"></label><div class="row section">'+btn('Copy token','chrome-vault-copy','','primary','copy')+btn('Close','cancel','','mini')+'</div></div>';redrawIcons()}catch{msg('Pairing failed. Check connection.')}
}
async function companionRevoke(){
 if(!confirm('Revoke all Companion device tokens? Existing encrypted offline copies remain.'))return;
 try{const r=await fetch('/api/chrome-companion/revoke',{method:'POST',headers:{'Content-Type':'application/json','X-Skynet':'1'},body:'{}'});if(!r.ok)throw Error('Unavailable');closeForm();msg('Companion devices revoked.')}catch{msg('Revocation could not be confirmed.')}
}
function companionNoteLink(body){try{const first=String(body||'').split(/\r?\n/)[0].trim();const u=new URL(first);if(!['https:','http:'].includes(u.protocol)||u.username||u.password||first.length>2000)return '';return '<a class="btn mini" href="'+e(u.href)+'" target="_blank" rel="noopener noreferrer">Open saved link ↗</a>'}catch{return ''}}
let chromeVaultPairBusy=false;
async function chromeVaultPair(pass){
 const here=()=>tab==='Settings'&&selectedSetting==='companion'&&!leaving&&!document.hidden;
 if(!here()||!vaultCipher||vaultBusy||chromeVaultPairBusy||vaultRotating||vaultError||!ready||conflict)return;
 const cipher=vaultCipher;chromeVaultPairBusy=true;closeForm();
 try{
   const key=await deriveVaultKey(pass,vaultBytes(cipher.salt));
   await decryptVault(key,cipher);
   if(!here()||cipher!==vaultCipher||conflict)return;
   if(!confirm('Create a revocable Chrome vault connection token? Only encrypted vault access is granted.'))return;
   if(!await flushSave()||!here()||cipher!==vaultCipher||conflict){msg('Save your workspace before pairing.');return}
   const response=await fetch('/api/chrome-vault/pair',{method:'POST',headers:{'Content-Type':'application/json','X-Skynet':'1'},body:'{}'});
   if(!response.ok)throw Error('Pairing failed');
   const result=await response.json();
   if(!here())return;
   closeForm();
   $('sky-form').innerHTML='<div class="formbox"><div class="row spread"><h2>Pair SKYNET Vault for Chrome</h2>'+ib('x','cancel','','Close')+'</div><p class="sub">Paste this private token into the Chrome extension. It expires in 90 days. Do not share it.</p><label class="field">Connection token<input type="text" readonly autocomplete="off" spellcheck="false" value="'+e(result.token)+'"></label><div class="row section">'+btn('Copy token','chrome-vault-copy','','primary','copy')+btn('Close','cancel','','mini')+'</div></div>';
   redrawIcons();
 }catch(err){if(here())msg('Unable to pair. Check your vault PIN or connection.')}
 finally{chromeVaultPairBusy=false}
}
async function chromeVaultRevoke(){
 if(!confirm('Revoke all Chrome vault connections? Local encrypted copies remain on those devices.'))return;
 try{
 const response=await fetch('/api/chrome-vault/revoke',{method:'POST',headers:{'Content-Type':'application/json','X-Skynet':'1'},body:'{}'});
 if(!response.ok)throw Error('Revoke failed');closeForm();msg('All Chrome vault tokens revoked.');
 }catch(err){msg('Could not confirm revocation. Try again.')}
}
function vaultChangeForm(){
 if(!vault||vaultBusy||vaultRotating||vaultError||!vaultCipher||tab!=='Password Vault')return;
 form('Change vault password to PIN','vault-change-pin',
 field('Current vault passphrase',input('current','','password','required autocomplete="off"'),'full')+
 field('New PIN (12–64 digits)',input('pin','','password','required inputmode="numeric" pattern="[0-9]{12,64}" minlength="12" maxlength="64" autocomplete="new-password"'),'full')+
 field('Confirm new PIN',input('confirm','','password','required inputmode="numeric" pattern="[0-9]{12,64}" minlength="12" maxlength="64" autocomplete="new-password"'),'full')+
 '<p class="sub full">Use a randomly chosen PIN, not a date or repeated digits. A numeric PIN is easier to guess than a strong passphrase. This changes the vault only, and keeps your saved entries. Older backups still use their original passphrase.</p>');
}
async function changeVaultPIN(d){
 if(!vault||vaultBusy||vaultRotating||vaultError||vaultRotationUncertain||!vaultCipher||tab!=='Password Vault'||!vaultCryptoAvailable()||!ready||conflict||leaving)return false;
 if(!/^[0-9]{12,64}$/.test(d.pin||'')||d.pin!==d.confirm){msg('Enter matching PINs of 12–64 digits.');return false}
 if(!d.current||d.current===d.pin){msg('Enter the current passphrase and a different PIN.');return false}
 vaultRotating=true;closeForm();msg('Checking and re-encrypting your vault…');
 let attempted=false;
 try{
   // Flush all edits first; use the same revision-controlled save as normal editing.
   if(!await flushSave()){msg('Existing changes were not saved. PIN unchanged.');return false}
   vaultBusy=true;
   const previous=vaultCipher;
   const currentKey=await deriveVaultKey(d.current,vaultBytes(previous.salt));
   await decryptVault(currentKey,previous);
   const entries=JSON.parse(JSON.stringify(vaultItems));
   const salt=crypto.getRandomValues(new Uint8Array(16)),key=await deriveVaultKey(d.pin,salt);
   const cipher=await encryptVault(key,salt,entries);
   const verified=await decryptVault(key,cipher);
   if(JSON.stringify(verified)!==JSON.stringify(entries))throw Error('Encryption verification failed');
   vaultCipher=cipher;vaultKey=key;vaultSalt=salt;vaultLast=JSON.stringify(entries);vaultBusy=false;
   attempted=true;
   if(!await flushSave())throw Error('PIN save not confirmed');
   resetVault();closeForm();render();msg('Vault PIN changed and saved to SKYNET. Unlock using your new PIN.');return true;
 }catch(err){
   if(attempted){
     // The request may have reached the server even if the reply was lost.
     // Do not roll back or overwrite a newer revision. Block local writes and
     // require a fresh session to determine which credential is authoritative.
     vaultRotationUncertain=true;conflict=true;resetVault();closeForm();render();
     msg('PIN change not confirmed. Keep both credentials. Lock and reopen SKYNET to check the saved vault.');
   }else{
     msg('Unable to change PIN. Check your current vault passphrase. Existing vault unchanged.');
   }
   return false;
 }finally{vaultBusy=false;vaultRotating=false}
}
function parseVaultCSV(text){
 // Preserve password whitespace, quoted commas, escaped quotes and embedded newlines.
 const rows=[];let row=[],value='',quoted=false,closed=false;
 const push=()=>{row.push(value);value='';closed=false};
 const finish=()=>{push();if(row.some(x=>x!==''))rows.push(row);row=[]};
 text=text.replace(/^\uFEFF/,'');
 for(let i=0;i<text.length;i++){const c=text[i];if(quoted){if(c==='"'){if(text[i+1]==='"'){value+='"';i++}else{quoted=false;closed=true}}else value+=c}
 else if(c===',')push();else if(c==='\r'||c==='\n'){if(c==='\r'&&text[i+1]==='\n')i++;finish()}
 else if(c==='"'&&!value&&!closed)quoted=true;else if(closed)throw Error('Malformed CSV quotation.');else value+=c}
 if(quoted)throw Error('Unclosed CSV quotation.');if(row.length||value||closed)finish();
 if(rows.length<2||rows.length>501)throw Error('CSV must contain 1–500 login rows.');
 const h=rows.shift().map(x=>x.trim().toLowerCase());const name=h.indexOf('name'),url=h.indexOf('url'),user=h.indexOf('username'),password=h.indexOf('password'),cat=h.indexOf('category');
 if(user<0||password<0||(name<0&&url<0))throw Error('Expected Chrome CSV columns: name, url, username, password.');
 const identity=x=>[(x.url||x.name).toLowerCase(),x.user].join('\0'),known=new Set(vaultItems.map(identity));
 const output=[];for(const r of rows){const label=(r[name]||r[url]||'').trim(),website=(r[url]||'').trim(),username=r[user]||'',secret=r[password]||'';if(!label||!secret)continue;
 const x={name:label,url:website,user:username,secret,category:vcats.includes(r[cat])?r[cat]:vcats.includes(prefs.vaultDefault)?prefs.vaultDefault:vcats[0]};
 const key=identity(x),duplicate=known.has(key);known.add(key);output.push({...x,duplicate,selected:!duplicate})}
 if(!output.length)throw Error('No logins with passwords found. Blank passwords are skipped.');return output;
}
function confirmVaultImport(){
 if(!vault||!vaultKey||!vaultImport)return;const selected=vaultPreview.filter(x=>x.selected&&!x.duplicate);
 const newItems=selected.map(({selected,duplicate,...x})=>({...x,id:next++}));
 if(new TextEncoder().encode(JSON.stringify([...vaultItems,...newItems])).length>800000){msg('Vault size limit reached.');return}
 vaultItems.push(...newItems);vaultImport=false;vaultPreview=[];vaultImportRun++;vaultFilters.clear();render();msg('Imported '+newItems.length+' logins. Wait for encrypted save.');
}
function vaultForm(x,kind=x?.kind||'login'){
 if(!vault||!vaultKey)return;const selected=x?x.category:vaultFilters.size===1?[...vaultFilters][0]:vcats.includes(prefs.vaultDefault)?prefs.vaultDefault:vcats[0];
 form((x?'Edit ':'Add ')+(kind==='secret'?'secret':'login'),'vault','<input type="hidden" name="entryKind" value="'+kind+'">'+field('Name',input('name',x?.name||'','text','required maxlength="300"'))+(kind==='secret'?field('Secret / token / recovery key','<textarea name="secret" required maxlength="16000" rows="5" autocomplete="off" spellcheck="false">'+e(x?.secret||'')+'</textarea>','full'):field('URL / address',input('url',x?.url||'','text','maxlength="2000"'))+field('Username',input('user',x?.user||'','text','autocomplete="off" maxlength="500"'))+field('Password',input('secret',x?.secret||'','password','required autocomplete="new-password" maxlength="4000"')))+field('Category',select('cat',vcats,selected),'full'),x?.id||'')
}
function renderVaultImport(){
 if(!vaultImport)return '';
 const n=vaultPreview.filter(x=>x.selected&&!x.duplicate).length;
 return '<div class="panel section"><div class="row spread"><h2>Import passwords from CSV</h2>'+ib('x','vault-import','','Close import')+'</div><p class="sub">Choose a Chrome export. Passwords are never shown in this preview. Duplicate accounts and blank passwords are skipped. The CSV itself is unencrypted — keep it private.</p><label class="field section">Choose CSV<input type="file" accept=".csv,text/csv" data-a="vault-file"></label>'+(vaultImportError?'<p class="red">'+e(vaultImportError)+'</p>':'')+(vaultPreview.length?'<div class="vault-import-list section">'+vaultPreview.map((x,i)=>'<div class="line row">'+(x.duplicate?'<span class="tag">Duplicate</span>':check('vault-import-check',i,x.selected,'Import '+x.name))+'<div class="grow"><b>'+e(x.name)+'</b><div class="sub">'+e(x.user)+' · '+e(x.category)+'</div></div></div>').join('')+'</div>'+btn('Import '+n+' logins','vault-import-confirm','','primary','upload'):'')+'</div>'
}
function renderVault(){
 const header=heading('Password Vault','Separate passphrase · encrypted storage',vault?'<div class="row finance-actions">'+btn(vaultEdit?'Done':'Customise','vault-customise','',vaultEdit?'primary':'','sliders-horizontal')+btn('Import CSV','vault-import','','','upload')+btn('Add login','add-vault','','primary','plus')+btn('Add secret','add-vault-secret','','mini','plus')+btn('Lock','vault-toggle','','','lock')+'</div>':'').replace('class="head"','class="head finance-head"');
 if(vaultRotationUncertain)return header+'<div class="panel"><h2>Reopen workspace</h2><p class="sub">PIN change could not be confirmed. Keep your old passphrase and new PIN until you reconnect. Lock and log in again.</p>'+btn('Lock workspace','mobile-lock','','primary','lock')+'</div>';
 if(!vault)return header+'<div class="panel"><div class="row"><span class="blue">'+icon('shield-check')+'</span><h2>SKYNET Vault</h2><span class="tag">Locked</span></div><p class="sub section">'+(vaultCipher?'Unlock with your independent vault passphrase.':'Set up encrypted storage before importing passwords.')+' This private beta has not undergone a security audit.</p><div class="section">'+(vaultCryptoAvailable()?btn(vaultCipher?'Unlock vault':'Set up vault',vaultCipher?'vault-unlock':'vault-setup','','primary','unlock'):'<p class="red">Trusted HTTPS is required for encryption.</p>')+'</div></div>';
 const visible=vaultItems.filter(x=>!vaultFilters.size||vaultFilters.has(x.category));
 const filters='<div class="panel phone-vault-filters"><div class="row spread"><div class="row"><span class="green">'+icon('shield-check')+'</span><b>Vault unlocked</b></div><span class="sub">'+visible.length+' of '+vaultItems.length+' entries</span></div><div class="row section">'+habitChips(vcats,vaultFilters,'vault-filter','All categories')+'</div>'+'<div class="row section">'+btn('Change vault PIN','vault-change-pin','','mini','lock')+'</div>'+(vaultEdit?'<div class="row section">'+btn(vaultManage?'Hide categories':'Manage categories','vault-manage','','mini','folder')+'</div>':'')+'</div>';
 const manage=vaultEdit&&vaultManage?'<div class="panel section">'+categoryPanel('vault')+'<h3 class="section">Default category for new and imported logins</h3>'+settingForm('vaultprefs',field('Category',select('category',vcats,vcats.includes(prefs.vaultDefault)?prefs.vaultDefault:vcats[0])))+'</div>':'';
 const list=visible.map(x=>'<div class="line"><div class="row spread"><div class="grow"><b>'+e(x.name)+'</b> '+(x.kind==='secret'?'<span class="tag">Secret</span>':'')+'<div class="sub">'+e(x.user)+'</div><div class="sub vault-url">'+e(x.url||'')+'</div></div><span class="tag">'+e(x.category)+'</span></div><div class="row"><span class="grow" style="overflow-wrap:anywhere">'+(shown.has(x.id)?e(x.secret):'••••••••••••')+'</span>'+btn(shown.has(x.id)?'Hide':'Reveal','vault-show',x.id,'mini',shown.has(x.id)?'eye-off':'eye')+'</div>'+(vaultEdit?'<div class="row task-edit-row"><label class="field grow">Category<select data-a="vault-cat" data-v="'+x.id+'" aria-label="Category for '+e(x.name)+'">'+opts(vcats,x.category)+'</select></label>'+orderTools('vault',x.id)+ib('pencil','edit-vault',x.id,'Edit login')+ib('trash-2','del-vault',x.id,'Delete login')+'</div>':'')+'</div>').join('');
 return header+filters+manage+renderVaultImport()+'<div class="panel section"><h2>Logins &amp; secrets</h2><div class="section">'+(list||'<div class="sub">No entries match these categories.</div>')+'</div></div>'
}

const quickCalOpen=new Set();
function quickCalendarPanel(){
 const groups=[{name:'Birthdays',birthday:true},...ecats.filter(cat=>cat!=='Birthdays').map(cat=>({name:cat,cat}))];
 return '<div class="section"><div class="row spread"><h3>Quick add calendar entries</h3>'+btn('Open calendar','nav','Calendar','mini')+'</div><p class="sub">Add dates directly to your calendar. Birthdays repeat every year. Other entries can be one-off or yearly.</p><div class="stack section">'+groups.map(g=>{const list=events.filter(x=>g.birthday?x.type==='Birthday':x.type!=='Birthday'&&x.cat===g.cat).sort((a,b)=>a.date.localeCompare(b.date)||a.name.localeCompare(b.name));return '<details class="item" data-quick-group="'+e(g.birthday?'birthday':'cat:'+g.cat)+'" '+(quickCalOpen.has(g.birthday?'birthday':'cat:'+g.cat)?'open':'')+'><summary><b>'+e(g.name)+'</b> · '+list.length+'</summary><div class="section">'+btn('Add entry','quick-cal-add',g.birthday?'birthday':'cat:'+g.cat,'mini','plus')+list.map(x=>'<div class="row line"><div class="grow"><b>'+e(x.name)+'</b><div class="sub">'+dateLabel(x.date)+' · '+(eventYearly(x)?'Yearly':e(x.type))+'</div></div>'+(x.contactId?btn('Edit contact','contact-from-calendar',x.contactId,'mini','pencil'):ib('pencil','edit-event',x.id,'Edit entry')+archiveButton('events',x.id)+ib('trash-2','remove-record','events:'+x.id,'Delete entry'))+'</div>').join('')+'</div></details>'}).join('')+'</div></div>'
}
function renderSettings(){
 const options=[
 {id:'profile',name:'Profile',icon:'user-round',sub:'Name and personal preferences'},
 {id:'dashboard',name:'Overview & layouts',icon:'layout-dashboard',sub:layouts.length+' saved layouts'},
 {id:'countdowns',name:'Countdowns',icon:'calendar-days',sub:countdowns.length+' dates'},
 {id:'server',name:'Server monitoring',icon:'layout-dashboard',sub:'Shared dashboard connection'},
 {id:'tasks',name:'Tasks',icon:'list-todo',sub:cats.length+' categories · defaults'},
 {id:'projects',name:'Projects',icon:'folder',sub:pcats.length+' categories'},
 {id:'files',name:'Project files',icon:'folder',sub:'Storage and file categories'},
 {id:'notes',name:'Notes',icon:'notebook-pen',sub:ncats.length+' folders'},
 {id:'calendar',name:'Calendar',icon:'calendar-days',sub:ecats.length+' categories · week start'},
 {id:'habits',name:'Habit Tracker',icon:'list-checks',sub:hcats.length+' categories · reset defaults'},
 {id:'nutrition',name:'Food Diary',icon:'utensils',sub:'Calorie goal · meal sections'},
 {id:'meals',name:'Saved meals',icon:'book-open',sub:savedMeals.length+' reusable meals'},
 {id:'finances',name:'Finances',icon:'wallet',sub:financePrivate?'Locked':fcats.length+' transaction categories'},
 {id:'companion',name:'Browser extensions',icon:'notebook-pen',sub:'Pair or revoke Companion and Vault tokens'},
 {id:'vault',name:'Password Vault',icon:'lock-keyhole',sub:'Manage categories inside the vault'},
 {id:'appearance',name:'Appearance & navigation',icon:'palette',sub:'Accent colour · sidebar'},
 {id:'security',name:'Storage & security',icon:'shield-check',sub:'Database, backups and vault'}
 ];
 const selected=options.find(x=>x.id===selectedSetting);if(isMobile())wideDetail=!!selected;
 const list='<div class="tilegrid '+(selected||isMobile()?'compact':'')+'">'+options.map(x=>'<button class="tile '+(x.id===selectedSetting?'selected':'')+'" data-a="setting-select" data-v="'+x.id+'"><span class="tileicon">'+icon(x.icon)+'</span><b>'+x.name+'</b><span class="sub">'+x.sub+'</span></button>').join('')+'</div>';
 let detail='';
 if(selectedSetting==='countdowns')detail=countdownPanel();
 if(selectedSetting==='server')detail=serverSettingsPanel();
 if(selectedSetting==='files')detail=projectFilesSettings();
 if(selectedSetting==='nutrition')detail='<form class="section" data-kind="goal"><div class="fields">'+field('Personal daily calorie goal (kcal)',input('goal',goal,'number','min="1" step="1" placeholder="Enter goal"'))+'</div><div class="row section"><button class="primary" type="submit">Save preferences</button>'+btn('Clear goal','clear-goal','','mini')+'</div></form>';
 if(selectedSetting==='meals')detail='<div class="row spread"><span class="sub">Reusable meals and ingredients</span>'+btn('New meal','new-meal','','primary','plus')+'</div><div class="stack section">'+(savedMeals.map(m=>'<div class="item"><div class="row spread"><b>'+e(m.name)+'</b><span class="blue">'+count(mealTotal(m))+' kcal</span></div><div class="section">'+m.items.map(x=>'<div class="row spread line"><span>'+e(x.name)+'</span><span class="sub">'+count(x.kcal)+' kcal</span></div>').join('')+'</div><div class="row section">'+orderTools('meal',m.id)+btn('Edit','edit-meal',m.id,'mini','pencil')+btn('Delete','delete-meal',m.id,'mini','trash-2')+'</div></div>').join('')||'<p class="sub">No saved meals yet.</p>')+'</div>';

 if(selectedSetting==='nutrition')detail+='<div class="section">'+categoryPanel('nutrition')+'</div>';
 if(categoryConfig[selectedSetting]&&selectedSetting!=='nutrition'&&selectedSetting!=='vault')detail=categoryPanel(selectedSetting);
 if(selectedSetting==='tasks')detail+='<div class="section"><h3>New task defaults</h3>'+settingForm('taskprefs',field('Default category',select('category',cats,taskDefault))+field('Default priority',select('priority',['Normal','Urgent'],prefs.taskPriority)))+'</div>';
 if(selectedSetting==='notes')detail+='<div class="section"><h3>New note defaults</h3>'+settingForm('noteprefs',field('Default folder',select('category',ncats,noteDefault)))+'</div>';
 if(selectedSetting==='habits')detail+='<div class="section"><h3>New habit defaults</h3>'+settingForm('habitprefs',field('Default refresh frequency',select('frequency',freqs,habitDefault))+field('Default category',select('category',hcats,prefCategory('habitCategory',hcats)))+field('History periods',select('history',['7','14','30'],prefs.historyPeriods))+field('Show XP level summary',select('xp',['Yes','No'],prefs.showXP)))+'</div>';
 if(selectedSetting==='habits')detail+='<div class="section"><h3>Adventure progress</h3><div class="item"><div class="row spread"><div><b>Level '+adventureLevel()+' · '+count(xpTotal())+' XP</b><div class="sub">'+ownedGear().length+' items · '+Object.keys(adventureVictories).length+' bosses defeated</div></div>'+btn('Reset adventure progress','adventure-reset','','mini red','rotate-ccw')+'</div><p class="sub">Start at level 1 again without deleting habits. '+(adventureReset?'Last reset: '+dateLabel(adventureReset.date)+'.':'')+'</p></div></div>';
 if(selectedSetting==='calendar')detail=quickCalendarPanel()+detail;
 if(selectedSetting==='calendar')detail+='<div class="section"><h3>Calendar display</h3>'+settingForm('calprefs',field('Start of the week',select('start',['Monday','Sunday'],calendarStart))+field('Default category',select('category',ecats,prefCategory('calendarCategory',ecats)))+field('Default event type',select('type',eventTypes,prefs.calendarType)))+'</div>';
 if(selectedSetting==='profile')detail=settingForm('profileprefs',field('Display name',input('name',profileName,'text','required maxlength="40"'),'full')+field('Page after login',select('startPage',nav.map(n=>n[0]),prefs.startPage)));
 if(selectedSetting==='projects')detail+='<div class="section"><h3>Project file storage</h3><p class="sub">Separate server-mounted storage. Files remain accessible after project archive or removal.</p>'+btn('All project files','nav','Project Files','mini','folder')+'</div>';
 if(selectedSetting==='projects')detail+='<div class="section"><h3>New project defaults</h3>'+settingForm('projectprefs',field('Default category',select('category',pcats,prefCategory('projectCategory',pcats))))+'</div>';
 if(selectedSetting==='finances'&&financePrivate)detail='<p class="sub">Unlock Finances to manage its categories and defaults.</p>'+btn('Open Finances','nav','Finances','primary','lock');
 if(selectedSetting==='finances'&&!financePrivate)detail+='<div class="section"><h3>New transaction defaults</h3>'+settingForm('financeprefs',field('Type',select('type',moneyTypes,prefs.financeType))+field('Category',select('category',fcats,prefCategory('financeCategory',fcats)))+field('Repeats',select('repeat',repeatTypes,prefs.financeRepeat)))+'</div>';
 if(selectedSetting==='dashboard')detail='<div class="row spread"><h3>Saved layouts</h3>'+btn('Customise widgets','overview-settings-customise','','mini','sliders-horizontal')+btn('Open Overview','nav','Overview','mini','arrow-up-right')+'</div><div class="stack section">'+layouts.map(l=>'<div class="item row"><div class="grow"><b>'+e(l.name)+'</b><div class="sub">'+l.tiles.length+' tiles'+(l.id===activeLayout?' · Active':'')+'</div></div>'+ib('pencil','layout-rename',l.id,'Rename layout')+ib('trash-2','layout-delete',l.id,'Delete layout')+'</div>').join('')+'</div>';
 if(selectedSetting==='appearance')detail='<h3>Accent colour</h3>'+settingForm('appearanceprefs',field('Accent',select('accent',Object.keys(accentColors),accent)))+sidebarSettings();

 if(selectedSetting==='companion')detail='<h3>SKYNET Companion</h3><p class="sub">Pair a Chrome device to notes, bookmarks, tasks, shopping, calendar, habits, food, contacts and project notes. Password Vault remains separate. Tokens expire in 90 days.</p><div class="row section">'+btn('Pair Chrome Companion','companion-pair','','primary','plus')+btn('Revoke Companion devices','companion-revoke','','mini red','lock')+'</div><div class="section"><h3>SKYNET Vault for Chrome</h3><p class="sub">Pair encrypted vault access separately. Confirm your existing vault PIN to create a token. Vault contents stay locked here.</p><div class="row section">'+(vaultCipher?btn('Pair Chrome Vault','chrome-vault-pair','','primary','plus'):btn('Set up vault','nav','Password Vault','mini','lock'))+btn('Revoke Chrome Vault devices','chrome-vault-revoke','','mini red','lock')+'</div></div>';
 if(selectedSetting==='vault')detail='<div class="sub">Unlock the vault to manage categories, defaults and CSV imports.</div><div class="row section">'+btn('Manage categories','vault-categories-settings','','primary','folder')+btn('Import CSV','vault-import-settings','','mini','upload')+btn('Open vault','nav','Password Vault','mini','lock')+'</div>';
 if(selectedSetting==='security')detail='<h3>Workspace storage</h3><div class="stack section">'+countRecords().map(([label,n])=>'<div class="row line spread"><span>'+e(label)+'</span><b>'+n+'</b></div>').join('')+'</div><div class="section"><h3>Export workspace</h3><p class="sub">Download your saved workspace as JSON. Keep the file private. This is a data export, not a restore tool.</p>'+btn('Download JSON','export-workspace','','mini','download')+'</div><div class="section"><h3>Start fresh</h3><p class="sub">Clear all workspace records and preferences after the server creates a private database rollback backup. Your PIN and TLS certificate are kept.</p>'+btn('Reset workspace','workspace-reset','','mini red','rotate-ccw')+'</div><p class="sub section">Private LAN beta. Do not store real passwords or sensitive financial information. Vault records are encrypted with a separate passphrase. This is an unaudited private beta.</p>';
 return heading('Settings','Personalise your workspace')+detailLayout(list,selected?'<div class="panel '+(wideDetail?'detailwide':'')+'">'+detailBar(selected.name)+detail+'</div>':'',!!selected)
}
function mealTotal(m){return m.items.reduce((s,x)=>s+x.kcal,0)}
function recipeRow(x={}){return '<div class="recipe-row"><div class="fields">'+field('Ingredient / food',input('ingredient',x.name||'','text','required'))+field('Calories',input('ingredientKcal',x.kcal??'','number','min="0" step="1" required'))+macroFields(x,'ingredient')+'</div>'+ib('x','remove-ingredient','','Remove ingredient')+'</div>'}
function mealEditor(m={}){form(m.id?'Edit saved meal':'New saved meal','savedmeal',field('Meal name',input('name',m.name||'','text','required'),'full')+'<div class="full"><div class="recipe-rows">'+(m.items||[{}]).map(recipeRow).join('')+'</div>'+btn('Add ingredient','add-ingredient','','mini','plus')+'</div>',m.id||'')}
function chooseMeal(meal){if(!savedMeals.length){form('Saved meals','empty','<div class="mutedbox full">No saved meals. Create one in Settings.</div>'+btn('Manage saved meals','settings-meals','','mini'));return}
 const choices=savedMeals.map((x,i)=>'<option value="'+x.id+'">'+e(x.name)+' · '+count(mealTotal(x))+' kcal</option>').join('');
 form('Add saved meal to '+meal.toLowerCase(),'logmeal',field('Saved meal','<select name="mealId" data-a="preview-meal" required>'+choices+'</select>','full')+'<div class="full" id="sky-meal-preview"></div>',meal);
 showMealPreview(savedMeals[0].id);
}
function showMealPreview(id){const m=savedMeals.find(x=>x.id===Number(id));if(!m||!$('sky-meal-preview'))return;$('sky-meal-preview').innerHTML=m.items.map(x=>'<div class="line row spread"><span>'+e(x.name)+'</span><span class="sub">'+count(x.kcal)+' kcal</span></div>').join('')+'<div class="row spread section"><b>Total</b><b class="blue">'+count(mealTotal(m))+' kcal</b></div>'}
function shoppingRows(items){return items.map(x=>'<div class="shopping-row '+(x.done?'shopping-done':'')+'"><label class="shopping-check">'+check('shopping-check',x.id,x.done,(x.done?'Uncheck ':'Bought ')+x.name)+'<span>'+e(x.name)+'</span></label>'+ib('trash-2','shopping-remove',x.id,'Remove '+x.name)+'</div>').join('')}
const contactKeys=['name','email','phone','company','address','notes','birthday'];
function reconcileContacts(){
 const old=new Map(events.filter(x=>Number.isSafeInteger(x.contactId)).map(x=>[x.contactId,x]));
 events=events.filter(x=>!Number.isSafeInteger(x.contactId));const used=new Set(events.map(x=>x.id));
 for(const c of contacts){if(!c.birthday)continue;let id=old.get(c.id)?.id||c.id;while(used.has(id))id=id+1<Number.MAX_SAFE_INTEGER?id+1:1;used.add(id);events.push({id,contactId:c.id,name:c.name+' birthday',date:c.birthday,type:'Birthday',cat:'Birthdays',repeat:'Yearly'})}
 if(contacts.some(c=>c.birthday)&&!ecats.includes('Birthdays'))ecats.push('Birthdays');
}
function contactForm(c={}){
 form(c.id?'Edit contact':'New contact','contact',field('Name',input('name',c.name||'','text','required maxlength="300"'))+field('Email',input('email',c.email||'','email','maxlength="320"'))+field('Phone',input('phone',c.phone||'','tel','maxlength="100"'))+field('Company',input('company',c.company||'','text','maxlength="300"'))+field('Birthday',input('birthday',c.birthday||'','date'))+field('Address','<textarea name="address" maxlength="2000" rows="2">'+e(c.address||'')+'</textarea>','full')+field('Notes','<textarea name="notes" maxlength="5000" rows="3">'+e(c.notes||'')+'</textarea>','full')+'<p class="sub full">Birthdays appear in Calendar → Birthdays and repeat every year.</p>',c.id||'')
}
function bookmarkURL(body){try{const raw=String(body||'').split(/\r?\n/)[0].trim(),u=new URL(raw);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password&&raw.length<=2000?u.href:''}catch{return ''}}
function bookmarkForm(b={}){return form(b.id?'Edit bookmark':'New bookmark','bookmark',field('Name',input('name',b.name||'','text','required maxlength="300"'))+field('Link (first line) and folder / notes','<textarea name="body" required maxlength="20000" rows="4">'+e(b.body||'')+'</textarea>','full'),b.id||'')}
function renderBookmarks(){
 const list=[...bookmarks].sort((a,b)=>a.name.localeCompare(b.name));
 return heading('Bookmarks','Saved web links',btn('New bookmark','add-bookmark','','primary','plus'))+'<div class="row spread phone-list-toolbar"><span class="sub">'+list.length+' bookmarks</span>'+(isMobile()?ib('plus','add-bookmark','','New bookmark','primary phone-card-plus'):'')+'</div><div class="stack section">'+(list.map(b=>'<div class="panel"><div class="row spread"><a class="grow" style="overflow-wrap:anywhere" href="'+e(bookmarkURL(b.body)||'#')+'" target="_blank" rel="noopener noreferrer"><b>'+e(b.name)+'</b></a><div class="row">'+ib('pencil','bookmark-edit',b.id,'Edit bookmark')+ib('trash-2','bookmark-remove',b.id,'Remove bookmark')+'</div></div><div class="sub" style="overflow-wrap:anywhere;white-space:pre-wrap">'+e(b.body)+'</div></div>').join('')||'<div class="panel sub">No bookmarks yet. Import Chrome bookmarks using SKYNET Companion or add a link here.</div>')+'</div>'
}
function renderContacts(){
 const list=[...contacts].sort((a,b)=>a.name.localeCompare(b.name));
 return heading('Contacts','',btn('New contact','contact-add','','primary','plus'))+(isMobile()?'<div class="row spread phone-list-toolbar"><span class="sub">'+list.length+' contacts</span>'+ib('plus','contact-add','','New contact','primary phone-card-plus')+'</div>':'')+'<div class="section contact-list">'+(list.map(c=>'<div class="panel contact-card"><div class="row spread"><h2>'+e(c.name)+'</h2><div class="row">'+ib('pencil','contact-edit',c.id,'Edit '+c.name)+ib('trash-2','contact-remove',c.id,'Delete '+c.name)+'</div></div>'+[c.company,c.email,c.phone,c.birthday?'Birthday · '+dateLabel(c.birthday):'',c.address,c.notes].filter(Boolean).map(x=>'<div class="contact-value">'+e(x)+'</div>').join('')+'</div>').join('')||'<div class="panel sub">No contacts yet. Add someone using New contact.</div>')+'</div>'
}
function renderShopping(){
 const pending=shopping.filter(x=>!x.done),done=shopping.filter(x=>x.done);
 return heading('Shopping List','Add items here and tick them off at the shop.')+
 '<div class="panel shopping-panel"><form data-kind="shopping-add" class="shopping-add"><label for="shopping-name">Add an item</label><div class="shopping-add-row"><input id="shopping-name" name="name" type="text" maxlength="160" placeholder="e.g. 2 pints of milk" required autocomplete="off" enterkeyhint="done"><button type="submit" class="primary">+ Add</button></div></form>'+
 '<div class="row spread shopping-section"><h2>To buy</h2><span class="tag">'+pending.length+' remaining</span></div>'+
 (pending.length?shoppingRows(pending):'<p class="sub shopping-empty">'+(done.length?'All done!':'Your shopping list is empty.')+'</p>')+
 (done.length?'<div class="row spread shopping-section"><h2>Checked off · '+done.length+'</h2>'+btn('Clear checked','shopping-clear','','mini','trash-2')+'</div>'+shoppingRows(done):'')+'</div>'
}
const views={'Bookmarks':renderBookmarks,'Contacts':renderContacts,'Shopping List':renderShopping,'Overview':renderOverview,'My Tasks':()=>archivePage('My Tasks',renderTasks),'Notes':()=>archivePage('Notes',renderNotes),'Projects':()=>archivePage('Projects',renderProjects),'Calendar':()=>archivePage('Calendar',renderCalendar),'Habit Tracker':()=>archivePage('Habit Tracker',renderHabits),'Food Diary':renderFood,'Finances':renderMoney,'Password Vault':renderVault,'Server':renderServer,'Project Files':renderProjectFiles,'Settings':renderSettings};
function archivePage(title,fn){const kind=archiveKind[title];if(archiveView)return heading(title,'Archived items',archiveToggle(kind))+archiveList(kind);
 return fn()}

function render(){phonePageOptions='';phonePageAdds=''; if(vault&&vaultKey)stageVault();if(ready)queueSave();applyThemeAccent();$('sky-profile-name').textContent=profileName+'’s workspace';$('sky-nav').innerHTML=sidebarMarkup();const tmp=document.createElement('div');tmp.innerHTML=views[tab]();const h=tmp.querySelector('.head');$('sky-page').replaceChildren(h);$('sky-content').replaceChildren(...tmp.childNodes);mobileChrome();redrawIcons();}
function phoneScrollTop(){if(isMobile())window.scrollTo?.(0,0)}
function go(t){if(financeBusy)return;if(financeKey&&t!=='Finances'&&!(t==='Settings'&&selectedSetting==='finances'))return lockFinance().then(ok=>{if(ok)go(t)});const changed=tab!==t;mobileSheet='';searchQuery='';mobileEdit=false;mobilePicker=false;if(tab!==t)fileSelected.clear();if(tab==='Password Vault'&&t!==tab){vaultImportRequested=false;vaultCategoriesRequested=false;if(vaultBusy||vaultPending||vaultError){msg('Wait for the vault to finish saving.');return}resetVault();}if(tab==='Finances'&&t!==tab){financeEdit=false;financeMode='month';financeResetFilters();financeImport=false;importRows=[];importError='';importRun++;}if(tab==='Food Diary'&&t!==tab){foodEdit=false;foodPicker=false;foodMeal='';}if(tab==='Habit Tracker'&&t!==tab){adventureOpen=false;battle=null;habitEdit=false;habitHistory=false;habitDay=day;}if(tab==='Notes'&&t!==tab)noteEdit=false;if(tab==='My Tasks'&&t!==tab)taskEdit=false;if(tab==='Overview'&&t!==tab){saveLayout();dashEdit=false;dashAdd=false}if(tab!==t){wideDetail=false;archiveView=false;projectEdit=false;}tab=t;closeForm();msg('');render();if(changed)phoneScrollTop();if(ready){if(t==='Server'||t==='Overview'&&needsServer())refreshServer();if(['Project Files','Projects','Server','Overview'].includes(t))refreshFiles()}}
function arrFor(k){return {task:tasks,note:notes,project:projects,habit:habits,calendarWidget:calendarWidgets,foodWidget:foodWidgets,meal:savedMeals,vault:vaultItems}[k]}
function orderTools(kind,id){return ib('chevron-up','reorder-record',kind+':'+id+':-1','Move up')+ib('chevron-down','reorder-record',kind+':'+id+':1','Move down')}
function checkedOrderList(kind,id){if(kind==='project')return visibleProjects();if(kind==='habit'){const h=habits.find(x=>x.id===id);return visibleHabits().filter(x=>x.freq===h?.freq)}if(kind==='vault')return vaultItems.filter(x=>!vaultFilters.size||vaultFilters.has(x.category));return arrFor(kind)}
function reorderVisible(kind,id,delta){const arr=arrFor(kind),list=checkedOrderList(kind,id);if(!arr||!list)return;const i=list.findIndex(x=>x.id===id),j=i+delta;if(i>=0&&j>=0&&j<list.length){const a=arr.indexOf(list[i]),b=arr.indexOf(list[j]);[arr[a],arr[b]]=[arr[b],arr[a]]}}
function stepOrderTools(kind,key){return ib('chevron-up','reorder-step',kind+':'+key+':-1','Move checklist item up')+ib('chevron-down','reorder-step',kind+':'+key+':1','Move checklist item down')+ib('pencil','rename-step',kind+':'+key,'Rename checklist item')+ib('trash-2','remove-step',kind+':'+key,'Delete checklist item','red')}
function getStep(kind,pid,i,j){const p=(kind==='task'?tasks:projects).find(x=>x.id===pid);return j==null?p?.steps[i]:p?.steps[i]?.substeps?.[j]}
function removeStep(kind,pid,i,j){const p=(kind==='task'?tasks:projects).find(x=>x.id===pid),arr=j==null?p?.steps:p?.steps[i]?.substeps,at=j==null?i:j;if(!arr||at<0||at>=arr.length)return false;arr.splice(at,1);if(j==null){const set=kind==='task'?taskExpanded:projectExpanded;const updated=[...set];for(const key of updated){const [id,idx]=key.split(':').map(Number);if(id!==pid||idx<i)continue;set.delete(key)}for(const key of updated){const [id,idx]=key.split(':').map(Number);if(id===pid&&idx>i)set.add(id+':'+(idx-1))}}return true}
function orderStep(kind,pid,i,j,delta){const p=(kind==='task'?tasks:projects).find(x=>x.id===pid),arr=j==null?p?.steps:p?.steps[i]?.substeps,at=j==null?i:j,to=at+delta;if(!arr||at<0||to<0||at>=arr.length||to>=arr.length)return;[arr[at],arr[to]]=[arr[to],arr[at]];if(j==null){const set=kind==='task'?taskExpanded:projectExpanded,k1=pid+':'+at,k2=pid+':'+to,one=set.has(k1),two=set.has(k2);set.delete(k1);set.delete(k2);if(one)set.add(k2);if(two)set.add(k1)}}

function move(a,id,delta){let i=a.findIndex(x=>x.id===id),j=i+delta;if(j>=0&&j<a.length)[a[i],a[j]]=[a[j],a[i]]}
function financeAddContext(key=financeFilter,mode=financeMode){
 const category=financeCategory!=='All categories'?financeCategory:'';
 if(mode==='income'||['income','received'].includes(key))return {label:'Add income',type:'Income',cat:fcats.includes('Income')?'Income':fcats[0],repeat:'Monthly'};
 if(key==='rent')return {label:'Add rent',type:'Standing order',cat:fcats.includes('Rent')?'Rent':fcats[0],repeat:'Monthly'};
 if(key==='debits')return {label:'Add direct debit',type:'Direct debit',cat:category||prefCategory('financeCategory',fcats),repeat:'Monthly'};
 if(key==='subscriptions')return {label:'Add subscription',type:'Subscription',cat:category||prefCategory('financeCategory',fcats),repeat:'Monthly'};
 if(key==='orders')return {label:'Add standing order',type:'Standing order',cat:category||prefCategory('financeCategory',fcats),repeat:'Monthly'};
 if(['bills','regular','unpaid','overdue'].includes(key)||mode==='schedule')return {label:'Add bill',type:['Bill','Direct debit','Standing order','Subscription','Expense'].includes(financePaymentType)?financePaymentType:'Bill',cat:category||(fcats.includes('Bills')?'Bills':fcats[0]),repeat:'Monthly'};
 if(key.startsWith('category:')&&fcats.includes(key.slice(9)))return {label:'Add '+key.slice(9).toLowerCase()+' entry',type:'Expense',cat:key.slice(9),repeat:'Never'};
 return {label:key==='outgoings'||key==='spending'||key==='paid'?'Add outgoing':'Add transaction',type:'Expense',cat:category||prefCategory('financeCategory',fcats),repeat:'Never'}
}
function financeAddFooter(){
 const spec=financeAddContext();
 return '<div class="finance-add-footer section">'+btn(spec.label,'finance-add-context','','primary','plus')+'</div><div id="finance-add-form"></div><div id="finance-form-message" class="sub" aria-live="polite"></div>'
}
function dayOrdinal(n){return n+([11,12,13].includes(n%100)?'th':({1:'st',2:'nd',3:'rd'}[n%10]||'th'))}
function monthlyDay(x){const n=Number(x.payDay);return Number.isInteger(n)&&n>=1&&n<=31?n:Number((x.date||day).slice(8,10))}
function monthPayDate(month,n){const last=Number(monthRange(month).end.slice(8,10));return month+'-'+String(Math.min(n,last)).padStart(2,'0')}
function recurringLabel(x){return x.repeat==='Monthly'?'Every month on the '+dayOrdinal(monthlyDay(x)):x.repeat==='Weekly'?'Every '+new Date(x.date+'T12:00:00').toLocaleDateString('en-GB',{weekday:'long'}):x.repeat==='Yearly'?'Every year on '+new Date(x.date+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'long'}):dateLabel(x.date)}
function financeTimingField(label,control,kind,enabled){return '<label class="field money-timing" data-timing="'+kind+'" '+(enabled?'':'hidden')+'>'+label+control+'</label>'}
function updateFinanceTiming(el){
 const f=el.closest('form');if(!f)return;
 const monthly=el.value==='Monthly',never=el.value==='Never';
 f.querySelectorAll('[data-timing]').forEach(w=>{const enabled=w.dataset.timing==='month'?monthly:w.dataset.timing==='single'?never:w.dataset.timing==='recurring'?!never:!monthly;w.hidden=!enabled;w.querySelectorAll('input,select').forEach(el=>{el.disabled=!enabled})});
 const dateLabel=f.querySelector('[data-date-caption]');if(dateLabel)dateLabel.textContent=never?'Transaction date':el.value==='Weekly'?'First weekly payment date':'Annual payment date';
}
function moneyForm(x={},type=prefs.financeType,context=null){if(financePrivate||financeBusy)return;
 const source=x.id?money.find(y=>y.id===x.id):null;if(x.id&&!source)return;
 const spec=context||{},actualType=x.type||type,repeat=x.repeat||spec.repeat||(actualType==='Expense'?'Never':'Monthly'),first=x.date||(financeMonth===day.slice(0,7)?day:financeMonth+'-01'),monthly=repeat==='Monthly',never=repeat==='Never';
 const payDay=x.payDay||Number(first.slice(8,10)),label=actualType==='Income'?'Payday':'Payment day',cat=x.cat||spec.cat||(actualType==='Income'&&fcats.includes('Income')?'Income':prefCategory('financeCategory',fcats));
 const days=Array.from({length:31},(_,i)=>'<option value="'+(i+1)+'" '+(payDay===i+1?'selected':'')+'>'+dayOrdinal(i+1)+'</option>').join('');
 const fields=field('Name',input('name',x.name||'','text','required maxlength="200"'))+field('Amount (£)',input('amount',x.amount??'','number','min="0.01" max="100000000" step="0.01" required'))+field('Payment type',select('type',moneyTypes,actualType))+field('Category',select('cat',fcats,cat))+field('Frequency','<select name="repeat" data-a="money-repeat">'+[['Monthly','Monthly'],['Never','One-off'],['Weekly','Weekly'],['Yearly','Yearly']].map(([v,n])=>'<option value="'+v+'" '+(v===repeat?'selected':'')+'>'+n+'</option>').join('')+'</select>')+financeTimingField(label+' of the month','<select name="payDay" '+(!monthly?'disabled':'')+'>'+days+'</select>','month',monthly)+financeTimingField('<span data-date-caption>'+(never?'Transaction date':repeat==='Weekly'?'First weekly payment date':'Annual payment date')+'</span>',input('date',first,'date',monthly?'disabled':'required'),'dated',!monthly)+financeTimingField('Payment status', '<select name="paid" '+(!never?'disabled':'')+'>'+opts(['Unpaid','Paid'],x.paid?'Paid':'Unpaid')+'</select>','single',never)+financeTimingField('End date (optional)',input('end',x.end||'','date',never?'disabled':'')+'<span class="sub">Leave blank to continue without an end date. Last payment on or before this date.</span>','recurring',!never)+field('Note (optional)',input('note',x.note||'','text','maxlength="250"'),'full')+(monthly?'<p class="sub full">For shorter months, payments fall on the last day. Payments are assumed settled on their scheduled date. Override from the monthly list if needed.</p>':'');
 return form(x.id?'Edit '+(actualType==='Income'?'income':recurring(x)?'payment':'transaction'):spec.label||'Add '+(actualType==='Income'?'income':'transaction'),'money',fields,x.id||'',spec.inline?'finance-add-form':'sky-form')
}
function saveMoney(d,ctx,id){
 const old=ctx?money.find(x=>x.id===Number(ctx)):null,amount=Number(d.amount),repeat=d.repeat,monthly=repeat==='Monthly';
 if(ctx&&!old||!d.name?.trim()||!moneyTypes.includes(d.type)||!fcats.includes(d.cat)||!repeatTypes.includes(repeat)||!Number.isFinite(amount)||amount<=0||amount>100000000||Math.abs(amount*100-Math.round(amount*100))>0.00001){msg('Enter a valid amount and category.');return false}
 const rawDate=importDate(d.date||''),payDay=monthly?Number(d.payDay||rawDate.slice(8)||monthlyDay(old||{})):null;
 if(monthly&&(!Number.isInteger(payDay)||payDay<1||payDay>31)||!monthly&&!rawDate){msg('Choose a valid payment day or date.');return false}
 // Existing monthly schedules keep their original first month. The due day is stored separately.
 const date=monthly?(old?.repeat==='Monthly'?old.date:monthPayDate(rawDate?rawDate.slice(0,7):financeMonth,payDay)):rawDate;
 const end=repeat==='Never'?'':d.resume==='yes'?'':Object.hasOwn(d,'end')?(d.end?importDate(d.end):''):(old?.end||'');
 const firstDue=monthly?monthPayDate(date.slice(0,7),payDay):date;
 if(repeat!=='Never'&&d.end&&!end&&d.resume!=='yes'||end&&end<firstDue){msg('End date must be on or after the first scheduled payment.');return false}
 const payments={...(old?.payments||{})};if(old?.paid&&!Object.hasOwn(payments,old.date))payments[old.date]={paid:true,amount:old.amount};
 const recorded=Object.entries(payments).filter(([k,p])=>p.paid);
 // Preserve previous settlement history when changing a monthly due day.
 if(old&&recurring(old)&&recorded.length&&(old.repeat!==repeat||old.type!==d.type||!monthly&&old.date!==date)){msg('Recorded payments exist. Stop this schedule and add a new one to change frequency or type.');return false}
 if(end&&recorded.some(([k])=>k>end)){msg('End date cannot precede a recorded payment.');return false}
 const paid=repeat==='Never'?d.paid==='Paid':old?.paid||d.paid==='Paid';
 const x={id:old?.id||id,name:d.name.trim(),type:d.type,cat:d.cat,amount:Math.round(amount*100)/100,date,repeat,paid,note:(d.note||'').trim(),end,payments:repeat==='Never'?(old?.date===date&&payments[date]?.manualUnpaid&&d.paid!=='Paid'?{[date]:payments[date]}:{}):payments};
 if(monthly)x.payDay=payDay;
 // Backward-compatible submissions can still explicitly supply anchor payment status.
 if(recurring(x)&&Object.hasOwn(d,'paid')){
  if(d.paid==='Paid'){if(!x.payments[date]?.paid)x.payments[date]={paid:true,amount:x.amount}}
  else if(!old?.paid)x.payments[date]={paid:false};
 }
 if(old){if(!monthly)delete old.payDay;Object.assign(old,x)}else money.push(x);
 // Contextual adds stay on the chosen month/category; clear a contradictory search/status.
 financeStatus='All';financeSearch='';
 return true
}
function stopMoneyForm(id){
 const x=money.find(m=>m.id===id);if(!x||!recurring(x))return;
 return form('Stop '+x.name,'finance-stop',field('Last active date',input('end',x.end||day,'date','required'))+'<p class="sub full">Payments up to this date and their recorded history are kept. No new payments will appear after it.</p>',id)
}

root.addEventListener('click',ev=>{if(vaultRotating||financeBusy){ev.preventDefault?.();return}const b=ev.target.closest('button[data-a]');if(!b||!root.contains(b))return;const a=b.dataset.a,v=b.dataset.v,id=Number(v);let m;
if((mobileSheet==='options'||mobileSheet==='quick')&&b.closest?.('#mobile-overlay')&&a!=='mobile-menu'){mobileSheet='';mobileChrome();redrawIcons()}
if(a==='add-bookmark')return bookmarkForm();
if(a==='bookmark-edit'){const b=bookmarks.find(x=>x.id===id);if(b)return bookmarkForm(b);return}
if(a==='bookmark-remove'){if(confirm('Remove this saved bookmark from SKYNET?')){bookmarks=bookmarks.filter(x=>x.id!==id);closeForm();render()}return}
if(a==='contact-add')return contactForm();
if(a==='contact-edit'||a==='contact-from-calendar'){const c=contacts.find(x=>x.id===id);if(c){if(tab!=='Contacts')go('Contacts');contactForm(c)}return}
if(a==='contact-remove'){const c=contacts.find(x=>x.id===id);if(c&&confirm('Delete '+c.name+' and their linked calendar birthday?')){contacts=contacts.filter(x=>x.id!==id);reconcileContacts();render()}return}
if(a==='shopping-remove'){shopping=shopping.filter(x=>x.id!==id);return render()}
if(a==='shopping-clear'){if(shopping.some(x=>x.done)&&confirm('Remove all checked-off shopping items?')){shopping=shopping.filter(x=>!x.done);return render()}return}
if(a==='mobile-menu'){mobileSheet=mobileSheet===v?'':v;if(mobileSheet!=='search')searchQuery='';mobileChrome();redrawIcons();if(mobileSheet==='search')root.querySelector('[data-a="workspace-search"]')?.focus?.();return}
if(a==='mobile-lock'){mobileSheet='';mobileChrome();return $('sky-lock').click()}
if(a==='theme-toggle')return toggleTheme();
if(a==='mobile-tab-order'){settingsReturn=tab;selectedSetting='appearance';return go('Settings')}
if(a==='mobile-add-widgets'){go('Overview');if(tab==='Overview'){mobileEdit=true;mobilePicker=true;return render()}return}
if(a==='mobile-config'){go('Overview');if(tab==='Overview'){mobileEdit=true;return render()}return}
if(a==='mobile-quick')return mobileQuick(v)
if(a==='mobile-search'){mobileSheet=mobileSheet==='search'?'':'search';mobileChrome();redrawIcons();return}
if(a==='mobile-edit'){mobileEdit=!mobileEdit;mobilePicker=false;return render()}
if(a==='mobile-picker'&&mobileEdit){mobilePicker=!mobilePicker;return render()}
if(a==='mobile-reset'&&mobileEdit){if(confirm('Reset the phone layout only?'))mobileConfig=mobileDefaults();return render()}
if(a==='mobile-add'&&mobileEdit){if(dashboardCatalog().some(x=>x.id===v)&&!mobileConfig.tiles.includes(v))mobileConfig.tiles.push(v);mobilePicker=false;render();if(isServerWidget(v))refreshServer();return}
if(a==='mobile-remove'&&mobileEdit){mobileConfig.tiles=mobileConfig.tiles.filter(x=>x!==v);delete mobileConfig.widths[v];delete mobileConfig.styles[v];return render()}
if(a==='mobile-width'&&mobileEdit){const [key,w]=v.split(':');if(mobileConfig.tiles.includes(key)&&['1','2'].includes(w))mobileConfig.widths[key]=Number(w);return render()}
if(a==='mobile-move'&&mobileEdit){const [key,d]=v.split(':'),i=mobileConfig.tiles.indexOf(key),j=i+Number(d);if(i>=0&&j>=0&&j<mobileConfig.tiles.length){[mobileConfig.tiles[i],mobileConfig.tiles[j]]=[mobileConfig.tiles[j],mobileConfig.tiles[i]]}return render()}
if(a==='mobile-open-widget'){if(mobileEdit)return;return openDashboardTile(v)}
if(a==='sidebar-edit'){sidebarEditing=!sidebarEditing;return renderSidebar()}
if(a==='sidebar-visible-up'||a==='sidebar-visible-down'){moveVisibleSidebar(v,a==='sidebar-visible-up'?-1:1);return saveSidebarOrder()}
if(a==='sidebar-reset'){sidebarOrder=nav.map(([n])=>n);return saveSidebarOrder()}
if(a==='sidebar-move-up'||a==='sidebar-move-down'){moveSidebar(v,sidebarOrder.indexOf(v)+(a==='sidebar-move-up'?-1:1));return saveSidebarOrder()}
if(a==='workspace-result')return openSearchResult(v);
if(a==='attachment-expand'){if(attachmentExpanded.has(v))attachmentExpanded.delete(v);else attachmentExpanded.add(v);return render()}
if(a==='server-phone-section'){if(phoneServerOpen.has(v))phoneServerOpen.delete(v);else phoneServerOpen.add(v);return render()}
if(a==='server-expand'){if(serverExpanded.has(v))serverExpanded.delete(v);else serverExpanded.add(v);return render()}
if(a==='server-open-files'){fileFolder='';fileFilter=v;fileCategory='All';fileSearch='';fileSelected.clear();return go('Project Files')}
if(a==='workspace-search-clear'){searchQuery='';if(mobileSheet==='search'){mobileChrome();redrawIcons();root.querySelector('[data-a="workspace-search"]')?.focus?.();return}return render()}
if(a==='overview-settings-customise'){go('Overview');dashEdit=true;dashAdd=true;return render()}
if(a==='server-refresh'){refreshFiles(true);return refreshServer(true)}
if(a.startsWith('explorer-'))return explorerClick(a,v);
if(a.startsWith('project-note-'))return projectNoteClick(a,v);
if(a==='project-file-refresh')return refreshFiles(true);
if(a==='project-file-clear-filters'){fileFolder='';fileSearch='';fileCategory='All';fileFilter='All';fileSelected.clear();return render()}
if(a==='project-files-select-all'){currentFileList().forEach(f=>fileSelected.add(f.id));return render()}
if(a==='project-files-clear'){fileSelected.clear();return render()}
if(a==='project-files-bulk')return bulkDownload(v);
if(a==='project-file-customise'){fileCustom=!fileCustom;return render()}
if(a==='project-file-download'&&fileRows().some(f=>f.id===v)){location.assign('/api/project-files/download/'+v);return}
if(a==='project-file-delete'&&(tab==='Projects'||tab==='Project Files')){const f=fileRows().find(x=>x.id===v);if(f)return form('Delete '+f.name+'?','project-file-delete','<p class="sub full">Permanently delete this file from server storage.</p><label class="row full"><input type="checkbox" name="confirmation" value="yes" required> Confirm deletion</label>',v)}
if(a==='countdown-add')return countdownForm();
if(a==='countdown-edit'){const c=countdowns.find(x=>x.id===id);if(c)return countdownForm(c)}
if(a==='countdown-remove'){const c=countdowns.find(x=>x.id===id);if(c)return form('Remove '+c.name+'?','countdown-remove','<label class="row full"><input type="checkbox" name="confirmation" value="yes" required> Remove this countdown and its specific widget from all layouts</label>',id)}
if(a==='export-workspace')return exportWorkspace();
if(a==='workspace-reset')return form('Start a blank workspace','workspace-reset','<p class="sub full">This removes all records and custom settings after a private server backup. Your PIN and certificate will stay unchanged.</p>'+field('Type RESET to continue',input('confirmation','','text','required'),'full'));
if(a==='page-settings'){if(vaultBusy||vaultPending||vaultError){msg('Wait for the vault to finish saving.');return}if(!Object.values(pageSettings).includes(v))return;settingsReturn=tab;selectedSetting=v;go('Settings');if(tab==='Settings'&&isMobile()){wideDetail=true;render()}if(ready&&v==='server'){refreshServer();refreshFiles()}if(ready&&v==='files')refreshFiles();return}
if(a==='settings-return'&&settingsReturn){const dest=settingsReturn;settingsReturn='';return go(dest)}
if(a==='nav'){if(v==='Project Files'){fileFilter='All';fileFolder='';fileSearch='';fileCategory='All';fileSelected.clear()}settingsReturn='';if(isMobile()&&v==='Settings')selectedSetting=null;return go(v)}
if(a==='archive-view'){archiveView=!archiveView;closeForm();return render()}
if(a==='archive-delete'){const [kind,raw]=v.split(':'),record=archivedRecords.find(x=>x.kind===kind&&x.record.id===Number(raw));if(record)return form('Permanently delete '+record.record.name+'?','archive-delete','<p class="sub full">The archived record and its checklist or history will be permanently deleted. Project attachments remain in Project Files.</p>'+field('Type DELETE to confirm',input('confirmation','','text','required'),'full'),v)}
if(a==='archive-record'||a==='restore-record'){const [kind,raw]=v.split(':'),list=recordsFor(kind),i=Number(raw);if(!list)return;
 if(a==='archive-record'){const index=list.findIndex(x=>x.id===i);if(index<0)return;archivedRecords.push({kind,record:list.splice(index,1)[0],date:day});if(kind==='projects')selectedProject=null;if(kind==='notes')selectedNote=null}
 else{const index=archivedRecords.findIndex(x=>x.kind===kind&&x.record.id===i);if(index<0)return;list.push(archivedRecords.splice(index,1)[0].record)}
 closeForm();return render()}
if(a==='reorder-record'){const [kind,id,delta]=v.split(':');if(kind==='vault'&&!(vault&&vaultEdit))return;reorderVisible(kind,Number(id),Number(delta));return render()}
if(a==='category-order'&&financePrivate&&v.split(':')[0]==='finances')return;
if(a==='category-order'){const [kind,raw,delta]=v.split(':');if(kind==='vault'&&!(vault&&vaultEdit&&tab==='Password Vault'))return;const list=categoryConfig[kind]?.list,i=Number(raw),j=i+Number(delta);if(list&&i>=0&&j>=0&&i<list.length&&j<list.length)[list[i],list[j]]=[list[j],list[i]];return render()}
if(a==='adventure-reset')return adventureResetForm();
if(a==='adventure-toggle'){adventureOpen=!adventureOpen;closeForm();return render()}
if(a==='boss-start'){startBattle(id);closeForm();return render()}
if(a==='boss-move'){battleTurn(v);return render()}
if(a==='boss-close'){battle=null;return render()}
if(a==='gear-choose')return rewardForm(id)
if(a==='gear-equip'){const item=ownedGear().find(x=>x.id===v);if(!item)return;if(adventureEquipped[item.slot]===item.id)delete adventureEquipped[item.slot];else adventureEquipped[item.slot]=item.id;return render()}
if(a==='remove-step'){const [kind,...nums]=v.split(':');if(kind==='task'&&!taskEdit||kind==='project'&&!projectEdit||!['task','project'].includes(kind))return;const step=getStep(kind,...nums.map(Number));if(step)return form('Remove '+step.name+'?','remove-step','<p class="sub full">This removes the checklist item'+(step.substeps?.length?' and its '+step.substeps.length+' substeps':'')+'.</p><label class="row full"><input type="checkbox" name="confirmation" value="yes" required> Confirm removal</label>',v)}
if(a==='reorder-step'||a==='rename-step'){const [kind,...rest]=v.split(':'),nums=rest.map(Number);if(kind==='task'&&!taskEdit||kind==='project'&&!projectEdit)return;if(a==='reorder-step'){const delta=nums.pop();orderStep(kind,nums[0],nums[1],nums[2],delta);return render()}const step=getStep(kind,...nums);if(step)return form('Rename checklist item','rename-step',field('Name',input('name',step.name,'text','required maxlength="300"'),'full'),v)}
if(a==='habit-filters-toggle'){habitFiltersOpen=!habitFiltersOpen;return render()}
if(a==='habit-view'){if(['Week','Month'].includes(v))habitView=v;return render()}
if(a==='habit-period'){const delta=Number(v);if(![-1,1].includes(delta))return;let date;if(habitView==='Week')date=shiftDay(habitDay,delta*7);else{const d=new Date(habitDay.slice(0,7)+'-01T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+delta);date=d.toISOString().slice(0,10)}if(date<=day)habitDay=date;else habitDay=day;return render()}
if(a==='project-customise'){projectEdit=!projectEdit;closeForm();return render()}
if(a==='project-import')return projectImportForm()
if(a==='project-expand-all'||a==='project-collapse-all'){const p=projects.find(x=>x.id===id);p?.steps.forEach((s,i)=>a==='project-expand-all'?projectExpanded.add(id+':'+i):projectExpanded.delete(id+':'+i));return render()}
if(a==='task-expand'){taskExpanded.has(v)?taskExpanded.delete(v):taskExpanded.add(v);return render()}
if(a==='task-review'){const [pid,i]=v.split(':').map(Number),step=tasks.find(x=>x.id===pid)?.steps[i];if(step)step.review=!step.review;return render()}
if(a==='edit-habit'){const h=habits.find(x=>x.id===id);if(h)return habitForm(h)}
if(a==='habit-time-filter'){toggleHabitFilter(habitTimeFilters,v);return render()}

if(a==='task-show-all'||a==='task-hide-all'){taskPanelMode=a==='task-show-all'?'all':'hidden';expanded.clear();if(taskPanelMode==='hidden'||isMobile())wideDetail=false;return render()}
if(a==='task-customise'){taskEdit=!taskEdit;return render()}
if(a==='note-customise'){noteEdit=!noteEdit;return render()}
if(a==='finance-privacy')return financePrivate?financeAccessForm():lockFinance();
if(a==='finance-change')return financeChangeForm();
if(financePrivate&&(a.startsWith('finance-')||['add-money','edit-money','del-money','money-paid'].includes(a)))return;
if(a==='finance-edit-income'&&financeEdit){financeMode='income';financeResetFilters();closeForm();render();document.getElementById('finance-transactions')?.scrollIntoView({block:'nearest',behavior:'smooth'});return}
if(a==='finance-mode'){if(['month','schedule','income'].includes(v))financeMode=v;financeResetFilters();closeForm();return render()}
if(a==='finance-period'){if([-1,1].includes(id))financeMonth=monthShift(financeMonth,id);return render()}
if(a==='finance-today'){financeMonth=localDay().slice(0,7);return render()}
if(a==='finance-clear'){financeResetFilters();return render()}
if(a==='finance-payment'){const [raw,date]=v.split(':');return paymentStatusForm(Number(raw),date)}
if(a==='finance-paid'){const [raw,date]=v.split(':');setPayment(Number(raw),date);return render()}
if(a==='finance-remove'&&tab==='Finances'&&financeEdit&&!financePrivate){const x=money.find(m=>m.id===id);if(x)return form('Delete '+x.name+'?','finance-remove','<p class="sub full">Deletes this entry and its recorded payment history. To stop a recurring schedule without losing history, edit its end date instead.</p><label class="row full"><input type="checkbox" name="confirmation" value="yes" required> Confirm deletion</label>',id)}

if(a==='finance-open'){financeMode='month';financeResetFilters();financeFilter=v;closeForm();render();document.getElementById('finance-transactions')?.scrollIntoView({block:'nearest',behavior:'smooth'});return}
if(a==='finance-left'||a==='finance-right'){if(!financeEdit)return;const i=Number(v),j=i+(a==='finance-left'?-1:1);if(i>=0&&i<financeTiles.length&&j>=0&&j<financeTiles.length)[financeTiles[i],financeTiles[j]]=[financeTiles[j],financeTiles[i]];return render()}
if(a==='finance-insight-reset'&&financeEdit){financeInsights=Object.keys(financeInsightLabels);return render()}
if((a==='finance-insight-left'||a==='finance-insight-right')&&financeEdit){const i=financeInsights.indexOf(v),j=i+(a.endsWith('left')?-1:1);if(i>=0&&j>=0&&j<financeInsights.length)[financeInsights[i],financeInsights[j]]=[financeInsights[j],financeInsights[i]];return render()}
if(a==='finance-customise'){financeEdit=!financeEdit;closeForm();return render()}
if(a==='finance-import'){financeImport=!financeImport;importRows=[];importError='';importSource='';importRun++;closeForm();return render()}
if(a==='finance-demo'){importRun++;return loadStatement(demoStatement,'Example statement')}
if(a==='finance-confirm'){const selected=importRows.filter(x=>x.selected);if(!financeImport||!selected.length)return;selected.forEach(({selected,duplicate,...x})=>money.push({...x,id:next++}));financeImport=false;importRows=[];importError='';importRun++;render();msg('Imported '+selected.length+' transactions.');return}
if(a==='food-day-shift'||a==='food-today'){foodDay=a==='food-today'?day:shiftDay(foodDay,Number(v));foodPicker=false;foodMeal='';closeForm();return render()}
if(a==='food-goal')return form('Edit daily calorie goal','goal',field('Your daily goal (kcal)',input('goal',goal,'number','min="1" step="1"'))+'<p class="sub full">Leave blank to remove your goal.</p>');
if(a==='food-edit-entry'&&tab==='Food Diary'&&foodEdit){const f=foods.find(x=>x.id===id);if(f)return foodForm(f.meal,f)}
if(a==='food-widget-add'&&foodEdit){foodWidgets.push({id:next++,metric:'split',width:3});return render()}
if(a==='food-widget-remove'&&foodEdit){foodWidgets=foodWidgets.filter(x=>x.id!==id);return render()}
if(a==='food-customise'){foodEdit=!foodEdit;foodPicker=false;foodMeal='';closeForm();return render()}
if(a==='food-quick'){foodPicker=!foodPicker;foodMeal='';closeForm();return render()}
if(a==='food-choose-section'&&meals.includes(v)){foodMeal=v;return render()}
if(['add-food','choose-meal','scan'].includes(a)&&tab==='Food Diary'){if(!meals.includes(v))return;foodPicker=false;foodMeal='';render()}
if(a==='habit-customise'){habitEdit=!habitEdit;return render()}
if(a==='habit-history'){habitHistory=!habitHistory;if(!habitHistory)habitDay=day;return render()}
if(a==='habit-today'){habitDay=day;habitHistory=false;return render()}
if(a==='vault-categories-settings')return openVaultCategories();
if(a==='vault-import-settings'){vaultImportRequested=true;go('Password Vault');return vaultUnlockForm()}
if(a==='companion-pair')return companionPair();

if(a==='companion-revoke')return companionRevoke();
if(a==='chrome-vault-pair'){if(tab==='Settings'&&selectedSetting==='companion'&&vaultCipher)return form('Confirm vault PIN','chrome-vault-pair',field('Vault PIN',input('pass','','password','required autocomplete="off" inputmode="numeric"'),'full'));return}
if(a==='chrome-vault-revoke')return chromeVaultRevoke();
if(a==='chrome-vault-copy'){const token=$('sky-form')?.querySelector('input[readonly]')?.value;if(token)navigator.clipboard.writeText(token).then(()=>msg('Token copied.'),()=>msg('Select and copy the token manually.'));return}
if(a==='vault-change-pin')return vaultChangeForm();
if(a==='vault-setup'||a==='vault-unlock')return vaultUnlockForm();
if(a==='vault-toggle'){if(vaultBusy||vaultPending||vaultError){msg('Wait for encrypted vault changes to save.');return}resetVault();closeForm();return render()}
if(a==='vault-import'&&vault){vaultImport=!vaultImport;vaultPreview=[];vaultImportError='';vaultImportRun++;shown.clear();closeForm();return render()}
if(a==='vault-import-confirm'&&vault)return confirmVaultImport();
if(a==='vault-customise'&&vault){vaultEdit=!vaultEdit;vaultManage=false;shown.clear();closeForm();return render()}
if(a==='vault-manage'&&vault&&vaultEdit){vaultManage=!vaultManage;closeForm();return render()}
if(a==='vault-filter'&&vault){toggleHabitFilter(vaultFilters,v);shown.clear();closeForm();return render()}
if(a.startsWith('category-')&&(v==='vault'||v.startsWith('vault:'))&&!(vault&&vaultEdit&&tab==='Password Vault'))return;
if(a.startsWith('category-')&&financePrivate&&v.split(':')[0]==='finances')return;
if(a==='category-add')return categoryEditor(v,null);
if(a==='category-rename'){const [k,i]=v.split(':');return categoryEditor(k,Number(i))}
if(a==='category-delete'){const [k,i]=v.split(':');if(k==='vault')return vaultCategoryRemove(Number(i));if(deleteCategory(k,Number(i))){render();msg('Category removed.')}return}
if(a==='layout-rename'){const l=layouts.find(x=>x.id===v);return form('Rename layout','layoutname',field('Layout name',input('name',l.name,'text','required maxlength="40"'),'full'),v)}
if(a==='layout-delete'){if(layouts.length===1||v===activeLayout){msg('Switch to another layout first. Keep at least one layout.');return}layouts=layouts.filter(x=>x.id!==v);render();msg('Layout removed.');return}

if(a==='overview-open'){if(!dashEdit)return openDashboardTile(v);return}
if(a==='dash-edit'){dashEdit=!dashEdit;dashAdd=false;if(!dashEdit){saveLayout();msg('Layout saved.');if(ready&&needsServer())refreshServer();if(ready&&needsFiles())refreshFiles()}return render()}
if(a==='layout-new'&&dashEdit)return form('Save a new dashboard layout','layout',field('Layout name',input('name','','text','required maxlength="40" placeholder="e.g. Training"'),'full')+'<div class="mutedbox full">Copies the current tiles, order and widths. Other layouts remain unchanged.</div>');
if(a==='layout-reset'&&dashEdit)return resetDashboard();
if(a==='dash-start'){dashEdit=true;dashAdd=true;return render()}
if(a==='dash-picker'){dashAdd=!dashAdd;dashPickType='';return render()}
if(a==='dash-pick-type'){dashPickType=v;render();if(ready&&v&&isServerWidget(v)){refreshServer();if(['server-all','server-resources','server-project-storage','server-file-library'].includes(v))refreshFiles()}else if(ready&&['files-all','projects-all','project-files'].includes(v))refreshFiles();return}
if(a==='dash-add-style'){const [key,raw]=v.split(':'),i=Number(raw),item=dashboardCatalog().find(t=>t.id===key);if(item&&!dashboardTiles.includes(key)&&Number.isInteger(i)&&i>=0&&i<tileVariants(item).length){dashboardTiles.push(key);dashViews[key]=i;dashWidths[key]=widgetDefaultWidth(tileVariants(item)[i],i);dashPickType='';dashAdd=false}return render()}
if(a==='dash-add'){if(!dashboardTiles.includes(v)&&dashboardCatalog().some(t=>t.id===v))dashboardTiles.push(v);return render()}
if(a==='dash-size'){const [tile,width]=v.split(':');const x=dashboardCatalog().find(t=>t.id===tile);if(x&&dashboardTiles.includes(tile)&&widgetWidths(widgetVariant(x)).includes(Number(width)))dashWidths[tile]=Number(width);return render()}
if(a==='dash-remove'){dashboardTiles=dashboardTiles.filter(x=>x!==v);return render()}
if(a==='dash-up'||a==='dash-down'){moveDashboardTile(v,dashboardTiles.indexOf(v)+(a==='dash-up'?-1:1));return render()}

if(a==='cancel')return closeForm();
if(a==='settings-goal'){selectedSetting='nutrition';return go('Settings')}
if(a==='settings-meals'){settingsReturn=tab;selectedSetting='meals';go('Settings');if(tab==='Settings'&&isMobile()){wideDetail=true;render()}return}
if(a==='add-ingredient'){const rows=$('sky-form').querySelector('.recipe-rows');rows.insertAdjacentHTML('beforeend',recipeRow());redrawIcons();return}
if(a==='remove-ingredient'){const row=b.closest('.recipe-row'),rows=row.parentElement;if(rows.children.length>1)row.remove();else msg('A meal needs at least one ingredient.');return}
if(a==='new-meal')return mealEditor();
if(a==='edit-meal')return mealEditor(savedMeals.find(x=>x.id===id));
if(a==='choose-meal')return chooseMeal(v);
if(a==='rename-task'||a==='rename-project'||a==='rename-habit'){const kind=a.slice(7),list={task:tasks,project:projects,habit:habits}[kind],x=list.find(x=>x.id===id);if(x)return form('Rename '+kind,'rename-record',field('Name',input('name',x.name,'text','required maxlength="300"'),'full'),kind+':'+id)}
if(a==='remove-record'){const [kind,raw]=v.split(':'),list={tasks,notes,projects,habits,events}[kind],x=list?.find(x=>x.id===Number(raw));if(!x)return;return form('Delete '+x.name+'?','remove-record','<p class="sub full">This will remove the record and any checklist or history it contains. Your server backup is separate.</p>'+field('Type DELETE to confirm',input('confirmation','','text','required'),'full'),v)}
if(a==='quick-cal-add'){const birthday=v==='birthday',cat=birthday?prefCategory('calendarCategory',ecats):v.slice(4);return form('Quick add calendar entry','quick-event',field('Name',input('name','','text','required maxlength="300"'))+field('Date',input('date',day,'date','required'))+field('Category',select('cat',ecats,cat))+field('Type',select('type',eventTypes,birthday?'Birthday':'Event'))+field('Repeat',select('repeat',['One-off','Yearly'],birthday?'Yearly':'One-off')))}
if(a==='edit-event'){const x=events.find(y=>y.id===id);if(x?.contactId){const c=contacts.find(y=>y.id===x.contactId);if(c){go('Contacts');contactForm(c)}return}if(x)return form('Edit calendar item','edit-event',calendarEventFields(x)+'<p class="sub full">Changing a calendar item does not edit any separately created task.</p>',id)}
if(a==='calendar-birthday')return form('Add birthday','event',calendarEventFields({},'Birthday',prefCategory('calendarCategory',ecats),day))
if(a==='calendar-training')return form('Add training event','event',calendarEventFields({},'Event',ecats.includes('Training')?'Training':prefCategory('calendarCategory',ecats),day))
if(a==='add-task')return form('New task','task',field('Task name',input('name','','text','required'))+field('Category',select('cat',cats,taskDefault))+field('Priority',select('priority',['Normal','Urgent'],prefs.taskPriority)));
if(a==='project-expand'){projectExpanded.has(v)?projectExpanded.delete(v):projectExpanded.add(v);return render()}
if(a==='project-review'){const [pid,i]=v.split(':').map(Number),step=projects.find(x=>x.id===pid)?.steps[i];if(step)step.review=!step.review;return render()}

if(a==='add-step'||a==='add-project-step')return form('New checklist step',a==='add-step'?'step':'projectstep',field('Step',input('name','','text','required'),'full'),v);
if(a==='add-note')return form('New note','note',field('Title',input('name','','text','required'))+field('Folder',select('cat',noteFoldersForView(),noteCatFilter==='All folders'?noteDefault:noteCatFilter))+field('Content','<textarea name="body"></textarea>','full'));
if(a==='rename-note')return form('Rename note','rename',field('Title',input('name',notes.find(x=>x.id===id).name,'text','required'),'full'),v);
if(a==='add-project')return form('New project','project',field('Name',input('name','','text','required'),'full')+field('Category',select('cat',pcats,projectCatFilter==='All categories'?prefCategory('projectCategory',pcats):projectCatFilter))+field('Description','<textarea name="body"></textarea>','full'));
if(a==='cal-customise'){calEdit=!calEdit;return render()}
if(a==='cal-widget-add')return calendarWidgetForm();
if(a==='cal-widget-edit'){const x=calendarWidgets.find(y=>y.id===id);if(x)return calendarWidgetForm(x)}
if(a==='cal-widget-remove'){calendarWidgets=calendarWidgets.filter(x=>x.id!==id);return render()}
if(a==='add-event')return form('Add calendar item','event',calendarEventFields({},calType==='All types'?prefs.calendarType:calType,calCategory==='All categories'?prefCategory('calendarCategory',ecats):calCategory));
if(a==='add-habit')return habitForm({},v||habitDefault);
if(a==='add-food')return foodForm(v);
if(a==='scan'){msg('Barcode lookup is not connected. Enter the food and nutrition from its label.');return foodForm(v)}
if(a==='finance-add-context'){const spec=financeAddContext();return moneyForm({},spec.type,{...spec,inline:true})}
if(a==='finance-stop'&&financeEdit)return stopMoneyForm(id);
if(a==='add-money')return moneyForm({},v||prefs.financeType);
if(a==='edit-money'&&financeEdit){const x=money.find(x=>x.id===id);if(x)return moneyForm(x,x.type,{inline:true});return}
if(a==='add-vault'&&vault)return vaultForm();
if(a==='add-vault-secret'&&vault)return vaultForm(null,'secret');
if(a==='edit-vault'&&vault&&vaultEdit){const x=vaultItems.find(y=>y.id===id);if(x)return vaultForm(x)}
if((m=a.match(/^(flag|up|down)-(task|note)$/))){const arr=arrFor(m[2]);if(m[1]==='flag'){const x=arr.find(x=>x.id===id);x.urgent=!x.urgent}else if(m[2]==='task'){const list=visibleTasks(),i=list.findIndex(x=>x.id===id),j=i+(m[1]==='up'?-1:1);if(i>=0&&j>=0&&j<list.length){const ai=arr.indexOf(list[i]),aj=arr.indexOf(list[j]);[arr[ai],arr[aj]]=[arr[aj],arr[ai]]}}else {const list=visibleNotes(),i=list.findIndex(x=>x.id===id),j=i+(m[1]==='up'?-1:1);if(i>=0&&j>=0&&j<list.length){const ai=arr.indexOf(list[i]),aj=arr.indexOf(list[j]);[arr[ai],arr[aj]]=[arr[aj],arr[ai]]}}}
else if(a==='filter-task')filter=!filter;
else if(a==='filter-note')nfilter=!nfilter;
else if(a==='expand'){selectTask(id);wideDetail=isMobile();if(isMobile())phoneScrollTop()}
else if(a==='note-select'){selectedNote=id;wideDetail=isMobile();if(isMobile())phoneScrollTop()}
else if(a==='project-select'){selectedProject=id;wideDetail=isMobile();if(isMobile())phoneScrollTop()}
else if(a==='setting-select'){if(financeKey&&v!=='finances')return lockFinance().then(ok=>{if(ok){selectedSetting=v;wideDetail=isMobile();render()}});selectedSetting=v;wideDetail=isMobile();if(isMobile())phoneScrollTop();if(ready&&v==='server'){refreshServer();refreshFiles()}if(ready&&v==='files')refreshFiles()}
else if(a==='detail-expand')wideDetail=true;
else if(a==='detail-back'){if(financeKey&&tab==='Settings')return lockFinance().then(ok=>{if(ok){wideDetail=false;selectedSetting=null;render()}});wideDetail=false;if(isMobile()){if(tab==='Settings')selectedSetting=null;phoneScrollTop()}}
else if(a==='detail-close'){if(financeKey&&tab==='Settings')return lockFinance().then(ok=>{if(ok){wideDetail=false;selectedSetting=null;render()}});wideDetail=false;if(tab==='Projects')selectedProject=null;if(tab==='Notes')selectedNote=null;if(tab==='Settings')selectedSetting=null}
else if(a==='habit-filter')toggleHabitFilter(habitFreqFilters,v);
else if(a==='habit-category-filter')toggleHabitFilter(habitCatFilters,v);
else if(a==='delete-meal')savedMeals=savedMeals.filter(x=>x.id!==id);
else if(a==='cal-day'){calDayOpen=true;selectedDay=v;closeForm();render();if(isMobile())$('cal-day-detail')?.scrollIntoView?.({block:'start',behavior:'smooth'});return}
else if(a==='cal-close-day')calDayOpen=false;
else if(a==='cal-view'){calView=v;calDayOpen=false}
else if(a==='cal-today'){month=new Date(day.slice(0,7)+'-01T12:00:00');selectedDay=day;calView='Month';calDayOpen=false}
else if(a==='cal-prev'||a==='cal-next'){const d=a==='cal-prev'?-1:1;gotoMonth(month.getFullYear()+(calView==='Year'?d:0),month.getMonth()+(calView!=='Year'?d:0))}
else if(a==='cal-open-month'){gotoMonth(month.getFullYear(),id);calView='Month'}
else if(a==='month-prev'||a==='month-next')month=new Date(month.getFullYear(),month.getMonth()+(a==='month-prev'?-1:1),1);
else if(a==='del-event')events=events.filter(x=>x.id!==id);
else if(a==='del-habit')habits=habits.filter(x=>x.id!==id);
else if(a==='del-food'&&tab==='Food Diary'&&foodEdit){const f=foods.find(x=>x.id===id);if(f&&confirm('Remove '+f.name+' from the diary?'))foods=foods.filter(x=>x.id!==id);}
else if(a==='money-paid'){const x=money.find(x=>x.id===id);x.paid=!x.paid}
else if(a==='del-money')money=money.filter(x=>x.id!==id);

else if(a==='vault-show'&&vault&&vaultItems.some(x=>x.id===id))shown.has(id)?shown.delete(id):shown.add(id);
else if(a==='del-vault'&&vault&&vaultEdit){const x=vaultItems.find(x=>x.id===id);if(x)return form('Delete login?','vault-delete','<label class="row full"><input type="checkbox" name="confirmation" value="yes" required> Permanently delete this login</label>',id)}
else if(a==='clear-goal')goal='';
closeForm();render();
});
root.addEventListener('click',ev=>{if(tab==='Calendar'&&calDayOpen&&!ev.target.closest('.calendar,#cal-day-detail,#sky-form,.calendar-tools,.calendar-mobile-filters,.calendar-quick-actions,.calendar-agenda-day,[data-a="add-event"],[data-a="workspace-result"]')){calDayOpen=false;render()}});
root.addEventListener('change',ev=>{if(vaultRotating||financeBusy)return;const el=ev.target,a=el.dataset.a,v=el.dataset.v,id=Number(v);if(!a)return;
if(a==='vault-file'&&vault&&vaultImport){const file=el.files?.[0],run=++vaultImportRun;if(!file)return;if(file.size>524288){vaultImportError='CSV exceeds 512 KB.';vaultPreview=[];return render()}file.text().then(text=>{if(vault&&vaultImport&&run===vaultImportRun){try{vaultPreview=parseVaultCSV(text);vaultImportError=''}catch(err){vaultPreview=[];vaultImportError=err.message}render()}}).catch(()=>{if(vault&&run===vaultImportRun){vaultImportError='Could not read CSV.';render()}});return}
if(a==='vault-import-check'&&vault&&vaultImport){const x=vaultPreview[id];if(x&&!x.duplicate)x.selected=el.checked;return render()}
if(a==='vault-cat'&&vault&&vaultEdit){const x=vaultItems.find(y=>y.id===id);if(x&&vcats.includes(el.value)){x.category=el.value;if(vaultFilters.size)vaultFilters.add(el.value)}shown.clear();return render()}
if(a==='shopping-check'){const x=shopping.find(x=>x.id===id);if(x)x.done=el.checked;return render()}
if(a==='mobile-habit-check'){setHabitCompletion(habits.find(x=>x.id===id),day,el.checked);return render()}
if(a==='mobile-style'&&mobileEdit){const x=dashboardCatalog().find(t=>t.id===v),i=Number(el.value);if(x&&Number.isInteger(i)&&i>=0&&i<mobileTileVariants(x).length)mobileConfig.styles[v]=i;return render()}
if(a==='mobile-scope'&&mobileEdit){if(['All',...freqs].includes(el.value))mobileConfig.scope=el.value;return render()}
if(a==='dash-position'){moveDashboardTile(v,Number(el.value));return render()}
if(a==='explorer-upload'&&(tab==='Project Files'||tab==='Projects')){return uploadProjectFiles(id,[...(el.files||[])],fileFolder)}
if(a==='project-file-upload'&&tab==='Projects'){return uploadProjectFiles(id,[...(el.files||[])])}
if(a==='project-file-search'){fileSearch=el.value;fileSelected.clear();return render()}
if(a==='project-file-filter'){fileFolder='';fileFilter=el.value;fileSelected.clear();return render()}
if(a==='project-file-category'){fileCategory=el.value;fileSelected.clear();return render()}
if(a==='project-file-select'){if(fileRows().some(f=>f.id===v)){if(el.checked)fileSelected.add(v);else fileSelected.delete(v)}return render()}
if(a==='dash-scope'){dashScopes.habits=el.value;return render()}
if(a==='dash-view'){const t=dashboardCatalog().find(x=>x.id===v),i=Number(el.value);if(t&&Number.isInteger(i)&&i>=0&&i<tileVariants(t).length){dashViews[v]=i;dashWidths[v]=widgetDefaultWidth(tileVariants(t)[i],i);render()}return}
if(a==='food-widget-metric'||a==='food-widget-width'){if(!foodEdit)return;const w=foodWidgets.find(x=>x.id===id);if(w){if(a==='food-widget-metric'&&Object.hasOwn(foodMetrics,el.value))w.metric=el.value;if(a==='food-widget-width'&&['1','2','3'].includes(el.value))w.width=Number(el.value);render()}return}
if(financePrivate&&(a.startsWith('finance-')||a.startsWith('money-')||a.startsWith('import-')))return;
if(a==='money-repeat'){updateFinanceTiming(el);return}
if(a==='finance-month'){if(/^\d{4}-\d{2}$/.test(el.value)&&importDate(el.value+'-01')&&Number(el.value.slice(0,4))>=1900&&Number(el.value.slice(0,4))<=2200)financeMonth=el.value;return render()}
if(a==='finance-filter'){financeFilter=el.value;return render()}
if(a==='finance-status'){financeStatus=el.value;return render()}
if(a==='finance-payment-type'){if(['All types',...moneyTypes].includes(el.value))financePaymentType=el.value;return render()}
if(a==='finance-category'){financeCategory=el.value;return render()}
if(a==='finance-search'){financeSearch=el.value;return render()}
if(a==='finance-tile'){const i=Number(v);if(i>=0&&i<financeTiles.length&&financeTileCatalog().some(x=>x[0]===el.value)){const old=financeTiles[i],j=financeTiles.indexOf(el.value);financeTiles[i]=el.value;if(j>=0&&j!==i)financeTiles[j]=old;render()}return}
if(a==='finance-insight'){if(financeEdit&&Object.hasOwn(financeInsightLabels,v)){financeInsights=financeInsights.filter(x=>x!==v);if(el.checked)financeInsights.push(v)}return render()}
if(a==='money-cat'){const x=money.find(y=>y.id===id);if(x&&fcats.includes(el.value))x.cat=el.value;return render()}
if(a==='import-check'){if(importRows[id])importRows[id].selected=el.checked;return render()}
if(a==='import-category'){if(importRows[id]&&fcats.includes(el.value))importRows[id].cat=el.value;return render()}
if(a==='finance-file'){const f=el.files&&el.files[0],run=++importRun;if(!f)return;if(f.size>1024*1024||!f.name.toLowerCase().endsWith('.csv')){importRows=[];importError='Select a CSV file no larger than 1 MB.';return render()}f.text().then(t=>{if(run===importRun&&financeImport&&tab==='Finances')loadStatement(t,f.name)}).catch(()=>{if(run===importRun&&financeImport){importRows=[];importError='Unable to read this file.';render()}});return}
if(a==='layout-select')return loadLayout(el.value);
if(a==='cal-month'){gotoMonth(month.getFullYear(),Number(el.value));return render()}
if(a==='cal-year'){gotoMonth(Number(el.value),month.getMonth());return render()}
if(a==='cal-type'){calType=el.value;return render()}
if(a==='project-file'){const f=el.files?.[0];if(!f)return;if(f.size>200000){msg('File too large.');return}f.text().then(t=>{const target=el.form?.querySelector('[name=text]');if(target)target.value=t}).catch(()=>msg('Unable to read file.'));return}
if(a==='cal-category'){calCategory=el.value;return render()}
if(a==='task-cat-filter'){taskCatFilter=el.value;return render()}
if(a==='note-cat-filter'){noteCatFilter=el.value;if(!visibleNotes().some(x=>x.id===selectedNote)){selectedNote=null;wideDetail=false}return render()}
if(a==='sidebar-position'){moveSidebar(v,Number(el.value));return render()}
if(a==='sidebar-toggle'){if(el.checked)hiddenTabs.delete(v);else hiddenTabs.add(v);return render()}
if(a==='project-cat-filter'){projectCatFilter=el.value;if(!projects.some(x=>x.id===selectedProject&&(projectCatFilter==='All categories'||x.cat===projectCatFilter))){selectedProject=null;wideDetail=false}return render()}
if(a==='project-cat'){projects.find(x=>x.id===id).cat=el.value;if(projectCatFilter!=='All categories')projectCatFilter=el.value;return render()}
if(a==='event-cat'){const x=events.find(x=>x.id===id);if(x&&!x.contactId)x.cat=el.value;return render()}
if(a==='habit-cat'){habits.find(x=>x.id===id).cat=el.value;if(habitCatFilters.size)habitCatFilters.add(el.value);return render()}

if(a==='preview-meal')return showMealPreview(el.value);
if(a==='task-done')tasks.find(x=>x.id===id).done=el.checked;
else if(a==='project-substep'||a==='task-substep'){const [pid,i,j]=v.split(':').map(Number),sub=(a==='task-substep'?tasks:projects).find(x=>x.id===pid)?.steps[i]?.substeps?.[j];if(sub)sub.done=el.checked}
else if(a==='task-step'||a==='project-step'){const [i,j]=v.split(':').map(Number);const t=(a==='task-step'?tasks:projects).find(x=>x.id===i);t.steps[j].done=el.checked}
else if(a==='task-cat')tasks.find(x=>x.id===id).cat=el.value;
else if(a==='note-cat'){notes.find(x=>x.id===id).cat=el.value;if(noteCatFilter!=='All folders')noteCatFilter=el.value}
else if(a==='habit-history-check'){const [hid,date]=v.split(':');setHabitCompletion(habits.find(x=>x.id===Number(hid)),date,el.checked)}
else if(a==='habit-check'){setHabitCompletion(habits.find(x=>x.id===id),habitDay,el.checked)}
else if(a==='habit-freq'){const h=habits.find(x=>x.id===id);if(h.freq!==el.value){h.historyByFreq??={};h.historyByFreq[h.freq]=h.checks;h.freq=el.value;h.checks=h.historyByFreq[h.freq]||{};delete h.historyByFreq[h.freq]}if(habitFreqFilters.size)habitFreqFilters.add(el.value)}
else if(a==='habit-date'){if(el.value&&el.value<=day)habitDay=el.value}
else if(a==='food-date'){if(importDate(String(el.value||''))){foodDay=el.value;foodPicker=false;foodMeal='';closeForm()}}
else if(a==='note-body'||a==='project-body'||a==='project-instructions'||a==='task-instructions')return;
render()});
root.addEventListener('input',ev=>{if(vaultRotating||financeBusy)return;const el=ev.target,a=el.dataset.a,id=Number(el.dataset.v);if(a==='workspace-search'){searchQuery=el.value;updateSearchResults();return}if(a==='note-body')notes.find(x=>x.id===id).body=el.value;if(a==='project-body')projects.find(x=>x.id===id).body=el.value;if(a==='project-instructions'||a==='task-instructions'){const [pid,i]=el.dataset.v.split(':').map(Number),step=(a==='task-instructions'?tasks:projects).find(x=>x.id===pid)?.steps[i];if(step)step.instructions=el.value}if(['note-body','project-body','project-instructions','task-instructions'].includes(a)&&ready)queueSave()});
root.addEventListener('toggle',ev=>{const el=ev.target;if(el.dataset?.quickGroup){if(el.open)quickCalOpen.add(el.dataset.quickGroup);else quickCalOpen.delete(el.dataset.quickGroup)}},true);
root.addEventListener('submit',ev=>{ev.preventDefault();if(vaultRotating||financeBusy)return;const f=ev.target,k=f.dataset.kind,ctx=f.dataset.ctx,d=Object.fromEntries(new FormData(f));if(k==='bookmark'){const name=String(d.name||'').trim(),body=String(d.body||'').trim(),url=bookmarkURL(body);if(!name||!url||name.length>300||body.length>20000){msg('Enter a name and HTTP(S) link on the first line.');return}if(bookmarks.some(b=>b.id!==Number(ctx)&&bookmarkURL(b.body)===url)){msg('Bookmark already saved.');return}const old=bookmarks.find(b=>b.id===Number(ctx));if(old)Object.assign(old,{name,body});else{let id=next++;while(bookmarks.some(b=>b.id===id))id=next++;bookmarks.push({id,name,body})}closeForm();render();return}if(k==='contact'){const c=Object.fromEntries(contactKeys.map(k=>[k,String(d[k]||'').trim()]));if(!c.name||c.birthday&&!importDate(c.birthday)){msg('Enter a name and valid birthday.');return}const existing=contacts.find(x=>x.id===Number(ctx));if(existing)Object.assign(existing,c);else{if(contacts.length>=2000)return msg('Maximum 2000 contacts.');contacts.push({id:next++,...c})}reconcileContacts();closeForm();render();return}
if(k==='shopping-add'){const name=String(d.name||'').trim();if(!name||name.length>160)return;if(shopping.length>=500){msg('Shopping list is full. Clear checked items first.');return}shopping.push({id:next++,name,done:false});render();msg('Item added · check save status.');return}if(k==='archive-delete'){if(d.confirmation!=='DELETE'){msg('Type DELETE to confirm.');return}const [kind,raw]=ctx.split(':');archivedRecords=archivedRecords.filter(a=>!(a.kind===kind&&a.record.id===Number(raw)));closeForm();return render()}
if(k==='explorer-folder-form'){const [projectKey,path,action]=JSON.parse(ctx);if(action==='delete'&&d.confirmation!=='yes')return;return explorerMutation('folder',{projectKey,path,action,name:d.name,confirm:action==='delete'?'DELETE':''})}
if(k==='explorer-file-move-form'){if(!d.folder){msg('Choose a destination folder.');return}let folder;try{folder=JSON.parse(d.folder)}catch{msg('Invalid destination.');return}return explorerMutation('edit',{action:'move-many',ids:JSON.parse(ctx),folder})}
if(k==='explorer-file-form'){const [id,action]=JSON.parse(ctx);return explorerMutation('edit',{id,action,name:d.name,folder:d.folder})}
if(k==='project-note'||k==='project-note-delete'){const [pid,nid]=ctx.split(':').map(Number),p=projects.find(x=>x.id===pid);if(!p)return;p.projectNotes??=[];const n=p.projectNotes.find(x=>x.id===nid);if(k==='project-note-delete'){if(d.confirmation!=='yes'||!n)return;p.projectNotes=p.projectNotes.filter(x=>x.id!==nid)}else{const name=d.name?.trim();if(!name||name.length>150||String(d.body||'').length>20000)return;if(n)Object.assign(n,{name,body:d.body||''});else {if(p.projectNotes.length>=100){msg('Maximum 100 project notes.');return}p.projectNotes.push({id:next++,name,body:d.body||''})}}closeForm();return render()}
if(k==='project-file-delete'){if(d.confirmation==='yes'&&(tab==='Projects'||tab==='Project Files')){closeForm();return deleteProjectFile(ctx)}return}
if(k==='countdown'){const name=d.name?.trim(),date=importDate(d.date||''),existing=countdowns.find(c=>c.id===Number(ctx));if(!name||!date||name.length>100){msg('Enter a name and valid date.');return}if(existing)Object.assign(existing,{name,date});else{if(countdowns.length>=100){msg('Maximum 100 countdowns.');return}countdowns.push({id:next++,name,date})}closeForm();render();msg('Countdown saved. Add its widget in Overview Customise.');return}
if(k==='countdown-remove'){if(d.confirmation!=='yes')return;const key='countdown-'+Number(ctx);countdowns=countdowns.filter(c=>c.id!==Number(ctx));dashboardTiles=dashboardTiles.filter(x=>x!==key);mobileConfig.tiles=mobileConfig.tiles.filter(x=>x!==key);for(const l of layouts)l.tiles=l.tiles.filter(x=>x!==key);closeForm();return render()}
if(k==='finance-access')return unlockFinance(d);if(k==='finance-change')return changeFinancePIN(d);if(financePrivate&&(['money','finance-stop','finance-remove','financeprefs'].includes(k)||k==='category'&&ctx.split(':')[0]==='finances'))return;
if(k==='chrome-vault-pair')return chromeVaultPair(d.pass);if(k==='vault-change-pin')return changeVaultPIN(d);if(k==='vault-access')return unlockVault(d);if(k==='vault-delete'){if(vault&&vaultEdit&&d.confirmation==='yes'){vaultItems=vaultItems.filter(x=>x.id!==Number(ctx));shown.delete(Number(ctx));closeForm();render()}return}if(k==='workspace-reset'){if(d.confirmation!=='RESET'){msg('Type RESET to confirm.');return}return resetWorkspace()}if(d.name&&!d.name.trim())return;let id=next++;
if(k==='vault-category-remove'){if(!vault||!vaultEdit||tab!=='Password Vault')return;const old=vcats[Number(ctx)],target=d.target;if(!old||old===target||!vcats.includes(target)||vcats.length<2)return;for(const x of vaultItems)if(x.category===old)x.category=target;if(prefs.vaultDefault===old)prefs.vaultDefault=target;deleteCategory('vault',Number(ctx));vaultPreview=[];vaultImport=false;shown.clear();closeForm();render();return}
if(k==='category'){const [key,i]=ctx.split(':');if(key==='vault'&&!(vault&&vaultEdit&&tab==='Password Vault'))return;if(!categoryChange(key,i,d.name.trim())){msg('Choose a unique category name.');return}}
else if(k==='serverprefs'){if(['15','30','60'].includes(d.interval))prefs.serverRefresh=d.interval}
else if(k==='vaultprefs'){if(vault&&vaultEdit&&vcats.includes(d.category))prefs.vaultDefault=d.category}
else if(k==='profileprefs'){profileName=d.name.trim()||profileName;if(nav.some(x=>x[0]===d.startPage))prefs.startPage=d.startPage}
else if(k==='taskprefs'){if(cats.includes(d.category))taskDefault=d.category;if(['Normal','Urgent'].includes(d.priority))prefs.taskPriority=d.priority}
else if(k==='noteprefs')noteDefault=d.category;
else if(k==='habitprefs'){if(freqs.includes(d.frequency))habitDefault=d.frequency;if(hcats.includes(d.category))prefs.habitCategory=d.category;if(['7','14','30'].includes(d.history))prefs.historyPeriods=d.history;if(['Yes','No'].includes(d.xp))prefs.showXP=d.xp}
else if(k==='calprefs'){if(['Monday','Sunday'].includes(d.start))calendarStart=d.start;if(ecats.includes(d.category))prefs.calendarCategory=d.category;if(eventTypes.includes(d.type))prefs.calendarType=d.type}
else if(k==='projectprefs'){if(pcats.includes(d.category))prefs.projectCategory=d.category}
else if(k==='financeprefs'){if(moneyTypes.includes(d.type))prefs.financeType=d.type;if(fcats.includes(d.category))prefs.financeCategory=d.category;if(repeatTypes.includes(d.repeat))prefs.financeRepeat=d.repeat}
else if(k==='appearanceprefs')accent=d.accent;
else if(k==='layoutname'){const name=d.name.trim();if(!name||layouts.some(x=>x.id!==ctx&&x.name.toLowerCase()===name.toLowerCase())){msg('Choose a unique layout name.');return}layouts.find(x=>x.id===ctx).name=name}
else if(k==='layout'){const name=d.name.trim();if(!name||layouts.some(x=>x.name.toLowerCase()===name.toLowerCase())){msg('Choose a unique layout name.');return}const newId='layout-'+id;layouts.push({id:newId,name,tiles:[...dashboardTiles],widths:{...dashWidths},views:{...dashViews},scopes:{...dashScopes}});activeLayout=newId;dashEdit=false;dashAdd=false;closeForm();render();msg('Saved layout: '+name);return}
else if(k==='task'){tasks.push({id,name:d.name,cat:d.cat,urgent:d.priority==='Urgent',done:false,steps:[]});if(taskCatFilter!=='All categories')taskCatFilter=d.cat;if(filter&&d.priority!=='Urgent')filter=false;selectTask(id);if(isMobile())wideDetail=true}
else if(k==='step'||k==='projectstep'){const parent=(k==='step'?tasks:projects).find(x=>x.id===Number(ctx));if(!parent||!d.name?.trim())return;parent.steps.push({name:d.name.trim(),done:false});if(k==='projectstep')projectExpanded.add(ctx+':'+(parent.steps.length-1));else if(tab==='My Tasks'){if(taskPanelMode!=='all')selectTask(parent.id);render();document.querySelector?.('[data-kind="step"][data-ctx="'+e(ctx)+'"] input')?.focus();return}}
else if(k==='tasksubstep'){const [pid,i]=ctx.split(':').map(Number),step=tasks.find(x=>x.id===pid)?.steps[i];if(step&&d.name?.trim()){step.substeps??=[];step.substeps.push({name:d.name.trim(),done:false});taskExpanded.add(ctx)}}
else if(k==='projectsubstep'){const [pid,i]=ctx.split(':').map(Number),step=projects.find(x=>x.id===pid)?.steps[i];if(step&&tab==='Projects'&&selectedProject===pid&&projectExpanded.has(ctx)&&d.name?.trim()){step.substeps??=[];step.substeps.push({name:d.name.trim(),done:false});projectExpanded.add(ctx);render();document.querySelector?.('[data-kind="projectsubstep"][data-ctx="'+e(ctx)+'"] input')?.focus();return}}
else if(k==='adventure-reset'){if(d.confirmation!=='RESET'){msg('Type RESET to confirm.');return}resetAdventure(d.clearChecks==='yes');closeForm();render();msg('Adventure reset: level 1, 0 XP, no gear. Habit definitions kept.');return}
else if(k==='gear-claim'){const lvl=Number(ctx),r=adventureRewards.find(x=>x.level===lvl),item=adventureItems.find(x=>x.id===d.reward);if(!r||!item||item.level!==lvl||adventureClaims[lvl]||adventureLevel()<lvl||!adventureVictories[lvl]){msg('Reward is not available.');return}adventureClaims[lvl]=item.id;adventureEquipped[item.slot]=item.id;adventureOpen=true;battle=null}
else if(k==='remove-step'){const [kind,...nums]=ctx.split(':');if(d.confirmation!=='yes'||!['task','project'].includes(kind)||kind==='task'&&!taskEdit||kind==='project'&&!projectEdit)return;removeStep(kind,...nums.map(Number))}
else if(k==='rename-step'){const [kind,...nums]=ctx.split(':'),step=getStep(kind,...nums.map(Number));if(step&&d.name?.trim())step.name=d.name.trim()}
else if(k==='rename-record'){const [kind,raw]=ctx.split(':'),list={task:tasks,project:projects,habit:habits}[kind],x=list?.find(y=>y.id===Number(raw));if(x&&d.name?.trim())x.name=d.name.trim()}
else if(k==='remove-record'){if(d.confirmation!=='DELETE'){msg('Type DELETE to confirm.');return}const [kind,raw]=ctx.split(':'),id=Number(raw);if(kind==='tasks')tasks=tasks.filter(x=>x.id!==id);else if(kind==='notes'){notes=notes.filter(x=>x.id!==id);if(selectedNote===id)selectedNote=null}else if(kind==='projects'){projects=projects.filter(x=>x.id!==id);if(selectedProject===id){selectedProject=null;wideDetail=false}}else if(kind==='habits')habits=habits.filter(x=>x.id!==id);else if(kind==='events')events=events.filter(x=>x.id!==id)}
else if(k==='edit-event'){const x=events.find(y=>y.id===Number(ctx));if(x?.contactId){msg('Edit this birthday in Contacts.');return}if(!x||!validCalendarEntry(d)){msg('Enter a valid title, date and category.');return}if(x){Object.assign(x,{name:d.name.trim(),type:d.type,date:d.date,cat:d.cat,repeat:d.type==='Birthday'?'Yearly':d.repeat});selectedDay=x.date;month=new Date(x.date.slice(0,7)+'-01T12:00:00');calDayOpen=true;calView='Month';if(calType!=='All types')calType=x.type;if(calCategory!=='All categories')calCategory=x.cat}}
else if(k==='note'){if(d.cat==='Bookmarks'&&!ncats.includes(d.cat))ncats.push(d.cat);notes.push({id,name:d.name,cat:d.cat,body:d.body,urgent:false});selectedNote=id;if(isMobile())wideDetail=true}
else if(k==='rename')notes.find(x=>x.id===Number(ctx)).name=d.name;
else if(k==='projectimport'){let parsed;try{parsed=parseProjectText(d.text)}catch(err){msg(err.message);return}if(!pcats.includes(d.cat)){msg('Choose a valid category.');return}projects.push({id,...parsed,cat:d.cat});selectedProject=id;projectCatFilter='All categories';archiveView=false;projectExpanded.clear();if(isMobile())wideDetail=true}
else if(k==='project'){projects.push({id,name:d.name,body:d.body,cat:d.cat,steps:[]});selectedProject=id;if(isMobile())wideDetail=true;if(projectCatFilter!=='All categories')projectCatFilter=d.cat}
else if(k==='calendarwidget'){const w={id:ctx?Number(ctx):id,title:d.name,type:d.type,cat:d.cat,days:Number(d.days),width:Number(d.width)};if(ctx)calendarWidgets=calendarWidgets.map(x=>x.id===w.id?w:x);else calendarWidgets.push(w)}
else if(k==='quick-event'){if(!d.name?.trim()||!importDate(d.date)||!ecats.includes(d.cat)||!eventTypes.includes(d.type)||!['One-off','Yearly'].includes(d.repeat)){msg('Enter a valid name, date and category.');return}events.push({id,date:d.date,name:d.name.trim(),type:d.type,cat:d.cat,repeat:d.type==='Birthday'?'Yearly':d.repeat});if(d.type==='To-do')tasks.push({id:next++,name:d.name.trim(),cat:taskDefault,urgent:false,done:false,steps:[]});}
else if(k==='event'){if(!validCalendarEntry(d)){msg('Enter a valid title, date and category.');return}events.push({id,date:d.date,name:d.name.trim(),type:d.type,cat:d.cat,repeat:d.type==='Birthday'?'Yearly':d.repeat||'One-off'});selectedDay=d.date;calDayOpen=true;month=new Date(d.date.slice(0,7)+'-01T12:00:00');calView='Month';if(calType!=='All types')calType=d.type;if(calCategory!=='All categories')calCategory=d.cat;if(d.type==='To-do')tasks.push({id:next++,name:d.name.trim(),cat:taskDefault,urgent:false,done:false,steps:[]})}
else if(k==='habit'){const fd=new FormData(f),categories=fd.getAll('categories').filter(c=>hcats.includes(c)),days=weekDays.filter(x=>fd.getAll('days').includes(x));if(!categories.length&&hcats.includes(d.cat))categories.push(d.cat);if(!categories.length||!freqs.includes(d.freq)||d.freq==='Selected days'&&!days.length){msg('Choose categories and at least one day for Selected days.');return}let h=ctx?habits.find(x=>x.id===Number(ctx)):null;if(ctx&&!h)return;
 if(!h){h={id,checks:{}};habits.push(h)}if(h.freq&&h.freq!==d.freq){h.historyByFreq??={};h.historyByFreq[h.freq]=h.checks;h.checks=h.historyByFreq[d.freq]||{};delete h.historyByFreq[d.freq]}
 Object.assign(h,{name:d.name.trim(),freq:d.freq,cat:categories[0],categories,days,time:habitTimes.includes(d.time)?d.time:'Anytime'});if(habitFreqFilters.size)habitFreqFilters.add(h.freq);if(habitCatFilters.size)categories.forEach(x=>habitCatFilters.add(x));if(habitTimeFilters.size)habitTimeFilters.add(h.time)}
else if(k==='empty'){closeForm();return}
else if(k==='savedmeal'){const fd=new FormData(f),ns=fd.getAll('ingredient'),cs=fd.getAll('ingredientKcal');if(!ns.length||ns.some(x=>!x.trim())||cs.some(x=>x===''||!Number.isFinite(Number(x))||Number(x)<0)){msg('Enter valid names and calories for each ingredient.');return}const meal={id:ctx?Number(ctx):id,name:d.name.trim(),items:ns.map((x,i)=>({name:x.trim(),kcal:Number(cs[i]),...readMacros(Object.fromEntries(macroKeys.map(k=>[k,fd.getAll('ingredient'+k)[i]])))}))};if(ctx)savedMeals=savedMeals.map(x=>x.id===meal.id?meal:x);else savedMeals.push(meal)}
else if(k==='logmeal'){const m=savedMeals.find(x=>x.id===Number(d.mealId));if(m)m.items.forEach(x=>foods.push({id:next++,date:foodDay,meal:ctx,name:x.name+' ('+m.name+')',kcal:x.kcal,...Object.fromEntries(macroKeys.map(k=>[k,x[k]??null]))}));}
else if(k==='food'||k==='foodedit'){let macros;try{macros=readMacros(d)}catch(err){msg(err.message);return}const kcal=Number(d.kcal),name=String(d.name||'').trim();if(!name||name.length>300||d.kcal===''||!Number.isFinite(kcal)||kcal<0){msg('Enter a food name and valid calories.');return}if(k==='food'){if(!meals.includes(ctx)||!importDate(foodDay))return;foods.push({id,date:foodDay,meal:ctx,name,kcal,...macros})}else{const f=foods.find(x=>x.id===Number(ctx));if(f){const date=d.date||f.date,meal=d.meal||f.meal;if(!importDate(date)||!meals.includes(meal)){msg('Choose a valid meal and diary date.');return}Object.assign(f,{name,kcal,date,meal,...macros});foodDay=date}}}
else if(k==='money'){if(ctx&&!financeEdit)return;if(!saveMoney(d,ctx,id))return}
else if(k==='finance-payment'){const [raw,date]=ctx.split(':');if(!updatePaymentStatus(Number(raw),date,d.status))return}
else if(k==='finance-stop'){if(!financeEdit)return;const x=money.find(m=>m.id===Number(ctx)),end=importDate(d.end||'');if(!x||!recurring(x)||!end||end<x.date||Object.keys(x.payments||{}).some(date=>date>end&&paymentRecord(x,date))){msg('Choose an end date after all recorded payments.');return}x.end=end}
else if(k==='finance-remove'){if(tab!=='Finances'||!financeEdit||financePrivate||d.confirmation!=='yes')return;money=money.filter(x=>x.id!==Number(ctx))}
else if(k==='goal'){if(d.goal!==''&&(!Number.isFinite(Number(d.goal))||Number(d.goal)<=0)){msg('Enter a positive calorie goal or leave blank.');return}goal=d.goal?Number(d.goal):'';return go('Food Diary')}
else if(k==='vault'){if(!vault||!vaultKey||!vcats.includes(d.cat)||!d.name?.trim()||!d.secret)return;const existing=ctx?vaultItems.find(x=>x.id===Number(ctx)):null;if(ctx&&(!existing||!vaultEdit))return;const record={id:existing?.id||id,name:d.name.trim(),user:d.user||'',category:d.cat,secret:d.secret,url:d.url||'',kind:d.entryKind==='secret'?'secret':'login'};if(existing)Object.assign(existing,record);else vaultItems.push(record);if(vaultFilters.size)vaultFilters.add(d.cat);shown.clear()}
closeForm();render();msg('Change made · check save status.');
});
root.addEventListener('dragstart',ev=>{const x=ev.target.closest('[draggable=true]');if(!x)return;drag={kind:x.dataset.kind,id:['dashboard','sidebar'].includes(x.dataset.kind)?x.dataset.id:Number(x.dataset.id)};ev.dataTransfer.effectAllowed='move';ev.dataTransfer.setData('text/plain',String(drag.id))});
root.addEventListener('dragover',ev=>{const x=ev.target.closest('[draggable=true]');if(x&&drag&&x.dataset.kind===drag.kind){ev.preventDefault();x.classList.add('drop')}});
root.addEventListener('dragleave',ev=>{const x=ev.target.closest('[draggable=true]');if(x&&!x.contains(ev.relatedTarget))x.classList.remove('drop')});
root.addEventListener('drop',ev=>{if(vaultRotating||financeBusy){ev.preventDefault();return}const x=ev.target.closest('[draggable=true]');if(!x||!drag||x.dataset.kind!==drag.kind)return;ev.preventDefault();if(drag.kind==='sidebar'){moveSidebar(drag.id,sidebarOrder.indexOf(x.dataset.id));drag=null;return saveSidebarOrder()}if(drag.kind==='dashboard'){moveDashboardTile(drag.id,dashboardTiles.indexOf(x.dataset.id));drag=null;return render()}let a=arrFor(drag.kind),visible=drag.kind==='task'?visibleTasks():drag.kind==='note'?visibleNotes():checkedOrderList(drag.kind,drag.id),i=visible.findIndex(y=>y.id===drag.id),j=visible.findIndex(y=>y.id===Number(x.dataset.id));if(i>=0&&j>=0&&i!==j){const positions=visible.map(y=>a.indexOf(y)),[item]=visible.splice(i,1);visible.splice(j,0,item);positions.forEach((p,k)=>{a[p]=visible[k]})}drag=null;render()});
root.addEventListener('dragend',()=>{drag=null;root.querySelectorAll('.drop').forEach(x=>x.classList.remove('drop'))});

let ready=false,revision=0,savedJSON='',saveTimer=null,saving=null,conflict=false,leaving=false;
function snapshot(){saveLayout();return {schemaVersion:3,shopping,contacts,bookmarks,mobileConfig,sidebarOrder,countdowns,adventureReset,adventureVictories,adventureClaims,adventureEquipped,habitView,archivedRecords,prefs:financeCipher?financePublicPrefs():prefs,dashScopes,calendarWidgets,foodWidgets,next, tasks, notes, projects, events, habits, savedMeals, foods, money:financeCipher?[]:money,financeCipher, vaultItems:vaultCipher?[]:vaultLegacy, vaultCipher, financePrivate:true, layouts, activeLayout, dashboardTiles, dashWidths, dashViews, profileName, accent, taskDefault, noteDefault, habitDefault, calendarStart, goal, financeTiles:financeCipher?[]:financeTiles, financeInsights:financeCipher?[]:financeInsights, cats, ncats, meals, pcats, ecats, hcats, fcats:financeCipher?[]:fcats, vcats,hiddenTabs:[...hiddenTabs]}}
function applyState(state){bookmarks=Array.isArray(state.bookmarks)?state.bookmarks:[];contacts=Array.isArray(state.contacts)?state.contacts:[];shopping=Array.isArray(state.shopping)?state.shopping.filter(x=>x&&Number.isSafeInteger(x.id)&&typeof x.name==='string'&&x.name.trim()).map(x=>({id:x.id,name:x.name,done:x.done===true})):[];sidebarOrder=[...new Set([...(Array.isArray(state.sidebarOrder)?state.sidebarOrder.filter(n=>nav.some(([label])=>label===n)):[]),...nav.map(([n])=>n)])];countdowns=Array.isArray(state.countdowns)?state.countdowns.filter(c=>Number.isInteger(c.id)&&typeof c.name==='string'&&typeof c.date==='string'&&importDate(c.date)):[];battle=null;const reset=state.adventureReset;adventureReset=reset&&typeof reset.date==='string'&&importDate(reset.date)?{date:reset.date,skipCurrent:Array.isArray(reset.skipCurrent)?reset.skipCurrent.filter(x=>typeof x==='string'):[],skipFoodToday:!!reset.skipFoodToday,habitBackfills:Array.isArray(reset.habitBackfills)?[...new Set(reset.habitBackfills.filter(x=>typeof x==='string'&&/^\d+:(Daily|Weekly|Monthly|Selected days):\d{4}-\d{2}(-\d{2})?$/.test(x)))]:[]}:null;adventureVictories={};adventureClaims={};adventureEquipped={};for(const r of adventureRewards){const id=state.adventureClaims?.[r.level];if(r.choices.some(c=>c[0]===id)){adventureClaims[r.level]=id;adventureVictories[r.level]={date:'',turns:0}}const win=state.adventureVictories?.[r.level];if(win&&typeof win==='object')adventureVictories[r.level]={date:typeof win.date==='string'?win.date:'',turns:Number(win.turns)||0}}for(const x of ownedGear()){if(state.adventureEquipped?.[x.slot]===x.id)adventureEquipped[x.slot]=x.id}habitView=state.habitView==='Month'?'Month':'Week';archivedRecords=Array.isArray(state.archivedRecords)?state.archivedRecords:[];if(Object.hasOwn(state,"next")) next=state.next;
if(Object.hasOwn(state,"tasks")) tasks=state.tasks;
if(Object.hasOwn(state,"notes")) notes=state.notes;
if(Object.hasOwn(state,"projects")) projects=state.projects;
if(Object.hasOwn(state,"events")) events=state.events;
if(Object.hasOwn(state,"habits")) habits=state.habits;
if(Object.hasOwn(state,"savedMeals")) savedMeals=state.savedMeals;
if(Object.hasOwn(state,"foods")) foods=state.foods;
financeCipher=state.financeCipher||null;resetFinance();if(!financeCipher&&Object.hasOwn(state,"money")) money=state.money;
vaultCipher=state.vaultCipher||null;vaultLegacy=vaultCipher?[]:(Array.isArray(state.vaultItems)?state.vaultItems:[]);vaultItems=[];financePrivate=true;
if(Object.hasOwn(state,"layouts")) layouts=state.layouts;
if(Object.hasOwn(state,"activeLayout")) activeLayout=state.activeLayout;
if(Object.hasOwn(state,"dashboardTiles")) dashboardTiles=state.dashboardTiles;
if(Object.hasOwn(state,"dashWidths")) dashWidths=state.dashWidths;
if(state.dashViews&&typeof state.dashViews==="object")dashViews=state.dashViews;else dashViews={...(layouts.find(x=>x.id===activeLayout)?.views||{})};
if(Object.hasOwn(state,"profileName")) profileName=state.profileName;
if(Object.hasOwn(state,"accent")) accent=state.accent;
if(Object.hasOwn(state,"taskDefault")) taskDefault=state.taskDefault;
if(Object.hasOwn(state,"noteDefault")) noteDefault=state.noteDefault;
if(Object.hasOwn(state,"habitDefault")) habitDefault=state.habitDefault;
if(Object.hasOwn(state,"calendarStart")) calendarStart=state.calendarStart;
if(Object.hasOwn(state,"goal")) goal=state.goal;
if(Array.isArray(state.financeTiles)) financeTiles=mergeBillTiles(state.financeTiles);financeInsights=Array.isArray(state.financeInsights)?[...new Set(state.financeInsights.filter(x=>Object.hasOwn(financeInsightLabels,x)))]:Object.keys(financeInsightLabels);
if(Array.isArray(state.cats)) cats.splice(0,cats.length,...state.cats);
if(Array.isArray(state.ncats)) ncats.splice(0,ncats.length,...state.ncats);
if(Array.isArray(state.meals)) meals.splice(0,meals.length,...state.meals);
if(Array.isArray(state.pcats)) pcats.splice(0,pcats.length,...state.pcats);
if(Array.isArray(state.ecats)) ecats.splice(0,ecats.length,...state.ecats);
if(Array.isArray(state.hcats)) hcats.splice(0,hcats.length,...state.hcats);
if(Array.isArray(state.fcats)) fcats.splice(0,fcats.length,...state.fcats);
if(Array.isArray(state.vcats)&&state.vcats.some(c=>typeof c==='string'&&c.trim())) vcats.splice(0,vcats.length,...new Set(state.vcats.filter(c=>typeof c==='string'&&c.trim())));
if(Array.isArray(state.hiddenTabs))hiddenTabs=new Set(state.hiddenTabs);
if(state.prefs&&typeof state.prefs==='object')for(const key of Object.keys(defaultPrefs)){if(typeof state.prefs[key]==='string')prefs[key]=state.prefs[key]}
if(!['15','30','60'].includes(prefs.serverRefresh))prefs.serverRefresh='30';if(!vcats.includes(prefs.vaultDefault))prefs.vaultDefault=vcats.includes('Other')?'Other':vcats[0];if(!['7','14','30'].includes(prefs.historyPeriods))prefs.historyPeriods='7';
if(!nav.some(x=>x[0]===prefs.startPage))prefs.startPage='Overview';
dashScopes=state.dashScopes||{...(layouts.find(x=>x.id===activeLayout)?.scopes||{})};
if(Array.isArray(state.calendarWidgets))calendarWidgets=state.calendarWidgets;
if(Array.isArray(state.foodWidgets))foodWidgets=state.foodWidgets;
if(state.schemaVersion!==3){financeTiles=[...defaultFinanceTiles];for(const c of ['Bills','Rent'])if(!fcats.includes(c))fcats.push(c)}
 if(financeCipher)resetFinance();
 reconcileContacts();
 mobileConfig=mobileNormalize(state.mobileConfig);
}
function syncLabel(t){mobileSync=t;$('sky-sync').textContent=t;const el=$('mobile-sync');if(el)el.textContent=t;const dot=$('mobile-status-dot');if(dot?.dataset){dot.dataset.state=phoneStatus(t);dot.setAttribute('aria-label',t);dot.title=t}}
function queueSave(){if(!ready||conflict||leaving||vaultRotating||financeBusy)return;clearTimeout(saveTimer);saveTimer=setTimeout(()=>flushSave(),350)}
async function flushSave(){
 if(vaultPending)await vaultPending;if(vaultError||vaultBusy)return false;
 if(!ready||conflict)return false;clearTimeout(saveTimer);
 if(saving){await saving;return flushSave()}
 if(!await stageFinance())return false;
 if(saving){await saving;return flushSave()}
 if(conflict)return false;
 const data=snapshot(),serialized=JSON.stringify(data);if(serialized===savedJSON)return true;
 syncLabel('Saving…');
 saving=(async()=>{try{
 const res=await fetch('/api/state',{method:'POST',headers:{'Content-Type':'application/json','X-Skynet':'1'},body:JSON.stringify({revision,state:data})});
 if(res.status===401){leaving=true;location.replace('/');return false}
 if(res.status===409){conflict=true;syncLabel('Changed on another device. Reopen to load latest.');return false}
 if(!res.ok)throw Error('Save failed');const result=await res.json();revision=result.revision;savedJSON=serialized;syncLabel('Saved to SKYNET');return true
 }catch(e){syncLabel('Not saved · connection error');return false}})();
 const ok=await saving;saving=null;if(ok&&(financeDirty()||JSON.stringify(snapshot())!==savedJSON)&&!leaving)queueSave();return ok
}
let maintenanceBusy=false;
async function exportWorkspace(){if(maintenanceBusy||!ready)return;maintenanceBusy=true;try{if(!await flushSave()){msg('Save failed. Export cancelled.');return}location.assign('/api/export')}finally{maintenanceBusy=false}}
async function resetWorkspace(){if(maintenanceBusy||!ready)return;maintenanceBusy=true;try{if(!await flushSave()){msg('Save failed. Reset cancelled.');return}leaving=true;const res=await fetch('/api/reset',{method:'POST',headers:{'Content-Type':'application/json','X-Skynet':'1'},body:JSON.stringify({revision,confirmation:'RESET'})});if(!res.ok)throw Error('Reset could not be confirmed');location.replace('/')}catch(e){leaving=false;msg('Reset did not complete or could not be confirmed. Reload before trying again.')}finally{maintenanceBusy=false}}
async function boot(){
 try{const res=await fetch('/api/state',{cache:'no-store'});if(res.status===401){location.replace('/');return}if(!res.ok)throw Error('Load failed');const data=await res.json();revision=data.revision;if(data.state){applyState(data.state);savedJSON=JSON.stringify(data.state)}ready=true;syncLabel(data.state?'Saved to SKYNET':'Preparing empty workspace…');if(prefs.startPage!=='Overview'&&!hiddenTabs.has(prefs.startPage))tab=prefs.startPage;const shortcut=companionRoute(location.hash);if(shortcut){tab=shortcut.tab;if(shortcut.folder){noteCatFilter=shortcut.folder;selectedNote=null;nfilter=false;}/* Consume once so later reloads do not unexpectedly reopen a different page. */if(typeof history!=='undefined')history.replaceState(null,'',location.pathname+location.search);}render();if(tab==='Server'||tab==='Overview'&&needsServer())refreshServer();if(['Projects','Project Files','Server','Overview'].includes(tab))refreshFiles();if(!data.state)queueSave()}
 catch(e){document.getElementById('sky-page').textContent='Cannot load SKYNET Life. Reload to retry.';syncLabel('Offline')}
}
$('sky-lock').addEventListener('click',async()=>{if(leaving||vaultBusy||vaultRotating||financeBusy)return;leaving=true;const ok=await flushSave();if(!ok&&!confirm('Some changes may not be saved. Lock anyway?')){leaving=false;return}try{await fetch('/logout',{method:'POST',headers:{'X-Skynet':'1'}})}finally{location.replace('/')}});
root.addEventListener('input',()=>queueSave());
let priorMobile=isMobile();window.addEventListener('resize',()=>{clearTimeout(overviewResizeTimer);overviewResizeTimer=setTimeout(()=>{const changed=priorMobile!==isMobile();priorMobile=isMobile();if(ready&&(changed||!isMobile()&&tab==='Overview'&&overviewCapacity(overviewAvailableWidth())!==lastOverviewCapacity))render()},120)});
window.addEventListener('beforeunload',ev=>{if(vaultRotating||financeBusy||financeDirty()||ready&&!leaving&&(JSON.stringify(snapshot())!==savedJSON&&(!conflict||financeCipher&&JSON.stringify(financeCipher)!==JSON.stringify(JSON.parse(savedJSON||'{}').financeCipher)))){ev.preventDefault();ev.returnValue=''}});
let pulling=false;
async function refreshWorkspaceIfClean(){if(!ready||leaving||conflict||saving||pulling||financeKey||financeBusy||financePending||vault||vaultPending||vaultBusy||mobileEdit||dashEdit||habitEdit||taskEdit||projectEdit||noteEdit||foodEdit||financeEdit||$('sky-form')?.innerHTML||$('finance-add-form')?.innerHTML||document.activeElement?.matches?.('input,textarea,select,[contenteditable]')||JSON.stringify(snapshot())!==savedJSON)return;pulling=true;try{const res=await fetch('/api/state',{cache:'no-store'});if(res.status===401){leaving=true;location.replace('/');return}if(!res.ok)return;const data=await res.json();if(data.revision>revision&&data.state&&!saving&&!vault&&!financeKey&&!financeBusy&&!$('sky-form')?.innerHTML&&JSON.stringify(snapshot())===savedJSON){applyState(data.state);revision=data.revision;savedJSON=JSON.stringify(snapshot());syncLabel('Saved to SKYNET');render()}}catch(err){}finally{pulling=false}}
document.addEventListener?.('visibilitychange',()=>{if(document.hidden){if(financeKey&&!financeBusy)lockFinance();else if(!financeKey&&tab==='Finances'){financeGeneration++;closeForm()}}else{if(financeKey&&!financeBusy)lockFinance();else refreshWorkspaceIfClean()}});
for(const event of ['pointerdown','keydown'])root.addEventListener(event,()=>{if(financeKey)financeLastActivity=Date.now()});
setInterval(()=>{if(financeKey&&!financeBusy&&Date.now()-financeLastActivity>=5*60000)lockFinance()},15000);
setInterval(refreshWorkspaceIfClean,30000);
setInterval(async()=>{if(!ready||leaving)return;try{const res=await fetch('/api/session',{cache:'no-store'});if(res.status===401){leaving=true;location.replace('/')}}catch(e){}},30000);
setInterval(()=>{if(!ready||leaving)return;const today=localDay();if(today===day)return;const old=day;day=today;if(habitDay===old)habitDay=day;if(foodDay===old)foodDay=day;if(tab==='Overview'||tab==='Habit Tracker'||tab==='Food Diary')render()},60000);
let lastTouch=0;root.addEventListener('pointerdown',()=>{if(ready&&Date.now()-lastTouch>60000){lastTouch=Date.now();fetch('/api/touch',{method:'POST',headers:{'X-Skynet':'1'}}).then(r=>{if(r.status===401){leaving=true;location.replace('/')}}).catch(()=>{})}});
let financeDaySeen=localDay();
setInterval(()=>{const current=localDay();if(ready&&!leaving&&tab==='Finances'&&current!==financeDaySeen&&!$('sky-form')?.innerHTML&&!$('finance-add-form')?.innerHTML){financeDaySeen=current;render()}},60000);
let lastMonitorTick=0;setInterval(()=>{if(!ready||leaving||Date.now()-lastMonitorTick<1000*Number(prefs.serverRefresh||30))return;lastMonitorTick=Date.now();if(tab==='Server'||quietOverview()&&needsServer()||tab==='Settings'&&selectedSetting==='server')refreshServer();if(tab==='Server'||quietOverview()&&needsFiles()||tab==='Settings'&&['server','files'].includes(selectedSetting))refreshFiles()},5000);
// Keep bottom tabs out of the software keyboard's visible area.
if(window.visualViewport){
 let fullHeight=window.visualViewport.height;
 const syncKeyboard=()=>{
  const vv=window.visualViewport,active=document.activeElement;
  const typing=!!active?.matches?.('textarea,input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]):not([type=hidden])');
  if(!typing)fullHeight=Math.max(vv.height,window.innerHeight||0);
  root.classList.toggle('keyboard-open',typing&&fullHeight-vv.height>100);
 };
 window.visualViewport.addEventListener('resize',syncKeyboard);
 root.addEventListener('focusin',syncKeyboard);
 root.addEventListener('focusout',()=>setTimeout(syncKeyboard,100));
}
boot();
})();
