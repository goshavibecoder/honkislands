import * as T from 'three';
import {GLTFLoader} from './vendor/GLTFLoader.js';

// The animated groups supply the bone matrices. Inverse binds are in
// character space and independent of the pose when the download completes.
export function dress(kind,{actor,head,torso=actor,limbs,gem},source){
 const k=kind==='Krampus',height=k?2.24:2.05;
 const g=source.geometry;
 g.computeBoundingBox();
 const scale=height/(g.boundingBox.max.y-g.boundingBox.min.y);
 g.translate(0,-g.boundingBox.min.y,0).scale(scale,scale,scale);
 if(!g.attributes.normal)g.computeVertexNormals();
 source.material.flatShading=false;
 const pos=g.attributes.position,ids=new Uint16Array(pos.count*4),weights=new Float32Array(ids.length);
 const bones=[],inverse=[];
 function bind(node,x=0,y=0,z=0,angle=0){
  const bone=new T.Bone();node.add(bone);bones.push(bone);
  inverse.push(new T.Matrix4().makeRotationZ(angle).setPosition(x,y,z).invert());
 }
 bind(torso);
 head.position.set(0,k?1.83:1.79,0);bind(head,0,head.position.y);
 for(const sign of [-1,1]){
  const {arm,leg,knee}=limbs.find(l=>(l.side??l.s)===sign);
  arm.position.set(sign*(k?.32:.195),k?1.69:1.65,0);
  bind(arm,arm.position.x,arm.position.y,0,sign*(k?.44:.57));
  if(!k)leg.position.y=1.14;
  bind(leg,leg.position.x,k?.85:1.14);
  bind(knee||leg,leg.position.x,k?.48:1.14);
 }
 const smooth=T.MathUtils.smoothstep;
 for(let i=0;i<pos.count;i++){
  const y=pos.getY(i)/height,x=Math.abs(pos.getX(i))/height;
  const side=pos.getX(i)<0?2:5;
  const line=k?.12+Math.max(0,.72-y)*.23:.083+Math.max(0,.78-y)*.32;
  const arm=smooth(x,line-.021,line+.021)*(1-smooth(y,k?.74:.81,k?.82:.86));
  const neck=k?.815:.864;
  const h=smooth(y,neck-.022,neck+.022);
  const hem=k?1-smooth(y,.24,.29)*(1-smooth(x,0,.055)):1;
  const leg=hem*(1-arm)*(1-smooth(y,k?.31:.52,k?.45:.64));
  const bend=k?1-smooth(y,.16,.26):0;
  ids.set([h?1:side,side+1,side+2,0],4*i);
  const upper=h||arm;
  weights.set([upper,leg*(1-bend),leg*bend,1-upper-leg],4*i);
 }
 g.setAttribute('skinIndex',new T.BufferAttribute(ids,4));
 g.setAttribute('skinWeight',new T.BufferAttribute(weights,4));
 const skin=new T.SkinnedMesh(g,source.material);
 skin.name=kind+' Meshy';skin.frustumCulled=false;
 skin.bind(new T.Skeleton(bones,inverse),new T.Matrix4());
 actor.traverse(o=>{if(o.isMesh&&o!==gem)o.visible=false});
 actor.add(skin);
 return skin;
}

export function loadGuest(kind,rig,twin){
 let dead=false,skin,shadow;
 if(typeof location!=='undefined')new GLTFLoader().loadAsync('./models/'+kind+'-193.glb').then(({scene})=>{
  const source=scene.getObjectByProperty('isMesh',true);
  if(dead||!source.material.map){
   source.material.map?.image?.close?.();source.material.map?.dispose();
   source.material.dispose();source.geometry.dispose();return;
  }
  if(twin){
   const material=source.material.clone();
   material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
     '#include <map_fragment>\n diffuseColor.rgb=vec3(dot(diffuseColor.rgb,vec3(.24,.66,.10)));');
   };
   shadow=dress(kind,twin,{geometry:source.geometry.clone(),material});
  }
  skin=dress(kind,rig,source);
 }).catch(error=>console.warn(kind+' fallback',error));
 return {get ready(){return !!skin},dispose(){dead=true;shadow?.skeleton.dispose();skin?.skeleton.dispose()}};
}
