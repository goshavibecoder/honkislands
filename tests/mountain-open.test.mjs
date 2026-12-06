import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from '../vendor/three.module.min.js';
const base=new URL('../',import.meta.url),originalFetch=globalThis.fetch;
globalThis.fetch=async(url)=>{const u=String(url);if(/^(?:https?:|data:|blob:)/.test(u))return originalFetch(url);if(process.env.HONK_LIVE_BASE)return originalFetch(new URL(u,process.env.HONK_LIVE_BASE));const path=new URL(u,base);path.search='';return new Response(readFileSync(path))};
class Element{
 constructor(){this.events={};this.nodes=new Map();this.children=[];this.style={};this.dataset={};this.ownerDocument=globalThis.document;this.captures=new Set();this.classList={add(){},remove(){},toggle(){},contains(){return false}};this.width=512;this.height=320}
 addEventListener(t,f){(this.events[t]??=[]).push(f)}removeEventListener(t,f){this.events[t]=(this.events[t]||[]).filter(x=>x!==f)}
 dispatch(t){this['on'+t]?.call(this,{target:this});for(const f of this.events[t]||[])f.call(this,{target:this,preventDefault(){}})}
 set src(v){this._src=v;queueMicrotask(()=>this.dispatch('load'))}get src(){return this._src}
 append(...nodes){this.children.push(...nodes)}appendChild(n){this.append(n)}remove(){}setAttribute(){}getAttribute(){return null}
 querySelector(s){if(!this.nodes.has(s))this.nodes.set(s,new Element());return this.nodes.get(s)}
 querySelectorAll(){return []}getBoundingClientRect(){return {left:0,top:0,width:150,height:150}}
 setPointerCapture(id){this.captures.add(id)}hasPointerCapture(id){return this.captures.has(id)}releasePointerCapture(id){this.captures.delete(id)}
 getContext(){return new Proxy({measureText:()=>({width:80}),createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})}, {get:(o,k)=>o[k]||(()=>{})})}
}
const doc=new Element(),win=new Element();doc.defaultView=win;win.DecompressionStream=DecompressionStream;globalThis.document=doc;globalThis.window=win;
doc.createElement=doc.createElementNS=()=>new Element();doc.getElementById=id=>doc.querySelector(id);doc.hidden=false;
globalThis.Image=Element;globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
globalThis.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});globalThis.requestAnimationFrame=()=>0;globalThis.cancelAnimationFrame=()=>{};
globalThis.innerWidth=1024;globalThis.innerHeight=768;globalThis.devicePixelRatio=1;
const modules=new Map(),threeURL=new URL('../vendor/three.module.min.js',import.meta.url).href;
function moduleURL(url){if(modules.has(url.href))return modules.get(url.href);const source=readFileSync(url,'utf8').replace(/(^import\s[\s\S]*?\sfrom\s+)(['"])([^'"]+)\2/gm,(_,a,q,p)=>a+"'"+(p==='three'?threeURL:moduleURL(new URL(p,url)))+"'"),result='data:text/javascript;base64,'+Buffer.from(source).toString('base64');modules.set(url.href,result);return result}
const {IslandViewer}=await import(moduleURL(new URL('../viewer.js',import.meta.url)));
for(const slug of ['goat-mountain','arcade-district','citadel','carnival','arena','honkhub'])test('complete opening: '+slug,{timeout:90000},async()=>{
 const v=Object.create(IslandViewer.prototype);Object.assign(v,{host:new Element(),active:false,mode:'walk',keys:new Set(),stick:{x:0,y:0},yaw:0,pitch:0,foot:0,previous:0,frame:0,drag:null,navRay:new THREE.Raycaster(),camera:new THREE.PerspectiveCamera(),scene:new THREE.Scene(),environment:new THREE.Texture(),renderQuality:{configure(){}},renderer:{renderLists:{dispose(){}},capabilities:{getMaxAnisotropy:()=>4},domElement:new Element(),compileAsync:async()=>{},render(){}},controls:{target:new THREE.Vector3()},motion:{stop(){},reset(){}}});
 v.camera.rotation.order='YXZ';v.scene.add(new THREE.HemisphereLight(),new THREE.DirectionalLight());v.setActive=value=>{v.active=value};v.resize=()=>{};
 try{await v.open(slug,(p,label)=>{if(p>=.78)console.log('ISLAND_STAGE',slug,p,label)});
 const flakes=v.root.getObjectByName('Outdoor snowfall');
 assert.ok(flakes?.isPoints,'snowfall survives static batching');
 assert.ok(v.staticGroup.children.some(mesh=>mesh.material.name==='Wind-packed snow' && mesh.geometry.attributes.position.count>0));
 assert.ok(v.staticGroup.children.some(mesh=>mesh.material.name==='Spruce needles and snow pillows' && mesh.geometry.attributes.color.count>0));
 assert.ok(v.winter.extraBoxes.length>=2,'winter trees have walk collisions');
 assert.ok(v.winter.extraBoxes.every(box=>!box.containsPoint(v.balloonWorld.exit)),'balloon exit remains clear');
 if(slug==='carnival') for(const box of v.winter.extraBoxes) for(const furniture of v.gallery.extraBoxes){
  assert.ok(!box.intersectsBox(furniture),'winter planting intersects a gallery exhibit');
 }
 if(['carnival','honkhub','goat-mountain'].includes(slug)){const models=[];v.root.traverse(o=>{if(o.isMesh&&o.name.endsWith('Original_uploaded_model'))models.push(o)});assert.equal(models.length,{carnival:3,honkhub:1,'goat-mountain':0}[slug]);for(const mesh of models){assert.equal(mesh.geometry.index.count/3,378840);assert.ok(mesh.material.normalMap&&mesh.material.roughnessMap)}}
 if(slug==='goat-mountain'){assert.ok(v.root.getObjectByName('Original_uploaded_HONK_snowboarder'),'snowboarder retains the new model');assert.ok(v.staticGroup.children.some(o=>/Museum HONK/.test(o.material?.name||'')),'mountain statues retain their original materials')}
 if(slug==='arcade-district'){
  const {WalkMotion}=await import('../walk-motion.js');
  v.motion=new WalkMotion();v.active=true;
  for(let z=4;z>=-2.4;z-=.08)assert.ok(v.stepTo(.6,z));
  assert.ok(v.stepTo(1.35,-2.63));
  v.camera.lookAt(2.125,1.478,-4.31);
  assert.equal(v.gameAt(75,75)?.action,'lost-signal');
  const start=v.camera.position.clone(),rotation=v.camera.quaternion.clone(),fov=v.camera.fov;
  v.launchGame(75,75);
  const game=v.lostSignal;
  assert.ok(game.cinematic);
  for(let i=0;i<40;i++)game.render(.05);
  const hud=doc.getElementById('world').children.find(o=>o.className==='signal-hud');
  assert.ok(!hud.querySelector('article').hidden);
  hud.querySelector('article button').onclick();
  assert.ok(game.active&&!game.cinematic);
  assert.equal(v.gameAt(75,75),null,'the arcade cannot be clicked from inside the game');
  const render=v.renderer.render,aspect=v.camera.aspect;
  let guard,eye;
  v.renderer.render=(scene,camera)=>{guard=scene.getObjectByName('Honk night guard');eye=camera};
  for(const ratio of [.45,1.33,2.18]){
   v.camera.aspect=ratio;game.render(.02);
   assert.ok(guard.parent.visible&&eye.position.z>guard.position.z);
   eye.updateMatrixWorld();
   const project=(x,y,z)=>new THREE.Vector3(x,y,z).project(eye);
   const crown=project(guard.position.x,1.5,guard.position.z);
   for(const x of [-1.56,1.56]){
    const face=project(x,1.55,-.77);
    assert.ok(Math.abs(face.x)<1&&face.y>crown.y&&face.y<1);
   }
  }
  hud.setPointerCapture=()=>{};
  hud.onpointerdown({target:hud,pointerId:3,clientX:0,clientY:0});
  hud.onpointermove({pointerId:3,clientX:350,clientY:0});
  game.render(.02);
  assert.ok(eye.getWorldDirection(new THREE.Vector3()).z>.8,"swipe faces the archive");
  hud.onlostpointercapture({pointerId:3});
  hud.querySelector(".turn-booth").onclick();
  const pad=hud.querySelector('.night-pad');
  pad.setPointerCapture=()=>{};
  pad.getBoundingClientRect=()=>({left:0,top:0,width:100,height:100});
  pad.onpointerdown({pointerId:7,clientX:50,clientY:0});
  game.render(.05);
  assert.equal(guard.position.z,1.93,'desk blocks forward movement');
  pad.onpointermove({pointerId:7,clientX:100,clientY:50});
  for(let i=0;i<45;i++)game.render(.05);
  assert.equal(guard.position.x,3.93,'walk to the side wall');
  pad.onpointerup({pointerId:7});
  v.camera.aspect=aspect;
  hud.querySelector('nav').children[1].onclick();
  game.render(.02);
  assert.equal(guard.parent.visible,false);
  assert.equal(guard.position.x,3.93);
  assert.match(hud.querySelector('output').textContent,/CAM 01/);
  const scareViews=new Set();
  for(let i=0;i<415;i++){
   v.camera.aspect=i%2?.45:2.18;game.render(.05);
   if(!guard.visible){
    eye.updateMatrixWorld();
    const point=new THREE.Vector3(.42,1.93,5.09).project(eye);
    assert.ok(Math.abs(point.x)<1&&Math.abs(point.y)<1);
    scareViews.add(eye.aspect);
   }
  }
  assert.equal(scareViews.size,2);
  v.camera.aspect=aspect;v.renderer.render=render;
  assert.ok(!hud.querySelector('article').hidden,'neglecting the doors ends the shift');
  hud.querySelector('article button').onclick();
  assert.equal(hud.querySelector('output').textContent,'00:00');
  hud.querySelector('.leave-night').onclick();
  assert.equal(game.active,false);
  assert.ok(v.camera.position.equals(start)&&v.camera.quaternion.angleTo(rotation)<.00001);
  v.launchGame(75,75);game.render(.07);game.cancel();
  assert.equal(v.camera.fov,fov);
  assert.ok(v.camera.position.equals(start));
 }
 if(slug==='arcade-district'){assert.equal(v.islandTransportWorld.cars.length,2);for(const car of v.islandTransportWorld.cars){assert.ok(car.driver.mesh.isSkinnedMesh);assert.equal(car.driver.mesh.geometry.index.count/3,378840);assert.ok(car.driver.mesh.material.normalMap)}}
 if(slug==='arena'){assert.equal(v.arenaCircus.arrival.uploadedActors.length,10);for(const actor of v.arenaCircus.arrival.uploadedActors)assert.equal(actor.mesh.geometry.index.count/3,378840);const original=v.root.getObjectByName('Arena_original_uploaded_HONK');assert.ok(original,'original upload survives scene batching');let triangles=0;original.traverse(o=>{if(o.isMesh&&!o.userData.arenaOriginalHonkHit){triangles+=o.geometry.index.count/3;assert.ok(o.material.normalMap&&o.material.roughnessMap)}});assert.equal(triangles,378840);assert.ok(v.arenaCrowd.sources.honk.originalUpload,'HONK audience uses the full original model');assert.equal(v.arenaCrowd.sources.honk.geometry.index.count/3,378840);assert.ok(v.arenaCrowd.coveredSeats.length>0)}
 if(slug==='honkhub'){
  assert.ok(v.honkNews,'HONK NEWS must load with the actual room');assert.ok(v.honkNews.program.originalPresenter);assert.equal(v.honkNews.program.originalProtesters.length,3);assert.equal(v.honkNews.program.presenter.geometry.index.count/3,378840);assert.ok(v.honkNews.screen.parent,'screen survives static batching');assert.ok(!v.canStand(-.43,2.85,.028),'TV cabinet is solid');v.camera.position.copy(v.honkNews.screenPosition).add(new THREE.Vector3(.10,.28,1.4));v.camera.lookAt(v.honkNews.screenPosition);v.camera.updateMatrixWorld(true);v.active=true;assert.equal(v.gameAt(75,75)?.action,'honk-news','TV is reachable through the actual viewer picker');
  assert.ok(await v.castleGreeting.ready);assert.ok(v.castleGreeting.actor);v.active=true;v.camera.position.set(1.65,1.715,15);v.foot=.065;v.castleGreeting.arm();
  for(let z=14.975;z>5.76;z-=.025){assert.ok(v.stepTo(1.65,z),'castle arrival path blocked at '+z);v.camera.position.y=v.foot+v.config.eye;v.castleGreeting.update(.0125);if(v.castleGreeting.active)break}
  assert.equal(v.castleGreeting.active,true,'walking from balloon into doorway should start the greeting');
  for(let i=0;i<200;i++){v.castleGreeting.update(1/30);const guest=v.castleGreeting.actor.group.position;assert.ok(v.floorAt(guest.x,guest.z,.4,.8)!==null,'guest walks off the floor');if(v.castleGreeting.active)assert.ok(v.canStand(guest.x,guest.z,.028),'guest intersects castle furniture')}
  assert.equal(v.castleGreeting.active,false);
 }assert.ok(v.nav);assert.ok(v.staticGroup.children.length);assert.ok(v.camera.position.toArray().every(Number.isFinite));if(slug==='goat-mountain'){assert.ok(v.mountainSnow);assert.ok(v.mountainSki);assert.ok(v.islandTransport)}}finally{v.clear()}
});
