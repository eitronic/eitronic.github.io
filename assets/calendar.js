import {parse,shift,week,weekday} from './model.js?v=2';

// Anniversary years keep the first check-in at the left as the year fills in.
export function yearGrid(day) {
  const year=Number(day.slice(0,4))-(day.slice(5)<'12-16'?1:0);
  const start=year+'-12-16';
  const until=(year+1)+'-12-16';
  const monday=parse(week(start));
  const days=[];
  for(let d=start;d<until;d=shift(d,1)) {
    days.push({
      date:d,
      column:2+Math.floor((parse(d)-monday)/604800000),
      row:2+(weekday(d)+6)%7
    });
  }
  return {start,until,days,columns:days.at(-1).column-1};
}

// A schedule edit may create several non-overlapping versions with the same name.
export function series(commitments,grid) {
  const groups=new Map();
  for(const c of commitments) {
    if(c.start_date>=grid.until||c.end_date<grid.start) continue;
    if(!groups.has(c.label)) groups.set(c.label,[]);
    groups.get(c.label).push(c);
  }
  return groups;
}
