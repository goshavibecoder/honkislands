import * as THREE from 'three';
import {batchRideMeshes} from './ride-performance.js?v=59';

const mat=color=>new THREE.MeshStandardMaterial({color,roughness:.87});
const lit=color=>new THREE.MeshBasicMaterial({color,toneMapped:false});
function group(parent,x=0,y=0,z=0){
 const g=new THREE.Group();g.position.set(x,y,z);parent.add(g);return g;
}
function mesh(parent,geometry,material,x,y,z){
 const o=new THREE.Mesh(geometry,material);o.position.set(x,y,z);parent.add(o);return o;
}
const box=(parent,m,x,y,z,w,h,d)=>mesh(parent,new THREE.BoxGeometry(w,h,d),m,x,y,z);
function label(parent,title,ink,paper,x,y,z,w,h,worn=false){
 const c=document.createElement('canvas');c.width=512;c.height=128;
 const ctx=c.getContext('2d');ctx.fillStyle=paper;ctx.fillRect(0,0,512,128);
 ctx.fillStyle=ink;ctx.textAlign='center';ctx.font='900 80px monospace';
 ctx.fillText(title,256,91,474);
 if(worn){
  ctx.fillStyle='#38261455';
  for(let i=0;i<480;i++)ctx.fillRect(Math.random()*512,Math.random()*128,Math.random()*11,1.6);
 }
 const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;
 return mesh(parent,new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map,toneMapped:false}),x,y,z);
}

export function makeCabinet(parent){
 const cabinet=group(parent,2.20,.07,-4.54);
 cabinet.rotation.y=-.32;
 const red=mat(0x763236),black=mat(0x252125),rim=mat(0xb5814e),steel=mat(0x635c54),cream=mat(0xd4ad70);
 const part=(...args)=>box(cabinet,...args);
 part(red,0,.54,0,.81,1.08,.75);
 part(black,0,.065,0,.83,.13,.77);
 part(black,0,1.42,-.095,.75,.8,.55);
 part(red,0,1.93,-.008,.84,.32,.78);
 for(const side of [-1,1]){
  part(red,.39*side,1.41,-.07,.052,.76,.64);
  part(rim,.39*side,1.41,.26,.018,.77,.015);
  part(rim,.394*side,.56,.381,.014,.95,.014);
 }
 label(cabinet,'LOST SIGNAL','#dfae64','#291b24',0,1.937,.39,.75,.215,true);
 part(steel,0,1.408,.185,.71,.56,.038);
 part(black,0,1.408,.213,.685,.54,.047);
 const portal=new THREE.ShaderMaterial({
  uniforms:{time:{value:-1}},
  vertexShader:`varying vec2 uv0;
   void main(){uv0=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 uv0; uniform float time;
   void main(){
    vec2 p=uv0*2.-1.;
    float edge=max(abs(p.x),abs(p.y));
    float scan=.88+.12*cos(p.y*340.);
    vec3 color=vec3(.045,.087,.09)+.05*(1.-edge);
    if(time>=0.){
     vec2 q=p*(1.+.22*dot(p,p));
     float depth=-log(max(.01,max(abs(q.x),abs(q.y))));
     float wave=fract(depth*2.9+time*(1.2+time));
     float rays=pow(abs(cos(atan(q.y,q.x+.00001)*12.)),42.);
     color+=vec3(.17,.94,.77)*(.8*pow(wave,12.)+.29*rays+.065*depth);
     color+=vec3(.91,.8,.38)*exp(-dot(p,p)*220.);
    }
    gl_FragColor=vec4(color*scan*(1.-.38*edge),1.);
   }`
 });
 const screen=mesh(cabinet,new THREE.PlaneGeometry(.613,.468),portal,0,1.408,.24);
 const cracks=group(cabinet);
 function crack(x,y,x2,y2){
  box(cracks,steel,(x+x2)/2,(y+y2)/2,.243,.003,Math.hypot(x2-x,y2-y),.002).rotation.z=Math.atan2(x-x2,y2-y);
 }
 for(const path of [[[.28,1.63],[.142,1.5],[.165,1.45],[.02,1.34],[-.05,1.22]],
   [[.142,1.5],[.04,1.53],[-.04,1.48]],[[.165,1.45],[.251,1.428],[.302,1.33]]])
  for(let i=1;i<path.length;i++)crack(...path[i-1],...path[i]);
 batchRideMeshes(cracks);
 part(black,0,1.031,.291,.86,.105,.43);
 part(rim,0,1.012,.509,.843,.018,.008);
 part(steel,-.201,1.148,.333,.024,.14,.024).rotation.z=.18;
 mesh(cabinet,new THREE.SphereGeometry(.047,16,10),red,-.213,1.211,.333);
 for(let i=0;i<3;i++)mesh(cabinet,new THREE.CylinderGeometry(.036,.04,.022,14),[red,cream,black][i],.093+i*.09,1.091,.363);
 part(black,0,.48,.384,.36,.38,.026);
 part(rim,-.074,.571,.404,.089,.121,.012);
 part(black,-.074,.57,.414,.018,.08,.012);
 for(let i=0;i<5;i++)part(steel,0,.35+i*.019,.405,.24,.006,.008);
 for(let i=0;i<80;i++)part(i%3?rim:black,.78*Math.random()-.39,.14+.775*Math.random(),.376,.004+.036*Math.random(),.002,.002);
 const paper=group(cabinet,0,.807,.408);paper.rotation.z=-.125;
 label(paper,'MIDNIGHT RUN','#982e25','#e2d0a1',0,0,0,.648,.188,true);
 for(const side of [-1,1])box(paper,rim,.289*side,.073,.004,.059,.114,.003).rotation.z=side*.4;
 batchRideMeshes(cabinet);
 cabinet.updateWorldMatrix(true,true);
 return {cabinet,screen,cracks,portal,bounds:new THREE.Box3().setFromObject(cabinet)};
}
