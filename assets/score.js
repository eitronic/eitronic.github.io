import {scheduled,shift} from './model.js?v=2';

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
