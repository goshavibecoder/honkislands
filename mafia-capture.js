export const MAFIA_CAPTURE = {
  cut:.38, door:.82, walk:1.37, release:3.83, impact:4.28,
  grab:5.98, lift:6.85, covered:8.05, duration:8.36
};

function smooth(t) {
  t=Math.max(0,Math.min(1,t));
  return t*t*(3-2*t);
}

export function capturePoseAt(t) {
  const cue=MAFIA_CAPTURE;
  const between=(start,end)=>smooth((t-start)/(end-start));
  const walk=between(cue.walk,cue.grab);
  const hit=between(cue.impact,cue.impact+.09)*(1-between(cue.impact+.09,cue.impact+.39));
  const dizzy=between(cue.impact,cue.impact+.8);
  const fall=between(cue.impact+.26,5.43);
  const lift=between(cue.grab,cue.lift);
  const crouch=between(5.1,cue.grab)*(1-lift);
  const reach=between(5.05,cue.grab);
  const carry=1.62*between(cue.lift-.14,cue.duration);
  const stride=Math.sin((walk*4.81-carry)*Math.PI*2/1.20);
  const bob=carry>0?.033*Math.abs(stride):0;
  const blink=between(.09,.31)*(1-between(.45,.73));
  const height=1.52-.99*fall+.95*lift+bob;
  const distance=5.61-4.81*walk;
  const pitch=Math.atan2(1.30+.53*walk-.39*crouch-height, distance-.13-.25*crouch);
  return {
    cut:t>=cue.cut, turn:between(0,.74), door:between(cue.door,cue.walk+.15),
    walk,stride,crouch,reach,arms:between(4.42,5.15),carry,height,distance,bob,
    aim:between(2.97,cue.release-.18)*(1-between(cue.release,cue.impact+.28)),
    flight:(t-cue.release)/(cue.impact-cue.release),
    pitch:pitch-.11*hit,roll:.05*hit+.028*Math.sin(t*6)*dizzy+.16*(fall-lift),
    haze:.56*hit+.15*dizzy, blur:3*hit+1.2*dizzy+8*between(7.22,cue.covered),
    blackout:Math.max(blink,between(7.17,cue.covered))
  };
}
