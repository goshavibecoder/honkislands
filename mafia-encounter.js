import * as THREE from 'three';
import {MafiaCombat,MAFIA_COVER,MAFIA_RULES,rayBox,coverBox} from './mafia-combat.js?v=187';
import {groypContact,roomBoundary} from './mafia-impacts.js?v=187';
import {createMafiaRoom} from './mafia-room.js?v=194';
import {createMafiaAudio} from './mafia-audio.js?v=187';
import {MAFIA_ENEMY_RULES} from './mafia-ai.js?v=187';
import {capturePoseAt,MAFIA_CAPTURE} from './mafia-capture.js?v=187';
import {mountKnockoutRecovery} from './knockout-recovery.js?v=105';

const clamp=t=>Math.max(0,Math.min(1,t)),smooth=t=>{t=clamp(t);return t*t*(3-2*t)};
const entranceSounds=[
 [0,'knock'],[MAFIA_CAPTURE.door,'door'],
 ...[2.38,2.87,3.28,3.68,4.07,4.48,4.97,5.85,7.39,7.80].map(t=>[t,'step']),
 [MAFIA_CAPTURE.release,'dart'],[MAFIA_CAPTURE.impact,'sleep'],[MAFIA_CAPTURE.grab,'grab']
];
export function mountMafiaEncounter(viewer,{loadActor=()=>viewer.loadGroypActor(),makeRoom=createMafiaRoom,makeAudio=createMafiaAudio}={}){
 const host=document.getElementById('world'),ui=document.createElement('section');ui.className='mafia-ui';ui.hidden=true;ui.setAttribute('aria-label','Groyp mafia encounter');
 ui.innerHTML='<aside class="mafia-hud"><div class="mafia-kicker">SOMEWHERE BELOW THE CASTLE</div><h2>GROYP’S DEN</h2><div class="mafia-bars"><label>You <span class="mafia-player-bar"><i></i></span></label><label>GROYP <span class="mafia-enemy-bar"><i></i></span></label></div><p class="mafia-objective" role="status">Defeat Groyp. Move between cover.</p></aside><div class="mafia-crosshair" aria-hidden="true"><i></i><i></i><i></i><i></i></div><div class="mafia-damage" aria-hidden="true"></div><div class="mafia-caption" role="status"></div><div class="mafia-ammo"><strong>30</strong><span>/ ∞</span><small>AMMO</small></div><button class="mafia-fire" type="button" aria-label="Fire AK-47">FIRE</button><button class="mafia-reload" type="button">RELOAD <kbd>R</kbd></button><button class="mafia-crouch" type="button" aria-pressed="false">COVER <kbd>C</kbd></button><div class="mafia-result" hidden><p>GROYP’S DEN</p><h2>You were outplayed.</h2><span>Watch his aim warning. Move or crouch behind a tall crate.</span><button class="mafia-retry" type="button">Try again</button></div><div class="mafia-haze" aria-hidden="true"></div><div class="mafia-fade" aria-hidden="true"></div>';
 host.append(ui);
 const $=selector=>ui.querySelector(selector),fire=$('.mafia-fire'),reload=$('.mafia-reload'),crouch=$('.mafia-crouch'),retry=$('.mafia-retry'),fade=$('.mafia-fade'),haze=$('.mafia-haze'),caption=$('.mafia-caption'),objective=$('.mafia-objective'),result=$('.mafia-result'),playerBar=$('.mafia-player-bar i'),enemyBar=$('.mafia-enemy-bar i'),ammo=$('.mafia-ammo strong'),damage=$('.mafia-damage');
 const model=new MafiaCombat(),ray=new THREE.Raycaster(),screen=new THREE.Vector2(),direction=new THREE.Vector3(),impact=new THREE.Vector3(),muzzle=new THREE.Vector3(),from=new THREE.Vector3();
 let room=null,saved=null,loading=false,disposed=false,epoch=0,held=false,firePointer=null,crouched=false,recoil=0,hurt=0,traceTime=0,enemyFlashTime=0,enemyKick=0,phase='',returning=false,caught=null;
 const audio=makeAudio(),recovery=mountKnockoutRecovery(viewer),fireInputs=new Set();
 // The wardrobe transfer is a timer callback. Unlock the den's audio on the
 // earlier real touch so iOS can also play Groyp's shots before the player fires.
 const unlockAudio=()=>{if(!disposed&&viewer.active){audio.unlock();void audio.prepare()}};
 host.addEventListener('pointerdown',unlockAudio,true);
 function sound(kind){
  if(kind==='shot'||kind==='reload')audio.play(kind,{duration:MAFIA_RULES.reload});
  else if(kind==='enemy-shot'||kind==='enemy-reload'){
   const dx=model.enemy.x-model.player.x,dz=model.enemy.z-model.player.z,side=dx*Math.cos(viewer.yaw)-dz*Math.sin(viewer.yaw);
   audio.play(kind,{pan:side/Math.max(1,Math.hypot(dx,dz)),distance:Math.hypot(dx,dz),duration:MAFIA_ENEMY_RULES.reload});
  }else audio.tone(kind);
 }
 function restorePose(){
  if(!saved||returning)return;returning=true;const old=saved;viewer.renderer.domElement.style.filter=old.filter;viewer.camera.removeFromParent();if(old.parent)old.parent.add(viewer.camera);viewer.camera.position.copy(old.position);viewer.camera.quaternion.copy(old.quaternion);viewer.camera.near=old.near;viewer.camera.far=old.far;viewer.camera.updateProjectionMatrix();viewer.foot=old.foot;viewer.yaw=old.yaw;viewer.pitch=old.pitch;viewer.motion.reset(old.yaw,old.pitch);viewer.physics?.reset();viewer.controls.enabled=old.controls;viewer.renderer.toneMappingExposure=old.exposure;room.gun.visible=false;viewer.clearWalkInput();
 }
 function cancel(){caught=null;if(room){room.entrance.pose(null);room.enemy.visible=true;room.impacts.clear();room.blood.clear()}recovery.cancel();audio.stop();epoch++;loading=false;release();restorePose();saved=null;returning=false;ui.hidden=true;fade.style.opacity=haze.style.opacity='0';host.classList.remove('mafia-encounter','mafia-cinematic');viewer.clearWalkInput()}
 function restart(){
  if(!saved||!room)return;recovery.cancel();audio.stop();model.reset();room.impacts.clear();room.blood.clear();phase='';caught=null;release();crouched=false;recoil=hurt=traceTime=enemyFlashTime=enemyKick=0;returning=false;room.scene.add(viewer.camera);room.gun.visible=true;room.entrance.pose(null);room.enemy.visible=true;room.tracer.visible=false;room.playerFlash.visible=room.enemyFlash.visible=false;viewer.camera.near=.045;viewer.camera.far=70;viewer.camera.updateProjectionMatrix();viewer.renderer.toneMappingExposure=1.15;viewer.motion.reset(0,0);viewer.clearWalkInput();result.hidden=true;crouch.setAttribute('aria-pressed','false');update(0);
 }
 async function begin(){
  if(disposed||loading||saved||!viewer.active)return false;loading=true;audio.unlock();void audio.prepare();const ticket=++epoch;
  let source=null;
  if(!room){try{source=await loadActor()}catch(error){console.warn('Using the den’s fallback Groyp',error)}if(ticket!==epoch||disposed){if(source)makeRoom(new THREE.PerspectiveCamera(),source).dispose();loading=false;return false}room=makeRoom(viewer.camera,source)}
  if(ticket!==epoch||disposed){loading=false;return false}
  viewer.wardrobeAmbush?.cancel();viewer.castleGreeting?.cancel();viewer.desktopControls?.reset({preserveMouse:true});
  saved={filter:viewer.renderer.domElement.style.filter,position:viewer.camera.position.clone(),quaternion:viewer.camera.quaternion.clone(),parent:viewer.camera.parent,near:viewer.camera.near,far:viewer.camera.far,foot:viewer.foot,yaw:viewer.yaw,pitch:viewer.pitch,controls:viewer.controls.enabled,exposure:viewer.renderer.toneMappingExposure};loading=false;viewer.controls.enabled=false;ui.hidden=false;host.classList.add('mafia-encounter');restart();return true;
 }
 function shoot(){
  if(!saved||!viewer.active||!model.controllable||viewer.desktopControls?.menuOpen)return false;
  viewer.camera.updateMatrixWorld(true);ray.setFromCamera(screen,viewer.camera);direction.copy(ray.ray.direction);
  if(model.cooldown>0||model.reloadTime>0)return false;
  const contact=model.fighting?groypContact(ray.ray,room.groyp):{distance:Infinity};
  const enemyDistance=contact.distance,wallDistance=roomBoundary(ray.ray.origin,direction);
  const coverDistance=Math.min(...MAFIA_COVER.map(c=>rayBox(ray.ray.origin,direction,coverBox(c))));
  const wasReloading=model.reloadTime>0,healthBefore=model.enemyHealth;
  if(!model.fire(model.fighting&&enemyDistance<coverDistance&&enemyDistance<wallDistance,contact.zone)){if(!wasReloading&&model.reloadTime>0)sound('reload');sync();return false}
  recoil=1;traceTime=.065;room.playerFlash.visible=true;room.playerLight.intensity=10;room.gun.updateWorldMatrix(true,true);room.playerFlash.getWorldPosition(muzzle);impact.copy(ray.ray.origin).addScaledVector(direction,Math.min(enemyDistance,coverDistance,wallDistance));room.trace(muzzle,impact);
  if(model.enemyHealth<healthBefore){
   model.hitSide=contact.side;
   room.blood.emit(impact,direction,{fatal:model.enemyHealth===0});
  }else room.impacts.emit(impact,direction,coverDistance<wallDistance);
  sound('shot');sync();return true;
 }
 function requestReload(){if(model.reload())sound('reload');sync()}
 function toggleCrouch(){if(!model.controllable)return;crouched=!crouched;crouch.setAttribute('aria-pressed',String(crouched))}
 function sync(){
  if(!saved)return;
  const fight=model.controllable;playerBar.style.width=model.health+'%';enemyBar.style.width=(model.enemyHealth/MAFIA_RULES.enemyHealth*100)+'%';ammo.textContent=String(model.ammo);reload.textContent=model.reloadTime>0?'RELOADING…':'RELOAD · R';reload.disabled=!fight||model.reloadTime>0||model.ammo===MAFIA_RULES.magazine;fire.disabled=!fight;fire.classList.toggle('pressed',held);crouch.disabled=!fight;
  objective.textContent=model.phase==='victory'?'Find a way out.':model.warning>0?'He’s aiming — move or get behind cover!':model.enemy.reloadTime>0?'Groyp is reloading.':model.enemy.behavior==='burst'?'Under fire!':crouched?'Stay behind a tall crate. Step out to shoot.':viewer.desktopControls?'Mouse to aim · Hold left click / Space to fire.':'Hold FIRE and drag to aim. Left stick to move.';objective.classList.toggle('warning',model.warning>0);result.hidden=model.phase!=='lost';damage.style.opacity=String(hurt);host.classList.toggle('mafia-cinematic',!fight&&model.phase!=='lost');
  caption.textContent=model.phase==='wake'?'Where am I…?':model.phase==='victory'&&model.elapsed<1.6?'GROYP DEFEATED':model.phase==='return'?'My head… I’m back in the castle.':'';
 }
 function update(dt){
  if(!saved||disposed)return;
  if(viewer.desktopControls?.menuOpen){release();audio.stop();return}
  dt=Math.max(0,Math.min(.08,dt));
  if(returning){recovery.update(dt);model.update(dt);if(model.phase==='done'){cancel();return}sync();return}
  if(model.controllable){
   const keys=viewer.keys;let x=viewer.stick.x+(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0),z=-viewer.stick.y+(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0),length=Math.hypot(x,z);if(length>1){x/=length;z/=length}
   const motion=viewer.motion.update(dt,x,z,(crouched?1.6:3.1)*1.3*(keys.has('ShiftLeft')||keys.has('ShiftRight')?1.5:1));model.move(motion.dx,motion.dz);viewer.yaw=motion.yaw;viewer.pitch=motion.pitch;viewer.camera.rotation.set(motion.pitch,motion.yaw,0,'YXZ');
  }
  const previousStep=Math.floor(model.enemy.distance/.24);
  const events=model.update(dt,{crouch:crouched});recoil=Math.max(0,recoil-dt*9);hurt=Math.max(0,hurt-dt*2.8);traceTime=Math.max(0,traceTime-dt);enemyFlashTime=Math.max(0,enemyFlashTime-dt);enemyKick=Math.max(0,enemyKick-dt*10);
  if(['wake','fight','victory','capture','lost'].includes(model.phase)){viewer.camera.position.set(model.player.x,model.player.y,model.player.z);viewer.foot=0;if(model.phase==='wake')viewer.camera.rotation.set(-.16*(1-smooth(model.elapsed/MAFIA_RULES.wake)),0,.10*(1-smooth(model.elapsed/MAFIA_RULES.wake)),'YXZ')}
  if(events.includes('enemy-shot')){enemyFlashTime=.07;enemyKick=1}

  if(model.phase!==phase){
   phase=model.phase;
   // A defeated boss does not take away the player's weapon or controls.
   if(phase!=='victory'){viewer.clearWalkInput();release()}
   if(phase==='victory')audio.stop('enemy-reload');
   if(phase==='capture'){audio.stop('reload');model.reloadTime=0;recoil=0;hurt=0;
    const yaw=viewer.camera.rotation.y;
    caught={yaw,pitch:viewer.camera.rotation.x,last:-1,
      turn:Math.atan2(Math.sin(Math.PI-yaw),Math.cos(Math.PI-yaw))};
   }
   if(phase==='lost')audio.stop('reload');
   if(phase==='return'){audio.stop();restorePose();void recovery.begin();fade.style.opacity=haze.style.opacity='0';sync();return}
   if(phase==='done'){cancel();return}
  }
  room.pose(model,recoil,enemyKick);
  if(held)shoot();
  if(events.includes('enemy-shot')){sound('enemy-shot');room.enemyFlash.getWorldPosition(from);impact.set(model.lastShot.x,model.lastShot.y,model.lastShot.z);direction.copy(impact).sub(from);const length=direction.length();direction.normalize();const coverDistance=Math.min(...MAFIA_COVER.map(c=>rayBox(from,direction,coverBox(c))));const boundary=roomBoundary(from,direction),hit=events.includes('player-hit');
   impact.copy(from).addScaledVector(direction,Math.min(hit?length:Infinity,coverDistance,boundary));
   if(!hit)room.impacts.emit(impact,direction,coverDistance<boundary);
   room.trace(from,impact);traceTime=.09}
  if(model.fighting&&Math.floor(model.enemy.distance/.24)>previousStep){
   const dx=model.enemy.x-model.player.x,dz=model.enemy.z-model.player.z,d=Math.hypot(dx,dz);
   audio.tone('foot',{pan:(dx*Math.cos(viewer.yaw)-dz*Math.sin(viewer.yaw))/Math.max(d,1),distance:d});
  }
  if(events.includes('enemy-reload'))sound('enemy-reload');
  if(events.includes('player-hit')){hurt=.8;sound('hit')}
  room.playerFlash.visible=recoil>.5;room.enemyFlash.visible=enemyFlashTime>0;room.playerLight.intensity=recoil*8;room.tracer.visible=traceTime>0;room.gun.visible=['wake','fight','victory','lost'].includes(model.phase);
  if(model.phase==='capture'&&caught){
   const t=model.elapsed,p=capturePoseAt(t);
   // Match the view across a blink, even when the player finished behind cover.
   if(p.cut)viewer.camera.position.set(0,p.height,3.45+p.carry);
   viewer.camera.rotation.set(THREE.MathUtils.lerp(caught.pitch,p.pitch,p.turn),
     caught.yaw+caught.turn*p.turn,p.roll,'YXZ');
   if(p.cut&&room.enemy.visible)room.impacts.clear();
   room.enemy.visible=!p.cut;
   room.gun.visible=!p.cut;
   room.entrance.pose(p,t);
   fade.style.opacity=String(p.blackout);
   haze.style.opacity=String(p.haze);
   if(p.blur>0)viewer.renderer.domElement.style.filter='blur('+p.blur+'px)';
   for(const [at,kind] of entranceSounds)if(caught.last<at&&t>=at)sound(kind);
   caught.last=t;
  }else{
   fade.style.opacity=String(model.phase==='wake'?1-smooth(model.elapsed/MAFIA_RULES.wake):model.phase==='lost'?.35:0);
   haze.style.opacity='0';
  }
  sync();
 }
 function setFireHeld(pressed,source='mouse'){if(pressed){if(!saved||!viewer.active||!model.controllable||viewer.desktopControls?.menuOpen)return false;const first=!fireInputs.has(source);fireInputs.add(source);held=true;if(first)shoot()}else{fireInputs.delete(source);held=fireInputs.size>0;if(!held)fire.classList.remove('pressed')}return held}
 function down(e){if(!saved||!model.controllable||firePointer)return;if(e.pointerType==='mouse'&&e.button!==0)return;e.preventDefault();firePointer={id:e.pointerId,x:e.clientX,y:e.clientY};fire.setPointerCapture?.(e.pointerId);setFireHeld(true,'touch')}
 function release(){fireInputs.clear();held=false;firePointer=null;fire.classList.remove('pressed')}
 const aim=e=>{if(!firePointer||firePointer.id!==e.pointerId||!model.controllable)return;viewer.motion.turn((e.clientX-firePointer.x)*.8,(e.clientY-firePointer.y)*.8);firePointer.x=e.clientX;firePointer.y=e.clientY;e.preventDefault()};
 fire.addEventListener('pointerdown',down);fire.addEventListener('pointermove',aim);for(const event of ['pointerup','pointercancel','lostpointercapture'])fire.addEventListener(event,e=>{if(firePointer?.id===e.pointerId){firePointer=null;setFireHeld(false,'touch')}});
 reload.addEventListener('click',requestReload);crouch.addEventListener('click',toggleCrouch);retry.addEventListener('click',restart);
 const keydown=e=>{if(!saved||!viewer.active||e.target?.matches?.('input,textarea,select,[contenteditable="true"]')||e.ctrlKey||e.metaKey||e.altKey||viewer.desktopControls?.menuOpen)return;if(['Space','KeyR','KeyC'].includes(e.code)){e.preventDefault();e.stopImmediatePropagation();if(!model.controllable||e.repeat)return;if(e.code==='Space')setFireHeld(true,'keyboard');if(e.code==='KeyR')requestReload();if(e.code==='KeyC')toggleCrouch()}},keyup=e=>{if(e.code==='Space')setFireHeld(false,'keyboard')},blur=()=>release();
 window.addEventListener('keydown',keydown,true);window.addEventListener('keyup',keyup);window.addEventListener('blur',blur);
 return {model,get active(){return !!saved},get loading(){return loading},get fighting(){return !!saved&&model.controllable},get scene(){return returning?viewer.scene:room?.scene},begin,shoot,reload:requestReload,update,cancel,unlockAudio,setFireHeld,stopFiring:release,
  dispose(){if(disposed)return;cancel();disposed=true;room?.dispose();room=null;ui.remove();host.removeEventListener('pointerdown',unlockAudio,true);window.removeEventListener('keydown',keydown,true);window.removeEventListener('keyup',keyup);window.removeEventListener('blur',blur);audio.dispose();recovery.dispose()}
 };
}
