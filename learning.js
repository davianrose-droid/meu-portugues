// Meu Português 1.4 — independent long-term scheduling and short relearning steps.
const Learning = (() => {
  const DAY = 86400000, MIN = 60000;
  const intervals = [0,1,3,7,14,30,60,120,240];
  const dayKey = t => new Date(t).toLocaleDateString('sv-SE');
  const level = c => Math.max(0, Math.min(8, Math.floor(Number(c.level)||0)));
  const reviews = cards => cards.reduce((sum,c)=>sum+(Number(c.reviews)||0),0);
  const ready = (c, total, now) => !!c.retry && (total >= c.retry.after || now >= c.retry.at);
  const pending = c => !!c.retry;
  function cleanRetry(r) {
    if (!r || !Number.isFinite(+r.after) || !Number.isFinite(+r.at)) return null;
    return {after:+r.after, at:+r.at, kind:r.kind==='hard'?'hard':'shaky',
      successes:Math.max(0,Math.min(1,+r.successes||0)),
      failures:Math.max(0,Math.min(4,+r.failures||0)),
      baseLevel:Math.max(0, Math.min(8,+r.baseLevel||0))};
  }
  function schedule(c, r, total, now, gap, mins) {
    r.after = total + gap; r.at = now + mins*MIN;
    c.retry = r; c.due = r.at;
    c.status = r.kind;
  }
  function nextDay(c, now, days) {
    c.retry = null; c.due = now + days*DAY;
    c.lastAdvanceDay = dayKey(now);
  }
  // total includes the rating currently being recorded.
  function rate(c, n, total, now=Date.now()) {
    const oldDue = Number(c.due)||0;
    c.level = level(c);
    if (!c.reviews) c.firstReviewedAt = now;
    c.reviews = (Number(c.reviews)||0)+1;
    c.correct = (Number(c.correct)||0)+(n===2?1:0);
    c.lastReviewAt = now;
    const r = c.retry ? {...c.retry} : null;
    if (n===2 && !r) {
      c.status='easy';
      if (c.lastAdvanceDay !== dayKey(now) && oldDue<=now) {
        c.level=Math.min(8,c.level+1);
        c.due=now+intervals[c.level]*DAY;
        c.lastAdvanceDay=dayKey(now);
      }
      return 'done';
    }
    if (n===2) {
      r.successes++;
      if (r.kind==='hard' && r.successes<2) {
        schedule(c,r,total,now,20,5);
        return 'retry';
      }
      c.status='easy';
      nextDay(c,now,r.kind==='hard'?1:2);
      return 'done';
    }
    const next=r||{kind:n===0?'hard':'shaky',baseLevel:c.level,successes:0,failures:0};
    if (n===0) next.kind='hard';
    next.successes=0;
    next.failures++;
    // Lower the previous level once, not on each same-session failure.
    c.level=Math.max(0,next.baseLevel-(next.kind==='hard'?2:1));
    if (next.failures>=5) {
      c.status=next.kind;
      nextDay(c,now,1);
      return 'deferred';
    }
    schedule(c,next,total,now,n===0?10:20,n===0?3:5);
    return 'retry';
  }
  function order(a,b,now=Date.now()) {
    // Previously studied items first; relative overdue time accounts for their interval.
    if (!!a.reviews!==!!b.reviews) return a.reviews?-1:1;
    const score=c=>Math.max(0,now-(Number(c.due)||0))/(DAY*Math.max(1,intervals[level(c)]));
    return score(b)-score(a)||(Number(a.due)||0)-(Number(b.due)||0);
  }
  return {DAY,MIN,intervals,dayKey,level,reviews,ready,pending,cleanRetry,rate,order};
})();
