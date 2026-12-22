import {createClient} from '@neon/neon-js';
const client=createClient({
  auth:{url:'https://ep-plain-cherry-bi9c17fl.neonauth.c-5.ap-southeast-1.aws.neon.tech/neondb/auth'},
  dataApi:{url:'https://ep-plain-cherry-bi9c17fl.apirest.c-5.ap-southeast-1.aws.neon.tech/neondb/rest/v1'}});
const $=i=>document.getElementById(i);
const say=t=>$('msg').textContent=t;
const el=(tag,text='')=>{const n=document.createElement(tag);n.textContent=text;return n};
const show=id=>{for(const v of['auth','profile','pending','app'])$(v).hidden=v!==id;$('out').hidden=id==='auth'};
const today=()=>{const d=new Date();return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)};
const mins=t=>{const[h,m]=t.split(':');return h*60+ +m};
const hrs=e=>((mins(e.end_time)-mins(e.start_time)+1440)%1440)/60;
const hm=t=>t.slice(0,5);
let me=null,rows=[],editing=null,drawNo=0;
const ok=r=>{if(r.error)throw r.error;return r.data};
const run=fn=>async ev=>{ev?.preventDefault();say('');try{await fn(ev)}catch(e){console.error(e);say(e.code==='23505'?'That employee ID is already registered.':e.message||'Something went wrong. Check your internet and try again.')}};

async function start(){
  const{data}=await client.auth.getSession();
  if(!data?.session){me=null;show('auth');return}
  me=ok(await client.from('profiles').select('*').eq('user_id',data.user.id))[0];
  if(!me){show('profile');return}
  if(!me.is_approved){show('pending');return}
  show('app');$('who').textContent=`${me.name} · ${me.emp_id} · ${me.designation}`;
  $('admin').hidden=!me.is_admin;$('allrow').hidden=!me.is_admin;
  await draw();if(me.is_admin)await pending();
}
async function draw(){
  const n=++drawNo,date=$('date').value;
  rows=[];$('list').textContent='';$('totals').textContent='Loading…';
  const got=ok(await client.from('timesheet_entries').select('*').eq('user_id',me.user_id).eq('work_date',date).order('created_at',{ascending:true}));
  if(n!==drawNo)return;
  rows=got;$('list').textContent='';
  const sum=f=>rows.filter(f).reduce((s,e)=>s+hrs(e),0).toFixed(2);
  $('totals').textContent=rows.length?`Duty hours: ${sum(e=>e.activity!=='Break')} · Surgery hours: ${sum(e=>e.activity==='Surgery')} · Surgeries: ${rows.filter(e=>e.activity==='Surgery').length}`:'No entries for this date.';
  for(const e of rows){
    const li=el('li'),info=el('div'),btns=el('div');
    info.append(el('strong',`${hm(e.start_time)} to ${hm(e.end_time)} · ${e.activity} (${hrs(e).toFixed(2)} h)`),el('div',[e.procedure_name,e.ot_number&&'OT '+e.ot_number,e.surgery_role,e.patient_uhid&&'UHID '+e.patient_uhid,e.notes].filter(Boolean).join(' · ')));
    const ed=el('button','Edit'),rm=el('button','Delete');ed.className=rm.className='alt';ed.type=rm.type='button';
    ed.onclick=()=>{editing=e.id;$('from').value=hm(e.start_time);$('to').value=hm(e.end_time);$('act').value=e.activity;$('proc').value=e.procedure_name;$('ot').value=e.ot_number;$('uhid').value=e.patient_uhid;$('notes').value=e.notes;if(e.surgery_role)$('srole').value=e.surgery_role;toggle();$('add').textContent='Save changes';$('cancel').hidden=false;$('form').scrollIntoView()};
    rm.onclick=run(async()=>{if(rm.textContent==='Delete'){rm.textContent='Tap again';setTimeout(()=>rm.textContent='Delete',3000);return}ok(await client.from('timesheet_entries').delete().eq('id',e.id));if(editing===e.id)reset();await draw()});
    btns.append(ed,' ',rm);btns.style.whiteSpace='nowrap';li.append(info,btns);$('list').append(li);
  }
}
const toggle=()=>$('surg').hidden=!['Surgery','Pre-op','Post-op care'].includes($('act').value);
function reset(){editing=null;for(const k of['from','to','proc','ot','uhid','notes'])$(k).value='';$('add').textContent='Add entry';$('cancel').hidden=true}

async function pending(){
  const list=ok(await client.from('profiles').select('*').eq('is_approved',false).order('created_at',{ascending:true}));
  $('waiting').textContent='';
  if(!list.length)$('waiting').append(el('li','Nobody is waiting for approval.'));
  for(const p of list){
    const li=el('li'),b=el('button','Approve');b.type='button';
    b.onclick=run(async()=>{ok(await client.from('profiles').update({is_approved:true}).eq('user_id',p.user_id));await pending()});
    li.append(el('div',`${p.name} · ${p.emp_id} · ${p.designation}`),b);$('waiting').append(li);
  }
}
const safe=v=>/^[=+\-@\t\r]/.test(v)?"'"+v:String(v??'');
async function download(){
  const a=$('dfrom').value,b=$('dto').value;
  if(!a||!b||a>b){say('Choose a valid From and To date.');return}
  const all=me.is_admin&&$('everyone').checked;
  const list=[];
  for(let at=0;;){
    let q=client.from('timesheet_entries').select('*,profiles(name,emp_id,designation)').gte('work_date',a).lte('work_date',b);
    if(!all)q=q.eq('user_id',me.user_id);
    const page=ok(await q.order('work_date').order('id').range(at,at+499));
    if(!page.length)break;list.push(...page);at+=page.length;
  }
  if(!list.length){say('No entries in those dates.');return}
  const t=[['Date','Staff name','Employee ID','Designation','From','To','Hours','Activity','Surgery / procedure','OT no.','Role in surgery','Patient UHID','Remarks'],
    ...list.map(e=>[e.work_date,e.profiles?.name,e.profiles?.emp_id,e.profiles?.designation,hm(e.start_time),hm(e.end_time),hrs(e).toFixed(2),e.activity,e.procedure_name,e.ot_number,e.surgery_role,e.patient_uhid,e.notes])];
  const csv='\ufeff'+t.map(r=>r.map(v=>'"'+safe(v).replace(/"/g,'""')+'"').join(',')).join('\r\n');
  const link=$('save');
  if(link.href)URL.revokeObjectURL(link.href);
  link.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));link.download=`timesheet ${a} to ${b}.csv`;
  link.textContent=`Save file (${list.length} entries)`;link.hidden=false;link.click();
  say('File ready. If it did not download, tap "Save file".');
}

$('date').value=$('dfrom').value=$('dto').value=today();
$('signin').onclick=run(async()=>{await client.auth.signIn.email({email:$('email').value.trim(),password:$('password').value});$('password').value='';await start()});
$('signup').onclick=run(async()=>{
  const email=$('email').value.trim();
  if(!email||$('password').value.length<8){say('Enter your email and a password of at least 8 characters.');return}
  await client.auth.signUp.email({email,password:$('password').value,name:email.split('@')[0]});$('password').value='';await start()});
$('authForm').onsubmit=ev=>{ev.preventDefault();$('signin').click()};
$('profileForm').onsubmit=run(async()=>{ok(await client.from('profiles').insert({name:$('name').value.trim(),emp_id:$('emp').value.trim(),designation:$('role').value}));await start()});
$('out').onclick=run(async()=>{await client.auth.signOut();location.reload()});
$('check').onclick=run(start);
$('act').onchange=toggle;$('cancel').onclick=reset;$('date').onchange=run(async()=>{reset();await draw()});
$('form').onsubmit=run(async()=>{
  if(!$('date').value){say('Choose a date.');return}
  if($('from').value===$('to').value){say('From and To cannot be the same time.');return}
  const s=!$('surg').hidden;
  const e={work_date:$('date').value,start_time:$('from').value,end_time:$('to').value,activity:$('act').value,procedure_name:s?$('proc').value:'',ot_number:s?$('ot').value:'',surgery_role:s?$('srole').value:'',patient_uhid:s?$('uhid').value:'',notes:$('notes').value};
  $('add').disabled=true;
  try{
    const t=client.from('timesheet_entries');
    ok(await(editing?t.update(e).eq('id',editing):t.insert(e)));
    const next=e.end_time;reset();$('from').value=next;await draw();say('Saved.');
  }finally{$('add').disabled=false}
});
$('dl').onclick=run(async()=>{$('save').hidden=true;await download()});
$('dfrom').oninput=$('dto').oninput=$('everyone').onchange=()=>$('save').hidden=true;
run(start)();
