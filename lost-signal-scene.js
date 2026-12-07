import {loadGuest} from './guest-actors.js?v=196';
import {createOriginalHonkActor} from './original-honk-actors.js?v=180';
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
 label(paper,'OUT OF ORDER','#982e25','#e2d0a1',0,0,0,.648,.188,true);
 for(const side of [-1,1])box(paper,rim,.289*side,.073,.004,.059,.114,.003).rotation.z=side*.4;
 batchRideMeshes(cabinet);
 cabinet.updateWorldMatrix(true,true);
 return {cabinet,screen,cracks,portal,bounds:new THREE.Box3().setFromObject(cabinet)};
}

export function makeNightSet(template){
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(52,1,.035,26);
 scene.background=new THREE.Color(0x080918);
 scene.fog=new THREE.FogExp2(0x160e29,.069);
 const velvet=mat(0x972342),wine=mat(0x571e39),brass=mat(0xd49b55);
 const blue=mat(0x245664),ink=mat(0x171326),wood=mat(0x60362d);
 const paper=mat(0xffead1),scarlet=mat(0xe73532),hair=mat(0xf07427);
 const amber=lit(0xffce76),aqua=lit(0x76e6db),alarm=lit(0xff484d);
 const ball=(g,m,x,y,z,w,h=w,d=w)=>{
  const o=mesh(g,new THREE.SphereGeometry(1,14,10),m,x,y,z);o.scale.set(w,h,d);return o;
 };
 const drum=(g,m,x,y,z,a,b,h)=>mesh(g,new THREE.CylinderGeometry(a,b,h,24),m,x,y,z);
 const halo=(g,m,x,y,z,r,w)=>mesh(g,new THREE.TorusGeometry(r,w,6,40),m,x,y,z);
 const rooms=Array.from({length:4},()=>group(scene));
 function curtain(g,x,z,w){
  for(let i=0;i<w;i++)drum(g,i%2?velvet:wine,x+.21*(i-(w-1)/2),2,z,.155,.145,4.1);
 }
 function lamps(g,z,y){
  for(let i=-12;i<=12;i++)ball(g,amber,i*.34,y-.28*Math.abs(Math.sin(i*.26)),z,.045);
 }
 function trunk(g,x,y,z){
  box(g,blue,x,y+.33,z,1.16,.66,.62);
  for(const s of [-1,1])box(g,brass,x+s*.4,y+.33,z,.054,.67,.64);
  box(g,brass,x,y+.35,z+.32,.13,.18,.025);
 }
 for(const g of rooms){
  box(g,ink,0,-.06,-1,11,.12,22);
  for(let x=-5;x<=5;x++)for(let z=-8;z<9;z++){
   if((x+z)%2===0)box(g,blue,x,.002,z,.985,.004,.985);
  }
  curtain(g,0,-8,46);
  for(const s of [-1,1]){
   box(g,wine,s*4.67,2,-1,.15,4,18);
   box(g,brass,s*4.56,1,-1,.06,.055,18);
  }
  box(g,ink,0,4.03,0,10,.08,18);
  lamps(g,-3,3.53);
 }
 const [booth,ring,left,right]=rooms;
 const shutters=[],indicators=[];
 for(const s of [-1,1]){
  const x=s*1.56;
  curtain(booth,s*3.55,-.36,11);
  box(booth,ink,x,3.43,-.35,1.76,1.12,.26);
  for(const side of [-1,1])box(booth,brass,x+side*.81,1.5,-.24,.094,3,.12);
  const door=group(booth,x,0,-.31);shutters.push(door);
  box(door,blue,0,1.48,0,1.55,2.96,.11);
  for(let i=1;i<15;i++)box(door,ink,0,i*.199,.061,1.55,.022,.012);
  box(door,brass,0,.086,.064,1.51,.156,.048);
  batchRideMeshes(door);
  label(booth,s<0?'02 / PROPS':'03 / MIRROR','#ffdd9d','#281834',x,3.14,-.19,1.44,.32);
  indicators.push(ball(group(booth),aqua,x,2.89,-.18,.055));
 }
 curtain(booth,0,-.37,7);
 lamps(booth,-.07,3.8);
 box(booth,wood,0,.71,1.27,2.30,.1,.62);
 for(const s of [-1,1])box(booth,ink,s*.96,.34,1.26,.12,.7,.48);
 box(booth,ink,0,1.03,1.21,.83,.58,.44);
 label(booth,'CCTV','#73ebaf','#0f2525',0,1.05,1.436,.68,.38);
 const fan=group(booth,-.776,1.114,1.24);
 box(booth,brass,-.776,.916,1.21,.038,.29,.04);
 ball(fan,brass,0,0,0,.035);
 for(let i=0;i<3;i++){
  const a=i*2*Math.PI/3;
  ball(fan,blue,.09*Math.sin(a),.09*Math.cos(a),0,.061,.115,.015).rotation.z=-a;
  halo(booth,brass,-.776,1.114,1.28,.068*(i+1),.005);
 }
 drum(booth,paper,.74,.856,1.36,.073,.048,.19);
 for(let i=0;i<3;i++)box(booth,paper,.54,.769+i*.006,1.4,.23,.003,.21).rotation.y=i*.27;
 drum(ring,velvet,0,.115,0,2.22,2.26,.22);
 halo(ring,brass,0,.215,0,2.21,.038).rotation.x=Math.PI/2;
 curtain(ring,0,-2.55,43);
 halo(ring,brass,0,1.68,-2.24,1.87,.053);
 for(let i=0;i<27;i++){
  const a=i*Math.PI/14;
  ball(ring,amber,Math.cos(a)*1.87,1.68+1.87*Math.sin(a),-2.16,.042);
 }
 label(ring,'HONK','#efb068','#601927',0,2.76,-2.18,1.8,.48);
 for(const s of [-1,1]){
  drum(ring,blue,2.47*s,.434,-.2,.42,.54,.86);
  ball(ring,brass,2.47*s,1.15,-.21,.297);
  for(const z of [-5,-2,.7]){
   trunk(left,s*2,0,z);trunk(left,s*2.16,.67,z-.08);
   curtain(right,s*2.33,z,8);
   box(right,brass,s*2.29,1.58,z+.21,1.23,2.51,.07);
   box(right,blue,s*2.29,1.58,z+.26,1.04,2.31,.05);
   for(let i=0;i<8;i++)ball(right,amber,s*1.733,.52+i*.31,z+.29,.034);
  }
 }
 for(const g of rooms)batchRideMeshes(g);
 batchRideMeshes(fan);
 // The rear set cuts away when the tracking camera passes through it.
 const rear=group(booth,0,0,5.8);rear.rotation.y=Math.PI;
 curtain(rear,0,-.18,45);lamps(rear,.16,3.28);
 for(let i=0;i<3;i++){
  const x=-2.65+(i-1)*.67;
  box(rear,ink,x,1.2,.25,.65,2.4,.5);
  box(rear,i===1?blue:wood,x,1.19,.53,.59,2.26,.06);
  for(let j=0;j<5;j++)box(rear,ink,x,2.15-j*.055,.57,.4,.023,.025);
  label(rear,String(12+i),'#ffe5a2','#23182d',x,1.62,.575,.5,.24);
  box(rear,brass,x+.19,1,.59,.045,.27,.06);
 }
 const phone=group(rear,2.65,1.27,.32);
 box(phone,wood,0,0,0,.84,1.13,.33);
 box(phone,scarlet,0,0,.19,.7,.98,.14);
 halo(phone,brass,0,-.1,.3,.19,.038);
 for(let j=0;j<10;j++)ball(phone,ink,.14*Math.sin(.6*j),-.1+.14*Math.cos(.6*j),.29,.026);
 box(phone,ink,0,.29,.36,.53,.09,.11);
 for(const a of [-1,1])ball(phone,ink,.26*a,.22,.36,.09,.13,.09);
 for(let j=0;j<16;j++)halo(phone,ink,-.39,.15-j*.042,.28,.042,.013).rotation.x=1.3;
 label(rear,'HOUSE LINE','#ffdfa2','#591c27',2.65,2.14,.36,1.53,.36,true);
 box(rear,wood,0,1.66,.18,2.45,1.66,.13);
 label(rear,'MISSING','#812820','#e4cc98',-.48,2.08,.26,1.14,.38,true);
 label(rear,'MILO / 13','#301e23','#e4cc98',-.48,1.68,.26,1.14,.42,true);
 for(let j=0;j<3;j++)label(rear,['NIGHT ROTA','00 - 06','NO RELIEF'][j],'#39261c','#c29b68',.65,2.04-j*.34,.27,.78,.29,true).rotation.z=.08;
 trunk(rear,0,0,.36);
 batchRideMeshes(phone);batchRideMeshes(rear);
 const beacon=ball(rear,amber,2.65,2.58,.42,.09);
 for(const side of [-1,1]){
  const wall=group(booth,side*4.49,0,2.65);wall.rotation.y=-side*Math.PI/2;
  box(wall,brass,0,1.94,0,2.35,2.1,.065);
  box(wall,ink,0,1.94,.05,2.24,2,.04);
  halo(wall,brass,0,2.18,.1,.52,.027);
  for(const a of [-1,1])ball(wall,paper,a*.17,2.29,.1,.08,.13,.032);
  ball(wall,side<0?scarlet:blue,0,2.04,.1,.126);
  label(wall,side<0?'THE RED COAT':'THE SILENT ACT','#ffdfa2','#591c27',0,1.28,.1,1.98,.42,true);
  batchRideMeshes(wall);
 }

 function clown(mime){
  const actor=group(scene),head=group(actor,0,1.57,.025);
  const fabric=mime?ink:velvet,trim=mime?paper:brass;
  ball(actor,fabric,0,.894,0,.315,.444,.238);
  if(mime)for(let i=0;i<4;i++)
   drum(actor,paper,0,.76+i*.087,0,.312,.313,.041).scale.z=.774;
  else for(let i=0;i<3;i++)ball(actor,brass,0,.733+i*.138,.24,.038);
  for(let i=0;i<14;i++){
   const a=i*Math.PI/7;
   ball(actor,paper,.294*Math.cos(a),1.235,.219*Math.sin(a),.091,.061,.089);
  }
  ball(head,paper,0,0,0,.298,.31,.261);
  ball(head,ink,0,-.121,.207,.182,.08,.046);
  for(let i=-3;i<=3;i++)box(head,paper,i*.039,-.097-.014*Math.cos(i*.5),.255-i*i*.002,.032,.038,.017);
  ball(head,mime?ink:scarlet,0,-.009,.276,.075);
  if(mime)ball(head,ink,-.019,.252,0,.303,.103,.264).rotation.z=.14;
  else{
   drum(head,ink,0,.258,0,.24,.24,.04);
   drum(head,ink,0,.361,0,.166,.14,.18);
   drum(head,brass,0,.31,0,.154,.149,.058);
  }
  const limbs=[];
  for(const s of [-1,1]){
   if(!mime)for(let i=0;i<5;i++)ball(head,i%2?scarlet:hair,s*(.246+.049*Math.sin(i)),.16-i*.077,0,.125);
   ball(head,ink,s*.116,.062,.224,.086,.079,.046);
   ball(head,mime?aqua:amber,s*.112,.062,.269,.021);
   ball(head,fabric,s*.123,.146,.207,.108,.021,.028).rotation.z=s*.23;
   ball(head,scarlet,s*.192,-.072,.193,.046,.049,.031);
   const arm=group(actor,s*.285,1.145,0),leg=group(actor,s*.133,.627,0);
   ball(arm,fabric,0,-.269,0,.102,.345,.105);
   drum(arm,trim,0,-.492,0,.106,.094,.059);
   ball(arm,paper,0,-.628,0,.091,.124,.09);
   ball(leg,fabric,0,-.24,0,.12,.293,.12);
   ball(leg,mime?ink:scarlet,0,-.525,.061,.135,.098,.191);
   limbs.push({arm,leg,s});batchRideMeshes(arm);batchRideMeshes(leg);
  }
  batchRideMeshes(actor);batchRideMeshes(head);
  return {actor,head,limbs};
 }
 const red=clown(false),mime=clown(true);
 const guest=loadGuest("Clown",red,mime);
 const ambient=new THREE.HemisphereLight(0xcac4ff,0x9d627a,1.16);
 const lantern=new THREE.PointLight(0xffc984,12,12);
 const rim=new THREE.PointLight(0x68dbed,24,10);
 rim.position.set(-1,2.32,-2.07);scene.add(ambient,lantern,rim);
 const smooth=x=>THREE.MathUtils.smoothstep(x,0,1);
 const guard=createOriginalHonkActor(template,{height:1.45,name:'Honk night guard'});
 rooms[0].add(guard.group);
 guard.group.rotation.y=Math.PI;
 guard.group.position.set(-.22,0,1.93);
 const cap=group(guard.head,0,.365,0), navy=mat(0x182748);
 mesh(cap,new THREE.CylinderGeometry(.18,.143,.092,24),navy,0,.025,0);
 mesh(cap,new THREE.CylinderGeometry(.154,.15,.014,24),lit(0xefb459),0,-.004,0);
 mesh(cap,new THREE.CylinderGeometry(.14,.14,.012,24),navy,0,-.016,.09);
 const press=[0,0],last=[false,false];
 for(const i of [0,1])box(rooms[0],i?aqua:alarm,-.22+(i?.35:-.35),.79,1.6,.16,.07,.11);
 function releaseGuard(){
  guest.dispose();
  rooms[0].add(cap);
  guard.group.removeFromParent();
  guard.mesh.material.dispose();guard.dispose();
 }
 const fuse=group(booth,0,.91,.53);
 drum(fuse,amber,0,0,0,.102,.102,.45);
 for(const y of [-.24,.24])drum(fuse,ink,0,y,0,.14,.14,.085);
 halo(fuse,amber,0,0,0,.39,.014);
 batchRideMeshes(fuse);
 const hatch=group(booth,0,.012,4.38);
 box(hatch,brass,0,0,0,1.63,.016,1.24);
 box(hatch,ink,0,.012,0,1.48,.012,1.13);
 for(let i=0;i<6;i++)box(hatch,blue,0,.022,i*.09-.36,1.24,.012,.047);
 batchRideMeshes(hatch);
 const bolts=[-1,0,1].map(i=>box(hatch,alarm,i*.35,.031,.34,.25,.018,.13));
 const cells=[-3.38,3.38].map(x=>{
  const cell=group(booth,x,.72,.95);
  drum(cell,aqua,0,0,0,.17,.17,.49);
  for(const y of [-.24,.24])drum(cell,brass,0,y,0,.18,.18,.06);
  box(cell,ink,0,0,.168,.19,.05,.03);
  box(cell,ink,0,0,.169,.05,.19,.03);
  batchRideMeshes(cell);return cell;
 });
 const pos=guard.group.position,clamp=THREE.MathUtils.clamp;
 const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
 let shift,stride=0;
 function update(n,aspect,t,dt,look,scare,move){
  if(n!==shift){
   shift=n;pos.set(-.22,0,1.93);guard.group.rotation.y=Math.PI;
   cells.forEach(c=>c.visible=true);
  }
  fuse.position.x=n.fuseX;fuse.rotation.y=t*1.5;
  fuse.visible=!n.carry&&n.fuses<3;
  bolts.forEach((b,i)=>b.material=i<n.fuses?aqua:alarm);
  let distance=0,charged=false;
  if(move&&!n.feed){
   const step=Math.min(dt,.08)*(move.lengthSq()>.72?3.85:2.18);
   const x=pos.x,z=pos.z;
   const c=Math.cos(look.x),s=Math.sin(look.x);
   const nextX=clamp(x+(move.x*c+move.y*s)*step,-3.93,3.93);
   if(z>=1.93||Math.abs(nextX)>=1.63)pos.x=nextX;
   pos.z=clamp(z+(move.y*c-move.x*s)*step,Math.abs(pos.x)<1.63?1.93:.31,4.55);
   distance=Math.hypot(pos.x-x,pos.z-z);
   const yaw=distance?Math.atan2(pos.x-x,pos.z-z):Math.PI+look.x;
   const diff=yaw-guard.group.rotation.y;
   guard.group.rotation.y+=Math.atan2(Math.sin(diff),Math.cos(diff))*(1-Math.exp(-12*dt));
   for(const c of cells){
    c.position.y=.68+.06*Math.sin(t*3);
    if(c.visible&&n.power<=80&&Math.hypot(pos.x-c.position.x,pos.z-c.position.z)<.72){
     c.visible=false;n.power+=20;charged=true;
    }
   }
  }
  stride+=distance*1.24;
  guard.group.visible=!scare;
  if(distance)guard.walk(stride);else guard.reset();
  const f=n.feed,r=n.red;
  rooms.forEach((g,i)=>g.visible=i===f);
  shutters.forEach((g,i)=>{
   g.scale.y=THREE.MathUtils.damp(g.scale.y,n.doors[i]?1:.009,18,dt);
   g.position.y=2.94*(1-g.scale.y);
   indicators[i].material=n.doors[i]?alarm:aqua;
  });
  fan.rotation.z=t*5;
  const turn=.18*Math.sin(look.x)+(r.near?(r.side?-.51:.51):0);
  guard.head.rotation.y=THREE.MathUtils.damp(guard.head.rotation.y,turn,8,dt);
  guard.head.rotation.x=.09-look.y+.025*Math.sin(t*2);
  guard.bones.spine.rotation.x=.08-.35*smooth(scare/.45);
  for(const i of [0,1]){
   press[i]=last[i]!==n.doors[i]?.5:Math.max(0,press[i]-dt);
   last[i]=n.doors[i];
   const side=i?-1:1,reach=Math.sin(press[i]*2*Math.PI);
   guard.bones['shoulder'+side].rotation.x=distance?-side*.44*Math.cos(stride*7):-.35-1.12*reach;
   guard.bones['elbow'+side].rotation.x=-.52+.32*reach;
  }
  const span=Math.max(f===0?3.95:4.02,(f===0?5.15:3.2)/aspect);
  camera.aspect=aspect;
  camera.fov=2*Math.atan(span/9.7)*180/Math.PI;
  camera.updateProjectionMatrix();
  camera.position.set(f===1?.62:f?0:.58,f?2.12:2.05,4.85);
  camera.lookAt(0,f?1.26:1.18,0);
  if(!f&&!scare){
   const c=Math.cos(look.x),s=Math.sin(look.x);
   const dx=.8*c+2.92*s,dz=2.92*c-.8*s;
   const fit=Math.min(1,dx?((dx>0?4.22:-4.22)-pos.x)/dx:1,dz<0?(.04-pos.z)/dz:1);
   camera.position.set(pos.x+dx*fit,2.05+(1-fit)*.34,pos.z+dz*fit);
   camera.lookAt(pos.x+.22*c-1.93*s,1.18,pos.z-1.93*c-.22*s);
   camera.rotateX(look.y);
   rear.visible=camera.position.z<4.99;
   beacon.position.x=n.stage===2?-2.65:2.65;
   beacon.visible=!n.stage||n.stage===2||n.stage===3;
   beacon.scale.setScalar(.095+(reduced?.matches?0:.025*Math.sin(t*5)));
  }
  if(scare)rear.visible=false;
  const walk=r.side>=0&&!r.near;
  red.actor.visible=n.branch==='free'?false:f===1?r.side<0:f===0?r.near:f===r.side+2&&r.side>=0;
  const progress=walk?smooth((n.time-r.start)/(r.next-r.start)):1;
  red.actor.position.set(!f?(r.side?1.56:-1.56):-.56,f===1?.23:0,
    !f?-.77:f===1?0:-5.25+6.9*progress);
  mime.actor.visible=f!==0&&f===n.mime.feed;
  const dread=Math.max(0,1-(n.mime.next-n.time)/10);
  mime.actor.position.set(.59,f===1?.23:0,.22+1.24*dread);
  for(const person of [red,mime]){
   const isMime=person===mime;
   const caught=scare&&n.result===(isMime?'mime':'red');
   const c=n.chase;
   if(c){
    person.actor.visible=c.kind===(isMime?'mime':'red');
    person.actor.position.set(c.x,0,c.z);
   }
   if(scare)person.actor.visible=!!caught&&guest.ready;
   // The loading fallback is a portrait of the same mesh, never the proxy.
   if(caught&&!guest.ready){
    camera.position.set(0,1.57,6.2);camera.lookAt(0,1.57,0);
    camera.fov=2*Math.atan(Math.max(.92,.94/aspect)/2.32)*180/Math.PI;
    camera.updateProjectionMatrix();
   }
   if(!person.actor.visible)continue;
   if(caught){
    // Fit the face along the limiting screen axis, allowing for nose depth.
    const custom=guest.ready,eyeY=custom?1.89:1.57;
    const height=custom?Math.max(.46,.58/aspect):Math.max(.92,.94/aspect);
    const gap=1.38+(reduced?.matches?0:1.95*(1-smooth(scare/.43)));
    camera.fov=2*Math.atan(height/2.32)*180/Math.PI;
    camera.updateProjectionMatrix();
    camera.position.set(0,eyeY,6.2);camera.lookAt(0,eyeY,0);
    person.actor.position.set(0,0,6.2-gap);
   }
   person.actor.rotation.y=c?Math.atan2(pos.x-c.x,pos.z-c.z):Math.atan2(camera.position.x-person.actor.position.x,camera.position.z-person.actor.position.z);
   person.head.rotation.z=(isMime?.24:.12)*Math.sin(t*(isMime?1.4:3));
   for(const {leg,arm,s} of person.limbs){
    const stride=c?(c.stun>0?0:s*.49*Math.sin(t*11)):walk&&!isMime?s*.33*Math.sin(t*6):0;
    leg.rotation.x=stride;
    arm.rotation.set(caught?-1.63:c?(c.stun>0?-1.9:-.87-stride*.5):isMime?-1.39:-stride,0,s*(isMime?.26:.17));
   }
  }
  ambient.intensity=n.result==='dawn'?3.1:n.power?1.12:.42;
  lantern.color.setHex(n.result==='dawn'?0xffefb8:f?0xa5ecd8:0xffbf8b);
  lantern.position.set(.14,2.81,scare?6.1:2.56);
  return charged;
 }
 shutters.forEach(g=>g.scale.y=.009);
 return {scene,camera,update,releaseGuard,pos,guest};
}
