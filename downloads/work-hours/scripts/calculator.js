import {calculateShift,durationLabel,MAX_SHIFTS} from './hour-math.js';
import {
  appendSaved, clearSaved, disableSaving, discardLegacyIfMigrated, enableSaving,
  legacyStorageKey, openSaved, readSaved, storageKey,
} from './shift-store.js';
const cfg = JSON.parse(document.getElementById('locale').textContent);
const by = id => document.getElementById(id);
const form = by('hours-form');
const [start,end,pause] = ['start','end','pause'].map(by);
const keep = by('persist');
const add = by('add-shift');
const erase = by('erase');
const storageStatus = by('storage-status') ?? by('result-detail');
const digits = new Intl.NumberFormat(cfg.tag,{useGrouping:false});
const ascii = new Map([...Array(10)].map((_,i)=>[digits.format(i),String(i)]));
const normalize = text => text.normalize('NFKC').replace(/[\u0660-\u0669\u06f0-\u06f9]/g, ch => String(ch.charCodeAt(0) & 15))
  .split('').map(ch => ascii.get(ch) ?? ch).join('');
const format = m => {
  const [hours,,mins] = durationLabel(m).split(' ');
  return digits.format(Number(hours))+' '+cfg.hour+' '+new Intl.NumberFormat(cfg.tag,{minimumIntegerDigits:2,useGrouping:false}).format(Number(mins))+' '+cfg.minute;
};
let shifts=[];
let latest=null;
let session=null;
let busy=false;
let savingAvailable=typeof navigator.locks?.request==='function';

function showStorageStatus(message=''){
  if(storageStatus.id==='result-detail'){
    if(message)storageStatus.textContent=message;
    return;
  }
  storageStatus.textContent=message;
  storageStatus.hidden=!message;
}
function totals(){
  by('sum').textContent=format(shifts.reduce((s,x)=>s+x.net,0));
  by('count').textContent=digits.format(shifts.length);
  if(!busy)keep.checked=session!==null;
  keep.disabled=!savingAvailable || busy;
  erase.hidden=shifts.length===0;
  erase.disabled=busy;
  add.disabled=busy || !latest || shifts.length>=MAX_SHIFTS;
}
function useSaved(state){
  session=state.session;
  shifts=state.shifts;
}
function refreshSaved(){
  if(!savingAvailable || busy || session===null)return;
  try {
    const state=readSaved();
    useSaved(state.session===session ? state : {session:null,shifts:[]});
    totals();
  } catch { showStorageStatus(cfg.storageError); }
}
async function saveChange(change, apply){
  busy=true;
  totals();
  showStorageStatus();
  try { apply(await change()); }
  catch { showStorageStatus(cfg.storageError); }
  finally {
    busy=false;
    refreshSaved();
    totals();
  }
}
function reset(){
  by('form-error').hidden=true;
  for(const el of [start,end,pause])el.removeAttribute('aria-invalid');
}
function calculate(){
  reset();
  const r=calculateShift(normalize(start.value),normalize(end.value),normalize(pause.value));
  if(r.error){
    latest=null;
    by('net').textContent='—';
    by('result-detail').textContent=cfg.blank;
    const index=r.field==='start'?0:r.field==='end'?(r.error.includes('iguais')?4:1):(r.error.includes('maior')?3:2);
    const feedback=by('form-error');
    feedback.textContent=cfg.errors[index];
    feedback.hidden=false;
    by(r.field).setAttribute('aria-invalid','true');
    by(r.field).focus();
  } else {
    latest=r;
    start.value=r.start;
    end.value=r.end;
    pause.value=String(r.pause);
    by('net').textContent=format(r.net);
    by('result-detail').textContent=shifts.length>=MAX_SHIFTS?cfg.limit:(r.nextDay?cfg.overnight:'');
  }
  totals();
}
form.addEventListener('submit',event=>{event.preventDefault();calculate();});
form.addEventListener('input',()=>{reset();latest=null;by('net').textContent='—';by('result-detail').textContent=cfg.blank;totals();});
by('example').addEventListener('click',()=>{start.value='22:00';end.value='06:00';pause.value='30';calculate();});
add.addEventListener('click',()=>{
  if(busy || !latest || shifts.length>=MAX_SHIFTS)return;
  const shift=latest;
  if(session===null){
    shifts.push(shift);
    latest=null;
    totals();
    return;
  }
  saveChange(()=>appendSaved(session,shift), result=>{
    if(result.status==='full'){
      useSaved(result.state);
      showStorageStatus(cfg.limit);
      return;
    }
    if(result.status==='detached')useSaved({session:null,shifts:[shift]});
    else useSaved(result.state);
    if(latest===shift)latest=null;
  });
});
erase.addEventListener('click',()=>{
  if(busy || !window.confirm(cfg.erase+'?'))return;
  if(session===null){
    shifts=[];
    totals();
    return;
  }
  saveChange(()=>clearSaved(session),result=>useSaved(result.state ?? {session:null,shifts:[]}));
});
keep.addEventListener('change',()=>{
  if(busy || !savingAvailable)return;
  if(keep.checked){
    saveChange(()=>enableSaving(shifts),result=>{
      if(result.status==='full')showStorageStatus(cfg.limit);
      else useSaved(result.state);
    });
  } else {
    saveChange(()=>disableSaving(session),result=>useSaved(result.state ?? {session:null,shifts:[]}));
  }
});
window.addEventListener('storage',event=>{
  if(event.key===storageKey || event.key===null)refreshSaved();
  if(savingAvailable && event.key===legacyStorageKey && event.newValue!==null){
    discardLegacyIfMigrated().catch(()=>showStorageStatus(cfg.storageError));
  }
});
window.addEventListener('pageshow',refreshSaved);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshSaved();});
if(savingAvailable){
  try { useSaved(await openSaved()); }
  catch { savingAvailable=false; }
}
if(!savingAvailable)showStorageStatus(cfg.storageError);
by('calculate').disabled=false;
by('example').disabled=false;
totals();
