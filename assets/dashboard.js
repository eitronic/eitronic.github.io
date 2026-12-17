import {validate,report,today,week,bounds,shift,parse,active,weekday,valid,zone} from './model.js?v=2';

const $=id=>document.getElementById(id);
const home=$('overview');
const labels={done:'Completed',missed:'Missed',unknown:'Not yet recorded',unscheduled:'Unscheduled',future:'Upcoming'};
const icons={done:'✓',missed:'×',unknown:'?',unscheduled:'–',future:'·'};
const format=(d,opts={month:'short',day:'numeric',year:'numeric'})=>parse(d).toLocaleDateString('en-US',{timeZone:'UTC',...opts});
function node(tag,text,cls) {
  const n=document.createElement(tag);
  if(text!==undefined) n.textContent=text;
  if(cls) n.className=cls;
  return n;
}
function badge(k) {
  const b=node('span',icons[k],'badge '+k);
  b.setAttribute('aria-label',labels[k]);
  b.title=labels[k];
  return b;
}
let day,selected,cs,stats,old,loading=false,timer,quiet=0,limitedUntil=0;
function map(list,year,detail) {
  const [start,end]=bounds(year+'-01-01','year');
  const wrap=node('div',undefined,'scroll'), grid=node('div',undefined,'map');
  wrap.append(grid);
  const col=d=>2+Math.floor((parse(d)-parse(week(start)))/604800000);
  grid.style.gridTemplateColumns='30px repeat('+(col(end)-1)+',minmax(0,1fr))';
  function place(cell,x,y) {
    cell.style.gridColumn=x;
    cell.style.gridRow=y;
    grid.append(cell);
  }
  ['Mon','Wed','Fri'].forEach((l,i)=>place(node('b',l),1,i*2+2));
  for(let d=start;d<=end;d=shift(d,1)) {
    if(d.endsWith('-01')) place(node('b',format(d,{month:'short'})),col(d),1);
    const counts={done:0,missed:0,unknown:0};
    for(const c of list) {
      const k=stats.status(c,d);
      if(k in counts) counts[k]++;
    }
    const {done,missed,unknown}=counts;
    const k=d>day?'future':done?'done':missed?'missed':unknown?'unknown':'unscheduled';
    const cell=node('i',undefined,k+(done&&list.length>1?' d'+Math.min(done,3):''));
    const title=format(d)+' · '+(list.length>1 && (done||missed||unknown)?
      done+' completed, '+missed+' missed, '+unknown+' unreported':labels[k]);
    cell.title=title;
    cell.setAttribute('aria-label',title);
    cell.setAttribute('role','img');
    if(detail) {
      cell.onpointerenter=()=>detail.textContent=title;
      cell.onclick=()=>{
        detail.textContent=title;
        if(d<=day) {
          selected=d;
          historyTable();
          numbers();
          $('history').scrollIntoView({block:'center'});
        }
      };
    } else cell.style.cursor='default';
    place(cell,col(d),2+((weekday(d)+6)%7));
  }
  requestAnimationFrame(()=>{if(year===day.slice(0,4)) wrap.scrollLeft=wrap.scrollWidth*col(day)/col(end)-wrap.clientWidth*.72});
  return wrap;
}
function historyTable() {
  const first=week(selected), days=Array.from({length:7},(_,i)=>shift(first,i));
  $('date').value=selected;
  $('next').disabled=first>=week(day);
  $('prev').disabled=first<=week(oldest());
  $('now').disabled=selected===day;
  const t=node('table'),head=t.createTHead().insertRow();
  head.append(node('th','Name'));
  for(const d of days) {
    const h=node('th',format(d,{weekday:'short'}));
    h.append(node('small',format(d,{day:'numeric'})));
    head.append(h);
  }
  t.createCaption().textContent=format(first)+' – '+format(days[6]);
  const body=t.createTBody();
  for(const c of cs.filter(c=>c.start_date<=days[6]&&(!c.end_date||c.end_date>=first))) {
    const r=body.insertRow(), name=node('th',c.label);
    name.scope='row';
    name.append(node('small',c.description));
    r.append(name);
    for(const d of days) r.insertCell().append(badge(stats.status(c,d)));
  }
  $('history').replaceChildren(body.rows.length?t:node('p','No commitments for this week.'));
}
function oldest() {return cs.reduce((a,c)=>c.start_date<a?c.start_date:a,day)}
function filtered() {return cs.filter(c=>!$('filter').value||c.id===$('filter').value)}
function numbers() {
  $('period').textContent='Week, month and year containing '+format(selected)+' · Rate among reported days';
  $('stats').replaceChildren();
  for(const type of ['week','month','year']) {
    const range=bounds(selected,type), t=stats.totals(filtered(),range),box=node('div');
    const title=type==='week'?'Week of '+format(range[0],{month:'short',day:'numeric'}):
      type==='month'?format(selected,{month:'long'}):selected.slice(0,4);
    box.append(node('span',title),node('strong',t.rate),node('small',t.done+' completed · '+t.missed+' missed'),node('small',t.unknown+' unreported'));
    $('stats').append(box);
  }
  $('goals').replaceChildren();
  for(const c of filtered()) {
    if(c.schedule.type==='weekdays') continue;
    const {total,goal,result,range}=stats.progress(c,selected);
    if(c.start_date>range[1]||c.end_date<range[0]) continue;
    const item=node('p');
    item.append(node('strong',c.label), ' · '+(c.schedule.type==='weekly_target'?'Week':'Month')+
      ' of '+format(range[0])+' · '+total+' / '+goal+' days · '+result);
    $('goals').append(item);
  }
}
function annual() {
  const year=$('year').value;
  $('maps').replaceChildren();
  const list=filtered().filter(c=>c.start_date.slice(0,4)<=year&&(!c.end_date||c.end_date.slice(0,4)>=year));
  function draw(set,title) {
    const output=node('output','');
    $('maps').append(node('h3',title),map(set,year,output),output);
  }
  if(!list.length||list.length>1) draw(list,'All commitments');
  for(const c of list) draw([c],c.label+' · '+c.description+(c.end_date?' (ended '+format(c.end_date)+')':''));
}
function choose(d) {
  selected=valid(d)&&d<=day?d:day;
  $('year').value=selected.slice(0,4);
  historyTable();numbers();annual();
}
function render(data) {
  cs=data.commitments;
  stats=report(data,day);
  const current=cs.filter(c=>active(c,day)&&!c.end_date);
  if(home) {
    home.textContent=current.length?current.length+' active commitment'+(current.length===1?'':'s')+' · '+stats.totals(cs,bounds(day,'year')).done+' completions this year':'No active commitments yet.';
    $('preview').replaceChildren(map(cs,day.slice(0,4)));
    return;
  }
  $('record').hidden=false;
  $('today').textContent=format(day);
  $('active').replaceChildren();
  if(!current.length) $('active').append(node('p','No active commitments yet.'));
  for(const c of current) {
    const {total,goal,result}=stats.progress(c),k=stats.status(c,day);
    const row=node('div',undefined,'progress'),name=node('div'),bar=node('progress');
    name.append(node('h3',c.label),node('small',c.description+' · Today · '+labels[k]+(c.schedule.type==='weekdays'?'':' · '+result)));
    bar.max=goal||1;bar.value=total;bar.setAttribute('aria-label',c.label+' progress');
    row.append(name,badge(k),bar,node('strong',goal?total+' / '+goal:'—'));
    $('active').append(row);
  }
  const filter=$('filter'),last=filter.value,year=$('year'),prior=year.value;
  filter.replaceChildren(new Option('All commitments',''));
  for(const c of cs) filter.add(new Option(c.label+(c.end_date?' · '+c.start_date+' to '+c.end_date:''),c.id));
  if(cs.some(c=>c.id===last)) filter.value=last;
  year.replaceChildren();
  for(let y=+day.slice(0,4);y>=+oldest().slice(0,4);y--) year.add(new Option(y,y));
  if(prior && +prior>=+oldest().slice(0,4)) year.value=prior;
  $('date').min=week(oldest());$('date').max=day;
  historyTable();numbers();annual();
}
if(!home) {
  for(const [k,label] of Object.entries(labels)) {
    const n=node('span');n.append(badge(k),' '+label);$('key').append(n);
  }
  $('prev').onclick=()=>choose(shift(selected,-7)<oldest()?oldest():shift(selected,-7));
  $('next').onclick=()=>choose(shift(selected,7)>day?day:shift(selected,7));
  $('now').onclick=()=>choose(day);
  $('date').onchange=()=>choose($('date').value<week(oldest())?oldest():$('date').value);
  $('filter').onchange=()=>{numbers();annual()};
  $('year').onchange=annual;
}
// Prefer the Contents API. The raw CDN can keep a previous revision for minutes.
async function read() {
  if(Date.now()>=limitedUntil) {
    try {
      const api='https://api.github.com/repos/eitronic/accountability-data/contents/public.json?ref=main&t='+Date.now();
      const r=await fetch(api,{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(9000),
        headers:{Accept:'application/vnd.github.raw+json'}});
      if(r.status===403||r.status===429) limitedUntil=Date.now()+120000;
      if(r.ok) {
        const remaining=r.headers.get('x-ratelimit-remaining');
        if(remaining!==null&&Number(remaining)<12) quiet=10;
        return {data:await r.json(),cached:false};
      }
    } catch { /* Public CDN fallback below. */ }
  }
  const r=await fetch('https://raw.githubusercontent.com/eitronic/accountability-data/main/public.json',
    {cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(10000)});
  if(!r.ok) throw Error();
  return {data:await r.json(),cached:true};
}
async function refresh() {
  if(loading||document.hidden) return;
  clearTimeout(timer);
  loading=true;
  try {
    const result=await read(), now=today(), data=validate(result.data,now);
    if(result.cached&&old&&old.updated_at && (!data.updated_at||data.updated_at<old.updated_at)) throw Error();
    if(!old||day!==now||old.updated_at!==data.updated_at) {
      if(old&&quiet<10) quiet=0;
      if(!selected||selected===day) selected=now;
      day=now;
      render(data);
      old=data;
    } else quiet++;
    if(!home) $('status').textContent=(result.cached?'Cached copy · May lag a few minutes · ':'')+(data.updated_at?'Updated '+new Date(data.updated_at).toLocaleString('en-US',{timeZone:zone,dateStyle:'medium',timeStyle:'short'})+' · ':'')+'New York time · Weeks start Monday';
  } catch {
    (home||$('status')).textContent=old?'Refresh failed. Showing the last available record.':'Public data unavailable. Retrying automatically.';
    if(home) old=null;
  } finally {
    loading=false;
    timer=setTimeout(refresh,home||quiet>=5?120000:20000);
  }
}
refresh();
document.addEventListener('visibilitychange',refresh);
window.addEventListener('online',refresh);
if('BroadcastChannel' in window) new BroadcastChannel('public-record').onmessage=refresh;
