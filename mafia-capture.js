export const MAFIA_CAPTURE = {
  cut:.38, door:.82, walk:1.37, stop:3.06, release:3.83, impact:4.28,
  covered:6.32, duration:6.65
};

function smooth(t) {
  t=Math.max(0,Math.min(1,t));
  return t*t*(3-2*t);
}

export function capturePoseAt(t) {
  const cue=MAFIA_CAPTURE;
  const between=(start,end)=>smooth((t-start)/(end-start));
  const walk=between(cue.walk,cue.stop);
  const hit=between(cue.impact,cue.impact+.09)*(1-between(cue.impact+.09,cue.impact+.39));
  const dizzy=between(cue.impact,cue.impact+.8);
  const fall=between(cue.impact+.76,cue.covered);
  const blink=between(.09,.31)*(1-between(.45,.73));
  return {
    cut:t>=cue.cut, turn:between(0,.74),
    door:between(cue.door,cue.walk+.15), walk,
    stride:Math.sin(walk*Math.PI*6),
    aim:between(cue.stop-.15,cue.release-.22)*(1-between(cue.impact,cue.impact+.53)),
    flight:(t-cue.release)/(cue.impact-cue.release),
    height:1.52-1.23*fall, pitch:-.06+.10*walk-.09*hit+.33*fall,
    roll:.04*hit+.04*Math.sin(t*6)*dizzy+.41*fall,
    haze:.62*hit+.28*dizzy, blur:5*dizzy+7*fall,
    blackout:Math.max(blink,between(cue.impact+.56,cue.covered))
  };
}
