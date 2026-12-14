import {nightStory} from './night-story.js?v=195';
import * as THREE from 'three';
import {makeCabinet,makeNightSet} from './lost-signal-scene.js?v=196';
import {CircusNight} from './circus-night.js?v=196';

const ease=t=>THREE.MathUtils.smoothstep(t,0,1);
function disposeMeshes(root){
 const resources=new Set();
 root.traverse(o=>{
  if(o.geometry)resources.add(o.geometry);
  if(o.material){resources.add(o.material);if(o.material.map)resources.add(o.material.map)}
 });
 for(const resource of resources)resource.dispose();
 root.removeFromParent();
}

export function mountLostSignal(viewer){
 const {cabinet,screen,portal,cracks,bounds}=makeCabinet(viewer.root);
 const host=document.getElementById('world'),hud=document.createElement('section');
 const names=['Booth','Ring','Props','Mirrors'];
 const title='The night shift';
 const redTip='Redhead knocks. Check the booth, close his door and reopen it after he leaves. Closed doors drain power.';
 const mimeTip='Music box? Find the mime on CCTV and watch for 2 seconds. Doors cannot stop him.';
 hud.className='signal-hud';hud.hidden=true;
 hud.innerHTML=`<div class="signal-shade"></div>
 <header><button type="button" class="leave-night">‹ Arcade</button>
  <output></output><label><span></span><progress max="100"></progress></label></header>
 <div class="night-cues"><strong></strong><b></b></div>
 <img class="scare-face" src="./assets/milo-face.jpg" hidden alt="">
 <div class="booth-map"><i></i><em></em><u></u></div>
 <aside class="case-controls"><button class="run-action"></button><button class="night-task"></button><button class="turn-booth">Turn</button></aside>
 <section class="night-file" hidden><small class="file-id"></small><h2 class="file-title"></h2><p class="file-text"></p><div class="file-choices"></div></section>
 <div class="night-pad" aria-label="Walk"><i></i></div><footer><button class="door-left"></button><nav></nav><button class="door-right"></button></footer>
 <article><h2></h2><p></p><p class="night-rule"></p><button></button></article>`;
 host.append(hud);
 const get=s=>hud.querySelector(s),shade=get('.signal-shade'),score=get('output'),card=get('article');
 const meter=get('progress'),percent=get('span'),threat=get('strong'),music=get('b');
 const doors=[get('.door-left'),get('.door-right')],feeds=names.map((name,i)=>{
  const button=document.createElement('button');
  button.textContent=(i?'0'+i+' ':'')+name;
  button.title=i?'CAM '+i:'Space';
  button.onclick=()=>switchFeed(i);get('nav').append(button);
  return button;
 });
 const camera=viewer.camera,player=camera.position,carol=document.getElementById('holiday-carol');
 const ray=new THREE.Raycaster(),center=screen.getWorldPosition(new THREE.Vector3());
 const front=cabinet.getWorldDirection(new THREE.Vector3());
 const approach=center.clone().addScaledVector(front,.95);
 const facing=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),cabinet.rotation.y);
 const look=new THREE.Vector2();
 let district,room,night,saved,audio,phase='',age,drag,message,until,interference;
 function tone(a,b,duration,delay=0,pan=0){
  if(!audio)return;
  const osc=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime+delay;
  osc.type='triangle';osc.frequency.setValueAtTime(a,t);
  osc.frequency.exponentialRampToValueAtTime(b,t+duration);
  gain.gain.setValueAtTime(.0001,t);gain.gain.linearRampToValueAtTime(.095,t+.016);
  gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
  osc.connect(gain);
  const stereo=pan&&audio.createStereoPanner?.();
  if(stereo){stereo.pan.value=pan;gain.connect(stereo);stereo.connect(audio.destination)}
  else gain.connect(audio.destination);
  osc.onended=()=>{osc.disconnect();gain.disconnect();if(stereo)stereo.disconnect()};osc.start(t);osc.stop(t+duration);
 }
 function pick(point,blockers){
  if(phase||viewer.mode!=='walk'||player.distanceTo(center)>3.2||
    front.dot(player.clone().sub(center))<.18)return null;
  camera.updateMatrixWorld();ray.setFromCamera(point,camera);ray.far=3.3;
  const hit=ray.intersectObject(cabinet,true)[0];
  if(!hit)return null;
  ray.far=hit.distance-.025;
  if(ray.intersectObjects(blockers,true).length)return null;
  return {action:'lost-signal',title:'Inspect LOST SIGNAL'};
 }
 const pad=get('.night-pad'),knob=get('.night-pad i');
 const stick=new THREE.Vector2(),move=new THREE.Vector2(),held=new Set();
 let finger=null;
 function stopPad(){finger=null;stick.set(0,0);knob.style.transform=''}
 function stop(){held.clear();stopPad();drag=null}
 pad.onpointermove=e=>{
  if(finger!==e.pointerId)return;
  const r=pad.getBoundingClientRect(),a=r.width*.33;
  stick.set((e.clientX-r.left-r.width/2)/a,(e.clientY-r.top-r.height/2)/a).clampLength(0,1);
  knob.style.transform='translate('+stick.x*a+'px,'+stick.y*a+'px)';
 };
 pad.onpointerdown=e=>{
  if(finger!==null)return;
  finger=e.pointerId;pad.setPointerCapture(finger);pad.onpointermove(e);
 };
 pad.onlostpointercapture=pad.onpointerup=pad.onpointercancel=e=>{if(e.pointerId===finger)stopPad()};
 const release=e=>held.delete(e.code);
 window.addEventListener('keyup',release,true);
 window.addEventListener('blur',stop);
 const story=nightStory(get,setPhase,tone),turn=get('.turn-booth');
 let nextSync=0;
 turn.onclick=()=>{
  if(night.feed)switchFeed(0);
  else look.set(Math.cos(look.x)>.7?Math.PI:0,0);
 };
 const run=get('.run-action'),map=get('.booth-map'),portrait=get('.scare-face');
 const me=get('.booth-map i'),target=get('.booth-map em'),hunter=get('.booth-map u');
 function pin(dot,x,z){
  dot.style.left=(50+x*11)+'%';dot.style.top=(7+17*z)+'%';
 }
 run.onclick=()=>{
  if(phase!=='play'||run.disabled)return;
  if(night.chase&&!(night.carry&&night.nearTarget(room.pos))){
   night.flash();tone(780,85,.32);
  }else{
   night.useExit(room.pos);tone(260,680,.24);
   if(night.chase)tone(166,56,.67);
  }
  sync();
 };
 function setPhase(value){
  hud.classList.remove('pursuit');
  portrait.hidden=value!=='scare'||room?.guest.ready;
  portrait.style.filter=night?.result==='mime'?'grayscale(1)':'';
  map.hidden=value!=='play';
  get('.case-controls').hidden=value!=='play';
  get('.night-file').hidden=value!=='file';
  nextSync=0;
  stop();pad.hidden=value!=='play'||!!night?.feed;
  phase=value;age=0;drag=null;
  host.classList.toggle('signal-active',!!value);
  hud.hidden=!value;
  get('footer').hidden=get('.night-cues').hidden=get('label').hidden=value!=='play';
  card.hidden=!['brief','result'].includes(value);
  viewer.clearWalkInput();
 }
 function begin(){
  if(phase||!viewer.active||viewer.mode!=='walk'||viewer.desktopControls?.menuOpen)return;

  viewer.desktopControls?.reset();
  saved={position:player.clone(),rotation:camera.quaternion.clone(),fov:camera.fov,
   yaw:viewer.yaw,pitch:viewer.pitch,muted:carol.muted};
  if(viewer.renderQuality?.mobile){
   saved.quality=viewer.renderQuality.cap;
   viewer.renderQuality.configure(Math.min(saved.quality,1.2));
  }
  carol.muted=true;
  try{
   const Audio=window.AudioContext||window.webkitAudioContext;
   if(Audio){audio=new Audio();void audio.resume().catch(()=>{})}
  }catch{}
  tone(53,1260,1.7);tone(309,47,.42,1.48);
  night=new CircusNight();look.set(0,0);interference=0;hud.classList.remove('night-camera');
  shade.style.opacity='0';score.textContent='LOST SIGNAL';
  setPhase('pull');
 }
 function cancel(){
  if(!phase)return;
  district?.dispose();district=null;
  setPhase('');
  player.copy(saved.position);camera.quaternion.copy(saved.rotation);
  camera.fov=saved.fov;camera.updateProjectionMatrix();
  viewer.motion.reset(saved.yaw,saved.pitch);
  if(saved.quality)viewer.renderQuality.configure(saved.quality);
  carol.muted=saved.muted;
  portal.uniforms.time.value=-1;cracks.visible=true;
  if(audio){void audio.close().catch(()=>{});audio=null}
  saved=null;
 }
 get('.leave-night').onclick=cancel;
 function briefing(result=''){
  setPhase(result?'result':'brief');
  const escape=result==='escape',dawn=result==='dawn'||escape;
  get('article h2').textContent=escape?'Under the ring':dawn?'06:00 · Sunrise':
   result?'Shift over':title;
  get('article p').textContent=escape?'You crawl beneath the seats. The last ladder opens inside the coin drawer of LOST SIGNAL. You kick it open and tumble back into the arcade.':dawn?story.ending():
   result==='mime'?mimeTip:result?redTip:'Your relief never came. His daughter is calling the booth. '+redTip;
  get('.night-rule').textContent=result?'':mimeTip+' Run at full stick or WASD. Use Flash once per chase. For an early exit, carry three gold fuses to the rear hatch. Taking a fuse draws a hunter. Fit it to trip the alarm and shake them off.';
  get('article button').textContent=dawn?'Back to Arcade':
   result?'Try again':'Begin shift';
 }
 function start(){
  if(!['brief','result'].includes(phase))return;
  if(night.result==='dawn'||night.result==='escape'){cancel();return}
  night=new CircusNight();look.set(0,0);message='';until=0;interference=0;
  story.reset();setPhase('play');tone(156,79,.44);sync();
 }
 get('article button').onclick=start;
 function switchFeed(i){
  if(phase!=='play'||night.chase||night.feed===i)return;
  stop();pad.hidden=!!i;night.switchFeed(i);
  interference=.115;tone(365,62,.076);sync();
 }
 function door(i){
  if(phase!=='play'||night.chase||!night.power)return;
  night.door(i);
  tone(night.doors[i]?160:68,night.doors[i]?48:221,.32,0,i?.72:-.72);
  sync();
 }
 doors.forEach((button,i)=>button.onclick=()=>door(i));
 function keydown(e){
  if(!phase||!viewer.active||e.altKey||e.ctrlKey||e.metaKey)return;
  if(district){district.key(e);return}
  if(phase==='play'&&!night.feed&&/^(Key[WASD]|Arrow(Up|Down|Left|Right))$/.test(e.code))held.add(e.code);
  else if(phase==='play'&&e.code==='KeyF'){if(!e.repeat)run.onclick()}
  else if(e.code==='Escape')cancel();
  else if(['Enter','Space'].includes(e.code)&&['brief','result'].includes(phase)){if(!e.repeat)start()}
  else if(phase==='play'&&['Space','Digit1','Digit2','Digit3','KeyQ','KeyE'].includes(e.code)){
   if(e.repeat)return;
   if(e.code==='KeyQ'||e.code==='KeyE')door(e.code==='KeyE'?1:0);
   else switchFeed(e.code==='Space'?0:Number(e.code.slice(-1)));
  }else return;
  e.preventDefault();e.stopImmediatePropagation();
 }
 window.addEventListener('keydown',keydown,true);
 hud.onpointerdown=e=>{
  if(phase!=='play'||night.feed||drag||e.target.closest?.('button,.night-pad'))return;
  hud.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY};
 };
 hud.onpointermove=e=>{
  if(drag?.id!==e.pointerId)return;
  look.x=(look.x-(e.clientX-drag.x)*.009)%(2*Math.PI);
  look.y=THREE.MathUtils.clamp(look.y-(e.clientY-drag.y)*.003,-.36,.32);
  drag.x=e.clientX;drag.y=e.clientY;
 };
 hud.onlostpointercapture=e=>{if(drag?.id===e.pointerId)drag=null};
 function sync(){
  if(phase==='play'){
   const c=night.chase,back=night.carry||night.fuses===3;
   get('footer').hidden=get('.night-task').hidden=!!c;
   pad.hidden=map.hidden=run.hidden=!!night.feed;
   if(!c)night.stage=story.update(night,room.pos);
   const canFit=night.carry&&night.nearTarget(room.pos);
   run.disabled=c&&!canFit?!c.flash:!night.nearTarget(room.pos);
   run.textContent=c&&!canFit?(c.flash?'Flash [F]':'Spent'):night.fuses===3?'Escape [F]':
    (back?'Fit fuse':'Take fuse')+' '+(night.fuses+1)+'/3';
   pin(me,room.pos.x,room.pos.z);
   me.style.transform='translate(-50%,-50%) rotate('+(-look.x)+'rad)';
   pin(target,back?0:night.fuseX,back?4.43:.53);
   hunter.hidden=!c;if(c)pin(hunter,c.x,c.z);
   hud.classList.toggle('pursuit',!!c);
   turn.textContent=night.feed?'Booth':Math.cos(look.x)>.7?'Turn around':'Face doors';
  }
  const {time,hour,mime,red,power,feed}=night;
  const clock='0'+hour+':'+String(Math.floor(time*3)%60).padStart(2,'0');
  score.textContent=(feed?'● CAM 0'+feed+'   ':'')+clock;
  percent.textContent='ϟ '+Math.ceil(power)+'%';meter.value=power;
  hud.classList.toggle('night-camera',feed!==0);
  feeds.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===feed)));
  doors.forEach((b,i)=>{
   b.disabled=!power;
   b.textContent=(i?'03 →':'← 02')+' · '+(night.doors[i]?'Open':'Shut');
   b.setAttribute('aria-pressed',String(night.doors[i]));
   b.title=i?'E':'Q';
  });
  threat.textContent=night.chase?(night.chase.stun>0?'Stunned · ':'Run! · ')+Math.ceil(8-night.chase.age):red.near?(red.side?'Knocking · 03 →':'← 02 · Knocking'):
    time<until?message:'';
  music.textContent=!mime.feed?'':mime.feed===feed?
   'Keep watching'+' '+Math.ceil((2-mime.focus)*10)/10:
   '♫ Music box'+' · '+Math.ceil(mime.next-time);
 }
 function play(dt){
  const side=night.red.side;
  for(const event of night.step(dt,room.pos)){
   const pan=night.red.side===0?-.86:.86;
   if(event==='breach'){tone(166,56,.67);sync()}
   if(event==='evaded'){message='Lost them';until=night.time+1.5;tone(320,480,.21)}
   if(event==='steps'){
    message='Footsteps…';until=night.time+1.8;
    tone(93,52,.21,0,pan);tone(109,56,.18,.37,pan);
   }
   if(event==='knock')for(let i=0;i<3;i++)tone(137,42,.16,i*.22,pan);
   if(event==='blocked'){
    tone(108,47,.5);message=(side===0?'02':'03')+' · Clear';until=night.time+2.4;
   }
   if(event==='music')[659,784,988,698,587,659].forEach((hz,i)=>tone(hz,hz*.99,.41,i*.24));
   if(event==='cleared'){tone(671,330,.46);interference=.16}
   if(event==='empty'){tone(374,41,.68);message='Power out';until=night.time+3}
  }
  if(night.chase&&Math.floor(night.chase.age*3)!==Math.floor((night.chase.age-dt)*3))
   tone(91,48,.12,0,Math.tanh(night.chase.x-room.pos.x));
  if(night.result){
   night.feed=0;look.set(0,0);
   if(night.result==='dawn'||night.result==='escape'){
    [392,494,587,784].forEach((hz,i)=>tone(hz,hz,.61,i*.19));
    setPhase('morning');
   }else{
    tone(165,39,.92);tone(212,58,.68);setPhase('scare');
   }
  }
  if(night.result||night.time>=nextSync){sync();nextSync=night.time+.075}
 }
 function render(dt){
  if(!phase)return false;
  viewer.desktopControls?.update(dt);
  if(viewer.desktopControls?.menuOpen){stop();return true}
  if(district){district.draw(dt);return true}
  if(phase==='file')return true;
  age+=dt;
  if(phase==='pull'){
   const align=ease(age/.76),pull=Math.min(1,Math.max(0,(age-.76)/.98))**2;
   player.lerpVectors(saved.position,approach,align).lerp(center,pull*.946);
   camera.quaternion.slerpQuaternions(saved.rotation,facing,align);
   camera.fov=saved.fov+24*pull;camera.updateProjectionMatrix();
   portal.uniforms.time.value=age;cracks.visible=age<.96;
   shade.style.opacity=String(ease((age-1.68)/.18));
   viewer.renderer.render(viewer.scene,camera);
   if(age>=1.88){
    const classic=()=>{
     district?.dispose();district=null;
     room??=makeNightSet(viewer.originalHonk);
     briefing();score.textContent='00:00 – 06:00';
    };
    setPhase('district');
    try{district=nightDistrict(viewer,hud,tone,cancel,classic,audio);district.draw(0)}
    catch(error){console.error(error);classic()}
   }
  }else{
   if(phase==='play')play(dt);
   if((phase==='scare'||phase==='morning')&&age>1.35)briefing(night.result);
   interference=Math.max(0,interference-dt);
   shade.style.opacity=String(phase==='brief'?1-ease(age/.42):interference*5);
   const key=(k,a)=>Number(held.has('Key'+k)||held.has('Arrow'+a));
   move.set(stick.x+key('D','Right')-key('A','Left'),stick.y+key('S','Down')-key('W','Up')).clampLength(0,1);
   if(room.update(night,camera.aspect,age,dt,look,phase==='scare'?age+.001:0,phase==='play'?move:null)){
    tone(420,870,.22);message='+20%';until=night.time+1.4;sync();
   }
   viewer.renderer.render(room.scene,room.camera);
  }
  return true;
 }
 return {bounds,pick,begin,cancel,render,get active(){return !!phase},
  get cinematic(){return !!phase&&phase!=='play'},
  dispose(){cancel();window.removeEventListener('keyup',release,true);window.removeEventListener('blur',stop);window.removeEventListener('keydown',keydown,true);hud.remove();disposeMeshes(cabinet);if(room){room.releaseGuard();disposeMeshes(room.scene)}}
 };
}

import {createOriginalHonkActor} from './original-honk-actors.js?v=180';
import {mergeGeometries} from './vendor/BufferGeometryUtils.js';

function nightDistrict(viewer,hud,tone,leave,classic,audio){
 let engine,volume;
 if(audio){
  engine=audio.createOscillator();volume=audio.createGain();
  const filter=audio.createBiquadFilter();filter.frequency.value=195;
  engine.type='sawtooth';engine.frequency.value=42;volume.gain.value=0;
  engine.connect(filter);filter.connect(volume);volume.connect(audio.destination);engine.start();
 }
 const T=THREE,V=T.Vector3,pi=Math.PI,tau=2*pi,clamp=T.MathUtils.clamp;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(65,1,.045,230);
 scene.fog=new T.FogExp2(0x96527a,.012);
 scene.environment=viewer.environment;scene.environmentIntensity=.34;
 scene.add(new T.HemisphereLight(0xffe8ff,0x8875b6,1.6));
 const sun=new T.DirectionalLight(0xffc393,2.1);sun.position.set(-35,30,-22);scene.add(sun);
 const rim=new T.DirectionalLight(0x72ceff,1.4);rim.position.set(9,6,15);scene.add(rim);
 let seed=738;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const group=(p,x=0,y=0,z=0)=>{const g=new T.Group();p.add(g);g.position.set(x,y,z);return g};
 function mesh(p,geo,m,x,y,z){const o=new T.Mesh(geo,m);p.add(o);o.position.set(x,y,z);return o}
 const flat=c=>new T.MeshBasicMaterial({color:c,toneMapped:false});
 const dark=0x171829,teal=0x43fff2,pink=0xff386d,gold=0xffc956,cream=0xffefcd;
 const city=group(scene);
 // Bake the buildings and vehicle panels into two vertex-coloured draws per assembly.
 function part(p,x,y,z,w,h,d,color,lit=false,axis='',angle=0,geometry=null){
  const g=geometry||new T.BoxGeometry(w,h,d);
  if(axis)g['rotate'+axis](angle);
  g.translate(x,y,z);
  const rgb=new T.Color(color),buf=new Float32Array(g.attributes.position.count*3);
  for(let i=0;i<buf.length;i+=3)rgb.toArray(buf,i);
  g.setAttribute('color',new T.BufferAttribute(buf,3));
  (p.userData.parts??=[[],[]])[+lit].push(g);
 }
 function bake(p){
  p.userData.parts.forEach((list,i)=>{
   if(!list.length)return;
   const geo=mergeGeometries(list),m=i?flat(0xffffff):new T.MeshStandardMaterial({roughness:.53,metalness:.21});
   m.vertexColors=true;mesh(p,geo,m,0,0,0);list.forEach(g=>g.dispose());
  });delete p.userData.parts;
 }
 const box=(...args)=>part(city,...args);
 function paint(w,h,fn){
  const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
 }
 const sky=mesh(scene,new T.SphereGeometry(160,48,32),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,vertexShader:`varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 d;void main(){
   vec3 u=normalize(d);float y=max(0.,u.y);
   vec3 c=mix(vec3(1.,.24,.16),vec3(.24,.044,.31),smoothstep(.0,.37,y));
   c=mix(c,vec3(.012,.022,.11),smoothstep(.25,.84,y));
   float r=length(u-normalize(vec3(-.064,.295,-1.)));
   c+=vec3(1.,.35,.12)*exp(-9.*r);
   if(r<.092&& (y>.29||fract(y*83.)>.24))c=vec3(1.,.8,.34);
   gl_FragColor=vec4(c,1.);
   #include <colorspace_fragment>
  }`}),0,0,0);
 const road=paint(2048,2048,(c,w,h)=>{
  c.fillStyle='#292841';c.fillRect(0,0,w,h);
  for(let i=0;i<52000;i++){c.fillStyle=i%2?'#918db921':'#110d232a';c.fillRect(rand()*w,rand()*w,rand()*6,rand()*3)}
  c.translate(w/2,h/2);c.scale(w/80,w/80);
  for(let q=0;q<2;q++){
   for(const x of [-32,0,32])for(const z of [-16,16]){
    c.fillStyle='#f3ae5c';for(const s of [-1,1])c.fillRect(x+s*.12,z-10,.074,20);
    c.fillStyle='#fce8d1';for(const s of [-1,1]){
     c.fillRect(x+s*4.4,z-10,.11,20);
     for(let i=-4;i<=4;i++)c.fillRect(x+i*.98-.27,z+s*10.6,.54,1.45);
     for(let i=-8;i<=8;i+=4)c.fillRect(x+s*3.8,z+i,.12,2);
    }
   }
   c.rotate(pi/2);
  }
  for(let i=0;i<130;i++){
   let x=rand()*76-38,z=rand()*76-38;
   let g=c.createRadialGradient(x,z,0,x,z,4);g.addColorStop(0,i%2?'#d72c793f':'#34dfea40');g.addColorStop(1,'#27264200');c.fillStyle=g;c.fillRect(x-4,z-4,8,8);
  }
 });
 mesh(scene,new T.PlaneGeometry(80,80),new T.MeshStandardMaterial({map:road,roughness:.52,metalness:.23}),0,0,0).rotation.x=-pi/2;
 const shade=paint(64,64,c=>{const g=c.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'white');g.addColorStop(.43,'#ffffff91');g.addColorStop(1,'#ffffff00');c.fillStyle=g;c.fillRect(0,0,64,64)});
 function pool(parent,w,d,color=0x090622,opacity=.82,y=.019){
  const m=new T.MeshBasicMaterial({map:shade,color,opacity,transparent:true,depthWrite:false,blending:color===0x090622?T.NormalBlending:T.AdditiveBlending});
  const o=mesh(parent,new T.PlaneGeometry(w,d),m,0,y,0);o.rotation.x=-pi/2;return o;
 }
 function sign(p,label,color,x,y,z,a,w,h){
  const t=paint(768,160,(c,W,H)=>{
   c.fillStyle='#130f28';c.fillRect(0,0,W,H);c.strokeStyle=c.shadowColor=c.fillStyle='#'+color.toString(16).padStart(6,'0');
   c.lineWidth=5;c.shadowBlur=14;c.strokeRect(8,8,W-16,H-16);c.textAlign='center';c.font='italic 1000 103px sans-serif';c.fillText(label,W/2,117,W-42)
  });
  const m=flat(0xffffff);m.map=t;mesh(p,new T.PlaneGeometry(w,h),m,x,y,z).rotation.y=a;
 }
 const blocks=[],names=['HONK  FM','PIT STOP','MOON CLUB','ARCADE'],palette=[pink,teal,gold,0xb793ff];
 for(let i=0;i<4;i++){
  const x=i%2?16:-16,z=i<2?-16:16,h=[9,6,12,8][i],col=palette[i];
  blocks.push({x,z,r:10.2});
  box(x,.075,z,22,.15,22,0x665577);
  box(x,h/2,z,20,h,20,[0x593556,0x265473,0x453967,0x723a53][i]);
  box(x,h+.15,z,20.6,.3,20.6,dark);box(x,h+.34,z,20.45,.095,20.45,col,true);
  for(let k=0;k<4;k++){
   const a=k*pi/2,s=Math.sin(a),c=Math.cos(a);
   const panel=(u,y,f,w,b,d,t,l=false)=>box(x+c*u+s*f,y,z-s*u+c*f,w,b,d,t,l,'Y',a);
   panel(0,1.85,10.04,19.85,3.35,.1,0x102643);
   panel(0,3.7,10.18,20,.3,.8,dark);panel(0,3.84,10.58,20,.09,.08,col,true);
   for(let j=-9;j<=9;j+=2){
    panel(j,1.85,10.14,.18,3.35,.17,dark);
    panel(j,1.86,10.24,.05,2.99,.05,col,true);
    for(let y=5;y<h-.6;y+=1.82)panel(j,y,10.02,1.38,1.08,.09,rand()<.32?cream:0x23203b,true);
   }
   // Recessed shop doors, lit display shelves and metal kick plates.
   for(const u of [-6,6]){
    panel(u,1.69,10.13,1.7,2.8,.06,0x36506e);
    panel(u,1.76,10.17,.065,2.89,.04,0x172034);
    panel(u+.18,1.53,10.2,.05,.34,.05,cream,true);
    panel(u,3.23,10.17,1.72,.14,.06,gold,true);
   }
   for(const u of [-8,-4,-2,0,2,4,8]){
    panel(u,1.5,10.11,1.68,1.74,.025,0x211b37);
    for(let j=0;j<3;j++){
     const v=.82+j*.59;panel(u,v,10.15,1.67,.042,.18,0x856b8b);
     for(let l=-1;l<2;l++)panel(u+l*.43,v+.19,10.15,.26,.29,.11,rand()<.5?0x41425f:0x643760);
    }
    panel(u,2.91,10.17,1.39,.05,.09,col,true);
   }
   panel(0,.36,10.15,20,.32,.26,dark);panel(0,.56,10.19,20,.04,.12,col,true);
   if(k%2===1||k===(z<0?0:2))sign(city,names[i],col,x+s*10.63,3.7,z+c*10.63,a,7.7,1.53);
  }
  for(let j=0;j<4;j++)box(x+rand()*13-6.5,h+.83,z+rand()*12-6,2,1.4,2,0x37334d);
 }
 for(let k=0;k<4;k++){
  const a=k*pi/2,c=Math.cos(a),s=Math.sin(a);
  function edge(u,y,r,w,b,d,t,l=false){box(c*u+s*r,y,-s*u+c*r,w,b,d,t,l,'Y',a)}
  edge(0,1,39,79,2,.7,dark);edge(0,2.1,39,79,.12,.78,teal,true);
  for(let i=-38;i<=38;i+=4){
   edge(i,1.3,39,.4,2.6,.9,0x796083);edge(i,2.68,39,.35,.15,.4,pink,true);
   for(let j=0;j<3;j++)edge(i+j*.85,.93,38.6,.43,.88,.06,gold,true);
  }
  for(let i=-65;i<=65;i+=7){
   const h=4+rand()*23,r=50+rand()*19;
   edge(i,h/2,r,6.7,h,8,0x20213b);
   for(let j=2;j<h;j+=2)for(let u=-2;u<=2;u+=2)if(rand()<.49)edge(i+u,j,r-4.04,1.12,.55,.07,rand()>.5?0xfabd78:0x82a0ff,true);
   if(rand()<.4)edge(i,h+.17,r,6.7,.2,8,palette[k],true);
  }
 }
 for(const x of [-27,27])for(const z of [-27,-5,5,27]){
  box(x,3,z,.13,6,.13,dark);box(x,6,z,2.4,.15,.36,dark);
  box(x,5.9,z,2.2,.08,.34,cream,true);pool(city,7,6,0xfbad7c,.26).position.set(x,.16,z);
 }
 bake(city);
 const cars=[];
 const parking=[[2.6,23,0,0xf13160],[-31,4,pi,0x13bdb8],[18,-32,pi/2,0xffaf26]];
 for(const [x,z,a,col] of parking){
  const g=group(scene,x,0,z),body=group(g),wheels=[];
  const b=(...args)=>part(body,...args);
  b(0,.54,0,2,.47,4.08,col);b(0,.33,0,2.04,.14,4.18,dark);
  b(0,.82,-1.36,1.91,.18,1.34,col,false,'X',-.07);
  b(0,.79,1.53,1.96,.15,1.05,col);
  b(0,1.05,.16,1.76,.55,1.83,0x19263e);
  b(0,1.07,-.89,1.72,.08,1.05,0x344e66,false,'X',-.59);
  b(0,1.07,1.1,1.76,.08,.87,0x27354c,false,'X',.65);
  b(0,1.39,.13,1.78,.105,1.48,col);
  b(0,1.08,1.87,2.16,.078,.32,dark);b(0,.57,2.05,1.75,.22,.05,dark);
  b(0,.58,2.085,.54,.19,.025,cream,true);
  b(0,.35,2.12,2.04,.085,.12,0x8b899d);
  for(let i=-3;i<=3;i++)b(i*.063,.57,2.102,.036,.089,.01,dark);
  b(0,.62,-2.05,.8,.2,.04,dark);
  for(const s of [-1,1]){
   b(s*.67,.25,2.14,.29,.145,.18,0xc3c1d8);b(s*.67,.25,2.24,.22,.1,.03,0x151627);
   b(s*.84,1.08,1.11,.075,.075,.91,col,false,'X',.65);
   b(s*.84,1.08,-.9,.075,.075,1.09,col,false,'X',-.59);
   b(s*.69,.93,1.84,.08,.3,.14,dark);
   b(s*.69,.65,-2.075,.52,.12,.04,0xffffca,true);
   b(s*.66,.63,2.09,.53,.115,.05,pink,true);
   b(s*.89,1.08,.3,.06,.6,.1,dark);b(s*1.04,.95,-.64,.25,.13,.23,col);
   b(s*1.013,.41,0,.03,.054,1.87,teal,true);
   b(s*.28,1.45,.13,.15,.01,1.46,dark);
   for(const t of [-1,1]){
    const w=group(g,s*.98,.39,t*1.34);wheels.push(w);
    part(w,0,0,0,0,0,0,0x11111b,false,'Z',pi/2,new T.CylinderGeometry(.395,.395,.3,18));
    part(w,s*.16,0,0,0,0,0,0xb2b5c8,false,'Z',pi/2,new T.CylinderGeometry(.249,.249,.04,14));
    for(let j=0;j<3;j++)part(w,s*.19,0,0,.03,.42,.06,dark,false,'X',j*pi/3);
    bake(w);
   }
  }
  bake(body);pool(g,3.5,6);pool(g,3,4,teal,.29,.025);pool(g,3,4,0xffddae,.39,.03).position.z=-3;
  pool(g,2.25,1.9,pink,.67,.035).position.z=2.03;g.rotation.y=a;cars.push({g,wheels,body,pos:g.position,speed:0});
 }
 const actor=createOriginalHonkActor(viewer.originalHonk,{height:1.82,name:'HONK • Midnight driver'});
 const hero=group(scene),pos=hero.position;hero.add(actor.group);pool(hero,1.75,1.25);
 const blaster=group(hero,-.48,.855,.48);
 part(blaster,0,0,0,.19,.18,.48,0x6930bf);part(blaster,0,0,.2,.15,.14,.22,teal,true);
 part(blaster,0,0,.35,.1,.1,.18,pink,true);bake(blaster);
 const tip=mesh(blaster,new T.IcosahedronGeometry(.125),flat(0xfff2bc),0,0,.46);
 const pickups=[];
 for(const [x,z] of [[32,-31],[-32,32],[-30,-31],[31,32]]){
  const root=group(scene,x,0,z),g=group(root,0,.94,0);
  part(g,0,0,0,1.12,.89,.59,0x007672);
  for(const side of [-1,1]){
   part(g,0,0,side*.31,.59,.17,.05,cream,true);part(g,0,0,side*.31,.17,.58,.05,cream,true);
  }
  bake(g);pool(root,3.3,3.3,teal,.65);pickups.push({root,g,t:0});
 }
 const drones=[],shots=[];
 for(let i=0;i<7;i++){
  const root=group(scene),g=group(root);pool(root,2.2,2.2);
  const b=(...args)=>part(g,...args);
  const legs=[];
  if(i%2===0){
   b(0,-.34,0,.69,.75,.54,0x302745);b(0,-.48,.28,.52,.08,.05,pink,true);
   b(0,-.66,0,.75,.1,.55,0xcc7825);b(0,.22,0,.87,.65,.61,dark);
   b(0,.39,0,1.05,.15,.79,0xb91457);
   b(0,.1,.36,.67,.1,.08,pink,true);
   for(const s of [-1,1]){
    b(s*.27,.58,0,.11,.43,.09,0xbb2468,false,'Z',-s*.44);
    b(s*.37,.81,0,.17,.17,.17,cream,true);
    b(s*.49,-.21,.04,.23,.43,.38,0xa12c5a);
    b(s*.49,-.41,.28,.245,.25,.62,0x2b2038);
    b(s*.49,-.41,.61,.15,.14,.05,pink,true);
    const leg=group(g,s*.19,-.69,0);
    part(leg,0,-.26,0,.27,.56,.26,dark);part(leg,0,-.58,.06,.315,.18,.42,0xb72152);bake(leg);legs.push(leg);
   }
  }else{
  b(0,0,0,1.02,.68,.76,0x441339);b(0,.26,0,1.14,.21,.8,0xe74973);
  b(0,.01,.39,.94,.36,.09,0x14142c);b(0,.035,.45,.7,.105,.04,0xff384c,true);
  b(0,-.39,0,.43,.12,.46,gold,true);
  for(const s of [-1,1]){
   b(.73*s,0,0,.46,.24,.54,dark);b(.8*s,.15,0,.47,.05,.53,pink,true);
   b(s*.25,.56,0,.105,.55,.12,0xd5336c,false,'Z',-s*.34);
   b(s*.35,.815,0,.16,.16,.16,cream,true);
  }
  } bake(g);drones.push({root,g,pos:root.position,id:i,legs});
 }
 for(let i=0;i<16;i++){
  const orb=mesh(scene,new T.IcosahedronGeometry(.18,1),flat(0xff324b),0,0,0);
  const glow=new T.Sprite(new T.SpriteMaterial({map:shade,color:0xff365c,blending:T.AdditiveBlending,depthWrite:false}));
  glow.scale.setScalar(1.45);orb.add(glow);orb.visible=false;shots.push({orb,v:new V()});
 }
 const beam=mesh(scene,new T.CylinderGeometry(.026,.048,1,6),flat(0x53fffe),0,0,0);
 const burst=group(scene);
 for(let i=0;i<11;i++){let a=tau*i/11;mesh(burst,new T.IcosahedronGeometry(.09),flat(i%2?gold:teal),Math.cos(a),rand()*1.5-.3,Math.sin(a))}
 const ui=document.createElement('div');ui.className='midnight';
 ui.innerHTML=`<style>
 .signal-hud:has(.midnight){background:none}
 .signal-hud:has(.midnight)>:not(.midnight){display:none!important}
 .midnight{position:absolute;inset:0;touch-action:none;user-select:none;color:white;font:800 12px system-ui;--x:max(15px,env(safe-area-inset-right));--y:max(15px,env(safe-area-inset-bottom));background:radial-gradient(ellipse,transparent 49%,#07052350)}
 .signal-hud .midnight button{font:800 12px system-ui;padding:8px 12px;background:#130f29df;border:1px solid #fffa;color:white;min-height:43px;border-radius:12px;touch-action:none}
 .midnight button:active{scale:.93}
 .midnight .topline{position:absolute;z-index:3;left:max(12px,env(safe-area-inset-left));top:max(10px,env(safe-area-inset-top));display:flex;gap:6px}
 .midnight .race{position:absolute;top:max(63px,calc(52px + env(safe-area-inset-top)));left:max(14px,env(safe-area-inset-left));text-shadow:0 2px 4px #08091f}
 .midnight .race b{display:block;font:italic 1000 19px system-ui;letter-spacing:-.6px}
 .midnight .life{height:7px;background:#19132a;border:1px solid #18162e;width:145px;margin:6px 0;border-radius:3px;overflow:hidden}
 .midnight .life i{display:block;height:100%;background:#4ffbd2}
 .midnight canvas{position:absolute;right:var(--x);top:max(10px,env(safe-area-inset-top));width:clamp(83px,15vmin,130px);height:auto;border:2px solid #fff9;border-radius:15px}
 .midnight .cross{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:18px;height:18px;border:2px solid white;border-radius:50%;box-shadow:0 0 4px #111}
 .midnight .stick{position:absolute;bottom:var(--y);left:max(16px,env(safe-area-inset-left));width:118px;height:118px;border-radius:50%;border:2px solid #fffa;background:#14163278;touch-action:none}
 .midnight .stick i{position:absolute;inset:31%;background:#ffffffbd;border-radius:50%;pointer-events:none}
 .midnight .blast{position:absolute;right:var(--x);bottom:var(--y);width:82px;height:82px;border-radius:50%!important;background:#e1235eda!important;border:3px solid #ffb6b8!important;font-size:15px!important}
 .midnight .ride{position:absolute;right:var(--x);bottom:calc(94px + var(--y));color:#0b1830!important;background:#58f2de!important}
 .midnight .note{position:absolute;top:30%;left:50%;transform:translateX(-50%);text-align:center;width:max-content;max-width:85%;font:italic 900 clamp(16px,4vmin,26px) system-ui;text-shadow:0 2px 8px black;pointer-events:none}
 .midnight .result{position:absolute;inset:0;background:#080620ba;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;font:italic 900 30px system-ui}
 .midnight .keys{position:absolute;bottom:14px;left:50%;transform:translateX(-50%);font-size:12px;background:#13102bd9;border-radius:8px;padding:8px 14px;white-space:nowrap}
 @media(pointer:fine){.midnight .stick{display:none}}
 @media(pointer:coarse),(max-width:720px){.midnight .keys{display:none}}
 @media(max-height:440px){.midnight .stick{width:100px;height:100px}.midnight .blast{width:65px;height:65px}.midnight .ride{bottom:calc(72px + var(--y))}.midnight .note{top:37%}}
 </style>
 <div class="topline"><button class="out">‹ Arcade</button><button class="shift">Night Shift</button></div>
 <div class="race"><b>MIDNIGHT RUN</b><div class="life"><i></i></div><span></span></div>
 <canvas width="200" height="200"></canvas><div class="cross"></div>
 <div class="stick"><i></i></div><button class="ride">Drive</button><button class="blast">Fire</button>
 <div class="keys">WASD · Move / drive　 Drag · Look　 E · Car　 Space · Fire / brake</div>
 <div class="note"></div><div class="result" hidden><strong></strong><button class="again">Replay</button><button class="free">Free ride</button></div>`;
 hud.append(ui);
 const $=s=>ui.querySelector(s),radar=$('canvas').getContext('2d'),stick=$('.stick'),stickKnob=$('.stick i'),cross=$('.cross'),ride=$('.ride'),fire=$('.blast');
 let car=null,yaw=0,pitch=-.11,drag=null,finger=null,trigger=null,axisX=0,axisY=0,clock=0,step=0,cool=0,health=100,count=0,wave=0,gap=0,notice=0,hit=0,flare=0,end=false,free=false,grace=0,idle=0;
 const keys=new Set(),focus=new V(),dest=new V(),target=new V(),axis=new V(0,1,0),mid=new V(),forward=new V();
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
 function blocked(x,z,r){
  return Math.max(Math.abs(x),Math.abs(z))>38.4-r||blocks.some(b=>Math.abs(x-b.x)<b.r+r&&Math.abs(z-b.z)<b.r+r);
 }
 function occupied(x,z,r,skip=null){
  return blocked(x,z,r)||cars.some(c=>{
   if(c===skip)return false;
   const a=c.g.rotation.y,dx=x-c.pos.x,dz=z-c.pos.z;
   return Math.abs(dx*Math.cos(a)-dz*Math.sin(a))<1.14+r&&Math.abs(dz*Math.cos(a)+dx*Math.sin(a))<2.04+r;
  });
 }
 function clear(a,b,r=.08){
  const n=Math.ceil(distance(a,b)/.38);
  for(let i=1;i<n;i++)if(blocked(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n,r))return false;
  return true;
 }
 const say=(msg,d=1.65)=>{$('.note').textContent=msg;notice=d};
 function waveStart(){
  wave++;grace=2.6;
  const slots=[[0,7],[-3,-12],[2,-28],[-32,0],[32,0],[20,32],[-23,-32]];
  drones.forEach((e,i)=>{
   e.hp=i<1+wave*2?3:0;e.root.visible=!!e.hp;
   const [x,z]=slots[i];e.pos.set(x,0,z);if(distance(e.pos,car?.pos||pos)<7)e.pos.z+=z>0?-13:13;
   e.g.rotation.z=0;e.timer=1+i*.6;e.flash=0;
  });
  say('WAVE 0'+wave+'   /   03',1.4);
 }
 function stop(){keys.clear();finger=drag=trigger=null;axisX=axisY=0;stickKnob.style.transform='none'}
 function reset(){
  stop();for(const item of pickups)item.t=0;car=null;hero.visible=true;pos.set(0,0,23);yaw=0;pitch=-.11;wave=count=gap=hit=cool=flare=0;health=100;end=free=false;
  cars.forEach((c,i)=>{const [x,z,a]=parking[i];c.pos.set(x,0,z);c.g.rotation.y=a;c.speed=0;c.body.rotation.z=0});
  shots.forEach(s=>s.orb.visible=false);$('.result').hidden=true;waveStart();say('Clear the streets  /  3 waves',2.1);
 }
 function finish(won){
  end=true;stop();$('.result').hidden=false;$('.result strong').textContent=won?'DISTRICT CLEAR':'HONK DOWN';
  $('.free').hidden=!won;tone(won?240:123,won?820:36,.7)
 }
 function nearest(){return cars.find(c=>distance(pos,c.pos)<3.55)}
 function interact(){
  if(end)return;
  if(!car){
   car=nearest();if(!car)return;
   hero.visible=false;yaw=car.g.rotation.y;pitch=-.215;idle=0;tone(70,220,.33);
  }else{
   const a=car.g.rotation.y;
   for(const [u,v] of [[-1.92,0],[1.92,0],[0,2.95],[0,-2.95]]){
    const x=car.pos.x+u*Math.cos(a)+v*Math.sin(a),z=car.pos.z-u*Math.sin(a)+v*Math.cos(a);
    if(occupied(x,z,.4))continue;
    pos.set(x,0,z);hero.visible=true;car.speed=0;car.body.rotation.z=0;car=null;pitch=-.11;tone(115,62,.12);break;
   }
   if(car)say('No room to exit');
  }
  trigger=null;keys.delete('Space');
 }
 function cameraPose(){
  const p=car?.pos||pos,cs=Math.cos(yaw),sn=Math.sin(yaw),portrait=clamp((1-camera.aspect)*2,0,1),d=car?6.6+portrait*1.65:3.72+portrait*1.1,offset=car?0:.63-portrait*.18;
  focus.set(p.x,car?1.86:1.55,p.z);
  dest.set(p.x+sn*d*Math.cos(pitch)+cs*offset,Math.max(.46,focus.y-Math.sin(pitch)*d+(car ? .85 : .57)),p.z+cs*d*Math.cos(pitch)-sn*offset);
  camera.position.copy(focus);
  for(let j=1;j<=36;j++){
   mid.lerpVectors(focus,dest,j/36);if(blocked(mid.x,mid.z,.18))break;
   camera.position.copy(mid);
  }
  if(!car)hero.visible=distance(camera.position,pos)>.88;
  if(car&&distance(camera.position,car.pos)<3.9){
   camera.position.y=Math.max(2.45,camera.position.y);
  }
  camera.rotation.set(pitch,yaw,0,'YXZ');camera.updateMatrixWorld();sky.position.copy(camera.position);
 }
 function move(dt){
  const key=(k,a)=>Number(keys.has('Key'+k)||keys.has('Arrow'+a));
  let x=axisX+key('D','Right')-key('A','Left'),y=axisY+key('W','Up')-key('S','Down');
  const length=Math.max(1,Math.hypot(x,y));x/=length;y/=length;
  if(car){
   let c=car;
   const brake=trigger!==null||keys.has('Space');
   const top=c===cars[0]?19:c===cars[1]?16:23;
   c.speed=T.MathUtils.damp(c.speed,brake?0:y*(y<0?8:top),brake?9:y?1.85:2.3,dt);
   const steer=-x*clamp(c.speed/2,-1,1);
   c.g.rotation.y+=steer*dt*2.1;c.body.rotation.z=T.MathUtils.damp(c.body.rotation.z,steer*.065,8,dt);
   const a=c.g.rotation.y;
   if(idle>.55&&Math.abs(c.speed)>.4)yaw+=Math.atan2(Math.sin(a-yaw),Math.cos(a-yaw))*(1-Math.exp(-5.4*dt));
   const nx=c.pos.x-Math.sin(a)*dt*c.speed,nz=c.pos.z-Math.cos(a)*dt*c.speed;
   if(occupied(nx,nz,2.39,c)){
    if(Math.abs(c.speed)>3)tone(77,33,.22);c.speed*=-.25;
   }else {c.pos.set(nx,0,nz);for(const w of c.wheels)w.rotation.x-=dt*c.speed/.39}
  }else{
   const speed=dt*(keys.has('ShiftLeft')?7.6:5.45),dx=(x*Math.cos(yaw)-y*Math.sin(yaw))*speed,dz=(-y*Math.cos(yaw)-x*Math.sin(yaw))*speed;
   const px=pos.x,pz=pos.z;
   if(!occupied(px+dx,pz,.4))pos.x+=dx;
   if(!occupied(pos.x,pz+dz,.4))pos.z+=dz;
   const travel=Math.hypot(pos.x-px,pos.z-pz);step+=travel*.38;
   hero.rotation.y=yaw+pi;
   if(travel>.001)actor.walk(step);else actor.reset();
   actor.arm(-1,new V(-.251,.46,.255));actor.arm(1,new V(.14,.45,.198));
   actor.group.position.y=travel>.001?.027*Math.abs(Math.sin(step*7)):.009*Math.sin(clock*3);
   blaster.rotation.x=-pitch-.1;blaster.position.z=.48-Math.max(0,cool-.09)*.65;
  }
 }
 function kill(e){
  e.hp=0;e.root.visible=false;count++;flare=.34;burst.position.copy(e.pos);burst.position.y=1.35;tone(170,35,.24);
  if(!drones.some(o=>o.hp>0)){
   if(wave===3)finish(true);
   else{gap=3;health=Math.min(100,health+28);say('Sector clear  /  +28 HP');shots.forEach(s=>s.orb.visible=false)}
  }
 }
 function combat(dt){
  const p=car?.pos||pos;
  for(const item of pickups){
   item.g.rotation.y=clock*1.8;item.g.position.y=.88+.1*Math.sin(clock*3);
   item.root.visible=(item.t-=dt)<=0;
   if(item.root.visible&&health<100&&distance(item.root.position,p)<(car?2.5:1.37)){
    item.t=24;item.root.visible=false;health=Math.min(100,health+36);tone(405,995,.28);say('Health restored',1);
   }
  }
  cool-=dt;hit-=dt;flare-=dt;grace-=dt;
  burst.visible=flare>0;burst.scale.setScalar(Math.max(.01,(.34-flare)*4));burst.rotation.y=clock*3;
  if(gap>0&&(gap-=dt)<=0)waveStart();
  camera.getWorldDirection(forward);
  let aim=null,score=Infinity;
  for(const e of drones){
   if(!e.hp)continue;
   const d=distance(e.pos,p),visible=clear(e.pos,p);
   let goal=p;
   if(!visible){
    // Choose an open junction, preferring a direct line to the player.
    let cost=Infinity;
    for(const x of [-32,0,32])for(const z of [-32,0,32]){
     const node={x,z},dist=distance(e.pos,node);
     if(dist<1||!clear(e.pos,node,.6))continue;
     const value=dist+distance(node,p)+(clear(node,p)?0:40);
     if(value<cost){goal=node;cost=value}
    }
   }
   const a=Math.atan2(goal.x-e.pos.x,goal.z-e.pos.z),pace=grace>0?0:dt*(visible&&d<7?0:2+wave*.6);
   const side=visible&&d<13?Math.cos(clock*1.15+e.id)*dt*1.15:0;
   const nx=e.pos.x+Math.sin(a)*pace+Math.cos(a)*side,nz=e.pos.z+Math.cos(a)*pace-Math.sin(a)*side;
   if(!occupied(nx,e.pos.z,.6,car))e.pos.x=nx;
   if(!occupied(e.pos.x,nz,.6,car))e.pos.z=nz;
   const stride=pace>0?Math.sin(clock*10+e.id):0;
   if(e.legs.length){e.legs[0].rotation.x=.49*stride;e.legs[1].rotation.x=-.49*stride}
   e.g.position.y=e.legs.length?1.36+.04*Math.abs(stride):1.38+.17*Math.sin(clock*3+e.id);e.g.rotation.y=a;
   e.flash-=dt;e.g.rotation.z=e.flash>0?.19:Math.cos(clock*2+e.id)*(e.legs.length?.018:.08);
   if(car&&d<2.3&&Math.abs(car.speed)>4){kill(e);continue}
   mid.copy(e.pos);mid.y=e.g.position.y;
   const delta=target.copy(mid).sub(camera.position),depth=delta.dot(forward);
   if(visible&&depth>0&&d<40){
    const off=delta.addScaledVector(forward,-depth).length();
    if(off<.94+depth*.115&&off/depth<score){score=off/depth;aim=e}
   }
   if(grace<=0&&visible&&d<23&&(e.timer-=dt)<0){
    const s=shots.find(s=>!s.orb.visible);e.timer=3.55-wave*.41+rand();
    if(s){s.orb.position.copy(mid);s.orb.visible=true;s.v.copy(p).setY(1).sub(mid).normalize().multiplyScalar(7+wave);tone(365,104,.18)}
   }
  }
  cross.hidden=!!car;cross.style.borderColor=aim?'#4dffe7':'white';
  if(!car&&!end&&(trigger!==null||keys.has('Space'))&&cool<=0){
   cool=.18;tone(890,88,.125);const b=tip.getWorldPosition(new V());
   if(aim){
    target.copy(aim.pos);target.y=aim.g.position.y;aim.flash=.11;
    if(--aim.hp===0)kill(aim);
   }else{
    target.copy(camera.position);
    for(let i=0;i<100&&!blocked(target.x,target.z,0)&&target.y>0;i++)target.addScaledVector(forward,.45);
   }
   beam.position.lerpVectors(b,target,.5);beam.scale.y=b.distanceTo(target);
   beam.quaternion.setFromUnitVectors(axis,target.sub(b).normalize());
  }
  beam.visible=tip.visible=cool>.099&&!car;
  for(const s of shots){
   if(!s.orb.visible)continue;
   const b=s.orb.position;b.addScaledVector(s.v,dt);
   if(occupied(b.x,b.z,.12,car)||b.y<.03)s.orb.visible=false;
   else if(distance(b,p)<(car?1.58:.68)&&b.y<2.25){
    s.orb.visible=false;
    if(hit<=0&&!end){health=Math.max(0,health-(car?5:11));hit=.38;tone(119,46,.25);if(!health)finish(false)}
   }
  }
 }
 function sync(){
  const p=car?.pos||pos;
  ride.hidden=!car&&!nearest();ride.textContent=car?'Exit car':'Drive';fire.textContent=car?'Brake':'Fire';
  $('.life i').style.width=health+'%';$('.life i').style.background=health>30?'#4ffbd2':'#ff3653';
  $('.race span').textContent=(free?'FREE RIDE':'WAVE '+wave+'/3   ·   '+count+'/15')+(car?'   ·   '+Math.round(Math.abs(car.speed)*3.6)+' km/h':'');
  ui.style.boxShadow=hit>0?'inset 0 0 55px #ff164e99':'none';
  $('.note').hidden=notice<=0||end;
  const c=radar;c.fillStyle='#0b0a24de';c.clearRect(0,0,200,200);c.fillRect(0,0,200,200);
  c.save();c.translate(100,100);c.scale(2.5,2.5);
  blocks.forEach((b,i)=>{c.fillStyle='#'+palette[i].toString(16)+'60';c.fillRect(b.x-10,b.z-10,20,20)});
  for(const e of drones)if(e.hp){c.fillStyle='#ff4269';c.beginPath();c.arc(e.pos.x,e.pos.z,1.75,0,tau);c.fill()}
  for(const o of pickups)if(o.root.visible){const p=o.root.position;c.fillStyle='#8bff65';c.fillRect(p.x-2,p.z-.6,4,1.2);c.fillRect(p.x-.6,p.z-2,1.2,4)}
  for(const o of cars)if(o!==car){c.fillStyle='#51ffeb';c.fillRect(o.pos.x-1.65,o.pos.z-1.65,3.3,3.3)}
  c.translate(p.x,p.z);c.rotate(-yaw);c.fillStyle='#fff';c.beginPath();c.moveTo(0,-4.2);c.lineTo(3,3);c.lineTo(0,1.5);c.lineTo(-3,3);c.fill();c.restore();
 }
 const events=new AbortController();
 const listen=(o,k,f)=>o.addEventListener(k,f,{signal:events.signal});
 function key(e){
  if(e.altKey||e.metaKey||e.ctrlKey)return;
  if(e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation();leave();return}
  if(e.code==='KeyE'&&!e.repeat)interact();
  if(e.code==='Enter'&&end)reset();
  keys.add(e.code);e.stopImmediatePropagation();e.preventDefault();
 }
 listen(document,'visibilitychange',()=>{if(document.hidden&&volume)volume.gain.value=0});
 listen(window,'keyup',e=>keys.delete(e.code));listen(window,'blur',stop);
 function look(e){
  if(!drag||drag.id!==e.pointerId)return;
  const scale=3.2/Math.max(350,Math.min(ui.clientWidth,ui.clientHeight));
  yaw-=(e.clientX-drag.x)*scale;pitch=clamp(pitch-(e.clientY-drag.y)*scale*.72,-.72,.36);
  drag.x=e.clientX;drag.y=e.clientY;idle=0;
 }
 ui.onpointerdown=e=>{
  if(e.target.closest('button,.stick')||end||drag)return;
  ui.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY};
 };
 ui.onpointermove=look;
 stick.onpointerdown=e=>{if(finger!==null)return;finger=e.pointerId;stick.setPointerCapture(finger);stick.onpointermove(e)};
 stick.onpointermove=e=>{
  if(e.pointerId!==finger)return;
  const r=stick.getBoundingClientRect(),dx=e.clientX-r.x-r.width/2,dy=e.clientY-r.y-r.height/2;
  const m=Math.max(r.width*.32,Math.hypot(dx,dy));axisX=dx/m;axisY=-dy/m;
  stickKnob.style.transform='translate('+axisX*35+'px,'+-axisY*35+'px)';
 };
 fire.onpointerdown=e=>{
  if(end||trigger!==null)return;trigger=e.pointerId;fire.setPointerCapture(trigger);
  if(!drag)drag={id:trigger,x:e.clientX,y:e.clientY};
 };
 ui.onpointerup=ui.onpointercancel=ui.onlostpointercapture=e=>{
  if(e.pointerId===finger){finger=null;axisX=axisY=0;stickKnob.style.transform='none'}
  if(e.pointerId===trigger)trigger=null;
  if(e.pointerId===drag?.id)drag=null;
 };
 ride.onpointerdown=e=>{if(e.button===0){e.preventDefault();interact()}};ride.onkeydown=e=>{if(e.key==='Enter')interact()};$('.out').onclick=leave;$('.shift').onclick=classic;
 $('.again').onclick=reset;$('.free').onclick=()=>{free=true;end=false;$('.result').hidden=true;health=100;shots.forEach(s=>s.orb.visible=false)};
 reset();
 return {key,
  draw(dt){
   if(camera.aspect!==viewer.camera.aspect){camera.aspect=viewer.camera.aspect;camera.updateProjectionMatrix()}
   clock+=dt;idle+=dt;notice-=dt;
   if(!end){move(dt);cameraPose();combat(dt)}
   if(engine){
    volume.gain.setTargetAtTime(car&&!end&&!document.hidden ? .045 : 0,audio.currentTime,.08);
    engine.frequency.setTargetAtTime(39+Math.abs(car?.speed||0)*4.6,audio.currentTime,.07);
   }
   sync();viewer.renderer.render(scene,camera);
  },
  dispose(){
   engine?.stop();volume?.disconnect();events.abort();ui.remove();stop();actor.dispose();actor.group.removeFromParent();actor.mesh.material.dispose();
   const resources=new Set();
   scene.traverse(o=>{if(o.geometry&&!o.isSprite)resources.add(o.geometry);if(o.material){resources.add(o.material);if(o.material.map)resources.add(o.material.map)}});
   resources.forEach(o=>o.dispose());scene.clear();
  }
 };
}
