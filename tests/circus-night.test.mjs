import test from 'node:test';
import assert from 'node:assert/strict';
import {CircusNight} from '../circus-night.js';

test('watching the mime and briefly shutting the correct door lasts until dawn',()=>{
 for(const hz of [30,60,120]){
  const night=new CircusNight();
  while(!night.result){
   for(const side of [0,1]){
    const shut=night.red.near&&night.red.side===side;
    if(shut!==night.doors[side])night.door(side);
   }
   night.switchFeed(night.mime.feed);
   night.step(1/hz);
  }
  assert.equal(night.result,'dawn');
  assert.equal(night.hour,6);
  assert.ok(night.power>0);
 }
});

test('shutters use power independently and fail open when drained',()=>{
 const night=new CircusNight();night.door(0);night.door(1);
 while(night.power&&!night.result)night.step(.05);
 assert.equal(night.power,0);night.door(1);
 assert.deepEqual(night.doors,[false,false]);
});

test('switching away breaks focus and doors cannot stop the mime',()=>{
 const night=new CircusNight(()=>.5);night.red.next=80;
 while(!night.mime.feed)night.step(.05);
 night.switchFeed(night.mime.feed);
 for(let i=0;i<25;i++)night.step(.05);
 night.switchFeed(0);
 assert.equal(night.mime.focus,0);
 night.door(0);night.door(1);
 while(!night.result)night.step(.05);
 assert.equal(night.result,'mime');
});

test('a running guard can carry all three fuses to the hatch before dawn',()=>{
 const night=new CircusNight(()=>.25),p={x:-.22,z:1.93};
 const dt=1/60;
 function run(x,z){
  while(Math.hypot(x-p.x,z-p.z)>.001){
   const dx=x-p.x,dz=z-p.z,step=Math.min(1,3.85*dt/Math.hypot(dx,dz));
   if(night.chase?.flash&&Math.hypot(p.x-night.chase.x,p.z-night.chase.z)<1.65)night.flash();
   p.x+=dx*step;p.z+=dz*step;night.step(dt,p);
   assert.equal(night.result,'');
  }
 }
 for(let i=0;i<3;i++){
  const side=Math.sign(night.fuseX);
  run(night.fuseX,2.04);run(night.fuseX,.53);night.useExit(p);
  assert.ok(night.carry&&night.chase);
  run(side*2.45,4.43);
  run(0,4.43);night.useExit(p);assert.equal(night.fuses,i+1);
 }
 night.useExit(p);assert.equal(night.result,'escape');assert.ok(night.time<120);
});
