import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../vendor/three.module.min.js';
import {registerHooks} from 'node:module';
registerHooks({resolve(id,context,next){return next(id==='three'?new URL('../vendor/three.module.min.js',import.meta.url).href:id,context)}});
const {dress}=await import('../guest-actors.js');
for(const kind of ['Clown','Krampus'])test(kind+' remesh follows the moving rig',()=>{
 const k=kind==='Krampus';
 const bytes=readFileSync(new URL('../models/'+kind+'-193.glb',import.meta.url));
 const size=bytes.readUInt32LE(12),data=JSON.parse(bytes.subarray(20,20+size));
 assert.equal(data.accessors[4].count,30000);
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(bytes.buffer,bytes.byteOffset+28+size,data.accessors[0].count*3),3));
 const actor=new T.Group(),head=new T.Group();actor.add(head);
 const limbs=[-1,1].map(side=>{
  const arm=new T.Group(),leg=new T.Group(),knee=k?new T.Group():null;
  actor.add(arm,leg);leg.position.set(side*(k?.19:.133),.85,0);
  if(k){leg.add(knee);knee.position.y=-.37}
  arm.rotation.set(side*.26,0,side*.17);leg.rotation.x=-side*.25;
  return {side,arm,leg,knee};
 });
 const skin=dress(kind,{actor,head,limbs},new T.Mesh(geometry));
 actor.rotation.y=Math.PI;actor.position.z=4;actor.updateMatrixWorld(true);
 const p=new T.Vector3(),w=new T.Vector4();
 for(let i=0;i<geometry.attributes.position.count;i++){
  w.fromBufferAttribute(geometry.attributes.skinWeight,i);
  assert.ok(Math.abs(w.x+w.y+w.z+w.w-1)<1e-5&&w.w>=-1e-6);
  skin.getVertexPosition(i,p);
  assert.ok(p.length()<2.5);
 }
});
