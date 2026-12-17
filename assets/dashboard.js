import {validate,report,today,parse,active} from './model.js?v=2';
import {yearGrid,series} from './calendar.js';

const maps=document.getElementById('maps');
const status=document.getElementById('status');
const weekdays=['M','T','W','Th','F','Sa','Su'];
const months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const labels={done:'Completed',missed:'Missed',unknown:'Not yet recorded',unscheduled:'Unscheduled',future:'Upcoming'};
const dateText=new Intl.DateTimeFormat('en-US',{timeZone:'UTC',dateStyle:'full'});
let day,old,loading=false,timer,quiet=0,limitedUntil=0;

function heatmap(label,versions,grid,reportStatus) {
  const section=document.createElement('section');
  const name=document.createElement('h2');
  name.textContent=label;
  const map=document.createElement('div');
  map.className='map';
  map.style.setProperty('--weeks',grid.columns);
  section.append(name,map);

  function place(tag,col,row,cls) {
    const el=document.createElement(tag);
    el.className=cls;
    el.style.gridColumnStart=col;
    el.style.gridRowStart=row;
    map.append(el);
    return el;
  }
  weekdays.forEach((text,i)=>{
    place('span',1,i+2,'weekday').textContent=text;
  });
  for(const {date,column,row} of grid.days) {
    if(date===grid.start||date.endsWith('-01')) {
      const month=Number(date.slice(5,7))-1;
      const heading=place('span',column,1,'month');
      const rest=document.createElement('span');
      rest.className='suffix';
      rest.textContent=months[month].slice(1);
      heading.append(months[month][0],rest);
      if(month===0) {
        const year=document.createElement('span');
        year.textContent=' ’'+date.slice(2,4);
        heading.append(year);
      }
    }
    const version=versions.find(c=>active(c,date));
    const key=version?reportStatus(version,date):'unscheduled';
    const cell=place('i',column,row,key);
    cell.dataset.date=date;
    cell.title=dateText.format(parse(date))+' · '+labels[key];
    cell.setAttribute('role','img');
    cell.setAttribute('aria-label',cell.title);
  }
  return section;
}
function render(data,now) {
  const grid=yearGrid(now);
  const {status:reportStatus}=report(data,now);
  const sections=[];
  for(const [label,versions] of series(data.commitments,grid)) {
    sections.push(heatmap(label,versions,grid,reportStatus));
  }
  maps.replaceChildren(...sections);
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
      render(data,now);
      day=now;
      old=data;
    } else quiet++;
    status.hidden=true;
  } catch {
    status.hidden=!!old;
    status.textContent='Heatmaps unavailable. Retrying automatically.';
  } finally {
    loading=false;
    timer=setTimeout(refresh,quiet>=5?120000:20000);
  }
}
refresh();
document.addEventListener('visibilitychange',refresh);
window.addEventListener('online',refresh);
if('BroadcastChannel' in window) new BroadcastChannel('public-record').onmessage=refresh;
