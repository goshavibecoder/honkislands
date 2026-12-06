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
