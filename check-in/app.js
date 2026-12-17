import {validate,apply,report,today,valid,shift,parse,scheduled,names} from '../assets/model.js';

const $=id=>document.getElementById(id);
const endpoint='/repos/eitronic/accountability-data/contents/public.json';
let token='', data, sha, editing, busy=false, day=today(), session=0, last=0;
const text=(tag,value)=>{
  const el=document.createElement(tag);
  el.textContent=value;
  return el;
};
function say(msg,error=false) {
  $('status').textContent=msg;
  $('status').classList.toggle('error',error);
}
function lock(value) {
  busy=value;
  $('sign').disabled=value;
  $('key').disabled=value;
  $('editor').disabled=value||!token||!data;
}
function signOut() {
  session++;
  token=''; sha=''; data=null; editing=null;
  $('key').value='';
  $('editor').hidden=true;
  $('entry').hidden=true;
  $('entry').reset();
  $('login').hidden=false;
  $('list').replaceChildren();$('manage').replaceChildren();
  lock(false);
  say('Signed out.');
}
async function github(path,body) {
  const headers={Authorization:'Bearer '+token,Accept:'application/vnd.github+json'};
  if(body) headers['Content-Type']='application/json';
  const current=session;
  let response;
  try {
    response=await fetch('https://api.github.com'+path,{
      method:body?'PUT':'GET',headers,body:body?JSON.stringify(body):undefined,
      redirect:'error',cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(20000)
    });
  } catch {throw Error('Connection interrupted. Refresh to verify before retrying.')}
  if(current!==session) throw Error('Session ended.');
  if(response.status===401) {signOut();throw Error('GitHub rejected the token. Check its expiration.')}
  if(response.status===403||response.status===404) throw Error('Access denied. Check the repository, Contents permission and GitHub limits.');
  if([409,422].includes(response.status)) throw Error('The file changed. Refresh before trying again.');
  if(!response.ok) throw Error('GitHub could not confirm the change. Refresh to verify.');
  const result=await response.json();
  if(current!==session) throw Error('Session ended.');
  last=Date.now();
  return result;
}
async function load() {
  const f=await github(endpoint+'?ref=main');
  if(f.encoding!=='base64'||!f.sha) throw Error('Unexpected file. Check the data repository.');
  const decoded=Uint8Array.from(atob(f.content),x=>x.charCodeAt(0));
  data=validate(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(decoded)));
  sha=f.sha;
  day=today();
  $('entry').hidden=true;
  $('login').hidden=true;
  $('editor').hidden=false;
  if(!$('date').value||$('date').value>day) $('date').value=day;
  render();
  say('Signed in · All check-ins are public.');
}
$('login').onsubmit=async event=>{
  event.preventDefault();
  if(busy||window.self!==window.top) return;
  token=$('key').value.trim();
  $('key').value='';
  if(!/^github_pat_[A-Za-z0-9_]+$/.test(token)) {
    token='';
    return say('Use a fine-grained GitHub token for the data repository.',true);
  }
  lock(true);
  say('Checking with GitHub…');
  try {
    const user=await github('/user');
    if(user.id!==365788686 || user.login!=='eitronic') throw Error('This GitHub account is not the owner.');
    await load();
  } catch(e) {
    signOut();
    say(e instanceof SyntaxError?'Invalid response. Check the public file.':e.message,true);
  } finally {lock(false)}
};
function button(title,handler) {
  const b=text('button',title);
  b.type='button';
  b.onclick=handler;
  return b;
}
function render() {
  const date=$('date').value, {status}=report(data,day);
  $('date').max=day;
  $('prev').disabled=date<='1900-01-01';
  $('next').disabled=date>=day;
  $('now').disabled=date===day;
  $('when').textContent=parse(date).toLocaleDateString('en-US',{dateStyle:'full',timeZone:'UTC'})+' · New York';
  $('list').replaceChildren();
  $('manage').replaceChildren();
  for(const c of data.commitments) {
    if(scheduled(c,date)) {
      const k=status(c,date), row=text('div',''),label=text('label',''),box=document.createElement('input');
      row.className='check';
      box.type='checkbox';box.checked=k==='done';
      box.setAttribute('aria-label',c.label+' completed');
      function change(value) {save({type:'record',id:c.id,date,status:value})}
      box.onchange=()=>change(box.checked?'done':'unknown');
      const title=text('span',c.label);
      title.append(text('small',c.description+' · '+({done:'Completed',unknown:'Not yet recorded',missed:'Missed'})[k]));
      label.append(box,title);
      const miss=button('Missed',()=>change(k==='missed'?'unknown':'missed'));
      miss.setAttribute('aria-pressed',String(k==='missed'));
      if(k==='missed') miss.className='missed';
      row.append(label,miss);$('list').append(row);
    }
    if(c.end_date) continue;
    const row=text('div',''),name=text('span',c.label);
    row.className='manage';
    name.append(text('small',c.description+(c.start_date>day?' · Starts tomorrow':'')));
    row.append(name,button('Edit',()=>form(c)));
    if(c.start_date<=day) row.append(button('Retire',()=>{
      if(confirm('Retire “'+c.label+'” after today? Its history will remain public.')) save({type:'retire',id:c.id});
    }));
    $('manage').append(row);
  }
  if(!$('list').childElementCount) $('list').append(text('p','Nothing scheduled for this day.'));
}
async function save(action) {
  if(busy||!data||!token) return;
  if(day!==today()) return say('The day changed. Refresh before publishing.',true);
  say('Publishing…');lock(true);
  try {
    const next=apply(data,action);
    const bytes=new TextEncoder().encode(JSON.stringify(next)+'\n');
    if(bytes.length>950000) throw Error('The file is near GitHub’s size limit. Archive before adding records.');
    let raw='';
    for(let i=0;i<bytes.length;i+=16384) raw+=String.fromCharCode(...bytes.subarray(i,i+16384));
    const identity={name:'eitronic',email:'eitronic@users.noreply.github.com'};
    const result=await github(endpoint,{branch:'main',sha,content:btoa(raw),message:'Update public record',author:identity,committer:identity});
    if(!result.content?.sha) throw Error('Save unconfirmed. Refresh before retrying.');
    data=next;sha=result.content.sha;
    if('BroadcastChannel' in window) {
      const channel=new BroadcastChannel('public-record');
      channel.postMessage('refresh');
      channel.close();
    }
    if(action.type!=='record') $('entry').hidden=true;
    if(action.type==='add') $('date').value=day;
    say('Saved to GitHub. The public record refreshes automatically.');
  } catch(e) {say(e instanceof SyntaxError?'Save unconfirmed. Refresh to verify.':e.message,true)}
  finally {if(data) render();lock(false)}
}
function schedule() {
  const daily=$('type').value==='weekdays';
  $('days').hidden=!daily;
  $('goal').hidden=daily;
  $('target').disabled=daily;
  $('target').max=$('type').value==='weekly_target'?7:31;
}
function form(c) {
  editing=c?.id;
  $('entry').hidden=false;
  $('title').textContent=c?'Edit commitment':'New commitment';
  $('label').value=c?.label||'';
  $('startRow').hidden=!!c;
  $('start').disabled=!!c;
  $('start').max=day;$('start').value=$('date').value;
  $('type').value=c?.schedule.type||'weekdays';
  $('target').value=c?.schedule.target||1;
  for(const i of $('days').querySelectorAll('input')) i.checked=c?.schedule.weekdays?.includes(+i.value)??true;
  const recorded=c && (c.start_date>day||data.records.some(r=>r.commitment_id===c.id&&r.date===day));
  $('effect').textContent=c?'The new schedule starts '+(recorded?'tomorrow':'today')+'. Earlier days keep their original name, target and results.':'Choose the first day to track, including a past date.';
  schedule();
  $('label').focus();
  $('entry').scrollIntoView({block:'center'});
}
for(const d of [1,2,3,4,5,6,0]) {
  const label=text('label',names[d]),input=document.createElement('input');
  input.type='checkbox';input.value=d;
  label.append(input);$('days').append(label);
}
$('type').onchange=schedule;
$('add').onclick=()=>form();
$('cancel').onclick=()=>{$('entry').hidden=true};
$('entry').onsubmit=e=>{
  e.preventDefault();
  const type=$('type').value;
  const schedule=type==='weekdays'?{type,weekdays:[...$('days').querySelectorAll(':checked')].map(i=>Number(i.value))}:{type,target:Number($('target').value)};
  save({type:editing?'edit':'add',id:editing,start:$('start').value,label:$('label').value,schedule});
};
function select(d) {
  $('date').value=valid(d)&&d<=day?d:day;
  render();
}
$('date').onchange=()=>select($('date').value);
$('prev').onclick=()=>select(shift($('date').value,-1));
$('next').onclick=()=>select(shift($('date').value,1));
$('now').onclick=()=>select(day);
$('out').onclick=signOut;
$('reload').onclick=async()=>{
  lock(true);
  try {await load()}catch(e){say(e instanceof SyntaxError?'Invalid file.':e.message,true)}finally{lock(false)}
};
window.addEventListener('pagehide',signOut);
function expire() {
  if(data&&!busy&&Date.now()-last>15*60000) signOut();
  if(data&&!busy&&today()!==day) {
    const previous=day;
    day=today();
    $('entry').hidden=true;
    select($('date').value===previous?day:$('date').value);
  }
}
setInterval(expire,30000);
document.addEventListener('visibilitychange',expire);
if(window.self===window.top&&window.isSecureContext) lock(false);
else {$('login').hidden=true;say('Open this page directly over HTTPS.',true)}
