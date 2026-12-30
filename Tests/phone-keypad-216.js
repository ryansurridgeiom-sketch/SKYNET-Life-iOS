const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const source=fs.readFileSync(process.argv[2]||require('path').join(__dirname,'check216.js'),'utf8');
const code=source.slice(source.indexOf('function enhancePhonePIN(form){'),source.indexOf('function form(title,kind'));
class El {
 constructor(tag){this.tag=tag;this.children=[];this.childNodes=this.children;this.dataset={};this.attrs={};this.handlers={};this.className='';this.hidden=false;this.textContent='';this.nodeType=1;
 this.classList={add:x=>{this.className+=' '+x},toggle:(x,on)=>{const names=new Set(this.className.split(/\s+/).filter(Boolean));if(on)names.add(x);else names.delete(x);this.className=[...names].join(' ')}}}
 append(...nodes){for(const n of nodes){n.parentElement=this;this.children.push(n)}}
 prepend(n){n.parentElement=this;this.children.unshift(n)}
 before(n){const p=this.parentElement;n.parentElement=p;p.children.splice(p.children.indexOf(this),0,n)}
 setAttribute(k,v){this.attrs[k]=v}
 addEventListener(k,f){this.handlers[k]=f}
 click(){this.handlers.click?.({})}
 focus(){this.focused=true}
 blur(){this.focused=false}
 closest(s){return s==='label'?this.parentElement:null}
 querySelectorAll(s){const all=this.children.flatMap(n=>n instanceof El?[n,...n.querySelectorAll(s)]:[]);return all.filter(n=>s==='input[type=password]'?n.tag==='input':s==='span'?n.tag==='span':false)}
 querySelector(s){if(s==='button[type=submit]')return this.children.find(n=>n.type==='submit');return null}
}
const doc={createElement:t=>new El(t)};
const ctx={document:doc,isMobile:()=>true};
vm.createContext(ctx);vm.runInContext(code+'\nglobalThis.enhance=enhancePhonePIN;',ctx);
function form(kind,names){
 const f=new El('form');f.dataset.kind=kind;
 const details=new El('div');f.append(details);const ins=[];
 for(const name of names){const lab=new El('label'),input=new El('input');input.name=name;input.value='';input.maxLength=kind.startsWith('finance')?64:256;input.validationMessage='Enter at least 12 digits';lab.append({nodeType:3,textContent:name},input);details.append(lab);ins.push(input)}
 const submit=new El('button');submit.type='submit';submit.textContent='Save';f.append(submit);
 assert(ctx.enhance(f));const wrap=details.children[0];assert(wrap.className.includes('phone-pin-wrap'));
 const pad=wrap.children.find(n=>n.className?.includes('phone-pin-keypad'));
 const buttons=wrap.children.filter(n=>n.className?.includes('phone-pin-field'));
 return {form:f,ins,pad,buttons,wrap,submit,press:k=>pad.children.find(b=>b.textContent===k).click()};
}
const one=form('finance-access',['pin']);
assert.equal(one.submit.textContent,'Unlock');assert.equal(one.ins[0].parentElement.hidden,true);
for(const digit of '123456789012')one.press(digit);
assert.equal(one.ins[0].value,'123456789012');
assert.equal(one.buttons[0].children[1].children.at(-1).textContent,'+4');
one.press('⌫');assert.equal(one.ins[0].value,'12345678901');
let stopped=false;one.ins[0].handlers.invalid({preventDefault(){stopped=true}});assert(stopped);assert(one.wrap.children.some(n=>n.attrs?.role==='alert'&&!n.hidden));
one.press('Clear');assert.equal(one.ins[0].value,'');
for(let i=0;i<67;i++)one.press('9');assert.equal(one.ins[0].value.length,64);
assert(!one.wrap.children.some(n=>n.className?.includes('phone-pin-keyboard')));
assert(ctx.enhance(one.form));assert.equal(one.form.children[0].children.filter(n=>n.className?.includes('phone-pin-wrap')).length,1);
const change=form('finance-change',['current','pin','confirm']);
for(const [i,number] of ['123456789012','987654321098','987654321098'].entries()){change.buttons[i].click();for(const k of number)change.press(k)}
assert.deepEqual(change.ins.map(i=>i.value),['123456789012','987654321098','987654321098']); assert.equal(change.submit.textContent,'Save');
const vault=form('vault-access',['pass']);
vault.press('7');const toggle=vault.wrap.children.find(n=>n.className?.includes('phone-pin-keyboard'));assert(toggle);toggle.click();
assert.equal(vault.ins[0].parentElement.hidden,false);assert(vault.pad.hidden);vault.ins[0].value='Legacy passphrase';vault.ins[0].handlers.input();toggle.click();assert.equal(vault.ins[0].value,'Legacy passphrase');assert(vault.ins[0].parentElement.hidden);
assert.equal(vault.form.dataset.phonePin,'true');
console.log('PASS: PIN keypad masks values, handles 12+ digits, clear/delete, length caps, validation, multiple independent fields, original form values and legacy vault keyboard fallback.');
