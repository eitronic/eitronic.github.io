import test from 'node:test';
import assert from 'node:assert/strict';
import {apply,validate,report,today,bounds,week,shift} from '../assets/model.js';

const base={schema_version:1,timezone:'America/New_York',updated_at:null,commitments:[],records:[]};
const clock=new Date('2026-03-08T20:00Z');
const update=(d,a,time=clock)=>apply(d,a,time);
const add=(s,label='First')=>({type:'add',label,start:'2025-12-29',schedule:s});
const weekly={type:'weekly_target',target:3},monthly={type:'monthly_target',target:31};
const d=update(base,add({type:'weekdays',weekdays:[0,1,2,3,4,5]}));
const id=d.commitments[0].id;
const record=(date,status='done')=>({type:'record',date,status,id});
test('New York midnight, daylight saving, leap years and ISO weeks',()=>{
 for(const [instant,expected] of [['2026-03-08T04:59Z','2026-03-07'],['2026-03-08T05:00Z','2026-03-08'],['2026-11-01T04:01Z','2026-11-01'],['2026-11-02T04:59Z','2026-11-01']]) assert.equal(today(new Date(instant)),expected);
 assert.equal(week('2026-01-01'),'2025-12-29');
 assert.equal(shift('2024-02-28',1),'2024-02-29');
 assert.deepEqual(bounds('2024-02-17','month'),['2024-02-01','2024-02-29']);
});
test('history, deduplication, distinct states, accurate intervals',()=>{
 let x=d;
 for(const date of ['2025-12-29','2026-02-02','2026-03-01','2026-03-03','2026-03-03']) x=update(x,record(date));
 x=update(x,record('2026-03-06','missed'));
 assert.equal(x.records.length,5);
 const r=report(x,'2026-03-08'),c=x.commitments[0];
 for(const [n,k] of [[3,'done'],[4,'unknown'],[6,'missed'],[7,'unscheduled'],[9,'future']])assert.equal(r.status(c,'2026-03-0'+n),k);
 for(const [type,num] of [['week',1],['month',2],['year',3]])assert.equal(r.totals([c],bounds('2026-03-08',type)).done,num);
 assert.deepEqual(r.totals([c],bounds('2026-03-08','week')),{done:1,missed:1,unknown:4,rate:'50%'});
 assert.equal(update(x,record('2026-03-03','unknown')).records.length,4);
 assert.equal(d.records.length,0);
});
test('edits leave existing outcomes and past names intact, corrections after retirement',()=>{
 const done=update(d,record('2026-03-08'));
 const edited=update(done,{...add(weekly,'Second'),type:'edit',id});
 assert.equal(edited.commitments[0].end_date,'2026-03-08');
 assert.equal(edited.commitments[1].start_date,'2026-03-09');
 assert.equal(edited.commitments[0].label,'First');
 assert.deepEqual(edited.records,done.records);
 const retired=update(edited,{type:'retire',id:edited.commitments[1].id},new Date('2026-03-10T20:00Z'));
 assert.equal(update(retired,record('2026-03-08','missed'),new Date('2026-03-11T20:00Z')).records[0].status,'missed');
 assert.throws(()=>update(retired,record('2026-03-11'),new Date('2026-03-11T20:00Z')));
 const x=update(d,{...add(monthly),type:'edit',id});
 assert.equal(x.commitments[0].end_date,'2026-03-07');
 assert.equal(x.commitments[1].start_date,'2026-03-08');
});
test('weekly and monthly targets, February cap',()=>{
 const a=update(base,add(weekly)),b=update(base,add(monthly));
 assert.equal(report(a,'2026-02-05').progress(a.commitments[0]).goal,3);
 assert.equal(report(b,'2026-02-05').progress(b.commitments[0]).goal,28);
});
test('reject private fields, malformed dates, unsolicited records and invalid targets',()=>{
 for(const a of [record('2026-03-07'),record('2026-03-09'),record('2026-02-29'),record('2026-03-06','junk'),{...record('2026-03-03'),id:'bogus'},add({...weekly,target:8}),add({...monthly,target:0}),add({type:'weekdays',weekdays:[1,1]}),add({...monthly,note:'test'}),add(monthly,'github_pat_example')])assert.throws(()=>update(d,a));
 assert.throws(()=>validate({...d,extra:'reject'}));
 const x=update(d,record('2026-03-08'));
 assert.throws(()=>validate({...x,records:[...x.records,...x.records]},'2026-03-08'));
});
test('past goal results distinguish insufficient evidence from a confirmed shortfall',()=>{
 const now='2026-03-08',seed=update(base,add(weekly));
 const c=seed.commitments[0];
 const progress=d=>report(d,now).progress(c,'2026-02-03').result;
 assert.equal(progress(seed),'Incomplete reports');
 let x=seed;
 for(let i=2;i<=8;i++)x=update(x,{...record('2026-02-0'+i,'missed'),id:c.id});
 assert.equal(progress(x),'Below target');
 for(let i=2;i<=4;i++)x=update(x,{...record('2026-02-0'+i),id:c.id});
 assert.equal(progress(x),'Target met');
 assert.equal(report(x,now).progress(c).result,'In progress');
});
