import {prepareWinter} from './winter-world.js?v=190';
import {replaceWorldOriginalHonks} from './original-honk-world.js?v=176';
import {loadArenaOriginalHonk} from './arena-original-honk.js?v=172';
import {prepareHonkNews} from './honk-news.js?v=180';
import {mountMafiaEncounter} from './mafia-encounter.js?v=194';
import {mountDesktopControls} from './desktop-controls.js?v=192';
import {mountCastleGreeting} from './castle-greeting.js?v=123';
import {createAssetCache,fetchAssetBytes,fetchAssetJSON,fetchGzipJSON,loadCompressedScene} from './asset-loader.js?v=116';
import * as THREE from 'three';
import {createArchitectureCollision} from './walk-architecture.js?v=77';
import {prepareArenaAudience} from './arena-crowd.js?v=173';
import {prepareGroypAir} from './groyp-air.js?v=120';
import {prepareVisualQuality} from './visual-quality.js?v=171';
import {prepareBalloonWorld,loadBalloonMapImages} from './balloon-world.js?v=156';
import {mountBalloonTravel} from './balloon-travel.js?v=156';
import {MobileRenderQuality} from './mobile-render-quality.js?v=59';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { OrbitControls } from './vendor/OrbitControls.js';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';
import { mergeGeometries } from './vendor/BufferGeometryUtils.js';
import {mountLostSignal,warmMidnight} from './lost-signal.js?v=214';
import {createArcadeTargets} from './arcade-links.js?v=8';
import {WalkPhysics,createGalleryCollision,createFloorIndex} from './walk-physics.js?v=150';
import {prepareMountainSnow} from './mountain-snow.js?v=138';
import {createSkiHonk} from './ski-honk.js?v=189';
import {mountMountainSki} from './mountain-ski.js?v=189';
import {rebuildMountainStairs} from './mountain-stairs.js?v=152';
import {repairLandingPad} from './landing-pad.js?v=19';
import {addClownHelicopter} from './clown-helicopter.js?v=59';
import {mountHelicopterFlight} from './helicopter-flight.js?v=149';
import {createHelicopterCollision,createHelicopterExplosion} from './helicopter-world.js?v=147';
import {createMountainNavigation,createMountainCollision,MountainWalkPhysics} from './mountain-walk.js?v=96';
import {createWorldTargets} from './world-links.js?v=99';
import {prepareArenaCircus} from './arena-circus.js?v=180';
import {attachTapGesture} from './tap-gesture.js?v=145';
import { createTouchStick } from './touch-stick.js?v=6';
import { WalkMotion } from './walk-motion.js?v=33';
import {loadHonkFamilyPictures} from './family-wall.js?v=72';
import {prepareAntiqueRoom} from './antique-room.js?v=144';
import {mountWardrobeAmbush} from './wardrobe-ambush.js?v=144';
import {mountKnockoutRecovery} from './knockout-recovery.js?v=105';
import {prepareGalleryMemes} from './gallery-memes.js?v=93';
import {prepareGalleryGraffiti} from './gallery-graffiti.js?v=100';
import {prepareGalleryInterior} from './gallery-interior.js?v=143';
import {mountMountainStorm,findMountainStormAnchor} from './mountain-storm.js?v=151';
import {mountGalleryLift} from './gallery-lift.js?v=72';
import {prepareIslandTransport} from './island-transport-world.js?v=180';
import {mountIslandTransport} from './island-transport.js?v=153';
import {loadHonkKartHead} from './kart-driver.js?v=180';
import { createPanoramicSky } from './sky360.js?v=182';
const DOWN=new THREE.Vector3(0,-1,0),UP=new THREE.Vector3(0,1,0),clamp=THREE.MathUtils.clamp;
const loadWorldConfig=createAssetCache(()=>fetchAssetJSON('./worlds.json?v=7'));
export class IslandViewer {
 constructor(host){
  this.host=host;this.active=false;this.mode='walk';this.keys=new Set();this.stick={x:0,y:0};this.yaw=0;this.pitch=0;this.motion=new WalkMotion();this.drag=null;this.foot=0;this.previous=0;this.frame=0;this.navRay=new THREE.Raycaster();
  this.renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'});this.renderQuality=new MobileRenderQuality(this.renderer,{mobile:matchMedia('(pointer:coarse)').matches,pixelRatio:devicePixelRatio});this.renderer.setClearColor(0x000000,0);this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;
  this.renderer.domElement.setAttribute('aria-label','Interactive 3D scene');host.append(this.renderer.domElement);
  this.scene=new THREE.Scene();this.camera=new THREE.PerspectiveCamera(66,innerWidth/innerHeight,.035,1100);this.camera.rotation.order='YXZ';
  this.skyTarget=createPanoramicSky(this.renderer);this.scene.background=this.skyTarget.texture;
  this.scene.backgroundRotation.set(0,0,0);this.scene.backgroundIntensity=1;
  this.scene.add(new THREE.HemisphereLight(0xe7f5ff,0x80717f,1.7));const sun=new THREE.DirectionalLight(0xfff1d2,2.2);sun.position.set(10,22,14);this.scene.add(sun);const fill=new THREE.DirectionalLight(0xb5dfff,.65);fill.position.set(-12,7,-8);this.scene.add(fill);
  const pmrem=new THREE.PMREMGenerator(this.renderer),environment=new RoomEnvironment();this.environment=pmrem.fromScene(environment,.04).texture;environment.dispose();pmrem.dispose();this.scene.environment=this.environment;this.scene.environmentIntensity=.55;
  this.controls=new OrbitControls(this.camera,this.renderer.domElement);this.controls.enabled=false;this.controls.enableDamping=true;this.controls.dampingFactor=.07;this.controls.minDistance=.8;this.controls.maxPolarAngle=Math.PI*.49;
  this.resize=()=>{const w=host.clientWidth||innerWidth,h=host.clientHeight||innerHeight;this.ultra?.resolution(w,h);this.renderer.setSize(w,h);this.camera.aspect=w/h;this.camera.updateProjectionMatrix()};window.addEventListener('resize',this.resize);this.resize();this.bindInput();this.ultra=mountUltra(this,sun);
  this.renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();this.setActive(false);document.getElementById('error-message').textContent='3D rendering was paused. Return to the map and open the island again.';document.getElementById('error').hidden=false});
 }
 async fetchBinary(url,onChunk=()=>{},options={}){return fetchAssetBytes(url,onChunk,options)}
 async loadGroypActor(){
  const manifest=await fetchAssetJSON('./models/groyp-air-v74.json'),buffer=await loadCompressedScene(manifest,(part,onChunk,cache)=>this.fetchBinary('./models/'+part,onChunk,{cache}));return (await new GLTFLoader().parseAsync(buffer,'')).scene;
 }
 async open(slug,progress){
  this.setActive(false);this.clear();this.slug=slug;this.camera.near=slug==='arena'?.10:.035;this.camera.far=slug==='arena'?180:1100;this.camera.updateProjectionMatrix();this.config=(await loadWorldConfig())[slug];if(!this.config)throw Error('Unknown island');this.renderQuality.configure(this.config.pixelRatio||1.6);
  const midnight=slug==='arcade-district'?warmMidnight():null;
  this.manifest=await fetchAssetJSON(`./models/${slug}.json?v=9`);const buffer=await loadCompressedScene(this.manifest,(part,onChunk,cache)=>this.fetchBinary(`./models/${part}?v=9`,onChunk,{cache}),progress);progress(.78,'Opening the 3D world…');
  const gltf=await new GLTFLoader().parseAsync(buffer,'');this.root=gltf.scene;this.originalHonk=slug!=='citadel'?await loadArenaOriginalHonk():null;this.root.updateMatrixWorld(true);replaceWorldOriginalHonks(this.root,slug,this.originalHonk);this.antiqueRoom=slug==='honkhub'?prepareAntiqueRoom(this.root,{familyTextures:await loadHonkFamilyPictures(),balloonDoor:true,wardrobeActor:await this.loadGroypActor()}):null;if(slug==='carnival')await Promise.all([prepareGalleryMemes(this.root),prepareGalleryGraffiti(this.root)]);this.gallery=slug==='carnival'?prepareGalleryInterior(this.root):null;this.arenaCircus=slug==='arena'?prepareArenaCircus(this.root,this.environment,{statue:this.originalHonk}):null;this.arcadeTargets=slug==='arcade-district'?createArcadeTargets(this.root):slug==='arena'?this.arenaCircus.picker:createWorldTargets(this.root,slug);
  this.honkNews=slug==='honkhub'?await prepareHonkNews(this.root,{original:this.originalHonk}).catch(error=>{console.warn('HONK NEWS unavailable',error);return null}):null;
  let mountainShell=null;if(slug==='goat-mountain'){mountainShell=await fetchGzipJSON('./models/goat-mountain-shell-v22.bin?v=22')}
  this.stairNav=slug==='goat-mountain'?rebuildMountainStairs(this.root,mountainShell):null;this.padNav=slug==='citadel'?repairLandingPad(this.root):null;this.mountainSnow=null;
  this.islandTransportWorld=prepareIslandTransport(this.root,slug,{driverHead:slug==='arcade-district'?{original:this.originalHonk}:null});
  this.helicopter=slug==='citadel'?addClownHelicopter(this.root):null;
  this.balloonWorld=prepareBalloonWorld(this.root,slug,{mapImages:await loadBalloonMapImages()});this.mountainSnow=slug==='goat-mountain'?prepareMountainSnow(this.root,{balloonExit:this.balloonWorld.exit}):null;
  if(slug==='arcade-district')this.groypAir=prepareGroypAir(this.root,this.balloonWorld,await this.loadGroypActor());
  this.arenaCrowd=slug==='arena'?await prepareArenaAudience(this.root,{honkModel:this.arenaCircus.originalHonk}):null;
  this.helicopterCollision=this.helicopter?createHelicopterCollision(this.root,this.helicopter.scale):null;
  this.walkCollision=slug==='carnival'?createGalleryCollision(this.root):slug==='goat-mountain'?createMountainCollision(this.root):null;
  this.architectureCollision=createArchitectureCollision(this.root,slug);
  if(slug==='goat-mountain')this.nav=createMountainNavigation(this.root);if(this.antiqueRoom)this.nav=this.antiqueRoom.nav;
  this.visualQuality=prepareVisualQuality(this.root,{maxAnisotropy:this.renderer.capabilities.getMaxAnisotropy()});
  this.winter=prepareWinter(this.root,slug);
  const stormAnchor=slug==='goat-mountain'?findMountainStormAnchor(this.root):null;
  // Bake static geometry into material batches. Animated nodes remain attached
  // to their original hierarchy, so original animation tracks still work.
  const animated=new Set();for(const clip of gltf.animations)for(const track of clip.tracks){try{const name=THREE.PropertyBinding.parseTrackName(track.name).nodeName;const node=this.root.getObjectByName(name);node?.traverse(o=>animated.add(o.uuid))}catch{}}
  const buckets=new Map(),remove=[];this.root.traverse(o=>{
   if(o.isLight){remove.push(o);return}if(!o.isMesh||o.userData.arenaOriginalHonk)return;
   // Keep the existing open-roof presentation while restoring the missing wall.
   if(slug==='carnival'&&/^(Upper_landing_black_balustrade|Upper_end_landing_luminous_handrail)/.test(o.name)){remove.push(o);return}
   if(this.config.openRoof&&o.name.startsWith('Suspended_acoustic_ceiling_tile')){remove.push(o);return}
   const mats=Array.isArray(o.material)?o.material:[o.material];for(const mat of mats){if(mat.map)mat.map.anisotropy=Math.min(8,this.renderer.capabilities.getMaxAnisotropy());if(mat.emissiveIntensity>2.2)mat.emissiveIntensity=2.2}
   if(o.userData.honkNews||o.userData.honkNose||o.userData.wardrobeDynamic||o.userData.galleryDynamic||o.userData.helicopterDynamic||o.userData.arenaArrival||o.userData.arenaCrowd||o.userData.islandRide||animated.has(o.uuid)||o.isSkinnedMesh||Array.isArray(o.material))return;
   // Clipped terrain and extruded stairs are non-indexed; the original GLB
   // also contains indexed meshes using the same material. Keep them separate.
   const colored=o.material.vertexColors&&!!o.geometry.attributes.color;
   const key=o.material.uuid+':order'+o.renderOrder+(o.geometry.index?':indexed':':triangles')+(colored?':colored':'');let bucket=buckets.get(key);if(!bucket){bucket={material:o.material,renderOrder:o.renderOrder,geometries:[]};buckets.set(key,bucket)}
   const geometry=o.geometry.clone().applyMatrix4(o.matrixWorld);for(const name of Object.keys(geometry.attributes))if(!['position','normal','uv',...(colored?['color']:[])].includes(name))geometry.deleteAttribute(name);if(!geometry.attributes.normal)geometry.computeVertexNormals();if(!geometry.attributes.uv)geometry.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count*2),2));bucket.geometries.push(geometry);remove.push(o);
  });
  this.staticGroup=new THREE.Group();for(const bucket of buckets.values()){
   const merged=mergeGeometries(bucket.geometries,false);if(!merged)throw Error('Could not prepare geometry');merged.computeBoundingSphere();const mesh=new THREE.Mesh(merged,bucket.material);mesh.name='Static material batch';mesh.renderOrder=bucket.renderOrder;this.staticGroup.add(mesh);bucket.geometries.forEach(g=>g.dispose());
  }
  const originalGeometries=new Set();for(const o of remove){if(o.geometry)originalGeometries.add(o.geometry);o.removeFromParent()}const retainedGeometries=new Set();this.root.traverse(o=>{if(o.geometry)retainedGeometries.add(o.geometry)});for(const g of originalGeometries)if(!retainedGeometries.has(g))g.dispose();this.scene.add(this.root,this.staticGroup);
  this.mixers=[];if(gltf.animations.length){const mixer=new THREE.AnimationMixer(this.root);for(const clip of gltf.animations)mixer.clipAction(clip).play();this.mixers.push(mixer)}
  if(!this.nav){const navBytes=await this.fetchBinary(`./models/${slug}.nav.bin?v=9`);const ng=new THREE.BufferGeometry();ng.setAttribute('position',new THREE.BufferAttribute(new Float32Array(navBytes.buffer,navBytes.byteOffset,navBytes.byteLength/4),3));ng.computeBoundingSphere();this.nav=new THREE.Mesh(ng,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));this.nav.updateMatrixWorld()}
  if(this.gallery){const bridge=new THREE.BufferGeometry();bridge.setAttribute('position',new THREE.Float32BufferAttribute(this.gallery.bridgePositions,3));const old=this.nav.geometry;this.nav.geometry=mergeGeometries([old,bridge],false);old.dispose();bridge.dispose();this.nav.geometry.computeBoundingSphere()}
  for(const extension of [this.islandTransportWorld,this.balloonWorld,this.groypAir,this.mountainSnow].filter(Boolean)){const extra=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(extension.navPositions,3)),old=this.nav.geometry;this.nav.geometry=mergeGeometries([old,extra],false);old.dispose();extra.dispose();this.nav.geometry.computeBoundingSphere()}
  this.boxes=this.manifest.collisionBoxes.map(([lo,hi])=>new THREE.Box3(new THREE.Vector3(...lo),new THREE.Vector3(...hi)));this.boxes.push(...this.winter.extraBoxes,...(this.arenaCircus?.extraBoxes||[]),...(this.arenaCrowd?.extraBoxes||[]),...(this.gallery?.extraBoxes||[]),...(this.helicopter?.extraBoxes||[]),...(this.antiqueRoom?.extraBoxes||[]),...(this.honkNews?.extraBoxes||[]));this.bounds=this.antiqueRoom?.bounds.clone()||new THREE.Box3(new THREE.Vector3(...this.manifest.bounds[0]),new THREE.Vector3(...this.manifest.bounds[1]));
  this.floorIndex=['carnival','goat-mountain','arena'].includes(slug)?createFloorIndex(this.nav,{doubleSided:slug==='arena',minNormalY:slug==='goat-mountain'?.3:.5}):null;
  for(const extension of [this.islandTransportWorld,this.balloonWorld,this.groypAir,this.mountainSnow].filter(Boolean)){this.boxes.push(...extension.extraBoxes);this.bounds.union(extension.bounds)}
  if(slug==='arcade-district'){
   this.lostSignal=mountLostSignal(this);
   this.boxes.push(this.lostSignal.bounds);
  }
  const Physics=slug==='goat-mountain'?MountainWalkPhysics:WalkPhysics;
  this.physics=['carnival','goat-mountain'].includes(slug)?new Physics({floorAt:(...args)=>this.floorAt(...args),canStand:(...args)=>this.canStand(...args),eye:this.config.eye,collision:this.walkCollision}):null;
  // Reset the lighting on every visit so the mountain's warm circus light
  // cannot tint the other rooms after returning to the map.
  const circus=slug==='goat-mountain'||slug==='arena';for(const light of this.scene.children){
   if(light.isHemisphereLight){light.color.set(circus?0xfff1da:0xe7f5ff);light.groundColor.set(circus?0x8a6b54:0x80717f)}
   else if(light.isDirectionalLight)light.color.set(light.position.x>0?(circus?0xffdfaa:0xfff1d2):(circus?0xffe5c2:0xb5dfff));
  }
  this.antiqueRoom?.mountLights(this.scene);this.wardrobeAmbush=this.antiqueRoom?.wardrobe?mountWardrobeAmbush(this,this.antiqueRoom.wardrobe):null;
  this.renderer.toneMappingExposure=this.config.exposure;this.mountainStorm=slug==='goat-mountain'?mountMountainStorm(this,stormAnchor):null;this.reset();this.setMode('walk');this.galleryLift=this.gallery?mountGalleryLift(this,this.gallery):null;this.helicopterExplosion=this.helicopter?createHelicopterExplosion(this.root):null;this.helicopterFlight=this.helicopter?mountHelicopterFlight(this,this.helicopter,{collision:this.helicopterCollision,effects:this.helicopterExplosion}):null;this.islandTransport=this.islandTransportWorld?mountIslandTransport(this,this.islandTransportWorld):null;this.balloonTravel=this.balloonWorld?mountBalloonTravel(this,this.balloonWorld):null;this.knockoutRecovery=slug==='arena'?mountKnockoutRecovery(this):null;this.mountainSki=this.mountainSnow?mountMountainSki(this,this.mountainSnow,createSkiHonk(this.mountainSnow.group,{original:this.originalHonk})):null;this.castleGreeting=slug==='honkhub'?mountCastleGreeting(this):null;this.mafiaFight=slug==='honkhub'?mountMafiaEncounter(this):null;this.ultra.apply();this.resize();if(this.lostSignal){
   progress(.90,'Preparing Midnight Run…');
   await this.lostSignal.prepare(midnight,progress);
  }
  progress(.97,'Almost there…');await this.renderer.compileAsync(this.scene,this.camera);await this.mountainStorm?.prepare(this.renderer,this.camera);await this.honkNews?.prepare(this.renderer);this.renderer.render(this.scene,this.camera);progress(1,'Welcome');
 }
 reset(){
  if(!this.config||!this.nav)return;this.lostSignal?.cancel();this.mafiaFight?.cancel();this.castleGreeting?.cancel();this.knockoutRecovery?.cancel();this.wardrobeAmbush?.cancel();this.mountainSki?.cancel();this.balloonTravel?.cancel();this.galleryLift?.cancel();this.helicopterFlight?.cancel();this.islandTransport?.cancel();this.camera.position.fromArray(this.config.spawn);const floor=this.floorAt(this.camera.position.x,this.camera.position.z,this.physics?this.config.spawn[1]-this.config.eye+.43:100,200);this.foot=floor??(this.config.spawn[1]-this.config.eye);this.camera.position.y=this.foot+this.config.eye;
  this.physics?.reset();this.mountainStorm?.reset();this.arenaCircus?.arrival.reset({x:this.config.spawn[0],z:this.config.spawn[2]});this.walkPosition=null;this.camera.lookAt(new THREE.Vector3(...this.config.look));this.yaw=this.camera.rotation.y;this.pitch=this.camera.rotation.x;this.motion.reset(this.yaw,this.pitch);this.clearWalkInput();
 }
 clearWalkInput(){const drag=this.drag;this.drag=null;this.keys.clear();this.stick.x=this.stick.y=0;this.motion.stop();this.touchStick?.reset();this.gameTaps?.reset();if(drag){const canvas=this.renderer.domElement;try{if(canvas.hasPointerCapture(drag.id))canvas.releasePointerCapture(drag.id)}catch{}}}
 setMode(mode){if(!this.bounds||this.mode===mode)return;this.lostSignal?.cancel();this.mafiaFight?.cancel();this.castleGreeting?.cancel();this.knockoutRecovery?.cancel();this.wardrobeAmbush?.cancel();this.mountainSki?.cancel();this.balloonTravel?.cancel();this.galleryLift?.cancel();this.helicopterFlight?.cancel();this.islandTransport?.cancel();this.clearWalkInput();this.desktopControls?.reset();this.mode=mode;this.controls.enabled=mode==='orbit';document.getElementById('knob').style.transform='';
  if(mode==='orbit'){
   this.walkPosition=this.camera.position.clone();this.walkRotation=this.camera.rotation.clone();const size=this.bounds.getSize(new THREE.Vector3());const center=this.bounds.getCenter(new THREE.Vector3());center.y=Math.max(.8,this.bounds.min.y+size.y*.55);this.controls.target.copy(center);const extent=Math.max(size.x,size.z,size.y*.8);this.camera.position.set(center.x+extent*.92,center.y+extent*.58,center.z+extent*1.25);this.controls.maxDistance=extent*3.8;this.controls.minDistance=extent*.08;this.camera.lookAt(center);this.controls.update();
  }else if(this.walkPosition){this.camera.position.copy(this.walkPosition);this.camera.rotation.copy(this.walkRotation);this.yaw=this.camera.rotation.y;this.pitch=this.camera.rotation.x;this.motion.reset(this.yaw,this.pitch);this.walkPosition=null}
 }
 setActive(value,{suspend=false}={}){this.honkNews?.setActive(value);if(!value){if(!suspend){this.lostSignal?.cancel();this.mafiaFight?.cancel();this.castleGreeting?.cancel();this.wardrobeAmbush?.cancel()}this.mountainSki?.cancel();this.mountainStorm?.stop();this.arenaCircus?.stop();this.galleryLift?.cancel();this.helicopterFlight?.cancel();this.islandTransport?.cancel()}this.active=value;if(!value)this.desktopControls?.reset();this.previous=0;this.clearWalkInput();if(value&&!this.frame){this.resize();this.frame=requestAnimationFrame(t=>this.tick(t))}else if(!value&&this.frame){cancelAnimationFrame(this.frame);this.frame=0}}
 floorAt(x,z,top,far=2){
  this.navRay.set(new THREE.Vector3(x,top,z),DOWN);this.navRay.near=0;this.navRay.far=far;
  let floor=null;if(this.floorIndex){const hit=this.floorIndex.rayIntersect(this.navRay.ray);if(hit&&hit.distance<=far)floor=hit.position.y}else floor=this.navRay.intersectObjects(this.padNav?[this.nav,this.padNav]:[this.nav],false)[0]?.point.y??null;
  for(const extension of [this.gallery,this.islandTransportWorld]){const cabin=extension?.floorAt?.(x,z,top,far);if(cabin!==null&&cabin!==undefined)floor=floor===null?cabin:Math.max(floor,cabin)}return floor;
 }
 canStand(x,z,floor){if(this.castleGreeting&&!this.castleGreeting.canStand(x,z,floor))return false;if(this.architectureCollision&&!this.architectureCollision.canStand(x,z,floor,this.config.eye))return false;if(this.islandTransportWorld&&!this.islandTransportWorld.canStand(x,z,floor))return false;if(this.arenaCircus&&!this.arenaCircus.canStand(x,z,floor,this.config.eye))return false;if(this.gallery&&!this.gallery.canStand(x,z,floor))return false;const r=.17,lo=floor+.22,hi=floor+this.config.eye-.12;for(const b of this.boxes){if(hi>b.min.y&&lo<b.max.y&&x>b.min.x-r&&x<b.max.x+r&&z>b.min.z-r&&z<b.max.z+r)return false}return true}
 stepTo(x,z){if(this.physics){const floor=this.physics.step(x,z,this.foot);if(floor===null)return false;this.camera.position.x=x;this.camera.position.z=z;this.foot=floor;return true}const floor=this.floorAt(x,z,this.foot+.49,1.2);if(floor===null||floor-this.foot>.48||this.foot-floor>.65||!this.canStand(x,z,floor))return false;this.camera.position.x=x;this.camera.position.z=z;this.foot=floor;return true}
 tick(time){this.frame=0;if(!this.active)return;const dt=Math.min((time-(this.previous||time))/1000,.08);this.previous=time;if(!this.ultra.active&&!this.lostSignal?.active)this.renderQuality?.update(dt);
  if(this.lostSignal?.render(dt)||this.mountainSki?.renderShop?.(dt)){this.frame=requestAnimationFrame(t=>this.tick(t));return}
  if(this.mafiaFight?.active){this.honkNews?.update(0,this);this.mafiaFight.update(dt);this.desktopControls?.update(dt);this.renderer.render(this.mafiaFight.active?this.mafiaFight.scene:this.scene,this.camera);this.frame=requestAnimationFrame(t=>this.tick(t));return}

  const skiing=this.mountainSki?.active;this.mountainSki?.update(dt);
  const ballooning=this.balloonTravel?.active;this.balloonTravel?.update(dt);
  const riding=this.galleryLift?.active;this.galleryLift?.update(dt);
  const flying=this.helicopterFlight?.active;this.helicopterFlight?.update(dt);
  const transporting=this.islandTransport?.active;this.islandTransport?.update(dt);
  const recovering=this.knockoutRecovery?.active;this.knockoutRecovery?.update(dt);this.wardrobeAmbush?.update(dt);const ambushed=this.wardrobeAmbush?.active;this.castleGreeting?.update(dt);const greeting=this.castleGreeting?.active;
  if(this.mode==='walk'&&this.nav&&!greeting&&!recovering&&!ambushed&&!riding&&!flying&&!transporting&&!ballooning&&!skiing&&!this.balloonTravel?.mapOpen&&!this.desktopControls?.menuOpen){
   let sx=this.stick.x+(this.keys.has('KeyD')||this.keys.has('ArrowRight')?1:0)-(this.keys.has('KeyA')||this.keys.has('ArrowLeft')?1:0),sy=-this.stick.y+(this.keys.has('KeyW')||this.keys.has('ArrowUp')?1:0)-(this.keys.has('KeyS')||this.keys.has('ArrowDown')?1:0);const length=Math.hypot(sx,sy);if(length>1){sx/=length;sy/=length}
   const motion=this.motion.update(dt,sx,sy,this.config.speed*1.3*((this.keys.has('ShiftLeft')||this.keys.has('ShiftRight'))?1.5:1));this.yaw=motion.yaw;this.pitch=motion.pitch;
   const {dx,dz}=motion;
   if(dx||dz){
    const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.055));for(let i=0;i<steps;i++){const x=dx/steps,z=dz/steps;if(!this.stepTo(this.camera.position.x+x,this.camera.position.z+z)){const a=this.stepTo(this.camera.position.x+x,this.camera.position.z);const b=this.stepTo(this.camera.position.x,this.camera.position.z+z);if(!a&&!b)break}}
   }
   if(this.physics){this.foot=this.physics.fall(this.camera.position.x,this.camera.position.z,this.foot,dt);if(this.foot<this.bounds.min.y-8)this.reset()}
   this.camera.position.y=this.physics&&!this.physics.grounded?this.foot+this.config.eye:THREE.MathUtils.damp(this.camera.position.y,this.foot+this.config.eye,17,dt);this.camera.rotation.set(this.pitch,this.yaw,0,'YXZ');
  }else if(this.mode==='walk'&&riding){this.motion.update(dt,0,0,0);this.yaw=this.motion.yaw;this.pitch=this.motion.pitch;this.camera.rotation.set(this.pitch,this.yaw,0,'YXZ')}else if(!greeting&&!recovering&&!ambushed&&!flying&&!transporting&&!ballooning&&!skiing)this.controls.update();for(const mixer of this.mixers||[])mixer.update(dt);this.arenaCrowd?.update(dt,this.camera);this.groypAir?.update(dt,this.mode==='walk'&&!ballooning?this.camera.position:null);this.arenaCircus?.update(dt,this.mode==='walk'?this.camera.position:null);this.winter?.update(dt,this.renderer.domElement.height);this.mountainStorm?.update(dt,this.mode==='walk'?this.camera.position:null);this.antiqueRoom?.updateLighting?.(this.camera.position,this.mode);this.desktopControls?.update(dt);this.honkNews?.update(dt,this);this.ultra.draw();this.frame=requestAnimationFrame(t=>this.tick(t));
 }
 gameAt(clientX,clientY){
  if(this.lostSignal?.active)return null;
  if(!this.active||this.mafiaFight?.active||this.mafiaFight?.loading||this.castleGreeting?.active||this.knockoutRecovery?.active||this.wardrobeAmbush?.active)return null;
  const r=this.renderer.domElement.getBoundingClientRect();const point=new THREE.Vector2((clientX-r.left)/r.width*2-1,-(clientY-r.top)/r.height*2+1);
  if(this.mode==='walk'&&this.antiqueRoom?.wardrobe?.pick(this.camera,point,[this.staticGroup,this.root].filter(Boolean)))return {action:'wardrobe-open',title:'Open wardrobe'};
  if(this.mode==='walk'){const tv=this.honkNews?.pick(this.camera,point,[this.staticGroup,this.root].filter(Boolean));if(tv)return tv}
  if(this.mode==='walk'&&this.balloonWorld?.canBoard(this.camera.position,this.foot)&&this.groypAir?.pick(this.camera,point))return {action:'balloon-map',title:'GROYP AIR flight desk'};
  if(this.mode==='walk'&&this.balloonWorld?.pick(this.camera,point,this.foot))return {action:'balloon-map',title:'Flight map'};
  const blockers=[this.staticGroup,this.root].filter(Boolean);
  return this.lostSignal?.pick(point,blockers)||this.arcadeTargets?.pick(this.camera,point,blockers,this.mode==='walk'&&this.slug!=='goat-mountain'?12:Infinity);
 }
 launchGame(clientX,clientY){
  if(this.mafiaFight?.active)return this.mafiaFight.shoot();
  if(this.castleGreeting?.active||this.knockoutRecovery?.active||this.wardrobeAmbush?.active||this.mountainSki?.active||this.balloonTravel?.active||this.galleryLift?.active||this.helicopterFlight?.active||this.islandTransport?.active)return;
  const game=this.gameAt(clientX,clientY);if(!game)return;
  // An intentional tap on the flight map/basket stops the walker first. A
  // held movement finger or residual velocity must not swallow this action.
  if(game.action==='lost-signal')return this.lostSignal.begin();
  if(game.action==='honk-news'){this.clearWalkInput();return this.honkNews?.interact(game.control)}
  if(game.action==='balloon-map'){this.clearWalkInput();return this.balloonTravel?.openMap()}
  if(Math.hypot(this.stick.x,this.stick.y)>.05||this.keys.size||Math.hypot(this.motion.vx,this.motion.vz)>.12)return;
  this.clearWalkInput();
  if(game.action==='wardrobe-open')return this.wardrobeAmbush?.begin();
  if(game.action==='honk'){
   const circus=this.arenaCircus;return circus?.honk(game.nose).then(ok=>{if(!ok&&this.active&&this.arenaCircus===circus&&circus.soundError){const hint=document.getElementById('hint');hint.textContent='Tap the nose again to enable the horn';hint.classList.remove('fade')}return ok});
  }
  const link=document.createElement('a');link.href=game.url;link.target='_blank';link.rel='noopener noreferrer';link.style.display='none';document.body.append(link);link.click();link.remove();
 }
 bindInput(){
  const canvas=this.renderer.domElement;canvas.style.touchAction='none';
  let lastHover=0;this.gameTaps=attachTapGesture(canvas,(x,y)=>this.launchGame(x,y),{enabled:e=>!(e?.pointerType==='mouse'&&this.desktopControls?.handlesMouse)&&this.active&&!!this.arcadeTargets&&!this.desktopControls?.locked&&!this.desktopControls?.menuOpen,tapPolicy:e=>this.slug==='arena'&&this.gameAt(e.clientX,e.clientY)?.action==='honk'?{distance:14,duration:800}:null,onHover:(x,y)=>{const now=performance.now();if(now-lastHover<100)return;lastHover=now;const game=this.gameAt(x,y);canvas.style.cursor=game?'pointer':'';canvas.title=game?(game.action==='honk'?game.title:'Open '+game.title):''}});
  this.host.addEventListener('keydown',e=>{if(e.key==='Enter'&&this.active&&this.arcadeTargets){const r=canvas.getBoundingClientRect();e.preventDefault();this.launchGame(r.left+r.width/2,r.top+r.height/2)}});
  canvas.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&this.desktopControls?.handlesMouse)return;if(!this.active||this.castleGreeting?.active||this.knockoutRecovery?.active||this.wardrobeAmbush?.active||this.mafiaFight?.active&&!this.mafiaFight.fighting||this.mode!=='walk'||this.desktopControls?.locked||this.desktopControls?.menuOpen||this.drag||(e.pointerType==='mouse'&&e.button!==0))return;this.drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId)});
  canvas.addEventListener('pointermove',e=>{if(!this.active||this.mafiaFight?.active&&!this.mafiaFight.fighting||this.desktopControls?.locked||this.desktopControls?.menuOpen||!this.drag||e.pointerId!==this.drag.id||this.mode!=='walk')return;const scale=e.pointerType==='mouse'?(this.desktopControls?.lookScale??1):1,dx=(e.clientX-this.drag.x)*scale,dy=(e.clientY-this.drag.y)*scale;if(this.mountainSki?.active)this.mountainSki.look(dx,dy);else this.motion.turn(dx,dy);this.drag.x=e.clientX;this.drag.y=e.clientY});
  const end=e=>{if(this.drag?.id===e.pointerId)this.drag=null};canvas.addEventListener('pointerup',end);canvas.addEventListener('pointercancel',end);canvas.addEventListener('lostpointercapture',end);
  window.addEventListener('keydown',e=>{if(e.defaultPrevented||e.target?.matches?.('input, textarea, select, [contenteditable="true"]')||this.desktopControls?.menuOpen||this.mafiaFight?.active&&!this.mafiaFight.fighting||!this.active||this.castleGreeting?.active||this.knockoutRecovery?.active||this.wardrobeAmbush?.active||this.mode!=='walk')return;if(/^(Key[WASD]|Arrow(Up|Down|Left|Right)|Shift(Left|Right))$/.test(e.code)||(this.helicopterFlight?.active&&/^(Space|KeyC)$/.test(e.code))||((this.islandTransport?.active||this.mountainSki?.active)&&e.code==='Space')){e.preventDefault();this.keys.add(e.code)}});window.addEventListener('keyup',e=>this.keys.delete(e.code));window.addEventListener('blur',()=>this.clearWalkInput());
  this.desktopControls=mountDesktopControls(this);
  this.touchStick=createTouchStick(document.getElementById('joystick'),document.getElementById('knob'),(x,y)=>{this.stick.x=x;this.stick.y=y});
  const codes={forward:'KeyW',back:'KeyS',left:'KeyA',right:'KeyD'};document.querySelectorAll('[data-move]').forEach(b=>{b.addEventListener('pointerdown',e=>{b.setPointerCapture(e.pointerId);this.keys.add(codes[b.dataset.move])});for(const event of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(event,()=>this.keys.delete(codes[b.dataset.move]))});
 }
 clear(){
  this.ultra.disable();
  this.lostSignal?.dispose();this.lostSignal=null;
  this.winter=null;
  this.honkNews?.dispose();this.honkNews=null;
  this.mafiaFight?.dispose();this.mafiaFight=null;
  this.desktopControls?.reset();
  this.castleGreeting?.dispose();this.castleGreeting=null;
  this.arenaCrowd?.dispose();this.arenaCrowd=null;
  this.groypAir?.dispose();this.groypAir=null;
  this.balloonTravel?.dispose();this.balloonTravel=null;this.balloonWorld?.dispose();this.balloonWorld=null;
  this.islandTransport?.dispose();this.islandTransport=null;this.islandTransportWorld=null;
  this.knockoutRecovery?.dispose();this.knockoutRecovery=null;this.wardrobeAmbush?.dispose();this.wardrobeAmbush=null;this.antiqueRoom?.dispose();this.antiqueRoom=null;
  this.mountainSki?.dispose();this.mountainSki=null;
  this.mountainStorm?.dispose();this.mountainStorm=null;this.mountainSnow=null;
  this.helicopterFlight?.dispose();this.helicopterFlight=null;this.galleryLift?.dispose();this.galleryLift=null;this.gallery=null;this.helicopter=null;
  this.helicopterCollision?.dispose();this.helicopterCollision=null;this.helicopterExplosion?.dispose();this.helicopterExplosion=null;
  if(this.padNav){this.padNav.geometry.dispose();this.padNav.material.dispose();this.padNav=null}
  this.architectureCollision?.dispose();this.architectureCollision=null;
  this.physics?.dispose();this.physics=null;this.floorIndex?.clear();this.floorIndex=null;this.walkCollision=null;if(this.stairNav){this.stairNav.geometry.dispose();this.stairNav.material.dispose();this.stairNav=null}
  if(this.arenaCircus){this.arenaCircus.dispose();this.arenaCircus=null}else this.arcadeTargets?.dispose();this.arcadeTargets=null;this.gameTaps?.reset();this.renderer.domElement.title='';this.renderer.domElement.style.cursor='';
  for(const mixer of this.mixers||[])mixer.stopAllAction();const geometries=new Set(),materials=new Set(),textures=new Set();for(const root of [this.root,this.staticGroup,this.clouds,this.nav,this.originalHonk?.scene]){if(!root)continue;root.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.isSkinnedMesh)o.skeleton.dispose();for(const m of o.material?(Array.isArray(o.material)?o.material:[o.material]):[]){materials.add(m);for(const v of Object.values(m))if(v?.isTexture&&v!==this.environment)textures.add(v)}});root.removeFromParent()}
  textures.forEach(t=>{t.dispose();if(t.source?.data?.close)t.source.data.close()});materials.forEach(m=>m.dispose());geometries.forEach(g=>g.dispose());this.root=this.staticGroup=this.clouds=this.nav=this.originalHonk=null;this.mixers=[];this.boxes=[];this.walkPosition=null;this.renderer.renderLists.dispose();
 }
}



// A repeatable, mipmapped height field for close-up material detail.
function surfaceGrain(renderer){
 const n=512,data=new Uint8Array(n*n*4);
 let seed=8324;
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const field=new Float32Array(n*n);
 for(let size=4;size<=512;size*=2){
  const grid=Float32Array.from({length:size*size},random);
  const sample=(i,j)=>grid[(i%size)+(j%size)*size];
  const weight=.32*Math.pow(4/size,.43);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const u=x*size/n,v=y*size/n,i=Math.floor(u),j=Math.floor(v);
   const a=THREE.MathUtils.smoothstep(u-i,0,1),b=THREE.MathUtils.smoothstep(v-j,0,1);
   field[x+y*n]+=weight*((1-b)*((1-a)*sample(i,j)+a*sample(i+1,j))+b*((1-a)*sample(i,j+1)+a*sample(i+1,j+1))-.5);
  }
 }
 for(let i=0;i<field.length;i++){
  data[4*i]=Math.round(255*(field[i]+.5));
  data[4*i+1]=Math.round(127+85*Math.sin((i%n)*Math.PI/8+field[i]*24)+42*(random()-.5));
  data[4*i+2]=Math.floor(256*random());data[4*i+3]=255;
 }
 const t=new THREE.DataTexture(data,n,n);
 t.wrapS=t.wrapT=THREE.RepeatWrapping;t.generateMipmaps=true;
 t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;
 t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());t.needsUpdate=true;
 return t;
}

// The viewer bakes static meshes in world space, so adjacent panels can share
// seamless detail even when the source model has no texture coordinates.
function finishSurface(m,grain,undo){
 if(!m.isMeshStandardMaterial||m.transparent||m.normalMap||m.bumpMap||m.map||m.emissiveMap)return;
 const name=(m.name||"").toLowerCase();
 if(/screen|text|sign|bulb|eye|face|skin|neon|cloud|flame|light|glow|honk|decal/.test(name))return;
 const kind=/wood|oak|plank|timber|walnut|mahogany|pinewood|bark/.test(name)?1:
  /snow|frost|powder|ice\b/.test(name)?2:
  m.metalness>.42||/gold|brass|steel|iron|chrome|metal|bronze/.test(name)?3:
  /rock|basalt|mortar|cliff|stone|slate|granite|brick|wall|masonry|pavement|sand|mountain|concrete|ground|plaster|marble|paver|gravel|terrain|roof|path/.test(name)?4:0;
 if(!kind)return;
 const compile=m.onBeforeCompile,key=m.customProgramCacheKey,baseKey=key.call(m);
 undo.push(()=>{m.onBeforeCompile=compile;m.customProgramCacheKey=key;m.needsUpdate=true});
 m.customProgramCacheKey=()=>baseKey+'-island-detail-'+kind;
 m.onBeforeCompile=function(shader,renderer){
  compile.call(this,shader,renderer);
  shader.uniforms.islandGrain={value:grain};
  shader.vertexShader='varying vec3 islandP;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   islandP=transformed;
   #include <project_vertex>`);
  shader.fragmentShader='uniform sampler2D islandGrain; varying vec3 islandP;\n'+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   vec3 w=abs(inverseTransformDirection(normal,viewMatrix));
   w*=w; w*=w; w/=max(dot(w,vec3(1.)),.001);
   vec3 q=islandP*${[0,'.62','1.35','1.1','.52'][kind]};
   vec3 grain=texture2D(islandGrain,q.zy).rgb*w.x+texture2D(islandGrain,q.xz).rgb*w.y+texture2D(islandGrain,q.xy).rgb*w.z-.5;
   float heightDetail=${['','grain.g*.00075+grain.r*.003','grain.b*.00046+grain.r*.002','grain.g*.00012+grain.b*.00005','grain.r*.009+grain.b*.00065'][kind]};
   vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
   vec3 tx=cross(dy,normal),ty=cross(normal,dx);
   float detG=dot(dx,tx);
   vec3 slope=(dFdx(heightDetail)*tx+dFdy(heightDetail)*ty)*sign(detG)/max(abs(detG),1.e-9);
   normal=normalize(normal-slope/(1.+length(slope)*2.));
   diffuseColor.rgb*=1.+${['','grain.g*.29+grain.r*.55','grain.r*.26+grain.b*.07','grain.r*.13','grain.r*.74+grain.b*.105'][kind]};
   roughnessFactor=clamp(roughnessFactor+grain.r*.2+grain.b*.07,.075,1.);
  `);
 };
 m.needsUpdate=true;
}

function mountUltra(viewer,sun){
 const {renderer,renderQuality}=viewer;
 const mobile=renderQuality.mobile,shadow=sun.shadow,undo=[];
 const button=document.createElement('button');
 button.id='ultra';button.type='button';button.title='Ultra graphics · higher battery use';
 button.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 9l5-6h8l5 6-9 12zM3 9h18M8 3l4 6 4-6M12 9v12"/></svg>Ultra';
 const style=document.createElement('style');
 style.textContent=`
 #world .view-switch #ultra{position:absolute;right:0;top:calc(100% + 12px);display:flex;align-items:center;justify-content:center;gap:6px;min-height:40px;padding:7px 13px;font-size:13px;border-radius:14px;border:2px solid #ffe2a3;background:#fff6df;color:#65422c;box-shadow:0 2px 0 1px #955024,0 4px 9px #44211330;touch-action:manipulation}
 #world .view-switch #ultra[aria-pressed=true]{background:linear-gradient(#dd3c50,#a3102d);color:#fff8d7;box-shadow:0 2px 0 1px #7e1628,0 0 13px #ffc76280}
 #ultra svg{width:18px;height:18px;stroke-width:2}
 #ultra[aria-pressed=true] svg{fill:#ffce50;stroke:#fff5be}
 `;
 document.head.append(style);document.querySelector('.view-switch').append(button);
 let enabled=false,grain=null,active=false,film=null;
 const storage='honk-ultra-v1';
 try{enabled=localStorage.getItem(storage)==='on'}catch{}
 const sync=()=>button.setAttribute('aria-pressed',String(enabled));
 sync();
 function resolution(w,h){
  if(!active)return;
  const limit=renderer.capabilities.maxTextureSize;
  const ratio=Math.min(Math.max(2,devicePixelRatio),3,Math.sqrt((mobile?4800000:10000000)/(w*h)),limit/Math.max(w,h));
  if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio);
 }
 function disable(){
  if(!active)return;
  active=false;
  film?.dispose();film=null;
  while(undo.length)undo.pop()();
  sun.castShadow=false;renderer.shadowMap.enabled=false;
  shadow.map?.dispose();shadow.map=null;
  renderQuality.configure(viewer.config.pixelRatio||1.6);
 }
 function apply(){
  disable();
  if(!enabled||!viewer.staticGroup)return;
  active=true;
  grain??=surfaceGrain(renderer);
  const materials=new Set(),textures=new Set();
  viewer.staticGroup.traverse(o=>{
   if(o.isMesh&&!materials.has(o.material)){
    materials.add(o.material);finishSurface(o.material,grain,undo);
   }
  });
  for(const group of [viewer.root,viewer.staticGroup])group.traverse(o=>{
   if(!o.isMesh)return;
   const mats=Array.isArray(o.material)?o.material:[o.material];
   if(!mats.some(m=>!m.transparent&&m.depthWrite&&m.colorWrite))return;
   const {castShadow,receiveShadow}=o;
   undo.push(()=>{o.castShadow=castShadow;o.receiveShadow=receiveShadow});
   o.castShadow=o.receiveShadow=true;
   for(const m of mats)for(const t of [m.map,m.normalMap,m.roughnessMap,m.metalnessMap,m.aoMap]){
    if(!t||textures.has(t)||t.isVideoTexture||t.isRenderTargetTexture)continue;
    textures.add(t);
    const old=t.anisotropy,max=renderer.capabilities.getMaxAnisotropy();
    if(max>old){
     undo.push(()=>{t.anisotropy=old;t.needsUpdate=true});
     t.anisotropy=max;t.needsUpdate=true;
    }
   }
  });
  const sunPos=sun.position.clone();
  undo.push(()=>sun.position.copy(sunPos));
  sun.position.set(-24.5,22,50);
  const hemi=viewer.scene.children.find(o=>o.isHemisphereLight);
  if(!viewer.antiqueRoom&&!viewer.mountainStorm&&hemi){
   const power=hemi.intensity;undo.push(()=>hemi.intensity=power);hemi.intensity*=.75;
  }
  const size=Math.min(mobile?2048:4096,renderer.capabilities.maxTextureSize);
  shadow.mapSize.set(size,size);
  Object.assign(shadow.camera,{left:-23,right:23,bottom:-23,top:23,near:.5,far:105});
  shadow.camera.updateProjectionMatrix();
  shadow.bias=-.00012;shadow.normalBias=.027;shadow.radius=mobile?1.5:2.5;
  shadow.intensity=.88;sun.castShadow=true;
  renderer.shadowMap.type=THREE.PCFShadowMap;
  renderer.shadowMap.enabled=true;renderer.shadowMap.needsUpdate=true;
  film=islandFilm(viewer);
  viewer.resize();
 }
 button.addEventListener('click',()=>{
  enabled=!enabled;sync();
  try{localStorage.setItem(storage,enabled?'on':'off')}catch{}
  apply();
 });
 renderer.domElement.addEventListener('webglcontextlost',()=>{
  enabled=false;sync();disable();try{localStorage.removeItem(storage)}catch{}
 });
 function draw(){
  if(film){
   try{film.draw();return}
   catch(error){
    console.warn('Ultra effects unavailable',error);
    renderer.setRenderTarget(null);film.dispose();film=null;
   }
  }
  renderer.render(viewer.scene,viewer.camera);
 }
 return {apply,disable,resolution,draw,get active(){return active}};
}

// Linear scene colour and depth are shared by all the lens and contact passes.
function islandFilm(v){
 const {renderer:r,scene,camera}=v;
 const hdr=r.extensions.has('EXT_color_buffer_float')||r.extensions.has('EXT_color_buffer_half_float');
 const type=hdr?THREE.HalfFloatType:THREE.UnsignedByteType;
 const main=new THREE.WebGLRenderTarget(1,1,{type,depthTexture:new THREE.DepthTexture(1,1,THREE.UnsignedIntType)});
 const small=()=>new THREE.WebGLRenderTarget(1,1,{type,depthBuffer:false});
 const bright=small(),soft=small(),wide=small();
 const quad=new THREE.PlaneGeometry(2,2),screen=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
 const common={
  image:{value:main.texture},depthImage:{value:main.depthTexture},pixel:{value:new THREE.Vector2()},
  glow:{value:soft.texture},halo:{value:wide.texture},sunUV:{value:new THREE.Vector3()},
  lens:{value:new THREE.Vector4()},hazeStart:{value:0},weather:{value:1}
 };
 function pass(fragmentShader,extra={}){
  const material=new THREE.ShaderMaterial({uniforms:{...common,...extra},depthTest:false,depthWrite:false,
   vertexShader:'varying vec2 p; void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}',
   fragmentShader:`
   varying vec2 p;
   uniform sampler2D image,depthImage,glow,halo;
   uniform vec2 pixel;
   uniform vec3 sunUV;
   uniform vec4 lens;
   uniform float hazeStart,weather;
   `+fragmentShader});
  const mesh=new THREE.Mesh(quad,material);mesh.frustumCulled=false;return mesh;
 }
 const extract=pass(`
  vec3 highlight(vec2 uv){
   vec3 c=texture2D(image,uv).rgb;
   float peak=max(c.r,max(c.g,c.b));
   float k=smoothstep(${hdr?'0.91,2.1':'0.74,1.0'},peak);
   return min(c,vec3(5.))*k;
  }
  void main(){
   vec2 d=pixel*.86;
   vec3 c=highlight(p+d)+highlight(p-d)+highlight(p+vec2(d.x,-d.y))+highlight(p+vec2(-d.x,d.y));
   gl_FragColor=vec4(c*.25,1.);
  }`);
 const blur=pass(`
  uniform sampler2D src;
  uniform vec2 stepUV;
  void main(){
   vec3 c=texture2D(src,p).rgb*4.;
   c+=texture2D(src,p+stepUV).rgb+texture2D(src,p-stepUV).rgb;
   vec2 d=stepUV*vec2(1.,-1.);
   c+=texture2D(src,p+d).rgb+texture2D(src,p-d).rgb;
   gl_FragColor=vec4(c*.125,1.);
  }`,{src:{value:null},stepUV:{value:new THREE.Vector2()}});
 const composite=pass(`
  // Filter across high-contrast edges while keeping fine surface grain intact.
  float luma(vec3 c){float y=dot(c,vec3(.25,.60,.15));return y/(1.+y);}
  vec3 smoothEdge(vec3 center){
   vec2 dx=vec2(pixel.x,0.),dy=vec2(0.,pixel.y);
   vec3 n=texture2D(image,p+dy).rgb,s=texture2D(image,p-dy).rgb;
   vec3 e=texture2D(image,p+dx).rgb,w=texture2D(image,p-dx).rgb;
   float a=luma(n),b=luma(s),c=luma(e),d=luma(w),m=luma(center);
   float lo=min(m,min(min(a,b),min(c,d))),hi=max(m,max(max(a,b),max(c,d)));
   if(hi-lo<.068)return center;
   vec2 g=vec2(c-d,a-b);
   vec2 t=vec2(-g.y,g.x)/max(.04,length(g))*pixel*.72;
   vec3 along=.5*(texture2D(image,p+t).rgb+texture2D(image,p-t).rgb);
   float thin=abs((a+b+c+d)*.25-m)/max(.001,hi-lo);
   vec3 filtered=mix(along,(n+s+e+w)*.25,clamp(thin*.82,.1,.63));
   return mix(center,filtered,.75*smoothstep(.068,.245,hi-lo));
  }
  float zAt(vec2 uv){
   return lens.x/(1.-texture2D(depthImage,uv).r*lens.y);
  }
  float contact(float z,vec2 offset,float range){
   float a=z-zAt(p+offset),b=z-zAt(p-offset);
   float d=min(a,b);
   float curve=(a+b)/range;
   return smoothstep(.025,.48,curve)*(1.-smoothstep(.6,1.7,max(abs(a),abs(b))/range))
     *(0.68+0.32*smoothstep(.0,.1,d/range));
  }
  void main(){
   float z=zAt(p);
   vec3 c=smoothEdge(texture2D(image,p).rgb);
   vec2 toSun=sunUV.xy-p;
   float dist=length(toSun*vec2(lens.w,1.));
   float sky=step(.999998,texture2D(depthImage,p).x);
   if(sky<.5){
    float range=clamp(z*.037,.13,.95);
    vec2 radius=pixel*clamp(lens.z*range/z,3.,44.);
    float a=contact(z,radius*vec2(.24,.04),range)+contact(z,radius*vec2(-.06,.30),range)
     +contact(z,radius*vec2(.32,.37),range)+contact(z,radius*vec2(-.52,.35),range)
     +contact(z,radius*vec2(.83,.15),range)+contact(z,radius*vec2(-.16,.94),range);
    c*=exp(-vec3(.134,.116,.096)*a);
    float fog=1.-exp(-.009*max(0.,z-hazeStart));
    vec3 air=mix(vec3(.40,.56,.77),vec3(.96,.72,.47),sunUV.z*exp(-dist*3.));
    c=mix(c,air,min(.63,fog)*weather);
   }
   vec3 bloom=texture2D(glow,p).rgb*.072+texture2D(halo,p).rgb*.094;
   c+=bloom*(1.-.7*sky);
   if(sunUV.z>.001&&dist<.84){
    float visibility=0.;
    float jitter=fract(52.982*fract(dot(floor(gl_FragCoord.xy*.5),vec2(.06711,.00583))));
    for(int i=0;i<12;i++){
     vec2 coord=p+toSun*(.075+.077*(float(i)+jitter));
     visibility+=step(.999998,texture2D(depthImage,coord).r);
    }
    float rays=sunUV.z*visibility/12.*(1.-smoothstep(.22,.84,dist));
    c+=vec3(1.,.68,.34)*rays*(.17*exp(-dist*3.)+1.65*exp(-dist*35.));
   }
   // Subtle optical ghosts vanish as soon as the sun passes behind geometry.
   if(sunUV.z>.0&&texture2D(depthImage,sunUV.xy).r>.999998){
    vec2 axis=sunUV.xy-.5;
    vec2 aspect=vec2(lens.w,1.);
    float r1=length((p-.5+axis*.62)*aspect);
    float r2=length((p-.5+axis*1.14)*aspect);
    float glare=exp(-abs(toSun.y)*220.-abs(toSun.x)*10.);
    c+=sunUV.z*(vec3(1.,.68,.31)*glare*.28+
     vec3(.085,.045,.012)*(1.-smoothstep(.03,.09,r1))+
     vec3(.013,.054,.059)*exp(-abs(r2-.063)*140.));
   }
   vec2 edge=p-.5;
   c*=1.-.32*dot(edge,edge);
   gl_FragColor=vec4(c,1.);
   #include <tonemapping_fragment>
   vec3 color=gl_FragColor.rgb;
   float y=dot(color,vec3(.2126,.7152,.0722));
   color=mix(vec3(y),color,1.065);
   color+=vec3(-.007,.004,.017)*(1.-smoothstep(.03,.45,y))+vec3(.018,.006,-.011)*smoothstep(.45,.96,y);
   gl_FragColor.rgb=clamp((color-.24)*1.055+.24,0.,1.);
   #include <colorspace_fragment>
  }`);
 const dir=new THREE.Vector3(),size=new THREE.Vector2();
 const originalEnv=scene.environment;
 let probe=null,first=true;
 function reflect(){
  if(!hdr)return;
  const cube=new THREE.WebGLCubeRenderTarget(128,{type,generateMipmaps:false});
  const eye=new THREE.CubeCamera(.15,150,cube);
  eye.position.fromArray(v.config.spawn);
  if(v.slug==='goat-mountain')eye.position.set(0,16,1.8);
  const filter=new THREE.PMREMGenerator(r);
  const update=r.shadowMap.autoUpdate;
  try{
   r.shadowMap.autoUpdate=false;
   eye.update(r,scene);
   probe=filter.fromCubemap(cube.texture);
   scene.environment=probe.texture;
  }finally{
   r.shadowMap.autoUpdate=update;
   cube.dispose();filter.dispose();r.setRenderTarget(null);
  }
 }
 function renderQuad(mesh,target){r.setRenderTarget(target);r.render(mesh,screen)}
 function spread(source,out,amount){
  blur.material.uniforms.src.value=source.texture;
  blur.material.uniforms.stepUV.value.set(amount/source.width,amount/source.height);
  renderQuad(blur,out);
 }
 function draw(){
  r.getDrawingBufferSize(size);
  const w=size.x,h=size.y;
  if(w<2||h<2)return;
  if(main.width!==w||main.height!==h){
   main.setSize(w,h);
   bright.setSize(Math.ceil(w/4),Math.ceil(h/4));soft.setSize(bright.width,bright.height);
   wide.setSize(Math.ceil(w/12),Math.ceil(h/12));
   common.pixel.value.set(1/w,1/h);
  }
  if(first){first=false;reflect()}
  r.setRenderTarget(main);r.render(scene,camera);
  const weather=THREE.MathUtils.clamp((scene.backgroundIntensity-.3)/.7,0,1);
  common.weather.value=weather;
  dir.set(-.49,.28,1.).normalize().transformDirection(camera.matrixWorldInverse);
  const facing=-dir.z;
  dir.applyMatrix4(camera.projectionMatrix);
  common.sunUV.value.set(dir.x*.5+.5,dir.y*.5+.5,
   facing>.1?weather*(1.-THREE.MathUtils.smoothstep(Math.max(Math.abs(dir.x),Math.abs(dir.y)),.91,1.09)):0);
  common.hazeStart.value=v.mode==='orbit'?Math.max(4,camera.position.distanceTo(v.controls.target)-11):5;
  common.lens.value.set(camera.near,1-camera.near/camera.far,h*.5*camera.projectionMatrix.elements[5],w/h);
  renderQuad(extract,bright);spread(bright,soft,1.25);spread(soft,wide,2.7);
  renderQuad(composite,null);
 }
 function dispose(){
  scene.environment=originalEnv;probe?.dispose();
  for(const target of [main,bright,soft,wide])target.dispose();
  for(const mesh of [extract,blur,composite])mesh.material.dispose();
  quad.dispose();
 }
 return {draw,dispose};
}
