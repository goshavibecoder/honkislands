import * as T from 'three';
import {GLTFLoader} from './vendor/GLTFLoader.js';
import {fetchAssetBytes,createAssetCache} from './asset-loader.js?v=116';

const {clamp,damp,smoothstep,lerp}=T.MathUtils;
const bytes=createAssetCache(()=>fetchAssetBytes('./assets/honk-motion-216.glb',undefined,{attempts:2}));
export async function loadStreetActor(){
 const data=await bytes();
 const {scene,animations}=await new GLTFLoader().parseAsync(data.buffer,'');
 let mesh;
 scene.traverse(o=>{if(o.isSkinnedMesh)mesh=o});
 if(!mesh||mesh.skeleton.bones.length!==46)throw Error('Incomplete street rig');
 const nodes=mesh.skeleton.bones.map(bone=>({
  bone,key:bone.name.replace(/^mixamorig:?/,''),rest:bone.quaternion.clone(),
  bind:bone.getWorldQuaternion(new T.Quaternion()),world:new T.Quaternion(),origin:new T.Vector3()
 }));
 const byBone=new Map(nodes.map(n=>[n.bone,n]));
 const b=Object.fromEntries(nodes.map(n=>[n.key,n]));
 for(const n of nodes)n.parent=byBone.get(n.bone.parent);
 // Align right-foot support in the three supplied loops before blending.
 const clips=['Walking','Running','RunFast'].map((name,i)=>{
  const clip=animations.find(a=>a.name===name);
  const tracks=new Map(clip.tracks.map(t=>[t.name,t.createInterpolant()]));
  const rotations=nodes.map(n=>tracks.get(n.bone.name+'.quaternion'));
  const hips=tracks.get(b.Hips.bone.name+'.position');
  if(!hips||rotations.includes(undefined))throw Error('Missing pose in '+name);
  return {name,rotations,hips,duration:clip.duration,offset:[0,.88,.645][i]};
 });
 const size=1.82/1.9;
 scene.scale.setScalar(size);
 mesh.boundingSphere=new T.Sphere(new T.Vector3(0,.93,0),1.46);
 mesh.material.side=T.FrontSide;
 mesh.material.envMapIntensity=.62;
 const maps=new Set([mesh.material.map,mesh.material.normalMap,mesh.material.roughnessMap,mesh.material.metalnessMap]);
 return {group:scene,mesh,bones:b,clips,nodes,size,dispose(){
  mesh.skeleton.dispose();mesh.geometry.dispose();
  for(const map of maps){map?.dispose();map?.image?.close?.()}
 }};
}

// Keep a compact set of points around the soles in bone space. Only sample
// the floor-facing side of each shoe, without skinning the whole mesh on CPU.
function shoeContacts({mesh,nodes}){
 const {position,skinIndex,skinWeight}=mesh.geometry.attributes;
 const points=[],joints=new Set(),p=new T.Vector3();
 for(let i=0;i<position.count;i++){
  if(position.getY(i)>.135)continue;
  const links=[];
  for(let k=0;k<4;k++){
   const weight=skinWeight.getComponent(i,k);
   if(!weight)continue;
   const index=skinIndex.getComponent(i,k),joint=nodes[index];
   joints.add(joint);
   p.fromBufferAttribute(position,i).applyMatrix4(mesh.skeleton.boneInverses[index]).multiplyScalar(weight);
   links.push({joint,x:p.x,y:p.y,z:p.z,weight});
  }
  points.push(links);
 }
 const up=new T.Vector3(0,1,0),inverse=new T.Quaternion();
 for(const joint of joints)joint.up=new T.Vector3();
 return ()=>{
  for(const joint of joints)joint.up.copy(up).applyQuaternion(inverse.copy(joint.world).invert());
  let floor=Infinity;
  for(let i=0;i<points.length;i++){
   const links=points[i];let height=0;
   for(let k=0;k<links.length;k++){
    const {joint,x,y,z,weight}=links[k],axis=joint.up;
    height+=axis.x*x+axis.y*y+axis.z*z+weight*joint.origin.y;
   }
   floor=Math.min(floor,height);
  }
  return floor;
 };
}

export function clipMotion(actor,prop){
 const {nodes,clips,bones:b,group,size}=actor;
 const q=()=>new T.Quaternion(),v=()=>new T.Vector3();
 const floor=shoeContacts(actor);
 const home=b.Hips.bone.position.clone(),tmp=q(),aim=q(),euler=new T.Euler(),p=v(),hand=v();
 const weights=[0,0,0],times=[0,0,0];
 const yAxis=new T.Vector3(0,1,0);
 let phase,moving,run,fast,raised,heading,direction;
 function reset(){
  phase=moving=run=fast=raised=heading=0;direction=1;
  group.position.set(0,0,0);
 }
 reset();
 function update(dt,right,forward,ready,kick,pitch,clock){
  const speed=Math.hypot(right,forward);
  moving=damp(moving,smoothstep(speed,0,.86),17,dt);
  run=damp(run,smoothstep(speed,1.43,2.21),10,dt);
  fast=damp(fast,smoothstep(speed,2.72,4.02),9,dt);
  raised=damp(raised,ready?1:0,ready?25:10,dt);
  if(speed>.12){
   if(Math.abs(forward)>.18*speed)direction=Math.sign(forward);
   const angle=Math.atan2(-right*direction,Math.max(.001,forward*direction));
   heading=damp(heading,angle,13,dt);
  }else heading=damp(heading,0,12,dt);
  phase=(phase+1+direction*speed*dt/lerp(1.11,lerp(1.53,2.02,fast),run))%1;
  weights[0]=moving*(1-run);weights[1]=moving*run*(1-fast);weights[2]=moving*run*fast;
  b.Hips.bone.position.copy(home).multiplyScalar(1-moving);
  for(let i=0;i<3;i++){
   const clip=clips[i];times[i]=((phase+clip.offset)%1)*clip.duration;
   if(weights[i])b.Hips.bone.position.addScaledVector(p.fromArray(clip.hips.evaluate(times[i])),weights[i]);
  }
  b.Hips.bone.position.y+=moving*(.013+.008*fast);
  // Correct the deep sprint lean above the pelvis. Feet keep their original arc.
  const turn=heading*moving;
  const lateral=Math.sin(turn)**2;
  const twist=turn*(.51-.31*raised);
  for(let j=0;j<nodes.length;j++){
   const n=nodes[j],rot=n.bone.quaternion;
   rot.copy(n.rest);
   let sum=1-moving;
   for(let i=0;i<3;i++){
    const w=weights[i];if(w<1e-6)continue;
    sum+=w;
    rot.slerp(tmp.fromArray(clips[i].rotations[j].evaluate(times[i])),w/sum);
   }
   const key=n.key;
   if(key==='Hips')rot.premultiply(tmp.setFromAxisAngle(yAxis,twist));
   if(key.endsWith('Arm')||key.endsWith('Shoulder')){
    const fore=key.endsWith('ForeArm');
    rot.slerp(n.rest,(fore?.17:.31)*run+.14*fast+.15*lateral);
   }
   if(key==='Spine'){
    rot.premultiply(tmp.setFromEuler(euler.set(-.47*fast+.009*Math.sin(clock*3)*(1-moving),-twist*.52,0,'YXZ')));
   }
   if(key==='Spine1')rot.premultiply(tmp.setFromEuler(euler.set(-.13*fast,-twist*.37,0,'YXZ')));
   if(key==='Head')rot.premultiply(tmp.setFromEuler(euler.set(.25*fast-.065*raised*pitch,0,0)));
   if(key==='LeftUpLeg'||key==='RightUpLeg'){
    rot.slerp(n.rest,.34*lateral);
    rot.premultiply(tmp.setFromAxisAngle(yAxis,.33*turn));
   }
   if(key==='RightArm'||key==='RightForeArm'||key==='RightHand'){
    const arm=key==='RightArm',wrist=key==='RightHand';
    const tilt=arm?-.95-.64*pitch+.12*kick:wrist?-1.27-.87*pitch-.16*kick:-1.77-.88*pitch-.1*kick;
    const amount=wrist?1:raised;
    const idle=-.67-.32*run+.22*Math.sin(phase*Math.PI*2)*moving;
    aim.setFromEuler(euler.set(lerp(idle,tilt,raised),-.045,arm?-.16:-.06,'YXZ')).multiply(n.bind);
    rot.slerp(aim.premultiply(tmp.copy(n.parent.world).invert()),amount);
   }
   n.origin.copy(n.bone.position);
   if(n.parent){
    n.world.multiplyQuaternions(n.parent.world,rot);
    n.origin.applyQuaternion(n.parent.world).add(n.parent.origin);
   }else n.world.copy(rot);
  }
  // Lift only if needed. Preserve airborne frames of the running clips.
  const lift=Math.max(0,-floor());
  b.Hips.bone.position.y+=lift;
  // Attach in model space. No camera or scene matrix updates inside the pose loop.
  hand.set(-.005,-.068,.012).applyQuaternion(tmp.copy(b.RightHand.bind).invert());
  hand.applyQuaternion(b.RightHand.world).add(b.RightHand.origin);hand.y+=lift;
  prop.position.copy(hand).multiplyScalar(size);
  prop.rotation.set(lerp(.91-.28*run+.2*Math.sin(phase*Math.PI*2)*moving,-pitch-.21*kick,raised),.05,.06*(1-raised),'YXZ');
 }
 return {reset,update};
}
