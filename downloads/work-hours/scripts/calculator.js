import {calculateShift,durationLabel,readShifts,MAX_SHIFTS} from './hour-math.js';
const cfg = JSON.parse(document.getElementById('locale').textContent);
const by = id => document.getElementById(id);
const form = by('hours-form');
const [start,end,pause] = ['start','end','pause'].map(by);
const keep = by('persist');
const add = by('add-shift');
const erase = by('erase');
const key = 'taipopo.work-hours.private.v1';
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
try {
  const stored=JSON.parse(localStorage.getItem(key));
  if (stored?.version===1 && Array.isArray(stored.shifts)) {
    keep.checked=true;
    shifts=readShifts(stored);
  }
} catch {}
function syncStorage(){
  try {
    if (keep.checked) localStorage.setItem(key,JSON.stringify({version:1,shifts}));
    else localStorage.removeItem(key);
  } catch {
    keep.checked=false;
    by('result-detail').textContent=cfg.privacy || cfg.blank;
  }
}
function totals(){
  by('sum').textContent=format(shifts.reduce((s,x)=>s+x.net,0));
  by('count').textContent=digits.format(shifts.length);
  erase.hidden=shifts.length===0;
  add.disabled=!latest || shifts.length>=MAX_SHIFTS;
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
add.addEventListener('click',()=>{if(!latest||shifts.length===MAX_SHIFTS)return;shifts.push(latest);latest=null;totals();if(keep.checked)syncStorage();});
erase.addEventListener('click',()=>{if(!window.confirm(cfg.erase+'?'))return;shifts=[];totals();if(keep.checked)syncStorage();});
keep.addEventListener('change',syncStorage);
by('calculate').disabled=false;
totals();
