(() => {
  "use strict";
  const root = document.getElementById("sky-life-clean-vault");
  if (!root) return;
  root.classList.add("native-phone");
  const style = document.createElement("style");
  style.textContent = `
@media(max-width:700px){
 #sky-life-clean-vault{font-family:-apple-system,BlinkMacSystemFont,"Helvetica Neue",system-ui,sans-serif;font-size:14px;line-height:1.4}
 #sky-life-clean-vault>main{padding:12px 14px calc(88px + max(env(safe-area-inset-bottom,0px),var(--sky-native-safe-bottom,0px)))}
 #sky-life-clean-vault #mobile-top{position:static!important;top:auto!important;display:grid;grid-template-columns:minmax(0,1fr) 40px 40px 40px;gap:4px;padding:calc(4px + max(env(safe-area-inset-top,0px),var(--sky-native-safe-top,0px))) 12px 0!important;background:var(--bg);border-bottom:1px solid var(--line)}
 #sky-life-clean-vault #mobile-top .mobile-brand{display:flex!important;gap:6px;min-width:0;letter-spacing:1.5px;font-size:14px;color:var(--ink)}
 #sky-life-clean-vault #mobile-top .mobile-brand b{font-weight:650;white-space:nowrap}
 #sky-life-clean-vault #mobile-top .mobile-brand b span{font-size:12px;font-weight:500}
 #sky-life-clean-vault #mobile-top .mobile-brand i{color:var(--blue);width:22px!important;height:22px!important}
 #sky-life-clean-vault #mobile-top .mobile-sync{position:absolute!important;clip-path:inset(50%);width:1px;height:1px;margin:0;overflow:hidden;white-space:nowrap}
 #sky-life-clean-vault .app-status-dot{flex:none;width:8px;height:8px;border-radius:50%;background:var(--sub)}
 #sky-life-clean-vault .app-status-dot[data-state="online"]{background:#30c95d}
 #sky-life-clean-vault .app-status-dot[data-state="pending"]{background:var(--amber)}
 #sky-life-clean-vault .app-status-dot[data-state="offline"]{background:var(--red)}
 #sky-life-clean-vault #mobile-top .app-page-title{grid-column:1/-1;grid-row:2;text-align:center;font-size:18px;font-weight:650;line-height:1.3;padding:4px 0 11px;min-width:0;overflow-wrap:anywhere}
 #sky-life-clean-vault #mobile-top .mobile-theme,#sky-life-clean-vault #mobile-top .mobile-plus,#sky-life-clean-vault #mobile-top .app-logout{width:40px!important;height:44px!important;min-height:44px!important;min-width:0!important;padding:0!important;display:grid!important;place-items:center;background:transparent;border:0;border-radius:10px;color:var(--blue)}
 #sky-life-clean-vault #mobile-top .mobile-plus{position:relative}
 #sky-life-clean-vault #mobile-top .mobile-theme>span{font-size:0;width:24px;height:24px;display:block;background:currentColor;-webkit-mask:var(--app-sun) center/contain no-repeat;mask:var(--app-sun) center/contain no-repeat}
 html[data-sky-theme="light"] #sky-life-clean-vault #mobile-top .mobile-theme>span{-webkit-mask-image:var(--app-moon);mask-image:var(--app-moon)}
 #sky-life-clean-vault #sky-page .head h1{position:absolute!important;clip-path:inset(50%);width:1px;height:1px;overflow:hidden}
 #sky-life-clean-vault #sky-page .head{min-width:0;max-width:100%}
 #sky-life-clean-vault #sky-page .mobile-overview-head{flex-wrap:wrap;align-items:center;justify-content:space-between;margin:0 0 8px}
 #sky-life-clean-vault #sky-page .mobile-overview-head>.row{flex-wrap:wrap;gap:4px}
 #sky-life-clean-vault #sky-page .mobile-overview-head>div:first-child{min-width:0}
 #sky-life-clean-vault #sky-page .head p.sub{font-size:12px}
 #sky-life-clean-vault .panel,#sky-life-clean-vault .item{border-radius:15px;min-width:0}
 #sky-life-clean-vault .panel{padding:13px}
 #sky-life-clean-vault h2{font-size:17px;line-height:1.3}
 #sky-life-clean-vault .sub{font-size:12px}
 #sky-life-clean-vault .mobile-widget-grid{gap:10px;align-items:stretch}
 #sky-life-clean-vault .mobile-widget-wrap{align-self:stretch;background:var(--panel);border-radius:16px;min-width:0}
 #sky-life-clean-vault .mobile-adventure{background:var(--panel);border-color:var(--line)}
 #sky-life-clean-vault .mobile-widget{padding:15px!important;min-height:110px;gap:8px}
 #sky-life-clean-vault .mobile-widget-title{font-size:14px;font-weight:600;color:var(--blue);gap:7px}
 #sky-life-clean-vault .mobile-adventure .mobile-widget-title{color:var(--amber)}
 #sky-life-clean-vault .mobile-widget-title .tileicon{background:none;border:0;width:22px;height:22px;min-width:22px;color:inherit}
 #sky-life-clean-vault .mobile-widget .dashboard-number{font-size:25px;font-weight:700;line-height:1.15}
 #sky-life-clean-vault .mobile-adventure .mobile-widget .dashboard-number{font-size:30px}
 #sky-life-clean-vault .mobile-widget .dashboard-caption,#sky-life-clean-vault .mobile-habit-metrics .dashboard-caption{font-size:12px;line-height:1.4}
 #sky-life-clean-vault .mobile-habit-card{padding:14px}
 #sky-life-clean-vault .mobile-habit-heading{font-size:16px;color:var(--ink)}
 #sky-life-clean-vault .mobile-habit-metrics .dashboard-number{font-size:24px}
 #sky-life-clean-vault .mobile-habit-row{min-height:44px}
 #sky-life-clean-vault #mobile-nav{padding:6px 7px calc(7px + max(env(safe-area-inset-bottom,0px),var(--sky-native-safe-bottom,0px)));background:var(--panel);gap:4px;border-top:1px solid var(--line)}
 #sky-life-clean-vault #mobile-nav .mobile-nav-button{min-height:58px;padding:6px 1px;gap:5px;border-radius:13px;font-size:11px;white-space:normal}
 #sky-life-clean-vault #mobile-nav .mobile-nav-button i{width:25px!important;height:25px!important}
 #sky-life-clean-vault #mobile-top .app-logout i{width:24px!important;height:24px!important}
 #sky-life-clean-vault #mobile-nav .mobile-nav-button.active{color:var(--blue)}
 #sky-life-clean-vault.native-keyboard-open #mobile-nav{visibility:hidden!important;pointer-events:none!important}
 #sky-life-clean-vault.native-keyboard-open>main{padding-bottom:18px!important}
 #sky-life-clean-vault #mobile-overlay .mobile-backdrop,#sky-life-clean-vault #mobile-overlay .mobile-backdrop:hover,#sky-life-clean-vault #mobile-overlay .mobile-backdrop:active,#sky-life-clean-vault #mobile-overlay .mobile-backdrop:focus{background:rgba(0,0,0,.46)!important;box-shadow:none!important;outline:none!important;padding:0!important;-webkit-tap-highlight-color:transparent}
 #sky-life-clean-vault #mobile-overlay .mobile-sheet{width:100%;max-width:100%;max-height:84dvh;border-radius:22px 22px 0 0;padding:17px 15px 22px;background:var(--panel);overscroll-behavior:contain}
 #sky-life-clean-vault .mobile-sheet .mobile-option{min-height:48px;font-size:14px;border-radius:12px;gap:8px}
 #sky-life-clean-vault .mobile-sheet .mobile-option i{color:var(--blue)}
 #sky-life-clean-vault .mobile-config .row,#sky-life-clean-vault .mobile-menu-grid{min-width:0}
 /* WebKit date/month inputs have a native intrinsic width. Give them an explicit
    track and border-box width, rather than letting their native content overlap. */
 #sky-life-clean-vault .habit-tools,#sky-life-clean-vault .finance-period{display:grid!important;grid-template-columns:minmax(0,1fr);width:100%;min-width:0;max-width:100%;gap:8px}
 #sky-life-clean-vault .habit-tools>.row:last-child{display:grid!important;grid-template-columns:44px minmax(0,1fr) 44px;grid-template-areas:"prev range next" "date date today";gap:6px;width:100%;min-width:0}
 #sky-life-clean-vault .habit-tools>.row:last-child>b{grid-area:range;min-width:0;overflow-wrap:anywhere;text-align:center;font-size:12px}
 #sky-life-clean-vault .habit-tools [data-a="habit-period"][data-v="-1"],#sky-life-clean-vault .finance-period [data-a="finance-period"][data-v="-1"]{grid-area:prev}
 #sky-life-clean-vault .habit-tools [data-a="habit-period"][data-v="1"],#sky-life-clean-vault .finance-period [data-a="finance-period"][data-v="1"]{grid-area:next}
 #sky-life-clean-vault .habit-tools [data-a="habit-date"]{grid-area:date!important}
 #sky-life-clean-vault .habit-tools [data-a="habit-today"]{grid-area:today;padding-inline:3px;text-align:center}
 #sky-life-clean-vault .finance-period>.row:first-child{display:grid!important;grid-template-columns:44px minmax(0,1fr) 44px;grid-template-areas:"prev month next" "today today today";gap:6px;width:100%;min-width:0}
 #sky-life-clean-vault .finance-period [data-a="finance-month"]{grid-area:month!important}
 #sky-life-clean-vault .finance-period [data-a="finance-today"]{grid-area:today;text-align:center;justify-content:center}
 #sky-life-clean-vault .finance-period>.row:last-child{width:100%}
 #sky-life-clean-vault input[type=date],#sky-life-clean-vault input[type=month],#sky-life-clean-vault input[type=time]{display:block;box-sizing:border-box!important;min-width:0!important;min-inline-size:0!important;width:100%!important;max-width:100%!important;max-inline-size:100%!important;min-height:44px;padding:8px 4px!important;overflow:hidden;text-align:center}
 #sky-life-clean-vault input[type=date]::-webkit-date-and-time-value,#sky-life-clean-vault input[type=month]::-webkit-date-and-time-value,#sky-life-clean-vault input[type=time]::-webkit-date-and-time-value{min-width:0;max-width:100%;margin:0;text-align:center}
 #sky-life-clean-vault .habit-head .xp-expanded .xp-overview{grid-template-columns:minmax(0,1fr)}
 #sky-life-clean-vault .habit-head .xp-expanded .xp-overview>.row.section{grid-column:1;justify-content:flex-start}
 #sky-life-clean-vault .habit-head .xp-expanded .xp-overview>.row.section button{max-width:100%}
 #sky-life-clean-vault .habit-card .history-chip{min-width:0;overflow:hidden}
 #sky-life-clean-vault .finance-grid,#sky-life-clean-vault .finance-insights,#sky-life-clean-vault .finance-filters{min-width:0}
 #sky-life-clean-vault .finance-tile .stat{font-size:20px;overflow-wrap:anywhere}
 #sky-life-clean-vault .finance-entry-main>.amount{white-space:normal;overflow-wrap:anywhere}
 #sky-life-clean-vault .finance-entry-main{grid-template-columns:minmax(0,1fr) minmax(0,auto)}
 #sky-life-clean-vault .app-server-link-note{font-size:11px;color:var(--sub);flex:1 1 100%}
 #sky-life-clean-vault .app-sync-warning{padding:10px 12px;background:var(--sky-c-27251e,#27251e);border:1px solid var(--line);font-size:13px;display:flex;gap:8px;align-items:center;flex-wrap:wrap}
 #sky-life-clean-vault .app-task-search{width:100%;margin:0 0 12px;min-height:42px}
 #sky-life-clean-vault .app-search-hidden{display:none!important}
 #sky-life-clean-vault .app-vault-pin [hidden],#sky-life-clean-vault form[data-kind="vault-access"] label[hidden]{display:none!important}
 #sky-life-clean-vault .app-vault-keypad{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px;margin-top:10px}
 #sky-life-clean-vault .app-vault-keypad button{min-height:54px;font-size:24px!important;border-radius:12px;touch-action:manipulation;text-align:center}
 #sky-life-clean-vault .app-vault-keypad .app-key-small{font-size:13px!important}
 #sky-life-clean-vault .app-vault-dots{display:flex;justify-content:center;align-items:center;gap:10px;min-height:46px;margin-top:6px}
 #sky-life-clean-vault .app-vault-dots span{width:11px;height:11px;border-radius:100%;background:var(--line)}
 #sky-life-clean-vault .app-vault-dots .filled{background:var(--blue)}
}
@media(max-width:350px){
 #sky-life-clean-vault #mobile-top{grid-template-columns:minmax(0,1fr) 34px 34px 34px;padding-inline:8px!important}
 #sky-life-clean-vault #mobile-top .mobile-brand{font-size:12px;letter-spacing:.8px;gap:4px}
 #sky-life-clean-vault #mobile-top .mobile-brand b span{font-size:10px}
 #sky-life-clean-vault #mobile-top .mobile-theme,#sky-life-clean-vault #mobile-top .mobile-plus,#sky-life-clean-vault #mobile-top .app-logout{width:34px!important}
 #sky-life-clean-vault>main{padding-inline:10px}
 #sky-life-clean-vault .mobile-widget{padding:11px!important}
}
`;
  // Local line icons: no icon CDN, fonts or third-party requests. Keep the
  // original web action/label elements; the masks only replace their glyphs.
  const glyphs = {
    "hexagon":'<path d="m12 2 9 5v10l-9 5-9-5V7z"/>',
    "layout-dashboard":'<rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="8" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/><rect x="13" y="13" width="8" height="8" rx="1.5"/>',
    "server":'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18"/><path d="M17 6h1m-1 6h1m-1 6h1"/>',
    "list-checks":'<circle cx="5" cy="6" r="3"/><path d="m3.5 6 1 1 2-2M11 6h10"/><circle cx="5" cy="17" r="3"/><path d="M11 17h10"/>',
    "list-todo":'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M8 8h9M8 12h9M8 16h9M6 8h.1M6 12h.1M6 16h.1"/>',
    "utensils":'<path d="M4 3v7c0 3 6 3 6 0V3M7 3v18M17 3c-2 2-3 6-3 10h4V3zM18 13v8"/>',
    "folder":'<path d="M3 7V5a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 8h18"/>',
    "notebook-pen":'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M7 8h10M7 12h10M7 16h6"/>',
    "calendar-days":'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M7 3v4M17 3v4M7 14h1m4 0h1m4 0h1M7 17h1m4 0h1"/>',
    "wallet":'<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 9h18M16 13h5v4h-5a2 2 0 0 1 0-4z"/>',
    "shield-check":'<path d="m12 2 9 4v6c0 5-5 8-9 10-4-2-9-5-9-10V6z"/><path d="m8 12 3 3 5-6"/>',
    "menu":'<path d="M4 6h16M4 12h16M4 18h16"/>',
    "plus":'<path d="M12 5v14M5 12h14"/>',
    "minus":'<path d="M5 12h14"/>',
    "x":'<path d="m6 6 12 12M18 6 6 18"/>',
    "lock":'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V6a4 4 0 0 1 8 0v4"/>',
    "search":'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
    "sparkles":'<path d="M12 2c0 6 4 10 10 10-6 0-10 4-10 10 0-6-4-10-10-10 6 0 10-4 10-10zM4 2v4M2 4h4"/>',
    "chevron-left":'<path d="m15 5-7 7 7 7"/>',
    "arrow-left":'<path d="m12 5-7 7 7 7M5 12h14"/>',
    "flag":'<path d="M5 21V4m0 1h13l-3 4 3 4H5"/>',
    "chevron-right":'<path d="m9 5 7 7-7 7"/>',
    "chevron-up":'<path d="m5 15 7-7 7 7"/>',
    "chevron-down":'<path d="m5 9 7 7 7-7"/>',
    "arrow-up-right":'<path d="M6 18 18 6M8 6h10v10"/>',
    "sliders-horizontal":'<path d="M3 6h18M3 12h18M3 18h18"/><path d="M8 3v6M16 9v6M10 15v6"/>',
    "pencil":'<path d="m4 16-1 5 5-1L21 7l-4-4zM14 6l4 4"/>',
    "trash-2":'<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7"/>',
    "check":'<path d="m5 12 4 4L19 6"/>',
    "rotate-ccw":'<path d="M3 11a9 9 0 1 1 3 7M3 4v7h7"/>',
    "sun":'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
    "moon":'<path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z"/>'
  };
  const mask = name => 'url("data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="black" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+glyphs[name]+'</svg>')+'")';
  style.textContent += '\nhtml:not([data-sky-theme="light"]) #sky-life-clean-vault.phone-compact.phone-polish #mobile-top .mobile-theme>span::after{content:none!important}html:not([data-sky-theme="light"]) #sky-life-clean-vault.phone-compact.phone-polish #mobile-top .mobile-theme>span{background:var(--blue)!important}#sky-life-clean-vault.phone-compact.phone-polish.native-phone .phone-card-plus i{font-size:0!important}\n#sky-life-clean-vault{--app-sun:'+mask('sun')+';--app-moon:'+mask('moon')+'}';
  for(const name of Object.keys(glyphs)){
    style.textContent+='\n#sky-life-clean-vault i[data-lucide="'+name+'"]{font-size:0!important;width:18px!important;height:18px;display:inline-block!important;vertical-align:middle}#sky-life-clean-vault i[data-lucide="'+name+'"]::before{content:"";display:block;width:100%;height:100%;background:currentColor;-webkit-mask:'+mask(name)+' center/contain no-repeat;mask:'+mask(name)+' center/contain no-repeat}';
  }
  style.textContent+='\n#sky-life-clean-vault #mobile-nav [data-v="Server"] i::before,#sky-life-clean-vault .mobile-menu-grid [data-v="Server"] i::before,#sky-life-clean-vault [data-v="server-status"] .tileicon i::before{-webkit-mask-image:'+mask('server')+';mask-image:'+mask('server')+'}';
  document.head.append(style);
  const titles = {"Overview":"Home","Food Diary":"Food","My Tasks":"Tasks","Password Vault":"Password Vault","Project Files":"Projects · Files"};
  let query = "", pending = false, reachable = null, checking = false;
  async function checkConnection(){
    if(checking||document.hidden)return;
    checking=true;
    const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),6000);
    try{
      const r=await fetch("/api/session",{cache:"no-store",signal:controller.signal});
      reachable=r.ok;
    }catch{reachable=false}
    finally{clearTimeout(timer);checking=false;schedule()}
  }
  function brandStatus(top){
    const brand=top?.querySelector(".mobile-brand");if(!brand)return;
    let dot=brand.querySelector(".app-status-dot");
    if(!dot){dot=document.createElement("span");dot.className="app-status-dot";dot.setAttribute("role","img");brand.append(dot)}
    const status=text(top.querySelector("#mobile-sync"));
    const state=reachable===false||navigator.onLine===false||status.startsWith("Not saved")||status==="Offline"?"offline":reachable===true&&status==="Saved to SKYNET"?"online":"pending";
    const label=state==="online"?"Connected · Saved to SKYNET":state==="pending"?status||"Connecting":"Connection not confirmed";
    dot.dataset.state=state;dot.title=label;dot.setAttribute("aria-label",label);
  }
  const text = el => (el?.textContent || "").trim();
  function makeButton(label, callback, small=false){
    const button=document.createElement("button");button.type="button";button.textContent=label;
    if(small)button.classList.add("app-key-small");
    button.addEventListener("click",callback);return button;
  }
  function taskSearch(){
    const rail=root.querySelector("#sky-content .task-list-rail");
    if(!rail)return;
    let input=root.querySelector(".app-task-search");
    if(!input){
      input=document.createElement("input");input.type="search";input.className="app-task-search";
      input.placeholder="Search tasks";input.setAttribute("aria-label","Search tasks");input.value=query;
      input.addEventListener("input",()=>{query=input.value;filter()});
      rail.before(input);
    }
    function filter(){
      const q=query.trim().toLowerCase();
      for(const row of rail.querySelectorAll(".task-list-tile")){
        const show=!q||text(row).toLowerCase().includes(q);
        row.classList.toggle("app-search-hidden",!show);
        const detail=row.nextElementSibling;
        if(detail?.classList.contains("phone-inline-task"))detail.classList.toggle("app-search-hidden",!show);
      }
    }
    filter();
  }
  function vaultPad(){
    const form=root.querySelector('form[data-kind="vault-access"]');
    if(!form||form.dataset.phonePin||form.querySelector('[name="confirm"]')||form.querySelector(".app-vault-keypad"))return;
    const input=form.querySelector('input[name="pass"]');
    if(!input)return;
    const field=input.closest("label")||input.parentElement;
    const wrap=document.createElement("div"); wrap.className="full app-vault-pin";
    const dots=document.createElement("div");dots.className="app-vault-dots";dots.setAttribute("role","status");
    for(let i=0;i<8;i++)dots.append(document.createElement("span"));
    const count=document.createElement("small");dots.append(count);
    const pad=document.createElement("div");pad.className="app-vault-keypad";
    function update(){const n=input.value.length;[...dots.querySelectorAll("span")].forEach((dot,i)=>dot.classList.toggle("filled",i<n));count.textContent=n>8?"+"+(n-8):"";dots.setAttribute("aria-label",n+" characters entered")}
    for(const key of ["1","2","3","4","5","6","7","8","9","Clear","0","⌫"]){
      const b=makeButton(key,()=>{if(key==="Clear")input.value="";else if(key==="⌫")input.value=input.value.slice(0,-1);else if(input.value.length<256)input.value+=key;update()},key==="Clear"||key==="⌫");
      if(key==="⌫")b.setAttribute("aria-label","Delete last digit");pad.append(b)
    }
    let numeric=true;
    const toggle=makeButton("Use keyboard instead",()=>{numeric=!numeric;field.hidden=numeric;dots.hidden=!numeric;pad.hidden=!numeric;toggle.textContent=numeric?"Use keyboard instead":"Use number pad";if(!numeric)input.focus();else input.blur();update()},true);
    // Do not disable the password input: the existing form must submit its value.
    field.hidden=true;wrap.append(dots,pad,toggle);field.after(wrap);
    const submit=form.querySelector('button[type="submit"]');if(submit)submit.textContent="Unlock";
    input.addEventListener("input",update);update();

  }
  function syncWarning(top){
    if(!top)return;
    const status=text(top.querySelector("#mobile-sync"));
    const conflict=status.startsWith("Changed on another device");
    const failed=status.startsWith("Not saved");
    let banner=root.querySelector(".app-sync-warning");
    if(!conflict&&!failed){banner?.remove();return}
    if(banner?.dataset.state===status)return;
    banner?.remove();banner=document.createElement("div");banner.className="app-sync-warning";
    banner.dataset.state=status;banner.setAttribute("role","alert");
    const label=document.createElement("span");label.textContent=status;banner.append(label);
    banner.append(makeButton(conflict?"Reload latest":"Retry save",()=>{
      if(conflict){if(window.confirm("Reload saved data and discard unsaved changes on this device?"))location.reload()}
      else root.dispatchEvent(new Event("input",{bubbles:true}));
    },true));
    top.after(banner);
  }
  function refresh(){
    pending=false;
    const title=text(root.querySelector("#sky-page h1"));
    const top=root.querySelector("#mobile-top");
    if(top&&title&&!top.querySelector(".app-page-title")){
      const label=document.createElement("div");label.className="app-page-title";label.textContent=titles[title]||title;
      top.append(label);
    }
    if(top){
      const label=top.querySelector(".app-page-title");const wanted=titles[title]||title;if(label&&!top.querySelector(".mobile-utility")&&label.textContent!==wanted)label.textContent=wanted;
      if(!top.querySelector(".app-logout")){
        const lock=makeButton("",()=>root.querySelector("#sky-lock")?.click());
        lock.className="app-logout";lock.setAttribute("aria-label","Lock and log out");lock.title="Lock and log out";
        const icon=document.createElement("i");icon.dataset.lucide="lock";icon.setAttribute("aria-hidden","true");lock.append(icon);top.append(lock);
      }
      brandStatus(top);
    }
    const quick=root.querySelector('#mobile-overlay:not([hidden]) .mobile-sheet[aria-label="Quick add"] .mobile-menu-grid');
    if(title==="Overview"&&quick&&!quick.querySelector(".app-add-widget")){
      const add=makeButton("Add widgets",()=>{
        // Reuse the website actions: they own the phone layout and its saving.
        root.querySelector('#mobile-overlay [data-a="mobile-menu"][data-v=""]')?.click();
        const custom=root.querySelector('#sky-page [data-a="mobile-edit"]');
        if(custom&&!root.querySelector('[data-a="mobile-picker"]'))custom.click();
        const picker=root.querySelector('[data-a="mobile-picker"]');
        if(picker&&picker.textContent.includes("Add widgets"))picker.click();
      });
      add.className="mobile-option app-add-widget";quick.append(add);
    }
    const dashboard=root.querySelector('a.server-link[href="http://192.168.1.52:3000"]');
    if(dashboard&&!dashboard.parentElement.querySelector(".app-server-link-note")){
      const note=document.createElement("span");note.className="app-server-link-note";note.textContent="Opens in your browser · requires home network or a routed VPN.";dashboard.after(note);
    }
    syncWarning(top);
    if(title==="My Tasks")taskSearch();else query="";
    vaultPad();
  }
  function schedule(){if(!pending){pending=true;requestAnimationFrame(refresh)}}
  new MutationObserver(schedule).observe(root,{childList:true,subtree:true});
  root.addEventListener("click",event=>{
    const service=event.target.closest?.("a.server-link,a.server-service-card");
    if(service&&window.webkit?.messageHandlers?.skynetExternal){
      event.preventDefault();event.stopPropagation();
      window.webkit.messageHandlers.skynetExternal.postMessage(service.href);
      return;
    }
    if(event.target.closest?.('[data-a="theme-toggle"]'))requestAnimationFrame(()=>{
      const mode=window.skyTheme?.get();if(mode==="light"||mode==="dark")window.webkit?.messageHandlers?.skynetTheme?.postMessage(mode);
    });
    const day=event.target.closest?.('[data-a="cal-day"]');
    if(day){requestAnimationFrame(()=>{const detail=root.querySelector("#cal-day-detail");if(detail&&!root.querySelector("#sky-form form"))detail.querySelector('[data-a="add-event"]')?.click()})}
  },true);
  // The original web app owns all writes, encryption, conflicts and navigation.
  window.skynetPhoneLockVault=()=>{const b=root.querySelector('[data-a="vault-toggle"]');if(b)b.click();const form=root.querySelector('form[data-kind="vault-access"],form[data-kind="chrome-vault-pair"],form[data-kind="finance-access"],form[data-kind="finance-change"],form[data-kind="vault-change-pin"]');if(form){for(const i of form.querySelectorAll('input[type=password]'))i.value="";form.querySelector('[data-a="cancel"]')?.click()}const token=root.querySelector('#sky-form [data-a="chrome-vault-copy"]');if(token){const field=root.querySelector('#sky-form input[readonly]');if(field)field.value='';root.querySelector('#sky-form [data-a="cancel"]')?.click()}};
  window.addEventListener("online",checkConnection);
  window.addEventListener("offline",()=>{reachable=false;schedule()});
  document.addEventListener("visibilitychange",checkConnection);
  setInterval(checkConnection,30000);
  checkConnection();
  schedule();
})();