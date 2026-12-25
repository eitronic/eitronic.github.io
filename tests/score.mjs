import test from 'node:test';
import assert from 'node:assert/strict';
import {score,standing,firstDay,summaryText} from '../assets/score.js';
import {yearGrid} from '../assets/calendar.js';
import {report,shift} from '../assets/model.js';

test('status uses the exact 80% boundary in both directions',()=>{
  assert.deepEqual(standing(0,0),{result:'Pending',rate:null,distance:null});
  assert.deepEqual(standing(4,5),{result:'Winner',rate:80,distance:1});
  assert.equal(standing(3,4).distance,1);
  assert.equal(standing(0,1).distance,4);
  assert.equal(standing(8,8).distance,3);
  assert.equal(standing(4,4).distance,2);
  assert.equal(standing(7999,10000).result,'Loser');
});
test('countdown gives the first day across the cutoff for all first-year scores',()=>{
  for(let n=1;n<=366;n++)for(let c=0;c<=n;c++) {
    const {result,distance}=standing(c,n);
    const after=k=>(c+(result==='Loser'?k:0))/(n+k)>=0.8?'Winner':'Loser';
    assert.equal(after(0),result);
    assert.equal(after(distance-1),result);
    assert.notEqual(after(distance),result);
  }
});
const schedule={type:'weekdays',weekdays:[0,1,2,3,4,5,6]};
const items=[{id:'a',start_date:firstDay,schedule},{id:'b',start_date:firstDay,schedule}];
const rec=(id,n,status='done')=>({commitment_id:id,date:shift(firstDay,n),status});
function evaluate(cs,n,records) {
  const now=shift(firstDay,n);
  return score(cs,now,report({commitments:cs,records},now).status);
}
test('one score per day, open day, missed day, correction, and unreported day',()=>{
  const list=[rec('a',0)];
  assert.equal(evaluate(items,0,list).result,'Pending');
  assert.equal(evaluate(items,1,list).result,'Loser');
  assert.equal(evaluate(items,0,[...list,rec('b',0,'missed')]).distance,4);
  list.push(rec('b',0));
  assert.deepEqual(evaluate(items,0,list),{complete:1,tracked:1,elapsed:1,rate:100,result:'Winner',distance:1});
  assert.equal(evaluate(items,1,list).rate,100);
  assert.equal(evaluate(items,2,list).rate,50);
  assert.equal(evaluate(items,2,[...list,rec('a',1),rec('b',1)]).rate,100);
});
test('historical schedules, days off, and annual rollover do not erase progress',()=>{
  const changed=[{...items[0],end_date:firstDay},{...items[1],start_date:shift(firstDay,2),end_date:shift(firstDay,2)}];
  const result=evaluate(changed,365,[rec('a',0),rec('b',2)]);
  assert.equal(result.tracked,2);
  assert.equal(result.elapsed,366);
  assert.equal(result.rate,100);
  assert.equal(evaluate([],1,[]).result,'Pending');
});
test('days in a shared week occupy the same column across month boundaries',()=>{
  const {days}=yearGrid(firstDay);
  const end=days.find(d=>d.date==='2026-12-31');
  const start=days.find(d=>d.date==='2027-01-01');
  assert.equal(end.column,start.column);
  assert.equal(end.row+1,start.row);
});
test('summary follows the score, open days and schedule',()=>{
  const text=(n,total,k='done',list=items)=>summaryText(
    {complete:n,tracked:total,...standing(n,total)},list,firstDay,()=>k);
  assert.deepEqual(text(1,1),{
    verdict:'Today, you are a winner, but what about tomorrow?',
    counts:'You did what you said you would do on 100% of scheduled days (1/1).',
    condition:'In order to become a loser, you need to leave at least one item unchecked tomorrow.'
  });
  assert.equal(text(4,5,'unknown').condition,'In order to become a loser, you need to leave at least one item unchecked today.');
  assert.equal(text(3,4).condition,'The soonest you could become a winner is December 17, 2026 if you do what you said you would do on your next scheduled day.');
  assert.equal(text(0,1,'missed').condition,'The soonest you could become a winner is December 20, 2026 if you do what you said you would do for 4 scheduled days in a row.');
  assert.equal(text(4,4).condition,'In order to become a loser, you need to leave at least one item unchecked each day for 2 scheduled days in a row, starting tomorrow.');
  assert.equal(text(1,1,'done',[]).condition,'In order to become a loser, you need to leave at least one item unchecked on your next scheduled day.');
  assert.equal(text(3,4).counts,'You did what you said you would do on 75% of scheduled days (3/4).');
  assert.match(text(1,5,'unknown').counts,/20% of scheduled days \(1\/5\)/);
  assert.match(text(1,5,'unknown').condition,/December 30, 2026.*15 scheduled days in a row/);
  assert.match(text(7999,10000).counts,/<80%/);
  assert.equal(text(3,4).verdict,'Today, you are a loser, but what about tomorrow?');
});

test('winner projection skips days off and handles a schedule that ends too soon',()=>{
  const weekdays={type:'weekdays',weekdays:[1,2,3,4,5]};
  const friday='2026-12-18';
  const list=[{...items[0],schedule:weekdays}];
  const losing={complete:0,tracked:1,...standing(0,1)};
  assert.match(summaryText(losing,list,friday,()=> 'unknown').condition,/December 23, 2026/);
  assert.match(summaryText(losing,list,friday,()=> 'missed').condition,/December 24, 2026/);
  const retired=[{...list[0],end_date:friday}];
  assert.equal(summaryText(losing,retired,friday,()=> 'unknown').condition,
    'You don’t have enough upcoming scheduled days to become a winner.');
});
