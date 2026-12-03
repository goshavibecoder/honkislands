import * as THREE from 'three';
import {makeCabinet,makeSignalRoom,sockets,canWalk} from './lost-signal-scene.js?v=190';

const ease=t=>THREE.MathUtils.smoothstep(t,0,1);
const bestKey='honk-lost-signal-best';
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
 hud.className='signal-hud';hud.hidden=true;
 hud.innerHTML=`<div class="signal-shade"></div>
 <header><button type="button">‹ Arcade</button><output></output></header>
 <div class="signal-guide"><b>↑</b><span></span></div>
 <div class="signal-notice" role="status"></div>`;
 host.append(hud);
 const get=s=>hud.querySelector(s),shade=get('.signal-shade'),score=get('output');
 const guide=get('.signal-guide'),arrow=get('b'),hint=get('span'),notice=get('.signal-notice');
 const camera=viewer.camera,player=camera.position,carol=document.getElementById('holiday-carol');
 const ray=new THREE.Raycaster(),center=screen.getWorldPosition(new THREE.Vector3());
 const front=cabinet.getWorldDirection(new THREE.Vector3());
 const approach=center.clone().addScaledVector(front,.95);
 const facing=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),cabinet.rotation.y);
 const power=new Set();
 let room,saved,audio,phase='',time=0,age=0,penalty=0,alertAt=0,unlock=0,until=0,best=Infinity;
 try{best=Number(localStorage.getItem(bestKey))||Infinity}catch{}
 function tone(a,b,duration,delay=0){
  if(!audio)return;
  const osc=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime+delay;
  osc.type='triangle';osc.frequency.setValueAtTime(a,t);
  osc.frequency.exponentialRampToValueAtTime(b,t+duration);
  gain.gain.setValueAtTime(.0001,t);gain.gain.linearRampToValueAtTime(.095,t+.016);
  gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
  osc.connect(gain);gain.connect(audio.destination);
  osc.onended=()=>{osc.disconnect();gain.disconnect()};osc.start(t);osc.stop(t+duration);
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
 function setPhase(value){
  phase=value;age=0;hud.classList.remove('signal-danger');
  host.classList.toggle('signal-active',!!value);
  host.classList.toggle('signal-playing',value==='play');
  hud.hidden=!value;guide.hidden=value!=='play';
  viewer.clearWalkInput();
 }
 function begin(){
  if(phase||!viewer.active||viewer.mode!=='walk'||viewer.desktopControls?.menuOpen)return;
  room??=makeSignalRoom();
  saved={position:player.clone(),rotation:camera.quaternion.clone(),fov:camera.fov,
   yaw:viewer.yaw,pitch:viewer.pitch,muted:carol.muted};
  carol.muted=true;
  try{
   const Audio=window.AudioContext||window.webkitAudioContext;
   if(Audio){audio=new Audio();void audio.resume().catch(()=>{})}
  }catch{}
  tone(53,1260,1.7);tone(309,47,.42,1.48);
  power.clear();time=penalty=unlock=alertAt=0;notice.textContent='';
  shade.style.opacity='0';score.textContent='LOST SIGNAL';
  setPhase('pull');
 }
 function cancel(){
  if(!phase)return;
  setPhase('');
  player.copy(saved.position);camera.quaternion.copy(saved.rotation);
  camera.fov=saved.fov;camera.updateProjectionMatrix();
  viewer.motion.reset(saved.yaw,saved.pitch);
  carol.muted=saved.muted;
  portal.uniforms.time.value=-1;cracks.visible=true;
  if(audio){void audio.close().catch(()=>{});audio=null}
  saved=null;
 }
 get('button').onclick=cancel;
 function respawn(){
  player.set(0,1.48,6.95);camera.rotation.set(0,0,0,'YXZ');
  viewer.clearWalkInput();viewer.motion.reset(0,0);
 }
 function message(text,seconds){
  notice.textContent=text;until=time+seconds;
 }
 function play(dt){
  time+=dt;
  if(time>=until&&notice.textContent)notice.textContent='';
  const key=(a,b)=>Number(viewer.keys.has(a)||viewer.keys.has(b));
  const x=viewer.stick.x+key('KeyD','ArrowRight')-key('KeyA','ArrowLeft');
  const z=-viewer.stick.y+key('KeyW','ArrowUp')-key('KeyS','ArrowDown');
  const walk=viewer.motion.update(dt,x,z,3.42);
  if(canWalk(player.x+walk.dx,player.z))player.x+=walk.dx;
  if(canWalk(player.x,player.z+walk.dz))player.z+=walk.dz;
  player.y=1.48+.021*Math.sin(time*12)*Math.min(1,Math.hypot(walk.vx,walk.vz)/3);
  camera.rotation.set(walk.pitch,walk.yaw,0,'YXZ');
  const distance=([x,z])=>Math.hypot(player.x-x,player.z-z);
  sockets.forEach((p,i)=>{
   if(power.has(i)||distance(p)>.89)return;
   power.add(i);tone(392,392,.13);tone(784,784,.26,.12);
   if(power.size===3){unlock=time;message('Power restored · Return to EXIT',2);tone(984,984,.47,.24)}
  });
  room.update(player,time,power,unlock?ease((time-unlock)/.85):0);
  const danger=Math.min(...room.ghosts.map(({enemy})=>distance([enemy.position.x,enemy.position.z])));
  hud.classList.toggle('signal-danger',danger<2.65);
  if(danger<2.65&&time>=alertAt){
   tone(112,68,.18);alertAt=time+.21+danger*.12;
  }
  if(danger<.77){
   penalty+=5;respawn();age=0;tone(267,54,.42);
   message('Caught · +5s · Power saved',1.8);
  }
  shade.style.opacity=String(1-ease(age/.48));
  const exit=[0,8.54];
  const next=sockets.filter((_,i)=>!power.has(i)).sort((a,b)=>distance(a)-distance(b))[0]||exit;
  const heading=Math.atan2(next[0]-player.x,player.z-next[1])+camera.rotation.y;
  arrow.style.transform='rotate('+heading+'rad)';
  hint.textContent=(unlock?'EXIT':'Power cell')+' · '+Math.ceil(distance(next))+' m';
  score.textContent='◆ '+power.size+'/3    '+(time+penalty).toFixed(1)+' s';
  if(unlock&&distance(exit)<1){
   const result=time+penalty;
   best=Math.min(result,best);
   try{localStorage.setItem(bestKey,String(best))}catch{}
   setPhase('won');tone(392,784,.32);tone(1047,1047,.48,.3);
   message('SIGNAL RESTORED · Best '+best.toFixed(1)+' s',3);
  }
 }
 function render(dt){
  if(!phase)return false;
  viewer.desktopControls?.update(dt);
  if(viewer.desktopControls?.menuOpen)return true;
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
    setPhase('play');camera.fov=saved.fov;camera.updateProjectionMatrix();respawn();
    message('Collect 3 power cells · Avoid the red ghosts',3.4);
   }
  }else{
   if(phase==='play')play(dt);
   else{
    shade.style.opacity=String(ease((age-1.65)/.57));
    if(age>=2.26){cancel();viewer.renderer.render(viewer.scene,camera);return true}
   }
   viewer.renderer.render(room.scene,camera);
  }
  return true;
 }
 return {bounds,pick,begin,cancel,render,get active(){return !!phase},
  get cinematic(){return !!phase&&phase!=='play'},
  dispose(){cancel();hud.remove();disposeMeshes(cabinet);if(room)disposeMeshes(room.scene)}
 };
}
