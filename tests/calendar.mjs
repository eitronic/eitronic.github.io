import {test} from 'node:test';
import assert from 'node:assert/strict';
import {yearGrid,series} from '../assets/calendar.js';
import {shift,weekday} from '../assets/model.js';

test('first column starts on Wednesday in New York and fills down to Sunday',()=>{
  const g=yearGrid('2026-12-16');
  assert.deepEqual(g.days[0],{date:'2026-12-16',column:2,row:4});
  assert.deepEqual(g.days[5],{date:'2026-12-21',column:3,row:2});
  assert.equal(g.days.at(-1).date,'2027-12-15');
  assert.equal(g.days.length,365);
  assert.equal(g.columns,53);
  assert.equal(yearGrid('2027-01-01').start,g.start);
  assert.equal(yearGrid('2027-12-15').start,g.start);
  assert.equal(yearGrid('2027-12-16').start,g.until);
});
test('anniversary years cover each date exactly once including leap days',()=>{
  for(let year=2026;year<2040;year++){
    const g=yearGrid(year+'-12-16');
    const positions=new Set();
    for(const [i,cell] of g.days.entries()){
      assert.equal(cell.date,shift(g.start,i));
      assert.equal(cell.row,(weekday(cell.date)+6)%7+2);
      positions.add(cell.column+':'+cell.row);
    }
    assert.equal(positions.size,g.days.length);
    assert.equal(shift(g.days.at(-1).date,1),g.until);
  }
  assert.equal(yearGrid('2028-02-29').days.length,366);
});
test('one map per name for the selected year, with no aggregate or unrelated years',()=>{
  const g=yearGrid('2026-12-16');
  const group=series([
    {label:'Earlier',start_date:'2026-01-01',end_date:'2026-12-15'},
    {label:'Example',start_date:'2026-12-16',end_date:'2026-12-31'},
    {label:'Example',start_date:'2027-01-01'},
    {label:'Second',start_date:'2027-05-07'},
    {label:'Later',start_date:'2027-12-16'}
  ],g);
  assert.deepEqual([...group.keys()],['Example','Second']);
  assert.equal(group.get('Example').length,2);
  assert.equal(series([],g).size,0);
});
