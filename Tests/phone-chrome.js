(() => {
  "use strict";
  const root = document.getElementById("sky-life-clean-vault");
  if (!root) return;
  const style = document.createElement("style");
  style.textContent = `
@media(max-width:700px){
 #sky-life-clean-vault #mobile-top{position:static!important;top:auto!important;padding:6px 12px!important;min-height:50px!important}
 #sky-life-clean-vault #mobile-top .mobile-brand{display:none!important}
 #sky-life-clean-vault #mobile-top .app-page-title{font-size:20px;font-weight:650;flex:1;min-width:0;overflow-wrap:anywhere;margin:0}
 #sky-life-clean-vault #mobile-top .mobile-sync{font-size:10px;max-width:96px!important;flex:0 1 auto}
 #sky-life-clean-vault #sky-page .head h1{position:absolute!important;clip-path:inset(50%);width:1px;height:1px;overflow:hidden}
 #sky-life-clean-vault .app-sync-warning{padding:10px 12px;background:var(--sky-c-27251e,#27251e);border:1px solid var(--line);font-size:13px;display:flex;gap:8px;align-items:center;flex-wrap:wrap}
 #sky-life-clean-vault .app-task-search{width:100%;margin:0 0 12px;min-height:42px}
 #sky-life-clean-vault .app-search-hidden{display:none!important}
 #sky-life-clean-vault .app-vault-pin [hidden],#sky-life-clean-vault form[data-kind="vault-access"] label[hidden]{display:none!important}
 #sky-life-clean-vault .app-vault-keypad{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px;margin-top:10px}
 #sky-life-clean-vault .app-vault-keypad button{min-height:54px;font-size:24px;border-radius:12px;touch-action:manipulation}
 #sky-life-clean-vault .app-vault-keypad .app-key-small{font-size:13px}
 #sky-life-clean-vault .app-vault-dots{display:flex;justify-content:center;align-items:center;gap:10px;min-height:46px;margin-top:6px}
 #sky-life-clean-vault .app-vault-dots span{width:11px;height:11px;border-radius:100%;background:var(--line)}
 #sky-life-clean-vault .app-vault-dots .filled{background:var(--blue)}
}
`;
  document.head.append(style);
  const titles = {"Overview":"Home","Food Diary":"Food","My Tasks":"Tasks","Password Vault":"Password Vault","Project Files":"Projects · Files"};
  let query = "", pending = false;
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
    if(!form||form.querySelector('[name="confirm"]')||form.querySelector(".app-vault-keypad"))return;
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
      top.prepend(label);
    }
    if(top){const label=top.querySelector(".app-page-title");const wanted=titles[title]||title;if(label&&label.textContent!==wanted)label.textContent=wanted}
    syncWarning(top);
    if(title==="My Tasks")taskSearch();else query="";
    vaultPad();
  }
  function schedule(){if(!pending){pending=true;requestAnimationFrame(refresh)}}
  new MutationObserver(schedule).observe(root,{childList:true,subtree:true});
  root.addEventListener("click",event=>{
    if(event.target.closest?.('[data-a="theme-toggle"]'))requestAnimationFrame(()=>{
      const mode=window.skyTheme?.get();if(mode==="light"||mode==="dark")window.webkit?.messageHandlers?.skynetTheme?.postMessage(mode);
    });
    const day=event.target.closest?.('[data-a="cal-day"]');
    if(day){requestAnimationFrame(()=>{const detail=root.querySelector("#cal-day-detail");if(detail&&!root.querySelector("#sky-form form"))detail.querySelector('[data-a="add-event"]')?.click()})}
  },true);
  // The original web app owns all writes, encryption, conflicts and navigation.
  window.skynetPhoneLockVault=()=>{const b=root.querySelector('[data-a="vault-toggle"]');if(b)b.click();const form=root.querySelector('form[data-kind="vault-access"]');if(form){const i=form.querySelector('[name="pass"]');if(i)i.value="";form.querySelector('[data-a="cancel"]')?.click()}};
  schedule();
})();
