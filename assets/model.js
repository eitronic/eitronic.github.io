export const zone = 'America/New_York';
const formatter = new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'});
export const today = (now=new Date()) => formatter.format(now);
export const parse = d => new Date(d+'T00:00:00Z');
export const iso = date => date.toISOString().slice(0,10);
export const shift = (d,n) => iso(new Date(+parse(d)+n*86400000));
export const valid = d => typeof d==='string' && /^\d{4}-\d\d-\d\d$/.test(d) &&
  d>='1900-01-01' && Number.isFinite(+parse(d)) && iso(parse(d))===d;
export const weekday = d => parse(d).getUTCDay();
export const week = d => shift(d,-((weekday(d)+6)%7));
export function bounds(d,type) {
  if(type==='week') return [week(d),shift(week(d),6)];
  if(type==='year') return [d.slice(0,4)+'-01-01',d.slice(0,4)+'-12-31'];
  const first=d.slice(0,7)+'-01', end=parse(first);
  end.setUTCMonth(end.getUTCMonth()+1,0);
  return [first,iso(end)];
}
export const active = (c,d) => c.start_date<=d && (!c.end_date||c.end_date>=d);
export const scheduled = (c,d) => active(c,d) && (c.schedule.type!=='weekdays'||c.schedule.weekdays.includes(weekday(d)));
export const names = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
export function target(s) {
  if(s.type==='weekdays') return s.weekdays.length===7?'Every day':s.weekdays.map(i=>names[i]).join(', ');
  return s.target+(s.target===1?' day':' days')+' per '+(s.type==='weekly_target'?'week':'month');
}
function requireValue(ok, message='Invalid public data. Check the last revision.') {
  if (!ok) throw Error(message);
}
function fields(obj,required,extra=[]) {
  requireValue(obj && typeof obj==='object' && !Array.isArray(obj) &&
    required.every(k=>Object.hasOwn(obj,k)) && Object.keys(obj).every(k=>required.includes(k)||extra.includes(k)));
}
export function validate(data,now=today()) {
  fields(data,['schema_version','timezone','updated_at','commitments','records']);
  requireValue(data.schema_version===1 && data.timezone===zone && Array.isArray(data.commitments) && Array.isArray(data.records));
  const ts=data.updated_at;
  requireValue((ts===null&&!data.records.length&&!data.commitments.length)||
    (typeof ts==='string' && Number.isFinite(Date.parse(ts)) && new Date(ts).toISOString()===ts));
  const ids=new Map(), seen=new Set();
  for(const c of data.commitments) {
    fields(c,['id','label','description','schedule','start_date'],['end_date']);
    requireValue(typeof c.id==='string' && /^[a-z0-9-]{1,40}$/.test(c.id) && !ids.has(c.id));
    requireValue(typeof c.label==='string' && c.label.trim().length && c.label.length<=80 &&
      !/[\x00-\x1f]|github_pat_|gh[pousr]_/i.test(c.label),'Use a short public name without credentials.');
    requireValue(valid(c.start_date) && c.start_date<=shift(now,1) &&
      (!('end_date' in c)||(valid(c.end_date)&&c.end_date>=c.start_date&&c.end_date<=now)));
    const s=c.schedule;
    if (s?.type==='weekdays') {
      fields(s,['type','weekdays']);
      requireValue(Array.isArray(s.weekdays) && s.weekdays.length>0 && new Set(s.weekdays).size===s.weekdays.length &&
        s.weekdays.every(i=>Number.isInteger(i)&&i>=0&&i<=6),'Select at least one day.');
    } else {
      fields(s,['type','target']);
      requireValue(['weekly_target','monthly_target'].includes(s.type)&&Number.isInteger(s.target)&&
        s.target>=1&&s.target<=(s.type==='weekly_target'?7:31),'Choose a valid day target.');
    }
    requireValue(c.description===target(s));
    ids.set(c.id,c);
  }
  for(const r of data.records) {
    fields(r,['date','commitment_id','status']);
    const c=ids.get(r.commitment_id), k=r.commitment_id+'|'+r.date;
    requireValue(c && valid(r.date) && r.date<=now && scheduled(c,r.date) &&
      ['done','missed'].includes(r.status) && !seen.has(k),'Invalid or duplicate daily record.');
    seen.add(k);
  }
  return data;
}
export function apply(data,action,time=new Date()) {
  const now=today(time), next=structuredClone(validate(data,now));
  const c=next.commitments.find(x=>x.id===action.id);
  const matches=r=>r.commitment_id===action.id && r.date===action.date;
  if(action.type==='record') {
    requireValue(c && valid(action.date) && action.date<=now && scheduled(c,action.date) &&
      ['done','missed','unknown'].includes(action.status),'Choose a scheduled date through today.');
    next.records=next.records.filter(r=>!matches(r));
    if(action.status!=='unknown') next.records.push({commitment_id:c.id,date:action.date,status:action.status});
    next.records.sort((a,b)=>a.date.localeCompare(b.date)||a.commitment_id.localeCompare(b.commitment_id));
  } else if(action.type==='retire') {
    requireValue(c && !c.end_date && c.start_date<=now);
    c.end_date=now;
  } else {
    requireValue(action.type==='add'||(action.type==='edit'&&c&&!c.end_date));
    let start=action.start;
    if(action.type==='edit') {
      // Do not move a recorded day to a different schedule, even on the day of an edit.
      start=next.records.some(r=>r.commitment_id===c.id&&r.date===now)?shift(now,1):now;
      if(c.start_date>=start) {
        start=c.start_date;
        next.commitments.splice(next.commitments.indexOf(c),1);
      } else c.end_date=shift(start,-1);
    } else requireValue(valid(start)&&start<=now,'Choose a start date through today.');
    const label=action.label.trim();
    requireValue(!next.commitments.some(x=>!x.end_date&&x.label.toLowerCase()===label.toLowerCase()),'That name is already in use.');
    next.commitments.push({id:crypto.randomUUID(),label,start_date:start,schedule:action.schedule,description:target(action.schedule)});
  }
  next.updated_at=time.toISOString();
  return validate(next,now);
}
export function report(data,now=today()) {
  const lookup=new Map(data.records.map(r=>[r.commitment_id+'|'+r.date,r.status]));
  function status(c,d) {
    if(!scheduled(c,d)) return 'unscheduled';
    if(d>now) return 'future';
    return lookup.get(c.id+'|'+d)||'unknown';
  }
  function totals(cs,[from,to]) {
    const t={done:0,missed:0,unknown:0};
    for(let d=from;d<=to && d<=now;d=shift(d,1)) for(const c of cs) {
      const k=status(c,d);
      if(k in t) t[k]++;
    }
    t.rate=t.done+t.missed?Math.round(100*t.done/(t.done+t.missed))+'%':'—';
    return t;
  }
  function progress(c,at=now) {
    const s=c.schedule;
    const range=s.type==='weekdays'?[at,at]:bounds(at,s.type==='weekly_target'?'week':'month');
    const goal=s.type==='weekdays'?Number(scheduled(c,at)):Math.min(s.target,(parse(range[1])-parse(range[0]))/86400000+1);
    const {done:total,unknown}=totals([c],range);
    const closed=range[1]<now||c.end_date&&c.end_date<=now;
    const result=!goal?'Unscheduled':total>=goal?'Target met':!closed?'In progress':unknown?'Incomplete reports':'Below target';
    return {total,goal,result,range};
  }
  return {status,totals,progress};
}
