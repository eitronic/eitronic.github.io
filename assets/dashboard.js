import {validate,report,today,parse,active} from './model.js?v=2';
import {yearGrid,series,monthBlocks} from './calendar.js?v=2';
import {score} from './score.js';

const maps=document.getElementById('maps');
const status=document.getElementById('status');
const weekdays=['M','T','W','Th','F','Sa','Su'];
const months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const labels={done:'Completed',missed:'Missed',unknown:'Not yet recorded',unscheduled:'Unscheduled',future:'Upcoming'};
const dateText=new Intl.DateTimeFormat('en-US',{timeZone:'UTC',dateStyle:'full'});
let day,old,loading=false,timer,quiet=0,limitedUntil=0;

function showScore(standing) {
  const {complete,tracked,elapsed,result,distance,rate}=standing;
  const summary=document.getElementById('summary');
  summary.dataset.result=result;
  summary.hidden=false;
  document.getElementById('verdict').textContent=result;
  const percent=document.getElementById('rate');
  // Do not let a rounded percentage contradict the threshold.
  percent.textContent=rate===null?'—':rate<80&&rate>=79.95?'<80%':
    rate.toLocaleString('en-US',{maximumFractionDigits:1})+'%';
  summary.querySelector('.meter div').style.width=(rate??0)+'%';
  const dayCount=n=>n+(n===1?' day':' days');
  const counts=document.getElementById('counts');
  counts.textContent=dayCount(elapsed)+' elapsed · '+complete+' fully complete';
  if(elapsed!==tracked) counts.textContent+=' · '+tracked+' scheduled';
  let line='Waiting for the first check-in';
  if(result==='Winner') line=distance+' incomplete '+(distance===1?'day':'days in a row')+' to fall below 80%';
  if(result==='Loser') line=distance+' complete '+(distance===1?'day':'days in a row')+' to reach 80%';
  document.getElementById('distance').textContent=line;
}

function heatmap(label,versions,blocks,reportStatus,index) {
  const section=document.createElement('section');
  // Give each series its own hue, evenly distributed as new names are added.
  section.style.setProperty('--hue',String(Math.round((203+index*137.508)%360)));
  const name=document.createElement('h2');
  name.textContent=label;
  const map=document.createElement('div');
  map.className='map';
  section.append(name,map);
  const axis=document.createElement('div');
  axis.className='axis';
  for(const text of weekdays) {
    const el=document.createElement('span');
    el.className='weekday';
    el.textContent=text;
    axis.append(el);
  }
  map.append(axis);
  for(const {days,columns} of blocks) {
    const month=document.createElement('div');
    month.className='month-block';
    month.style.setProperty('--weeks',columns);
    const heading=document.createElement('span');
    heading.className='month';
    const text=months[Number(days[0].date.slice(5,7))-1];
    const rest=document.createElement('span');
    rest.className='suffix';
    rest.textContent=text.slice(1);
    heading.append(text[0],rest);
    month.append(heading);
    for(const {date,column,row} of days) {
      const version=versions.find(c=>active(c,date));
      const key=version?reportStatus(version,date):'unscheduled';
      const cell=document.createElement('i');
      cell.className=key;
      cell.style.gridColumn=column;
      cell.style.gridRow=row;
      cell.dataset.date=date;
      cell.title=dateText.format(parse(date))+' · '+labels[key];
      cell.setAttribute('role','img');
      cell.setAttribute('aria-label',cell.title);
      month.append(cell);
    }
    map.append(month);
  }
  return section;
}
function render(data,now) {
  const grid=yearGrid(now);
  const {status:reportStatus}=report(data,now);
  showScore(score(data.commitments,now,reportStatus));
  const blocks=monthBlocks(grid);
  const sections=[];
  for(const [label,versions] of series(data.commitments,grid)) {
    sections.push(heatmap(label,versions,blocks,reportStatus,sections.length));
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
