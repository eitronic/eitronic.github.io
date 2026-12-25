import {validate,report,today,parse,active} from './model.js?v=2';
import {yearGrid,series} from './calendar.js?v=3';
import {score,summaryText} from './score.js?v=6';

const maps=document.getElementById('maps');
const status=document.getElementById('status');
const weekdays=['M','T','W','Th','F','Sa','Su'];
const months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const labels={done:'Completed',missed:'Missed',unknown:'Not yet recorded',unscheduled:'Unscheduled',future:'Upcoming'};
const dateText=new Intl.DateTimeFormat('en-US',{timeZone:'UTC',dateStyle:'full'});
const heatmapCopy=new Map([
  ['Exercise',{title:'Move',tagline:'Walk, Lift, Run, Stretch, whatever, just move your body intentionally for at least 30 minutes'}],
  ['Read One Chapter',{title:'Read',tagline:'Read a book or article leisurely, 30 minutes'}]
]);
let day,old,loading=false,timer,quiet=0,limitedUntil=0;

function showScore({result,rate},{verdict,counts,condition}) {
  const summary=document.getElementById('summary');
  summary.dataset.result=result;
  summary.hidden=false;
  document.getElementById('verdict').textContent=verdict;
  summary.querySelector('.meter div').style.width=(rate??0)+'%';
  document.getElementById('counts').textContent=counts;
  document.getElementById('distance').textContent=condition;
}

function heatmap(label,versions,grid,reportStatus,index) {
  const section=document.createElement('section');
  // Give each series its own hue, evenly distributed as new names are added.
  section.style.setProperty('--hue',String(Math.round((203+index*137.508)%360)));
  const copy=heatmapCopy.get(label);
  const name=document.createElement('h2');
  name.textContent=copy?.title??label;
  section.append(name);
  if(copy) {
    const tagline=document.createElement('p');
    tagline.className='map-tagline';
    tagline.textContent=copy.tagline;
    section.append(tagline);
  }
  const map=document.createElement('div');
  map.className='map';
  section.append(map);
  map.style.setProperty('--weeks',grid.columns);
  function place(tag,cls,column,row) {
    const el=document.createElement(tag);
    el.className=cls;
    el.style.gridColumnStart=column;
    el.style.gridRowStart=row;
    map.append(el);
    return el;
  }
  weekdays.forEach((text,i)=>{place('span','weekday',1,i+2).textContent=text});
  for(const {date,column,row} of grid.days) {
    const month=Number(date.slice(5,7))-1;
    if(date===grid.start||date.endsWith('-01')) {
      const heading=place('span','month',column,1);
      const rest=document.createElement('span');
      rest.className='suffix';
      rest.textContent=months[month].slice(1);
      heading.append(months[month][0],rest);
    }
    const version=versions.find(c=>active(c,date));
    const key=version?reportStatus(version,date):'unscheduled';
    const cell=place('i',key,column,row);
    // Tint by the actual date, even when a week straddles two months.
    cell.dataset.month=month;
    cell.style.setProperty('--tone',[5,0,4,-1,5,1,6,0,5,-1,4,0][month]+'%');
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
  const standing=score(data.commitments,now,reportStatus);
  showScore(standing,summaryText(standing,data.commitments,now,reportStatus));
  const sections=[];
  for(const [label,versions] of series(data.commitments,grid)) {
    sections.push(heatmap(label,versions,grid,reportStatus,sections.length));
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
