import {parse,scheduled,shift} from './model.js?v=2';

const winnerDate=new Intl.DateTimeFormat('en-US',{dateStyle:'long',timeZone:'UTC'});

export const firstDay='2026-12-16';

// With the cutoff at 4/5, a complete day adds 1 to the margin and an
// incomplete day subtracts 4. Zero is still on the winning side.
export function standing(complete,tracked) {
  if(!tracked) return {result:'Pending',distance:null,rate:null};
  const margin=5*complete-4*tracked;
  return {
    result:margin>=0?'Winner':'Loser',
    distance:margin>=0?Math.floor(margin/4)+1:-margin,
    rate:100*complete/tracked
  };
}

export function score(commitments,now,status) {
  let complete=0,tracked=0,elapsed=0;
  for(let date=firstDay;date<=now;date=shift(date,1)) {
    elapsed++;
    const entries=commitments.filter(c=>scheduled(c,date)).map(c=>status(c,date));
    if(!entries.length) continue;
    const done=entries.every(value=>value==='done');
    if(date===now&&!done&&!entries.includes('missed')) {
      elapsed--;
      continue;
    }
    tracked++;
    if(done) complete++;
  }
  return {complete,tracked,elapsed,...standing(complete,tracked)};
}

function projectedWinnerDate(commitments,start,days) {
  const upcoming=commitments.filter(c=>!c.end_date||c.end_date>=start);
  for(let date=start;upcoming.some(c=>!c.end_date||c.end_date>=date);date=shift(date,1)) {
    if(upcoming.some(c=>scheduled(c,date))&&--days===0) return date;
  }
  return null;
}

export function summaryText({complete,tracked,result,distance,rate},commitments,now,status) {
  if(!tracked) return {
    verdict:'Today is your first chance.',
    counts:'No scheduled days counted yet.',
    condition:'In order to become a winner, you need to check off everything on your first scheduled day.'
  };
  const winning=result==='Winner';
  const current=commitments.filter(c=>scheduled(c,now)).map(c=>status(c,now));
  const todayOpen=current.includes('unknown')&&!current.includes('missed');
  const tomorrow=shift(now,1);
  const next=todayOpen?'today':commitments.some(c=>scheduled(c,tomorrow))?'tomorrow':'on your next scheduled day';
  const when=distance===1?next:'for '+distance+' scheduled days in a row, starting '+next;
  const projected=winning?null:projectedWinnerDate(commitments,todayOpen?now:tomorrow,distance);
  const streak=distance===1?'on your next scheduled day':'for '+distance+' scheduled days in a row';
  // Keep rounding from putting a losing score at the winning threshold.
  const percent=rate<80&&rate>=79.95?'<80%':rate.toLocaleString('en-US',{maximumFractionDigits:1})+'%';
  return {
    verdict:'Today, you are a '+result.toLowerCase()+', but what about tomorrow?',
    counts:'You did what you said you would do on '+percent+' of scheduled days ('+complete+'/'+tracked+').',
    condition:winning
      ? 'In order to become a loser, you need to leave '+(distance===1?'at least one item unchecked ':'at least one item unchecked each day ')+when+'.'
      : projected
        ? 'The soonest you could become a winner is '+winnerDate.format(parse(projected))+
          ' if you do what you said you would do '+streak+'.'
        : 'You don’t have enough upcoming scheduled days to become a winner.'
  };
}
