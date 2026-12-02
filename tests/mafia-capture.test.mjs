import test from 'node:test';
import assert from 'node:assert/strict';
import {capturePoseAt,MAFIA_CAPTURE as cue} from '../mafia-capture.js';

test('the hidden camera cut, entrance, dart flight and blackout stay ordered',()=>{
 for(const hz of [30,60,120]){
  let flights=0;
  for(let i=0;i<hz*cue.duration;i++){
   const t=i/hz,p=capturePoseAt(t);
   assert.ok([p.height,p.pitch,p.roll,p.flight].every(Number.isFinite));
   if(Math.abs(t-cue.cut)<.06)assert.equal(p.blackout,1);
   if(t<cue.impact)assert.equal(p.blur,0);
   if(p.flight>=0&&p.flight<1){
    flights++;
    assert.ok(p.distance<capturePoseAt(t-1/hz).distance);
    assert.equal(p.blackout,0);
   }
   if(t>=cue.covered)assert.equal(p.blackout,1);
  }
  assert.ok(flights>=12);
  assert.equal(capturePoseAt(cue.release).aim,1);
  const grab=capturePoseAt(cue.grab), lifted=capturePoseAt(cue.lift);
  assert.equal(grab.reach,1);
  assert.ok(lifted.height>grab.height+.9);
  assert.equal(lifted.blackout,0);
  assert.ok(capturePoseAt(cue.covered).carry>1);
 }
});
