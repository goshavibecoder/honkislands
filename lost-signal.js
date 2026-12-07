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
 let room,night,saved,audio,phase='',age,drag,message,until,interference;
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
  room??=makeNightSet(viewer.originalHonk);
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
    briefing();score.textContent='00:00 – 06:00';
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
