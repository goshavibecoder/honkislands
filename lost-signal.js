import {eveningSky,streetLights,frameBudget,skyline,spray} from './district-evening.js?v=214';
import {crewMotion} from './district-crew.js?v=211';
import {mountHUD,cameraSettings} from './district-hud.js?v=214';
import {windowEffects} from './district-glass.js?v=212';
import {districtPasses} from './district-render.js?v=211';
import {prefetchProps} from './district-props.js?v=206';
import {buildTraffic} from './district-motion.js?v=213';
import {loadDriverArmWeights} from './original-honk-driver-weights.js?v=180';
import {installDriverVolumeSkin} from './driver-volume-skin.js?v=180';
import {buildDistrict,warmArchitecture,releaseArchitectureImages} from './district-architecture.js?v=213';
import * as THREE from 'three';
import {makeCabinet} from './lost-signal-scene.js?v=202';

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

// Alternate topology for the existing HONK mesh. Vertices and UV seams
// are shared with the full-resolution character. Deltas use zig-zag varints.
let topology,coarseIndex;
function warmTopology(){
 return topology??=fetch('./assets/street-reflection-213.bin').then(async r=>{
  if(!r.ok)throw Error('Reflection mesh unavailable');
  const bytes=new Uint8Array(await r.arrayBuffer());
  const count=new DataView(bytes.buffer).getUint32(0,true);
  if(count!==204996)throw Error('Unexpected reflection topology');
  const ix=new Uint32Array(count);
  let cursor=4,value=0;
  for(let i=0;i<count;i++){
   let bits=0,shift=0,b;
   do{
    if(cursor>=bytes.length||shift>21)throw Error('Invalid reflection index');
    b=bytes[cursor++];bits|=(b&127)<<shift;shift+=7;
   }while(b&128);
   value+=(bits>>>1)^-(bits&1);
   if(value<0||value>=204147)throw Error('Invalid reflection vertex');
   ix[i]=value;
  }
  coarseIndex=ix;
 }).catch(e=>{console.warn(e);topology=null});
}
let carAsset,readyCar;
function warmCar(){
 return carAsset??=fetch('./assets/aventador-v203.bin').then(r=>{
  if(!r.ok)throw Error('Car mesh unavailable');return r.arrayBuffer();
 }).then(data=>readyCar=data).catch(e=>{console.warn(e);carAsset=null;return null});
}
// Start the district requests in parallel with the island, once per visit.
export function warmMidnight(){
 return Promise.allSettled([warmCar(),warmTopology(),warmArchitecture(),warmDistrict('crew').decode(),prefetchProps()]);
}
export function mountLostSignal(viewer){
 const {cabinet,screen,portal,cracks,bounds}=makeCabinet(viewer.root);
 const host=document.getElementById('world'),hud=document.createElement('section');
 hud.className='signal-hud';hud.hidden=true;
 hud.innerHTML=`<div class="signal-shade"></div>
 <header><button type="button" class="leave-night">‹ Arcade</button>
  <output></output></header>`;
 host.append(hud);
 const shade=hud.querySelector('.signal-shade');
 hud.querySelector('output').textContent='MIDNIGHT RUN';
 hud.querySelector('.leave-night').onclick=cancel;
 const camera=viewer.camera,player=camera.position,carol=document.getElementById('holiday-carol');
 const ray=new THREE.Raycaster(),center=screen.getWorldPosition(new THREE.Vector3());
 const front=cabinet.getWorldDirection(new THREE.Vector3());
 const approach=center.clone().addScaledVector(front,.95);
 const facing=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),cabinet.rotation.y);
 let district,saved,audio,phase='',age;
 function createAudio(){
  if(audio)return;
  try{
   const Audio=window.AudioContext||window.webkitAudioContext;
   if(Audio){audio=new Audio();void audio.suspend().catch(()=>{})}
  }catch{}
 }
 async function prepare(assets,progress){
  const r=viewer.renderer,shadow=r.shadowMap.enabled,ratio=r.getPixelRatio();
  try{
   await assets;
   createAudio();
   district=nightDistrict(viewer,hud,tone,cancel,audio);
   progress(.93,'Lighting the streets…');
   r.shadowMap.enabled=true;
   await district.prepare();
  }catch(error){
   console.warn('District warmup incomplete',error);
  }finally{
   r.shadowMap.enabled=shadow;r.shadowMap.needsUpdate=true;
   if(r.getPixelRatio()!==ratio)r.setPixelRatio(ratio);
  }
 }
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

 function setPhase(value){
  age=0;phase=value;hud.hidden=!value;
  host.classList.toggle('signal-active',!!value);
  viewer.clearWalkInput();
 }
 function keydown(e){
  if(!phase||!viewer.active||e.altKey||e.ctrlKey||e.metaKey)return;
  if(phase==='district')district.key(e);
  else if(e.code==='Escape'){cancel();e.preventDefault();e.stopImmediatePropagation()}
 }
 window.addEventListener('keydown',keydown,true);
 function begin(){
  if(phase||!viewer.active||viewer.mode!=='walk'||viewer.desktopControls?.menuOpen)return;

  createAudio();if(audio)void audio.resume().catch(()=>{});
  viewer.desktopControls?.reset();
  saved={position:player.clone(),rotation:camera.quaternion.clone(),fov:camera.fov,
   yaw:viewer.yaw,pitch:viewer.pitch,muted:carol.muted};
  saved.ratio=viewer.renderer.getPixelRatio();
  carol.muted=true;
  saved.shadow=viewer.renderer.shadowMap.enabled;
  tone(53,1260,1.7);tone(309,47,.42,1.48);
  shade.style.opacity='0';
  setPhase('pull');
 }
 function cancel(){
  if(!phase)return;
  district?.pause();
  viewer.renderer.shadowMap.enabled=saved.shadow;
  viewer.renderer.shadowMap.needsUpdate=true;
  setPhase('');
  player.copy(saved.position);camera.quaternion.copy(saved.rotation);
  camera.fov=saved.fov;camera.updateProjectionMatrix();
  viewer.motion.reset(saved.yaw,saved.pitch);
  if(viewer.renderer.getPixelRatio()!==saved.ratio)viewer.renderer.setPixelRatio(saved.ratio);
  viewer.resize();
  carol.muted=saved.muted;
  portal.uniforms.time.value=-1;cracks.visible=true;
  if(audio)void audio.suspend().catch(()=>{});
  saved=null;
 }
 function render(dt){
  if(!phase)return false;
  viewer.desktopControls?.update(dt);
  if(viewer.desktopControls?.menuOpen){district?.stop();return true}
  if(phase==='district'){district.draw(dt);return true}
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
    setPhase('district');
    try{
     viewer.renderer.shadowMap.enabled=true;
     district??=nightDistrict(viewer,hud,tone,cancel,audio);
     district.start();district.draw(0);
    }
    catch(error){console.error(error);cancel()}
   }
  }
  return true;
 }
 return {bounds,pick,begin,cancel,render,prepare,get active(){return !!phase},
  get cinematic(){return !!phase},
  dispose(){cancel();district?.dispose();district=null;releaseArchitectureImages();
   if(audio){void audio.close().catch(()=>{});audio=null}
   window.removeEventListener('keydown',keydown,true);hud.remove();disposeMeshes(cabinet)}
 };
}

const districtImages=new Map();
function warmDistrict(name){
 if(!districtImages.has(name)){
  const img=new Image();
  img.onerror=()=>districtImages.delete(name);
  img.src='./assets/'+name+'-v201.webp';
  districtImages.set(name,img);
 }
 return districtImages.get(name);
}

import {createOriginalHonkActor} from './original-honk-actors.js?v=180';
import {mergeGeometries} from './vendor/BufferGeometryUtils.js';

function nightDistrict(viewer,hud,tone,leave,audio){
 let engine,volume,filter,engineOn=false;
 if(audio){
  engine=audio.createOscillator();volume=audio.createGain();
  filter=audio.createBiquadFilter();filter.frequency.value=195;
  const partials=new Float32Array([0,.53,.33,.42,.14,.13,.26,.03,.135,.11,.021,.059,.08,.029,.014,.032,.018]);
  const wave=audio.createPeriodicWave(new Float32Array(partials.length),partials);
  engine.setPeriodicWave(wave);engine.frequency.value=42;volume.gain.value=0;
  engine.connect(filter);filter.connect(volume);volume.connect(audio.destination);engine.start();
 }
 const T=THREE,V=T.Vector3,pi=Math.PI,tau=2*pi,clamp=T.MathUtils.clamp;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(65,1,.045,230);
 scene.fog=new T.FogExp2(0x81879f,.0122);
 scene.environment=viewer.environment;scene.environmentIntensity=.225;
 scene.add(new T.HemisphereLight(0xb2caff,0x97747c,1.04));
 const sun=new T.DirectionalLight(0xffc397,2.94);sun.position.set(-3.42,21.6,-60);scene.add(sun);
 
 let seed=738;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const group=(p,x=0,y=0,z=0)=>{const g=new T.Group();p.add(g);g.position.set(x,y,z);return g};
 function mesh(p,geo,m,x,y,z){const o=new T.Mesh(geo,m);p.add(o);o.position.set(x,y,z);return o}
 const flat=c=>new T.MeshBasicMaterial({color:c,toneMapped:false});
 const dark=0x171829,teal=0x43fff2,pink=0xff386d,gold=0xffc956,cream=0xffefcd;
 const city=group(scene);
 const loadTexture=path=>{
  const img=warmDistrict(path),t=new T.Texture();
  const ready=()=>{if(t.image)t.dispose();t.image=img;t.needsUpdate=true};
  if(img.naturalWidth)ready();
  else {
   const tile=document.createElement('canvas');tile.width=tile.height=1;
   const ctx=tile.getContext('2d');ctx.fillStyle='#524943';ctx.fillRect(0,0,1,1);
   t.image=tile;t.needsUpdate=true;img.addEventListener('load',ready,{once:true});
  }
  t.colorSpace=T.SRGBColorSpace;t.anisotropy=Math.min(16,viewer.renderer.capabilities.getMaxAnisotropy());return t;
 };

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
 
 function paint(w,h,fn){
  const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=Math.min(12,viewer.renderer.capabilities.getMaxAnisotropy());return t;
 }
 const sky=mesh(scene,new T.SphereGeometry(160,48,32),eveningSky(),0,0,0);
 skyline(scene);
 const quality=frameBudget(viewer.renderQuality.mobile);
 const roadSize=viewer.ultra.active?4096:2048;
 const road=paint(roadSize,roadSize,(c,w,h)=>{
  c.fillStyle='#343739';c.fillRect(0,0,w,h);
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
  // Drain covers, storm grates and worn wheel paths in the asphalt atlas.
  for(let pass=0;pass<2;pass++){
   for(const x of [-32,0,32])for(const z of [-16,16]){
    c.save();c.translate(x+1.46,z+1.84);
    c.beginPath();c.arc(0,0,.433,0,Math.PI*2);c.fillStyle='#181d22';c.fill();
    for(let j=0;j<6;j++){
     c.lineWidth=.022;c.strokeStyle=j===0?'#646054':'#393c3d';
     c.beginPath();c.arc(0,0,.383-j*.061,0,Math.PI*2);c.stroke();
    }
    c.restore();
    for(const side of [-1,1]){
     c.fillStyle='#14171a';c.fillRect(x+side*4.68-.168,z-5,.336,.884);
     for(let j=0;j<10;j++){c.fillStyle='#4b4b46';c.fillRect(x+side*4.68-.152,z-4.98+j*.088,.304,.032)}
    }
   }
   c.rotate(Math.PI/2);
  }
  for(let i=0;i<130;i++){
   let x=rand()*76-38,z=rand()*76-38;
   let g=c.createRadialGradient(x,z,0,x,z,4);g.addColorStop(0,i%2?'#1b191640':'#161a1e38');g.addColorStop(1,'#27264200');c.fillStyle=g;c.fillRect(x-4,z-4,8,8);
  }
 });
 const mirror=new T.WebGLRenderTarget(1,1,{depthBuffer:true}),eye=camera.clone();
 const rough=paint(512,512,(c,w,h)=>{
  const buf=c.createImageData(w,h);
  for(let i=0;i<buf.data.length;i+=4){buf.data[i]=rand()*255;buf.data[i+1]=rand()*255;buf.data[i+2]=rand()*255;buf.data[i+3]=255}
  c.putImageData(buf,0,0);
 });
 rough.colorSpace=T.NoColorSpace;rough.wrapS=rough.wrapT=T.RepeatWrapping;
 const headPose=new T.Vector4(),headGlow={value:0};
 const ground=mesh(scene,new T.PlaneGeometry(80,80),new T.ShaderMaterial({
  uniforms:{headPose:{value:headPose},headGlow,road:{value:road},reflection:{value:mirror.texture},grain:{value:rough},time:{value:0}},
  vertexShader:`varying vec2 st;varying vec4 proj;varying vec3 world;
   void main(){st=uv;world=(modelMatrix*vec4(position,1.)).xyz;proj=projectionMatrix*viewMatrix*vec4(world,1.);gl_Position=proj;}`,
  fragmentShader:`varying vec2 st;varying vec4 proj;varying vec3 world;
   uniform sampler2D road,reflection,grain;uniform float time,headGlow;uniform vec4 headPose;
   void main(){
    vec2 uv=proj.xy/proj.w*vec2(.5,-.5)+.5;
    vec2 q=world.xz;
    vec3 sand=texture2D(grain,q*.085).rgb-.5;
    float wet=texture2D(grain,q*.00076).r*.7+texture2D(grain,q*.0027).b*.3;
    float puddle=smoothstep(.35,.63,wet+sand.x*.083);
    // Worn tracks and shallow seams break up the broad specular patches.
    vec2 block=abs(mod(q+16.,32.)-16.);
    float lane=min(block.x,block.y);
    float track=exp(-18.*pow(abs(abs(lane-2.33)-.87),2.));
    puddle=clamp(puddle-.18*track+.095,0.,1.);
    vec2 ripples=(sand.xy+.34*(texture2D(grain,q*.013).xy-.5))*mix(.02,.004,puddle);
    // Small concentric rings where runoff strikes wet pavement.
    if(puddle>.35){
     vec2 cell=q*1.75;
     vec3 phase=texture2D(grain,(floor(cell)+.5)/512.).rgb;
     float age=fract(time*.81+phase.r*7.);
     vec2 offset=fract(cell)-.2-.6*phase.gb;
     float dist=length(offset);
     float wave=dist-age*.37;
     ripples+=offset*.023*sin(wave*109.)*exp(-98.*wave*wave)*(1.-age)*puddle*step(.57,phase.g);
    }
    uv+=ripples;
    vec3 refl=texture2D(reflection,uv).rgb*.4;
    for(int i=1;i<=3;i++){
     vec2 o=vec2(.0006,.0031)*float(i)*(2.1-puddle);
     refl+=.1*(texture2D(reflection,uv+o).rgb+texture2D(reflection,uv-o).rgb);
    }
    float fresnel=pow(1.-abs(normalize(cameraPosition-world).y),3.);
    vec3 base=texture2D(road,st).rgb;
    float paint=smoothstep(.1,.35,max(base.r,base.g));
    base*=.68+sand.r*.62+sand.g*.39+texture2D(grain,q*.005).r*.27;
    base*=vec3(.78,.86,1.03)*(1.-.086*track);
    float level=(.079+.36*puddle+.23*fresnel)*(1.-.78*paint);
    // Ground pools match the lamp positions in world space.
    vec2 lamp=abs(q)-vec2(27.,abs(q.y)>16.?27.:5.);
    vec2 shop=abs(q)-16.;
    vec2 frontage=vec2(max(abs(shop.x),abs(shop.y))-10.8,min(abs(shop.x),abs(shop.y)));
    float glow=.205*exp(-dot(lamp,lamp)*.111)+.095*exp(-dot(frontage,frontage*vec2(.44,.041)));
    base+=glow*vec3(1.,.47,.175)*(.86+sand.b*.31);
    if(headGlow>.001){
     vec2 delta=q-headPose.xy;
     float ahead=-dot(delta,headPose.zw);
     float side=abs(dot(delta,vec2(headPose.w,-headPose.z)));
     float cone=1.-smoothstep(.9,1.8,abs(side-.65)/max(.7,.68+.145*ahead));
     float fall=smoothstep(1.8,3.,ahead)*(1.-smoothstep(4.,12.,ahead));
     base+=headGlow*cone*fall*vec3(.22,.29,.39)*(.77+sand.z*.24);
    }
    gl_FragColor=vec4(base*(1.-level)+refl*level,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 }),0,0,0);
 ground.rotation.x=-pi/2;
 const asphaltShade=mesh(scene,new T.PlaneGeometry(80,80),new T.ShadowMaterial({color:0x0a1220,opacity:.42,depthWrite:false}),0,.004,0);
 asphaltShade.rotation.x=-pi/2;asphaltShade.receiveShadow=true;asphaltShade.renderOrder=-2;asphaltShade.layers.set(1);
 // Capture the street once for the bodywork, without the player's car in its own reflection.
 let streetProbe=null,probeTried=false;
 function paintReflections(r,warming=false){
  if(probeTried||!cars.every(c=>c.model)||(!warming&&clock<.18))return;
  let waiting=false;
  city.traverse(o=>{if(o.material?.map&&!o.material.map.image)waiting=true});
  if(waiting&&!warming&&clock<3)return;
  probeTried=true;
  const cube=new T.WebGLCubeRenderTarget(128,{type:r.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType});
  const eye=new T.CubeCamera(.1,185,cube);eye.position.set(0,1.28,17);
  const keep=scene.children.filter(o=>o!==sky&&o!==city&&o!==ground&&!o.isLight&&o.visible);
  const skyPos=sky.position.clone(),before=r.getRenderTarget(),roadShader=ground.material;
  const filter=new T.PMREMGenerator(r),asphalt=new T.MeshBasicMaterial({color:0x38383b});
  try{
   keep.forEach(o=>o.visible=false);sky.position.copy(eye.position);ground.material=asphalt;
   eye.update(r,scene);
   streetProbe=filter.fromCubemap(cube.texture);
   for(const o of city.children)if(o.name==='District / pane'||o.name==='District / glass'){
    o.material.envMap=streetProbe.texture;o.material.envMapIntensity=o.material.transparent?.78:1.24;o.material.needsUpdate=true;
   }
   for(const c of cars)c.body.traverse(o=>{
    if(!o.isMesh)return;
    o.material.envMap=streetProbe.texture;
    o.material.envMapIntensity=o.material.metalness>.4?1.43:.91;
    o.material.needsUpdate=true;
   });
  }catch(err){console.warn('Street reflection unavailable',err)}
  finally{
   sky.position.copy(skyPos);keep.forEach(o=>o.visible=true);ground.material=roadShader;
   filter.dispose();cube.dispose();asphalt.dispose();r.setRenderTarget(before);
  }
 }
 const displaySize=new T.Vector2();
 let reflectedAt=-Infinity,reflectedRevision=-1;
 function renderDistrict(){
  const r=viewer.renderer,canvas=r.domElement;
  paintReflections(r);
  // Use the actual display density inside the cabinet, independently of island scaling.
  // Logical size is set by the viewer on resize. No layout reads after HUD updates.
  r.getSize(displaySize);
  const wCSS=displaySize.x||innerWidth,hCSS=displaySize.y||innerHeight;
  const ultra=viewer.ultra?.active;
  const [density,budget,reflection]=quality.tier;
  // Spend the extra pixels on visible faces and silhouettes, independently
  // of the wet-road reflection budget. Keep a cap on large tablet buffers.
  const ceiling=prefs.sharp?3:ultra?density:Math.min(density,2);
  const pixels=prefs.sharp?Math.max(budget,viewer.renderQuality.mobile?2850000:4800000):budget;
  const ratio=Math.min(ceiling,Math.max(prefs.sharp?2:ultra?2:1.4,devicePixelRatio),Math.sqrt(pixels/(wCSS*hCSS)),r.capabilities.maxTextureSize/Math.max(wCSS,hCSS));
  if(Math.abs(r.getPixelRatio()-ratio)>.001)r.setPixelRatio(ratio);
  const factor=Math.min(.78,Math.sqrt((ultra?reflection:Math.min(540000,reflection))/(canvas.width*canvas.height)));
  const w=Math.max(1,Math.floor(canvas.width*factor)),h=Math.max(1,Math.floor(canvas.height*factor));
  const resized=mirror.width!==w||mirror.height!==h;
  if(resized)mirror.setSize(w,h);
  if(car)headPose.set(car.pos.x,car.pos.z,Math.sin(car.g.rotation.y),Math.cos(car.g.rotation.y));
  headGlow.value=car?1:0;updateLights(camera);
  passes.prepare(cars);
  // Only reuse the blurred road pass while the view is effectively static.
  // The main view and HUD always run at the input frame rate.
  const age=clock-reflectedAt;
  const reuse=quality.level>=2&&!resized&&!car&&age>0&&age<.067&&flare<=0&&
   reflectedRevision===releaseDistrict.revision()&&
   Math.abs(eye.position.x-camera.position.x)+Math.abs(eye.position.z-camera.position.z)+Math.abs(eye.position.y+camera.position.y)<.008&&
   Math.abs(eye.rotation.x+camera.rotation.x)+Math.abs(eye.rotation.y-camera.rotation.y)<.0015&&
   Math.abs(eye.projectionMatrix.elements[5]-camera.projectionMatrix.elements[5])<.002;
  if(!reuse)drawMirror(r,w,h);
  sun.shadow.needsUpdate=true;
  r.shadowMap.needsUpdate=true;
  passes.cull(camera,false);
  try{r.render(scene,camera)}finally{passes.restore()}
 }
 function drawMirror(r,w,h){
  eye.position.copy(camera.position);eye.position.y*=-1;
  eye.rotation.set(-camera.rotation.x,camera.rotation.y,0,'YXZ');
  eye.projectionMatrix.copy(camera.projectionMatrix);eye.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
  const prev=r.getRenderTarget();
  // Only the part above the reflected horizon can reach road pixels.
  // Leave a wide guard band for roughness taps, roll and ripples.
  const bottom=clamp(.5+Math.tan(camera.rotation.x)*camera.projectionMatrix.elements[5]*.5-.089-Math.abs(camera.rotation.z)*camera.aspect,0,.93);
  const skip=Math.floor(h*bottom);
  mirror.scissorTest=true;mirror.scissor.set(0,skip,w,h-skip);
  eye.layers.set(0);
  passes.cull(eye,true);
  ground.visible=false;sky.position.copy(eye.position);
  if(reflected)actor.mesh.geometry=reflected;
  try{r.setRenderTarget(mirror);r.render(scene,eye)}
  finally{actor.mesh.geometry=armGeometry;passes.restore();r.setRenderTarget(prev);ground.visible=true;sky.position.copy(camera.position)}
  reflectedAt=clock;reflectedRevision=releaseDistrict.revision();
 }
 const shade=paint(64,64,c=>{const g=c.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'white');g.addColorStop(.43,'#ffffff91');g.addColorStop(1,'#ffffff00');c.fillStyle=g;c.fillRect(0,0,64,64)});
 function pool(parent,w,d,color=0x090622,opacity=.82,y=.019){
  const m=new T.MeshBasicMaterial({map:shade,color,opacity,transparent:true,depthWrite:false,blending:color===0x090622?T.NormalBlending:T.AdditiveBlending});
  const o=mesh(parent,new T.PlaneGeometry(w,d),m,0,y,0);o.rotation.x=-pi/2;return o;
 }
 const blocks=[],solids=[];
 const cells=Array.from({length:400},()=>[]);
 const cell=v=>clamp(Math.floor((v+40)/4),0,19);
 function solid(x,z,w,d,h=20){
  const b={x,z,w:w/2,d:d/2,h};solids.push(b);
  for(let i=cell(x-b.w);i<=cell(x+b.w);i++)for(let j=cell(z-b.d);j<=cell(z+b.d);j++)cells[i*20+j].push(b);
 }
 function insideRoom(x,z){return blocks.find(b=>Math.abs(b.x-x)<10&&Math.abs(b.z-z)<10)}
 function floorY(x,z){return blocks.some(b=>Math.abs(b.x-x)<11&&Math.abs(b.z-z)<11)?.165:0}
 camera.layers.enable(1);
 const downlight=new T.PointLight(0xffce93,0,11,1.55);
 scene.add(downlight);
 const releaseDistrict=buildDistrict({city,renderer:viewer.renderer,sun,solid,blocks,paint,pool});
 const passes=districtPasses({scene,city,sun,renderer:viewer.renderer,revision:releaseDistrict.revision});
 sky.renderOrder=9;ground.renderOrder=5;
 const glazing=windowEffects(scene,audio,floorY);
 const cars=[];
 const parking=[[2.6,23,0,0xb21c14],[-31,4,pi,0x254555],[18,-32,pi/2,0xffaf26]];
 for(const [x,z,a,col] of parking){
  const g=group(scene,x,0,z),body=group(g),wheels=[];
  if(!readyCar){
  const b=(x,y,z,w,h,d,c,lit=false,axis='',angle=0)=>{
   const r=Math.min(.14,w*.28,h*.38,d*.28);
   if(r<.018)return part(body,x,y,z,w,h,d,c,lit,axis,angle);
   const panel=new T.BoxGeometry(w,h,d,6,4,6),v=panel.attributes.position;
   const outer=new T.Vector3(),inner=new T.Vector3(),hi=new T.Vector3(w/2-r,h/2-r,d/2-r),lo=hi.clone().negate();
   for(let i=0;i<v.count;i++){
    outer.fromBufferAttribute(v,i);inner.copy(outer).clamp(lo,hi);
    outer.sub(inner).setLength(r).add(inner);
    v.setXYZ(i,outer.x,outer.y,outer.z);
   }
   panel.computeVertexNormals();
   part(body,x,y,z,w,h,d,c,lit,axis,angle,panel);
  };
  b(0,.54,0,2,.47,4.08,col);b(0,.33,0,2.04,.14,4.18,dark);
  b(0,.82,-1.36,1.91,.18,1.34,col,false,'X',-.07);
  b(0,.79,1.53,1.96,.15,1.05,col);
  b(0,1.05,.16,1.76,.55,1.83,0x111822);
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
   b(s*.66,.63,2.09,.53,.115,.05,0xff2712,true);
   b(s*.89,1.08,.3,.06,.6,.1,dark);b(s*1.04,.95,-.64,.25,.13,.23,col);
   b(s*1.013,.41,0,.03,.054,1.87,0x797c81);
   b(s*.28,1.45,.13,.15,.01,1.46,dark);
   for(const t of [-1,1]){
    const w=group(g,s*.98,.39,t*1.34);wheels.push(w);
    part(w,0,0,0,0,0,0,0x11111b,false,'Z',pi/2,new T.CylinderGeometry(.395,.395,.3,18));
    part(w,s*.16,0,0,0,0,0,0xb2b5c8,false,'Z',pi/2,new T.CylinderGeometry(.249,.249,.04,14));
    for(let j=0;j<3;j++)part(w,s*.19,0,0,.03,.42,.06,dark,false,'X',j*pi/3);
    bake(w);
   }
  }
  bake(body);
  }
  pool(g,3.2,6.28,0x090622,.86,.023);
  for(const s of [-1,1]){
   pool(g,1.38,2.44,0xffdfb2,.14,.027).position.set(s*.72,.027,-2.86);
   const tail=pool(g,.84,1.21,0xff3415,.21,.028);tail.userData.tail=true;tail.position.set(s*.68,.028,2.18);
   for(const z of [-1.27,1.41])pool(g,.68,1.14,0x090622,.94,.025).position.set(s*.9,.025,z);
  }
  g.rotation.y=a;cars.push({g,wheels,body,pos:g.position,speed:0});
 }
 const updateLights=streetLights(scene,blocks,cars,paint);
 // Adapted from "Lamborghini Aventador with Interior", BlackCube, CC BY 4.0.
 // The packed mesh contains local positions, normals, and triangles per surface.
 let disposed=false;
 function fitAventador(data){
  if(!data||disposed)return;
  const stream=new DataView(data),parts=[];
  let i=0;
  const read=()=>{const v=stream.getUint16(i,true);i+=2;return v};
  while(i<data.byteLength){
   const id=read(),wheel=read(),n=read(),faces=read();
   const geometry=new T.BufferGeometry(),p=new Float32Array(n*3),normal=new Float32Array(n*3),index=new Uint16Array(faces*3);
   for(let j=0;j<p.length;j++,i+=2)p[j]=stream.getInt16(i,true)*.0001;
   for(let j=0;j<normal.length;j++)normal[j]=stream.getInt8(i++)/127;
   for(let j=0;j<index.length;j++)index[j]=read();
   for(let j=1;j<p.length;j+=3)p[j]+=.004-.036*clamp((p[j+1]+1.26)/2.68,0,1);
   geometry.setAttribute('position',new T.BufferAttribute(p,3));
   geometry.setAttribute('normal',new T.BufferAttribute(normal,3));
   geometry.setIndex(new T.BufferAttribute(index,1));
   if(wheel)geometry.translate(wheel%2?-.888:.888,-(wheel<3?.308:.332),wheel<3?1.269:-1.412);
   parts.push({geometry,id,wheel});
  }
  const palette=[0x181a1f,0x50555a,0xf52111,0xff8800,0x13212b,0x92959c,0x141517,0,0x131416,0x707274,0xbec8cd,0x15191b,0x292627,0x464749,0x333438,0x28282b,0x191b1e,0xf5ffff,0xd0d0d0,0xe8f8ff,0xaaaaaa,0x222222,0,0xff6c10,0x505050,0xe8bd58];
  // Batch panels that share a finish. Vertex colours preserve each part's
  // paint; every car shares its buffers until a particular panel deforms.
  const finishes=new Map();
  for(const part of parts){
   const {id,geometry,wheel}=part;
   const kind=[1,2,4,6,7,17,19].includes(id)?id:[5,9,18].includes(id)?5:0;
   const key=kind*10+wheel;
   if(!finishes.has(key))finishes.set(key,{id:kind,wheel,parts:[]});
   if(kind===5||kind===0){
    const rgb=new T.Color(palette[id]),tints=new Float32Array(geometry.attributes.position.count*3);
    for(let j=0;j<tints.length;j+=3)rgb.toArray(tints,j);
    geometry.setAttribute('color',new T.BufferAttribute(tints,3));
   }
   finishes.get(key).parts.push(geometry);
  }
  for(const f of finishes.values()){
   f.geometry=f.parts.length===1?f.parts[0]:mergeGeometries(f.parts);
   // Three's sphere test alone includes most of the street beside the car.
   // Cache tight local bounds once per shared panel, also used by wheel picking.
   f.geometry.computeBoundingBox();
   if(f.parts.length>1)f.parts.forEach(g=>g.dispose());
  }
  for(const [k,c] of cars.entries()){
   c.body.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});c.body.clear();
   for(const w of c.wheels){w.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});w.removeFromParent()}
   c.wheels=[1,2,3,4].map(j=>group(c.g,j%2?.888:-.888,j<3?.308:.332,j<3?-1.269:1.412));
   for(const {geometry,id,wheel} of finishes.values()){
    const paint=id===7,glass=id===4,bright=id===17||id===19,trim=id===5||id===18||id===9;
    const m=new T.MeshStandardMaterial({
     color:paint?[0xff391b,0x1960a5,0xffb817][k]:id===0||trim?0xffffff:palette[id],vertexColors:id===0||trim,
     roughness:paint?.348:glass?.265:trim?.38:id===6?.83:.51,
     metalness:paint?.47:glass?.44:trim?.78:.24,envMapIntensity:paint||glass?.78:.43,
     emissive:id===2?0xff1105:bright?0xd8f7ff:0,emissiveIntensity:id===2?1.6:1.3,
     side:T.DoubleSide
    });
    if(id===1){m.transparent=true;m.opacity=.25;m.depthWrite=false}
    const panel=mesh(wheel?c.wheels[wheel-1]:c.body,geometry,m,0,0,0);
    passes.indexPanel(panel);
    panel.receiveShadow=true;panel.castShadow=!m.transparent;
    m.shadowSide=T.FrontSide;
   }
   c.lamps=c.body.children.filter(o=>o.material.emissive.getHex()===0xff1105);
   c.model=true;
  }

 }
 if(readyCar)fitAventador(readyCar);else warmCar().then(fitAventador).catch(console.warn);
 const actor=createOriginalHonkActor(viewer.originalHonk,{variant:'street',height:1.82,name:'HONK • Midnight driver'});
 // Reuse Honk's surface weights for the lifted sleeves, on a separate rig.
 const armGeometry=actor.mesh.geometry,attrs=armGeometry.attributes;
 if(!armGeometry.userData.streetSleeves&&attrs.position.count===204147){
  const influence=loadDriverArmWeights(attrs.position.count);
  const joint=n=>actor.mesh.skeleton.bones.indexOf(actor.bones[n]);
  for(const side of [-1,1]){
   const root=joint('root'),hip=joint('hip'+side),knee=joint('knee'+side),ankle=joint('ankle'+side),spine=joint('spine'),upper=joint('shoulder'+side),elbow=joint('elbow'+side),hand=joint('hand'+side);
   for(let i=0;i<attrs.position.count;i++){
    const y=attrs.position.getY(i),x=attrs.position.getX(i);
    if(x*side<=0||y<.05||y>.56)continue;
    const a=y>.20?influence[i]/65535:0;
    if(a===0){
     // The hem and the thighs overlap in height. Only the narrow leg
     // columns should follow the knees, even on a high step.
     const smooth=T.MathUtils.smoothstep,z=attrs.position.getZ(i);
     if(y<.13){
      const calf=smooth(y,.052,.13);
      attrs.skinIndex.setXYZW(i,ankle,knee,0,0);attrs.skinWeight.setXYZW(i,1-calf,calf,0,0);
     }else if(y<.29){
      const tube=(1-smooth(Math.abs(z+.01),.034,.076))*(1-smooth(Math.abs(x)-.1,.017,.061))*smooth(Math.abs(x),.012,.057);
      const leg=(1-smooth(y,.246,.29))*(1-smooth(y,.195,.25)*(1-tube));
      const thigh=smooth(y,.13,.25);
      attrs.skinIndex.setXYZW(i,root,hip,knee,0);
      attrs.skinWeight.setXYZW(i,1-leg,leg*thigh,leg*(1-thigh),0);
     }else if(attrs.skinIndex.getY(i)===upper||attrs.skinIndex.getY(i)===elbow||attrs.skinIndex.getY(i)===hand){
      const torso=smooth(y,.29,.44);
      attrs.skinIndex.setXYZW(i,root,spine,0,0);attrs.skinWeight.setXYZW(i,1-torso,torso,0,0);
     }
     continue;
    }
    const up=T.MathUtils.smoothstep(y,.374,.448),palm=1-T.MathUtils.smoothstep(y,.332,.381);
    attrs.skinIndex.setXYZW(i,spine,upper,elbow,hand);
    attrs.skinWeight.setXYZW(i,1-a,a*up,a*Math.max(0,1-up-palm),a*palm);
   }
  }
  attrs.skinIndex.needsUpdate=attrs.skinWeight.needsUpdate=true;armGeometry.userData.streetSleeves=true;
 }
 installDriverVolumeSkin(actor.mesh);
 let reflected=null;
 if(coarseIndex&&attrs.position.count===204147&&armGeometry.index.count===1136520){
  reflected=new T.BufferGeometry();
  for(const [key,a] of Object.entries(attrs))reflected.setAttribute(key,a);
  reflected.setIndex(new T.BufferAttribute(coarseIndex,1));
  reflected.boundingSphere=armGeometry.boundingSphere;
  // The shadow pass runs inside the main render. Restore its original
  // element buffer before drawing the actor in the colour pass.
  const full=armGeometry.index;
  actor.mesh.onBeforeShadow=()=>{armGeometry.index=reflected.index};
  actor.mesh.onAfterShadow=()=>{armGeometry.index=full};
 }
 const hero=group(scene),pos=hero.position;hero.add(actor.group);actor.group.renderOrder=-1;actor.mesh.receiveShadow=actor.mesh.castShadow=true;pool(hero,1.75,1.25);
 // The stylized player's prop follows the animated palm.
 const pistol=group(hero);
 const ink=0x181a1c,steel=0x555961;
 part(pistol,0,.003,-.01,.084,.19,.088,ink,false,'X',-.16);
 part(pistol,0,-.088,.005,.093,.029,.108,0x252628);
 part(pistol,0,.093,.101,.091,.081,.354,steel);
 part(pistol,0,.047,.112,.083,.033,.303,0x222329);
 part(pistol,0,.132,.099,.073,.014,.338,0x34383d);
 for(const side of [-1,1]){
  for(let i=0;i<7;i++)part(pistol,.046*side,.096,-.057+i*.013,.004,.058,.006,0x282930,false,'X',-.18);
  part(pistol,.03*side,.147,-.049,.018,.021,.037,ink);
  part(pistol,.047*side,.104,.156,.003,.011,.184,0x868991);
 }
 part(pistol,0,.146,.245,.015,.022,.022,ink);
 part(pistol,0,.092,.28,0,0,0,ink,false,'X',pi/2,new T.CylinderGeometry(.026,.026,.012,16));
 part(pistol,0,.002,.109,.02,.081,.014,ink);
 part(pistol,0,-.034,.07,.02,.014,.08,ink);
 bake(pistol);
 pistol.children[0].material.roughness=.35;
 const tip=group(pistol,0,.092,.288);
 // Fixed light count avoids shader recompiles as short-lived effects appear.
 const light=new T.PointLight(0xffb25e,0,2.8);scene.add(light);
 const pulse=new T.Sprite(new T.SpriteMaterial({map:shade,color:0xff9a38,blending:T.AdditiveBlending,depthWrite:false}));
 tip.add(pulse);pulse.scale.setScalar(.61);
 const flame=mesh(tip,new T.IcosahedronGeometry(.068),flat(0xffedbc),0,0,.076);
 flame.scale.z=2.15;tip.visible=false;
 const impact=group(scene);
 for(let i=0;i<9;i++)part(impact,-Math.sin(tau*i/9)*.13,Math.cos(tau*i/9)*.13,0,.009,.095,.009,i%2?0xffce85:0xfff1cb,true,'Z',tau*i/9);
 bake(impact);impact.visible=false;
 let report,streetReport;
 let blastSound;
 if(audio){
   const buffer=audio.createBuffer(1,Math.floor(audio.sampleRate*1.65),audio.sampleRate),data=buffer.getChannelData(0);
   for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*Math.exp(-i/audio.sampleRate*3.1);
   blastSound=buffer;
 }
 if(audio){
  report=audio.createBuffer(2,Math.ceil(audio.sampleRate*.84),audio.sampleRate);
  streetReport=audio.createBuffer(2,report.length,audio.sampleRate);
  for(let ch=0;ch<2;ch++){
   const data=report.getChannelData(ch),street=streetReport.getChannelData(ch);
   const early=Math.floor(audio.sampleRate*(.043+.009*ch)),late=Math.floor(audio.sampleRate*(.159-.017*ch));
   let low=0,body=0;
   for(let i=0;i<data.length;i++){
    const t=i/audio.sampleRate,n=Math.random()*2-1;
    low+=.21*(n-low);body+=.046*(low-body);
    const snap=n*.65*Math.exp(-105*t)+low*1.6*Math.exp(-31*t);
    const thump=.5*Math.sin(2*pi*(72*t+.76*(1-Math.exp(-104*t))))*Math.exp(-22*t);
    let echo=0;
    for(const delay of [.068+.011*ch,.123-.016*ch,.21+.022*ch]){
     const j=i-Math.floor(audio.sampleRate*delay);
     if(j>=0)echo+=data[j]*.19;
    }
    const tail=body*1.1*Math.exp(-6*t);
    data[i]=Math.tanh(1.32*(snap+thump+tail+echo));
    street[i]=Math.tanh(1.6*(snap*.61+thump*.46+tail+(street[i-early]||0)*.29+(street[i-late]||0)*.22));
   }
  }
 }
 // Reuse decoded audio and a small bank of stereo channels across bursts.
 const voices=audio?Array.from({length:12},()=>{
  const gain=audio.createGain(),pan=audio.createStereoPanner?.();
  if(pan){gain.connect(pan);pan.connect(audio.destination)}else gain.connect(audio.destination);
  return {gain,pan};
 }):[];
 let voiceIndex=0;
 function pop(e=null){
  if(!report)return;
  const sound=audio.createBufferSource(),slot=voices[voiceIndex++%voices.length];
  sound.buffer=e?streetReport:report;
  const dx=e?e.pos.x-camera.position.x:0,dz=e?e.pos.z-camera.position.z:0,d=Math.hypot(dx,dz);
  if(slot.pan)slot.pan.pan.value=clamp((dx*Math.cos(yaw)-dz*Math.sin(yaw))/Math.max(1,d),-.88,.88);
  slot.gain.gain.value=e?.55/(1+.065*d):.91;
  sound.playbackRate.value=(e?1.18+.07*(e.id%3):.93)+.09*Math.random();
  sound.connect(slot.gain);sound.start();sound.onended=()=>sound.disconnect();
 }
 const pickups=[];
 for(const [x,z] of [[32,-31],[-32,32],[-30,-31],[31,32]]){
  const root=group(scene,x,0,z),g=group(root,0,.94,0);
  part(g,0,0,0,1.12,.89,.59,0x007672);
  for(const side of [-1,1]){
   part(g,0,0,side*.31,.59,.17,.05,cream,true);part(g,0,0,side*.31,.17,.58,.05,cream,true);
  }
  bake(g);pool(root,3.3,3.3,teal,.65);pickups.push({root,g,t:0});
 }
 const rivals=[],shots=[];
 const clothing=loadTexture('crew');
 let dye=new T.Color();
 const fabric=new T.MeshStandardMaterial({map:clothing,roughness:.84,vertexColors:true});
 // Each elliptical ring follows a seam in the clothing atlas. UVs wrap
 // around the limbs, with separate back panels for the torso and head.
 function tailor(parent,rows,back=false){
  const xyz=[],uv=[],colors=[],ix=[],n=24;
  rows.forEach(([y,rx,rz,u,v,w,z=0],j)=>{
   for(let k=0;k<=n;k++){
    const a=k/n*tau-pi,s=Math.sin(a),c=Math.cos(a);
    const rear=back&&c<0;
    const light=rear?.63:.99;
    let tx=u+w*s;
    if(rear)tx=u+w*(.72+.22*s);
    xyz.push(s*rx,y,c*rz+z);uv.push(tx/1254,1-v/1254);
    const coat=v>203&&v<572;
    colors.push(light*(coat?dye.r:1),light*(coat?dye.g:1),light*(coat?dye.b:1));
    if(j&&k){
     const b=j*(n+1)+k;ix.push(b-n-2,b-n-1,b,b-n-2,b,b-1);
    }
   }
  });
  const g=new T.BufferGeometry();
  for(const [name,data,size] of [['position',xyz,3],['uv',uv,2],['color',colors,3]])g.setAttribute(name,new T.Float32BufferAttribute(data,size));
  g.setIndex(ix);g.computeVertexNormals();mesh(parent,g,fabric,0,0,0);
 }
 function round(p,x,y,z,rx,ry,rz,c){
  part(p,x,y,z,0,0,0,c,false,'',0,new T.SphereGeometry(1,12,8).scale(rx,ry,rz));
 }
 for(let i=0;i<7;i++){
  const root=group(scene),pivot=group(root),g=group(pivot),legs=[],arms=[];
  pool(root,1.5,.95);
  const alt=i%2,u=alt?940:314,skin=alt?0x714835:0xb97c5d,cap=alt?0x141215:0x24252a;
  const height=[1,.97,1.04,.99,1.02,1.05,.98][i];
  pivot.scale.setScalar(height);
  const fit=[1,.96,1.09,1.04,.94,1.1,1.03][i];
  g.scale.x=fit;
  dye.setHex([0xffffff,0xfffdfa,0x91c9fc,0xc1cbec,0x8c9098,0xffbc86,0xffc481][i]);
  const trim=[0x542425,0x343827,0x202735,0x232939,0x222128,0x543827,0x63321c][i];
  // Raised collar, cuffs and the waistband follow the same joints as the cloth.
  for(const side of [-1,1]){
   part(g,side*.093,.079,.101,.054,.156,.036,trim,false,'Z',side*.43);
   part(g,side*.092,-.283,.128,.091,.012,.016,trim,false,'Z',side*.42);
  }
  round(g,0,-.465,0,.191,.046,.135,0x201e20);
  part(g,0,-.457,.136,.064,.036,.009,0x8c8170);
  let flare;
  tailor(g,[[-.49,.186,.128,u,623,107],[-.36,.205,.14,u,548,115],[-.19,.182,.137,u,422,116],[-.02,.214,.156,u,310,122],[.089,.236,.125,u,232,124],[.13,.159,.105,u,200,94],[.171,.084,.083,u,173,49]],true);
  const head=group(g,0,.128,0);
  round(g,0,.155,-.004,.076,.09,.072,skin);
  tailor(head,[[-.02,.066,.07,u,202,31],[.066,.067,.068,u,158,32],[.072,.044,.061,u,164,28,.048],[.094,.078,.102,u,148,41,.019],[.155,.095,.116,u,110,52,.012],[.2,.098,.122,u,78,53,.005],[.254,.092,.107,u,46,47],[.282,.068,.077,u,32,35],[.3,.006,.006,u,24,4]],true);
  round(head,0,.215,-.046,.105,.106,.091,cap);
  for(const side of [-1,1]){
   round(head,side*.043,.173,.119,.043,.022,.012,0x101316);
   part(head,side*.091,.173,.066,.009,.009,.102,0x241e1c);
  }
  part(head,0,.176,.125,.038,.008,.008,0x373435);
  if(i===0||i===6||i===4){
   round(head,0,.271,0,.11,.06,.136,cap);
   round(head,0,.246,.118,.106,.011,.104,cap);
  }
  if(i===2||i===5){
   round(head,0,.252,0,.113,.084,.132,trim);
   round(head,0,.226,0,.118,.032,.138,0x202127);
  }
  round(head,0,.15,.128,.016,.024,.019,skin);
  for(const s of [-1,1]){
   round(head,s*.096,.155,0,.014,.031,.019,skin);
   const arm=group(g,s*.204,.048,0),fore=group(arm,0,-.29,0);arms.push({arm,fore,s});
   arm.rotation.z=s*.22;
   tailor(arm,[[-.309,.065,.068,u+s*185,405,33],[-.235,.075,.077,u+s*165,357,35],[-.088,.09,.1,u+s*144,289,33],[.02,.082,.08,u+s*134,247,25],[.062,.037,.042,u+s*126,236,18]]);
   tailor(fore,[[-.287,.045,.048,u+s*243,552,20],[-.235,.061,.06,u+s*237,520,24],[-.11,.073,.073,u+s*215,460,28],[.025,.064,.069,u+s*188,395,28]]);
   round(fore,0,-.27,0,.055,.035,.054,trim);
   round(fore,0,-.328,.006,.044,.066,.048,skin);
   for(let finger=0;finger<4;finger++)round(fore,-s*.026,-.353,-.028+finger*.022,.027,.034,.013,skin);
   round(fore,-s*.04,-.315,.028,.019,.038,.024,skin);
   if(i%3!==0&&s>0){
    round(fore,0,-.281,0,.058,.019,.055,0x1d1c22);
    round(fore,.05,-.282,0,.012,.024,.025,0x8b8982);
   }
   if(s<0){
    part(fore,0,-.395,.052,.056,.246,.068,0x191c23);
    part(fore,0,-.391,.087,.049,.238,.012,0x595961);
    flare=pulse.clone();flare.scale.setScalar(.41);flare.position.set(0,-.542,.05);flare.visible=false;
    flare.raycast=()=>{};fore.add(flare);
   }
   bake(fore);
   const thigh=group(pivot,s*.104,.906,0),shin=group(thigh,0,-.442,0);legs.push({thigh,shin,s});
   tailor(thigh,[[-.474,.069,.082,u+s*91,866,35],[-.395,.082,.089,u+s*84,810,39],[-.22,.105,.125,u+s*77,719,50],[.02,.111,.134,u+s*65,591,48],[.078,.09,.097,u+s*65,577,41]]);
   tailor(shin,[[-.359,.069,.083,u+s*109,1107,34],[-.302,.066,.073,u+s*109,1071,35],[-.132,.082,.09,u+s*103,939,38],[.027,.077,.082,u+s*94,845,34]]);
   tailor(shin,[[-.46,.065,.129,u+s*115,1224,34,.053],[-.437,.078,.152,u+s*115,1202,34,.053],[-.401,.074,.144,u+s*115,1183,34,.042],[-.36,.064,.084,u+s*110,1136,30],[-.327,.06,.07,u+s*110,1115,29]]);
  }
  bake(head);bake(g);
  const mark=group(root,0,2.1,0);
  for(const s of [-1,1])part(mark,s*.039,0,0,.105,.018,.012,0xff7560,true,'Z',s*.58);
  bake(mark);
  pivot.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true});
  rivals.push({root,g,pos:root.position,id:i,legs,arms,flare,pivot,mark,head,down:0,cycle:0});
 }
 for(let i=0;i<16;i++){
  const orb=mesh(scene,new T.IcosahedronGeometry(.015,1),flat(0xffdeb1),0,0,0);
  const glow=new T.Sprite(new T.SpriteMaterial({map:shade,color:0xff943e,blending:T.AdditiveBlending,depthWrite:false}));
  glow.scale.setScalar(.125);orb.add(glow);orb.visible=false;shots.push({orb,v:new V()});
 }
 const smokeMap=paint(192,192,(ctx,w,h)=>{
  for(let j=0;j<360;j++){
   const a=rand()*tau,d=rand()**.57*66,x=96+Math.cos(a)*d,y=96+Math.sin(a)*d,r=6+rand()*25;
   const grad=ctx.createRadialGradient(x,y,0,x,y,r);
   grad.addColorStop(0,'rgba(255,255,255,'+(.25*(1-d/82))+')');grad.addColorStop(1,'rgba(255,255,255,0)');
   ctx.fillStyle=grad;ctx.fillRect(x-r,y-r,r*2,r*2);
  }
 });
 const blasts=group(scene),lamp=new T.PointLight(0xff8a30,0,17,1.5);
 scene.add(lamp);
 const soot=pool(blasts,6,6,0x090622,.87,.034);
 let ageFX=10;
 const pieces=[];
 for(let i=0;i<63;i++){
  const fire=i<14,cloud=i<29;
  let o;
  if(cloud){
   o=new T.Sprite(new T.SpriteMaterial({map:smokeMap,depthWrite:false,transparent:true,toneMapped:false,blending:fire?T.AdditiveBlending:T.NormalBlending}));
   blasts.add(o);o.renderOrder=fire?5:4;
  }else o=mesh(blasts,new T.BoxGeometry(.036,.036,.2),i<51?flat(0xffb33e):new T.MeshStandardMaterial({color:0x1c1c20}),0,0,0);
  pieces.push({o,fire,cloud,v:new V(),i});
 }
 function boom(c){
  traffic.resetCar(c);c.repair=14;c.g.visible=false;ageFX=0;blasts.position.copy(c.pos);
  for(const p of pieces){
   const a=rand()*tau,s=(2+rand()*7)*(p.cloud?.56:1);
   p.v.set(Math.cos(a)*s,(p.cloud?1.4:2)+rand()*(p.cloud?5:9),Math.sin(a)*s);
   p.o.position.set(rand()-.5,.58+rand()*.5,rand()*2-1);p.spin=rand()*5-2.5;
   p.life=p.fire?.39+rand()*.57:p.cloud?2.1+rand()*2.4:.49+rand()*1.25;
  }
  if(audio){
   const buffer=blastSound;
   const source=audio.createBufferSource(),low=audio.createBiquadFilter(),gain=audio.createGain();
   const now=audio.currentTime;source.buffer=buffer;low.frequency.setValueAtTime(3200,now);low.frequency.exponentialRampToValueAtTime(105,now+.57);
   gain.gain.value=.53;source.connect(low);low.connect(gain);gain.connect(audio.destination);
   source.onended=()=>{source.disconnect();low.disconnect();gain.disconnect()};source.start();
  }
  tone(147,32,.82);
  for(const e of rivals)if(e.hp&&distance(c.pos,e.pos)<5.7&&clear(c.pos,e.pos))kill(e,c.pos);
 }
 function effects(dt){
  tyreSpray(dt,car,viewer.renderer.domElement.height);
  traffic.updateFX(dt,camera,clock);glazing.update(dt,camera);
  ground.material.uniforms.time.value=clock;
  ageFX+=dt;blasts.visible=ageFX<5;
  for(const c of cars)if(c.repair>0){
   c.repair=Math.max(0,c.repair-dt);
   if(c.repair===0){
    if(driveBlocked(c.pos.x,c.pos.z,c.g.rotation.y,c)||distance(c.pos,car?.pos||pos)<3.1)c.repair=1;
    else{c.g.visible=true;c.dents=0}
   }
  }
  if(!blasts.visible)lamp.intensity=0;
  if(blasts.visible){
   lamp.position.copy(blasts.position);
   const t=ageFX;
   lamp.intensity=105*Math.exp(-t*5)+15*Math.exp(-t*2)*(1+Math.sin(35*t));
   soot.material.opacity=.84*clamp(5-t,0,1);
   for(const {o,cloud,fire,v,life,i,spin} of pieces){
    o.visible=t<life;if(!o.visible)continue;
    if(cloud){
     const u=t/life;
     o.position.addScaledVector(v,dt*Math.exp(-t*3));o.position.y+=dt*(fire?.9:1.65);o.position.x+=dt*t*.45;
     o.material.rotation=spin*(1+t*.43);
     o.scale.setScalar((fire?2.65:2.2)*(.32+Math.sin(Math.min(1,t*4)*1.57)+u*.65));
     o.material.opacity=fire?1-u:Math.min(.64,t*2.8)*(1-u);
     if(fire)o.material.color.setRGB(1,.067+.77*(1-u)**4,.012+.31*(1-u)**8);
     else o.material.color.setRGB(.035+.13*u,.034+.119*u,.039+.124*u);
    }else{
     v.y-=16*dt;o.position.addScaledVector(v,dt);
     if(o.position.y<.05){o.position.y=.05;v.y=Math.abs(v.y)*.31;v.x*=.67;v.z*=.67}
     o.rotation.set(spin*t*4,spin*t*7,t*9);
     o.scale.setScalar((i<51?.64:1.61)*(1-t/life));
    }
   }
   if(t<.42){camera.position.y+=Math.sin(69*t)*.094*(1-t/.42);camera.rotation.z+=Math.sin(87*t)*.016*(1-t/.42)}
  }
  for(const e of rivals)if(e.down>0){
   e.down=Math.max(0,e.down-dt);
   if(e.flight){
    traffic.tumble(e,dt);
    if(!e.down){e.flight=null;e.root.visible=false}
    continue;
   }
   const t=3.2-e.down,fold=T.MathUtils.smoothstep(t,.025,.42),fall=T.MathUtils.smoothstep(t,.14,.77);
   const tilt=e.roll*fall,angle=-1.54*fall;
   const hip=.906*e.pivot.scale.x;
   e.pivot.rotation.set(angle,e.dir,tilt,'YXZ');
   const delta=new V(0,hip,0).applyQuaternion(e.pivot.quaternion);
   e.pivot.position.set(-delta.x,(hip*(1-.36*fold)+e.fallDrop*(1-fold))*(1-fall)+.175*fall-delta.y,-delta.z);
   e.g.rotation.x=.37*fold*(1-fall)+.065*fall;
   e.head.rotation.x=-.18*fold;
   for(const {thigh,shin,s} of e.legs){
    thigh.rotation.x=-.92*fold*(1-fall)-.095*fall;
    thigh.rotation.z=s*.18*fall;shin.rotation.x=fold*(1.59-1.42*fall);
   }
   for(const {arm,fore,s} of e.arms){
    arm.rotation.z=s*(.25+.7*fold);arm.rotation.x=-.35*(1-fall)-.05*fall;
    fore.rotation.x=-.44*fold;
   }
   e.pos.addScaledVector(e.slide,dt*Math.exp(-t*4));
   if(e.down<=0)e.root.visible=false;
  }
 }
 const ui=document.createElement('div');ui.className='midnight';
 const updateHUD=mountHUD(ui,blocks,rivals,pickups,cars);
 const {prefs,dialog}=cameraSettings(ui,()=>{
  const zoom=aiming;
  stop();aiming=zoom;
 });
 ui.hidden=true;hud.append(ui);
 const $=s=>ui.querySelector(s),stick=$('.stick'),stickKnob=$('.stick i'),cross=$('.cross'),ride=$('.ride'),fire=$('.blast');
 let stride=0,queued=false,raised=0,aiming=false,confirmHit=0;
 const footTarget=new V(),wristPose=new T.Euler();
 const velocity=new T.Vector2(),palm=new V(),wrist=new T.Quaternion(),bend=new V(-.42,-1,.05);
 let car=null,yaw=0,pitch=-.11,drag=null,fireDrag=null,finger=null,trigger=null,axisX=0,axisY=0,clock=0,step=0,cool=0,health=100,count=0,wave=0,gap=0,notice=0,hit=0,flare=0,end=false,free=false,grace=0,idle=0;
 const keys=new Set(),focus=new V(),dest=new V(),target=new V(),mid=new V(),forward=new V();
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
 // Contacts use the same rectangles as walls, trimmed doorways and furniture.
 function circleBox(x,z,r,b){
  const dx=Math.max(0,Math.abs(x-b.x)-b.w),dz=Math.max(0,Math.abs(z-b.z)-b.d);
  return dx*dx+dz*dz<=r*r;
 }
 function blocked(x,z,r,height=0){
  if(Math.max(Math.abs(x),Math.abs(z))>38.64-r)return true;
  const right=cell(x+r),bottom=cell(z+r);
  for(let i=cell(x-r);i<=right;i++)for(let j=cell(z-r);j<=bottom;j++){
   for(const b of cells[i*20+j])if(height<b.h&&circleBox(x,z,r,b))return true;
  }
  return false;
 }
 function touches(x,z,r,c){
  const a=c.g.rotation.y,dx=x-c.pos.x,dz=z-c.pos.z;
  const u=Math.max(0,Math.abs(dx*Math.cos(a)-dz*Math.sin(a))-1.04);
  const v=Math.max(0,Math.abs(dz*Math.cos(a)+dx*Math.sin(a))-2.4);
  return u*u+v*v<=r*r;
 }
 function occupied(x,z,r,skip=null){
  return blocked(x,z,r)||cars.some(c=>c!==skip&&!c.repair&&touches(x,z,r,c));
 }
 const tyreSpray=spray(scene,smokeMap);
 const traffic=buildTraffic({scene,cars,solids,blocked,floorY,smokeMap,audio});
 const driveBlocked=traffic.blocked;
 function clear(a,b,r=.08){
  const n=Math.ceil(distance(a,b)/.38);
  for(let i=1;i<n;i++)if(blocked(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n,r))return false;
  return true;
 }
 const crew=crewMotion({rivals,blocks,clear,occupied,floorY,rand});
 const say=(msg,d=1.65)=>{$('.note').textContent=msg;notice=d};
 function waveStart(){
  wave++;grace=2.6;
  const slots=[[.4,12],[-2.8,3],[2.3,-10],[-32,0],[32,0],[20,32],[-23,-32]];
  rivals.forEach((e,i)=>{
   crew.reset(e);e.hp=i<1+wave*2?3:0;e.root.visible=!!e.hp;
   const [x,z]=slots[i];e.pos.set(x,0,z);if(distance(e.pos,car?.pos||pos)<7)e.pos.z+=z>0?-13:13;
   e.flight=null;e.g.rotation.set(0,0,0);e.head.rotation.x=0;
   for(const {arm,fore} of e.arms){arm.rotation.set(0,0,0);fore.rotation.set(0,0,0)}
   e.pivot.rotation.set(0,0,0);e.pivot.position.set(0,0,0);e.head.rotation.x=0;for(const l of e.legs)l.thigh.rotation.z=0;e.mark.visible=true;e.down=0;e.g.rotation.z=0;e.timer=1+i*.6;e.flash=0;
  });
  say('WAVE 0'+wave+'   /   03',1.4);
 }
 function press(el,run){
  el.onpointerdown=e=>{if(e.button===0){e.stopPropagation();e.preventDefault();el.setPointerCapture(e.pointerId);run()}};
  el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();run()}};
 }
 function stop(){if(engineOn){engineOn=false;volume.gain.setTargetAtTime(0,audio.currentTime,.04)}traffic.mute();queued=aiming=false;velocity.set(0,0);keys.clear();finger=drag=fireDrag=trigger=null;axisX=axisY=0;stickKnob.style.transform='none'}
 function reset(){
  idle=confirmHit=0;velocity.set(0,0);tip.visible=impact.visible=blasts.visible=false;
  light.intensity=lamp.intensity=0;camera.fov=65;camera.updateProjectionMatrix();
  reflectedAt=-Infinity;staticRange=-1;tyreSpray(0);glazing.reset();traffic.reset();stop();step=stride=raised=0;for(const item of pickups)item.t=0;car=null;hero.visible=true;pos.set(0,0,23);yaw=0;pitch=-.11;ageFX=10;wave=count=gap=hit=cool=0;flare=-1;health=100;end=free=false;
  cars.forEach((c,i)=>{const [x,z,a]=parking[i];c.dents=c.repair=0;c.g.visible=true;c.pos.set(x,0,z);c.g.rotation.y=a;c.speed=0;c.body.rotation.z=0});
  shots.forEach(s=>s.orb.visible=false);$('.result').hidden=true;waveStart();say('Midnight Run',1.8);
 }
 function finish(won){
  end=true;stop();$('.result').hidden=false;$('.result strong').textContent=won?'DISTRICT CLEAR':'HONK DOWN';
  $('.recap').textContent='Wave '+wave+' / 3   ·   '+count+' / 15 cleared';
  $('.free').hidden=!won;tone(won?240:123,won?820:36,.7)
 }
 function nearest(){return cars.find(c=>!c.repair&&c.velocity.length()<2&&distance(pos,c.pos)<3.55)}
 function interact(){
  
  if(end)return;
  if(!car){
   car=nearest();if(!car)return;
   hero.visible=false;yaw=car.g.rotation.y;pitch=-.215;idle=0;tone(70,220,.33);
  }else{
   if(car.velocity.length()>2.5){say('Brake to exit',.7);return}
   const a=car.g.rotation.y;
   for(const [u,v] of [[-1.68,0],[1.68,0],[0,3.06],[0,-3.06]]){
    const x=car.pos.x+u*Math.cos(a)+v*Math.sin(a),z=car.pos.z-u*Math.sin(a)+v*Math.cos(a);
    if(occupied(x,z,.4))continue;
    pos.set(x,floorY(x,z),z);hero.visible=true;car.velocity.set(0,0);car.speed=car.spin=0;car.body.rotation.z=0;car=null;pitch=-.11;tone(115,62,.12);break;
   }
   if(car)say('No room to exit');
  }
  trigger=fireDrag=drag=null;aiming=queued=false;velocity.set(0,0);keys.delete('Space');
 }
 let chaseBank=0,chaseLift=0,chaseRange=0;
 function cameraPose(dt){
  const p=car?.pos||pos,cs=Math.cos(yaw),sn=Math.sin(yaw),portrait=clamp((1-camera.aspect)*2,0,1);
  const room=insideRoom(p.x,p.z),zoom=aiming&&!car;
  if(room){
   downlight.position.set(room.x,3.39,room.z);
   downlight.color.setHex(room.i===3?0xff765e:0xffd6a3);
  }
  downlight.intensity=T.MathUtils.damp(downlight.intensity,room?13:0,8,dt);
  if(!car){camera.fov=T.MathUtils.damp(camera.fov,zoom?39:65,18,dt);camera.updateProjectionMatrix()}
  if(car){
   const pace=T.MathUtils.smoothstep(Math.abs(car.speed),1.5,23);
   chaseBank=T.MathUtils.damp(chaseBank,clamp(-car.body.rotation.z*.35,-.025,.025),5,dt);
   chaseRange=T.MathUtils.damp(chaseRange,.72*pace+car.tilt*5.2,4.7,dt);
   chaseLift=T.MathUtils.damp(chaseLift,car.pos.y+car.lift*.28-.21*pace,8,dt);
  }else{chaseBank=chaseRange=0;chaseLift=floorY(p.x,p.z)}
  const d=car?6.25+portrait*1.22+chaseRange:zoom?1.78+.31*portrait:room?2.93:3.72+portrait*1.1;
  const offset=car?0:zoom?.48+.13*portrait:.63-portrait*.18;
  const tilt=car?clamp(pitch,-.65,-.09):pitch;
  focus.set(p.x,(car?chaseLift:floorY(p.x,p.z))+(car?.84:zoom?1.54:room?1.41:1.65),p.z);
  dest.set(p.x+sn*d*Math.cos(tilt)+cs*offset,clamp(focus.y-Math.sin(tilt)*d+(car?.8:zoom?.14:.44),.46,room?3.92:12),p.z+cs*d*Math.cos(tilt)-sn*offset);
  camera.position.copy(focus);
  // Keep the raised chase camera clear of projecting shop awnings.
  const nearCanopy=q=>blocks.some(b=>Math.abs(q.x-b.x)<11.36&&Math.abs(q.z-b.z)<11.36);
  const outsideCanopy=car&&!room&&!nearCanopy(focus);
  for(let j=1;j<=56;j++){
   mid.lerpVectors(focus,dest,j/56);
   if(outsideCanopy&&nearCanopy(mid))break;
   if(blocked(mid.x,mid.z,car?.68:.15,mid.y-.08)||mid.y>3.21&&insideRoom(mid.x,mid.z)&&!room)break;
   camera.position.copy(mid);
  }
  if(car){
   const back=distance(camera.position,p);
   const minRange=room?3.6:5.35+.86*portrait;
   camera.position.y=Math.min(room?3.94:8,Math.max(camera.position.y,focus.y+Math.sqrt(Math.max(0,minRange*minRange-back*back))));
   camera.fov=T.MathUtils.damp(camera.fov,room?74:62+10*T.MathUtils.smoothstep(Math.abs(car.speed),4,24),6,dt);
   camera.updateProjectionMatrix();
   camera.rotation.set(-Math.atan2(camera.position.y-focus.y,Math.max(.001,back))+.109,yaw,chaseBank,'YXZ');
  }else{
   hero.visible=distance(camera.position,pos)>(zoom?1.13:.91);
   // Keep the sight line stable. The visible kick belongs to the arm animation.
   camera.rotation.set(pitch,yaw,0,'YXZ');
  }
  camera.updateMatrixWorld();sky.position.copy(camera.position);
 }
 function move(dt){
  const key=(k,a)=>Number(keys.has('Key'+k)||keys.has('Arrow'+a));
  let x=axisX+key('D','Right')-key('A','Left'),y=axisY+key('W','Up')-key('S','Down');
  const length=Math.max(1,Math.hypot(x,y));x/=length;y/=length;
  traffic.step(dt,car,x,y,trigger!==null||keys.has('Space'));
  for(const c of cars)if(c.lamps){
   const braking=c.braking=c===car&&(trigger!==null||keys.has('Space')||c.speed*y<-.17);
   for(const lamp of c.lamps)lamp.material.emissiveIntensity=braking?5.4:1.6;
   for(const o of c.g.children)if(o.userData.tail)o.material.opacity=braking?.61:.21;
  }
  if(car){
   const c=car;
   const a=c.g.rotation.y;
   if(idle>.55&&Math.abs(c.speed)>.4&&!drag){
    const slip=clamp(c.slip||0,-.57,.57);
    const follow=a-slip*.47+c.turn*.105;
    yaw+=Math.atan2(Math.sin(follow-yaw),Math.cos(follow-yaw))*(1-Math.exp(-5.8*dt));
   }
  }else{
   const speed=(aiming?1.35:keys.has('ShiftLeft')?4.1:2.22)*(y<0?.76:1);
   velocity.x=T.MathUtils.damp(velocity.x,x*speed,x?9:16,dt);
   velocity.y=T.MathUtils.damp(velocity.y,y*speed,y?9:16,dt);
   const dx=(velocity.x*Math.cos(yaw)-velocity.y*Math.sin(yaw))*dt;
   const dz=(-velocity.y*Math.cos(yaw)-velocity.x*Math.sin(yaw))*dt;
   const px=pos.x,pz=pos.z;
   if(!occupied(px+dx,pz,.4))pos.x+=dx;
   if(!occupied(pos.x,pz+dz,.4))pos.z+=dz;
   pos.y=floorY(pos.x,pos.z);
   const travel=Math.hypot(pos.x-px,pos.z-pz);
   stride=T.MathUtils.damp(stride,clamp(travel/Math.max(dt,.001)/.95,0,1),14,dt);
   const run=clamp((velocity.length()-1.5)/1.75,0,1);
   const cycle=1.24+.53*run;
   step=(step+travel/cycle)%1;
   hero.rotation.y=yaw+pi;
   actor.reset();
   const sway=Math.sin(step*tau)*stride;
   actor.bones.spine.rotation.y=sway*.058;
   actor.bones.spine.rotation.x=.04*stride+.085*run;
   actor.bones.root.position.x+=sway*.012;
   actor.bones.root.position.y-=stride*(.015+.027*Math.cos(step*tau)**2);
   const norm=Math.max(.01,velocity.length());
   for(const side of [-1,1]){
    const t=(step+(side>0?.5:0))%1;
    const lift=t<.5?0:Math.sin((t-.5)*tau);
    const reach=(t<.5?.25-t:.5*T.MathUtils.smoothstep(t,.5,1)-.25)*cycle*stride/actor.height;
    actor.leg(side,footTarget.set(side*.10-velocity.x/norm*reach*.66,.045+(.052+.036*run)*lift*stride,.035+velocity.y/norm*reach));
   }
   actor.bones['shoulder1'].rotation.x=.15+.31*stride*Math.cos(tau*step);
   actor.bones['elbow1'].rotation.x=-.24;
   const kick=T.MathUtils.smoothstep(flare,-.085,.052);
   raised=aiming||trigger!==null||queued||keys.has('Space')?1:T.MathUtils.damp(raised,cool>-.85?1:0,9,dt);
   pistol.rotation.set(-pitch-.21*kick+.035*sway+.68*(1-raised),.085,.065*(1-raised),'YXZ');
   palm.set(-.308+.007*sway,.393+.107*raised+.09*pitch+.019*kick,.205+.038*raised-.026*kick+.012*sway);
   wrist.setFromEuler(wristPose.set(-1.12+.26*(1-raised)-.46*pitch,.085,-.12));
   actor.arm(-1,palm,bend,wrist);
   pistol.position.copy(palm).multiplyScalar(actor.height);
   pistol.position.y-=.036;
   pistol.position.z-=.027;
  }
 }
 function kill(e,source=car?.pos||pos){
  e.fallDrop=e.pivot.position.y;e.flare.visible=false;e.hp=0;e.mark.visible=false;e.down=3.2;count++;tone(126,47,.22);
  e.dir=Math.atan2(source.x-e.pos.x,source.z-e.pos.z);
  e.roll=(e.id%2?1:-1)*(.09+.16*rand());
  e.slide=new V(-Math.sin(e.dir),0,-Math.cos(e.dir)).multiplyScalar(2.2);
  if(blocked(e.pos.x+e.slide.x*.33,e.pos.z+e.slide.z*.33,.9))e.slide.setScalar(0);
  if(!rivals.some(o=>o.hp>0)){
   if(wave===3)finish(true);
   else{gap=3;health=Math.min(100,health+28);say('Sector clear  /  +28 HP');shots.forEach(s=>s.orb.visible=false)}
  }
 }
 const ray=new T.Raycaster(),obstruction=new T.Raycaster(),origin=new V(),dir=new V();
 ray.layers.enable(1);obstruction.layers.enable(1);
 // Reuse only the static world hit when the camera hasn't moved. Cars and
 // characters are tested on every shot, including those entering the sight line.
 const staticOrigin=new V(),staticDir=new V();
 let staticRevision=-1,staticHit=null,staticRange=-1;
 function citySurface(){
  const revision=releaseDistrict.revision();
  if(staticRevision===revision&&staticOrigin.equals(ray.ray.origin)&&staticDir.equals(ray.ray.direction)&&ray.far<=staticRange){
   return staticHit&&staticHit.distance<=ray.far?staticHit:null;
  }
  staticRevision=revision;staticOrigin.copy(ray.ray.origin);staticDir.copy(ray.ray.direction);
  staticRange=ray.far;staticHit=passes.firstSurface(ray);
  return staticHit;
 }
 const candidates=[],box=new T.Box3(),entry=new V(),hits=[];
 function inRange(r,o,radius,top){
  const v=o.pos;
  box.min.set(v.x-radius,v.y-.4,v.z-radius);box.max.set(v.x+radius,v.y+top,v.z+radius);
  if(box.containsPoint(r.ray.origin))return 0;
  if(!r.ray.intersectBox(box,entry))return Infinity;
  return entry.distanceTo(r.ray.origin);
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
  const cycling=cool>0;
  cool-=dt;hit-=dt;flare-=dt;grace-=dt;

  if(gap>0&&(gap-=dt)<=0)waveStart();
  camera.getWorldDirection(forward);

  for(const e of rivals){
   if(!e.hp)continue;
   crew.step(e,p,car,dt,wave,grace,clock);
   e.mark.quaternion.copy(camera.quaternion);
   const vehicle=cars.find(c=>!c.repair&&c.velocity.length()>3.3&&touches(e.pos.x,e.pos.z,.245,c));
   if(vehicle){kill(e,vehicle.pos);traffic.strike(e,vehicle,car);continue}
   if(e.ready&&(e.timer-=dt)<0){
    const s=shots.find(s=>!s.orb.visible);e.timer=3.35-wave*.39+rand();
    if(s){
     e.recoil=.19;e.flare.visible=true;e.flare.getWorldPosition(s.orb.position);
     s.orb.visible=true;s.v.copy(p).setY(p.y+1).sub(s.orb.position).normalize().multiplyScalar(13+wave);
     pop(e);
    }
   }
  }
  if(cross.hidden!==(!!car))cross.hidden=!!car;
  cross.classList.toggle('tight',aiming);
  if(!car&&!end&&(queued||trigger!==null||keys.has('Space'))&&cool<=.00001){
   // Carry fractional frame time across a held burst. A new press never
   // inherits expired time and never emits several shots in one frame.
   cool=.25+(cycling&&!queued?clamp(cool,-.08,0):0);
   queued=false;flare=.052;pop();
   // Pick the first visible triangle under the center pixel. No proximity scoring.
   ray.set(camera.position,forward);ray.near=.035;ray.far=85;
   let hitObject=null,surface=null;
   function test(object,owner){
    object.updateWorldMatrix(true,true);hits.length=0;
    const h=ray.intersectObject(object,true,hits)[0];
    if(h&&h.distance<ray.far){surface=h;hitObject=owner;ray.far=h.distance}
   }
   candidates.length=0;
   for(const e of rivals)if(e.hp){
    e.entry=inRange(ray,e,1.4,2.4);if(e.entry<ray.far)candidates.push(e);
   }
   for(const c of cars)if(!c.repair){
    c.entry=inRange(ray,c,3.3,2.6);if(c.entry<ray.far)candidates.push(c);
   }
   candidates.sort((a,b)=>a.entry-b.entry);
   for(const o of candidates){
    if(o.entry>=ray.far)break;
    if(o.pivot)test(o.pivot,o);
    else{test(o.body,o);for(const wheel of o.wheels)test(wheel,o)}
   }
   test(ground,null);
   const solidHit=citySurface();
   if(solidHit&&solidHit.distance<ray.far){surface=solidHit;ray.far=surface.distance;hitObject=null}
   target.copy(camera.position).addScaledVector(forward,ray.far);
   // Keep walls and cars between Honk and the visible point solid at corners.
   if(hitObject){
    tip.getWorldPosition(origin);dir.copy(target).sub(origin);
    obstruction.near=.01;obstruction.far=Math.max(.02,dir.length()-.025);
    obstruction.set(origin,dir.normalize());
    const wall=passes.firstSurface(obstruction);
    if(wall){surface=wall;hitObject=null;target.copy(wall.point)}
    for(const c of cars)if(!c.repair&&c!==hitObject&&inRange(obstruction,c,3.3,2.6)<obstruction.far){
     const h=obstruction.intersectObject(c.body,true)[0];
     if(h&&h.distance<origin.distanceTo(target)){hitObject=c;target.copy(h.point)}
    }
   }
   if(!hitObject&&glazing.smash(surface,forward))staticRange=-1;
   if(hitObject?.pivot){
    hitObject.flash=.185;confirmHit=.145;
    cross.classList.toggle('finish',hitObject.hp===1);
    if(--hitObject.hp===0)kill(hitObject);
   }else if(hitObject&&++hitObject.dents>=5)boom(hitObject);
   impact.position.copy(target).addScaledVector(forward,-.055);impact.quaternion.copy(camera.quaternion);
   impact.rotation.z+=Math.random()*pi;
   if(hitObject?.pivot)impact.position.y=-5;

  }
  confirmHit-=dt;cross.classList.toggle('confirmed',confirmHit>0);
  tip.visible=flare>0&&!car;
  if(tip.visible){
   tip.getWorldPosition(light.position);pulse.scale.setScalar(.35+flare*6);
   flame.scale.set(.83,.83,1.2+flare*24);
  }
  light.intensity=tip.visible?2.9:0;
  impact.visible=flare>-.038&&!car;
  impact.scale.setScalar(Math.max(0,(.062-flare)*3.8));
  for(const s of shots){
   if(!s.orb.visible)continue;
   const b=s.orb.position,n=Math.max(1,Math.ceil(dt*16/.22));
   for(let j=0;j<n&&s.orb.visible;j++){
    b.addScaledVector(s.v,dt/n);
    if(occupied(b.x,b.z,.12,car)||b.y<.03){s.orb.visible=false;break}
    if(distance(b,p)>=(car?1.58:.68)||b.y>=2.25)continue;
    s.orb.visible=false;
    if(hit<=0&&!end){health=Math.max(0,health-(car?5:11));hit=.38;tone(119,46,.25);if(!health)finish(false)}
   }
  }
 }
 function sync(){
  updateHUD(car,car?.pos||pos,yaw,!car&&!!nearest(),end,aiming,health,free,wave,count,hit,notice);
 }
 const events=new AbortController();
 const listen=(o,k,f)=>o.addEventListener(k,f,{signal:events.signal});
 function key(e){
  if(dialog.open){
   e.stopImmediatePropagation();
   if(e.code==='Escape'){e.preventDefault();dialog.close()}
   return;
  }
  if(e.altKey||e.metaKey||e.ctrlKey)return;
  if(e.target===$('.tune')&&(e.code==='Enter'||e.code==='Space'))return;
  if(e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation();leave();return}
  if(e.code==='Space'&&!car&&!e.repeat&&!end)queued=true;
  if(e.code==='KeyQ'&&!car&&!end&&!e.repeat)aiming=!aiming;
  if(e.code==='KeyE'&&!e.repeat)interact();
  if(e.code==='Enter'&&end)reset();
  keys.add(e.code);e.stopImmediatePropagation();e.preventDefault();
 }
 listen(document,'visibilitychange',()=>{if(document.hidden){stop();if(volume)volume.gain.value=0}});
 listen(window,'keyup',e=>keys.delete(e.code));listen(window,'blur',stop);
 // The fire thumb remains captured while another finger temporarily looks.
 // Always track its latest position so returning control doesn't jump.
 function pointer(e){
  viewer.renderer.getSize(displaySize);
  const size=clamp(Math.min(displaySize.x,displaySize.y),338,610);
  return {id:e.pointerId,x:e.clientX,y:e.clientY,time:e.timeStamp,speed:0,
   touch:e.pointerType==='touch',size,height:Math.max(1,displaySize.y)};
 }
 function pan(d,e,active){
  const dx=e.clientX-d.x,dy=e.clientY-d.y,elapsed=e.timeStamp-d.time;
  d.x=e.clientX;d.y=e.clientY;d.time=e.timeStamp;
  if(!active){d.speed=0;return}
  if(!(dx||dy))return;
  let gain=(aiming?1.82:3.92)/d.size;
  if(d.touch&&!car){
   // Keep a fine adjustment zone for small gestures. Reach full speed
   // sooner so a normal thumb swipe can turn the camera in portrait.
   const ms=clamp(elapsed,4,50);
   if(elapsed>80)d.speed=0;
   d.speed+= (Math.hypot(dx,dy)/ms-d.speed)*(1-Math.exp(-ms/15));
   const fast=T.MathUtils.smoothstep(d.speed,.14,.88);
   const precision=2*Math.tan(camera.fov*pi/360)/d.height;
   gain=T.MathUtils.lerp(Math.min(gain,precision*(aiming?.95:1.22)),gain,fast);
  }
  if(!car)gain*=(aiming?prefs.aim:prefs.look)*.01;
  yaw-=dx*gain;pitch=clamp(pitch-dy*gain*(d.touch&&!car?.9:.72),-.72,.36);idle=0;
 }
 function look(e){
  const d=fireDrag?.id===e.pointerId?fireDrag:drag;
  if(!d||d.id!==e.pointerId)return;
  const samples=d.touch&&e.getCoalescedEvents?.();
  if(samples?.length){for(const sample of samples)pan(d,sample,d===drag)}
  else pan(d,e,d===drag);
 }
 press($('.scope'),()=>{if(!car&&!end)aiming=!aiming});
 ui.oncontextmenu=e=>e.preventDefault();
 ui.onpointerdown=e=>{
  if(dialog.open||e.target.closest('button,.stick')||end)return;
  if(drag&&drag.id!==trigger)return;
  if(!car&&e.button===2)aiming=!aiming;
  if(!car&&e.pointerType==='mouse'&&e.button===0){queued=true;trigger=e.pointerId}
  ui.setPointerCapture(e.pointerId);drag=pointer(e);
 };
 ui.onpointermove=look;
 let stickRect;
 stick.onpointerdown=e=>{if(finger!==null)return;stickRect=stick.getBoundingClientRect();finger=e.pointerId;stick.setPointerCapture(finger);stick.onpointermove(e)};
 stick.onpointermove=e=>{
  if(e.pointerId!==finger)return;
  const r=stickRect,dx=e.clientX-r.x-r.width/2,dy=e.clientY-r.y-r.height/2;
  const m=Math.max(r.width*.32,Math.hypot(dx,dy));axisX=dx/m;axisY=-dy/m;
  stickKnob.style.transform='translate('+axisX*r.width*.3+'px,'+-axisY*r.height*.3+'px)';
 };
 fire.onpointerdown=e=>{
  if(end||trigger!==null)return;queued=!car;trigger=e.pointerId;fire.setPointerCapture(trigger);
  fireDrag=pointer(e);if(!drag)drag=fireDrag;
 };
 $('.offhand').onpointerdown=e=>{
  if(car||end||trigger!==null)return;
  trigger=e.pointerId;queued=true;e.currentTarget.setPointerCapture(trigger);
 };
 ui.onpointerup=ui.onpointercancel=ui.onlostpointercapture=e=>{
  if(e.pointerId===finger){finger=null;axisX=axisY=0;stickKnob.style.transform='none'}
  if(e.pointerId===trigger){trigger=null;fireDrag=null}
  if(e.pointerId===drag?.id)drag=fireDrag;

 };
 ride.onpointerdown=e=>{if(e.button===0){e.preventDefault();interact()}};ride.onkeydown=e=>{if(e.key==='Enter')interact()};$('.out').onclick=leave;
 $('.again').onclick=reset;$('.free').onclick=()=>{free=true;end=false;$('.result').hidden=true;health=100;shots.forEach(s=>s.orb.visible=false)};
 reset();
 return {key,stop,
  async prepare(){
   await releaseDistrict.ready;
   const r=viewer.renderer;
   camera.aspect=viewer.camera.aspect;camera.updateProjectionMatrix();
   move(0);cameraPose(0);effects(0);
   // Warm the actual screen and mirror pipelines under the island loader.
   // These passes do not advance the round or dispatch gameplay input.
   paintReflections(r,true);
   passes.indexCity();
   // A render target uses a different colour space than the screen, so
   // prepare both variants, including materials whose meshes start hidden.
   const previous=r.getRenderTarget(),pending=sun.shadow.needsUpdate;
   const savedFlags=[],ranges=new Map();
   try{
    // The mirror is still 1x1. Submit a triangle per mesh to bind the full
    // buffers, even for objects behind the camera or initially hidden.
    r.setRenderTarget(mirror);
    await r.compileAsync(scene,eye);
    sun.shadow.needsUpdate=false;
    scene.traverse(o=>{
     if(o===ground){savedFlags.push([o,o.visible,o.frustumCulled]);o.visible=false;return}
     if(!o.visible||o.frustumCulled){
      savedFlags.push([o,o.visible,o.frustumCulled]);o.visible=true;o.frustumCulled=false;
     }
     const g=o.geometry;
     if(o.isMesh&&!ranges.has(g)){
      ranges.set(g,{...g.drawRange});g.setDrawRange(0,Math.min(3,g.drawRange.count));
     }
    });
    r.render(scene,camera);
   }finally{
    for(const [o,visible,culled] of savedFlags){o.visible=visible;o.frustumCulled=culled}
    for(const [g,range] of ranges)g.setDrawRange(range.start,range.count);
    sun.shadow.needsUpdate=pending;r.setRenderTarget(previous);
   }
   await r.compileAsync(scene,camera);
   const textures=new Set();
   scene.traverse(o=>{
    for(const map of [o.material?.map,o.material?.normalMap])if(map?.image&&!map.isRenderTargetTexture)textures.add(map);
   });
   let i=0;
   for(const map of textures){
    r.initTexture(map);
    if(++i%8===0)await new Promise(resolve=>requestAnimationFrame(resolve));
   }
   tip.visible=impact.visible=true;impact.position.copy(pos);impact.position.y+=1.4;
   glazing.warmBuffers(true);
   try{renderDistrict()}finally{tip.visible=impact.visible=false;glazing.warmBuffers(false)}
  },
  start(){quality.reset();clock=0;reset();ui.hidden=false},
  pause(){
   if(dialog.open)dialog.close();
   stop();ui.hidden=true;
   if(volume){volume.gain.cancelScheduledValues(audio.currentTime);volume.gain.value=0}
  },
  draw(dt){
   const resized=camera.aspect!==viewer.camera.aspect;
   if(resized){camera.aspect=viewer.camera.aspect;camera.updateProjectionMatrix()}
   if(dialog.open){
    if(resized){cameraPose(0);renderDistrict()}
    return;
   }
   if(!end&&!document.hidden)quality.sample(dt);
   clock+=dt;idle+=dt;notice-=dt;
   if(!end){move(dt);cameraPose(dt);combat(dt)}
   else {tip.visible=impact.visible=false;light.intensity=0}
   effects(dt);
   if(engine){
    const running=!!car&&!end&&!document.hidden;
    if(running!==engineOn){engineOn=running;volume.gain.setTargetAtTime(running?.045:0,audio.currentTime,.08)}
    if(running){
     const rpm=car.rev,t=audio.currentTime;
     engine.frequency.setTargetAtTime(28+rpm*116+Math.sin(clock*49)*.48,t,.036);
     filter.frequency.setTargetAtTime(128+rpm*389+car.throttle*330,t,.053);
     volume.gain.setTargetAtTime(.029+.021*rpm+.038*car.throttle-.019*car.shift/.135,t,.06);
    }
   }
   sync();renderDistrict();
  },
  dispose(){
   for(const slot of voices){slot.gain.disconnect();slot.pan?.disconnect()}
   disposed=true;reflected?.dispose();passes.dispose();streetProbe?.dispose();traffic.reset();releaseDistrict();smokeMap.dispose();mirror.dispose();road.dispose();rough.dispose();engine?.stop();volume?.disconnect();events.abort();ui.remove();stop();actor.dispose();actor.group.removeFromParent();actor.mesh.material.dispose();
   const resources=new Set();
   scene.traverse(o=>{if(o.geometry&&!o.isSprite)resources.add(o.geometry);if(o.material){resources.add(o.material);if(o.material.map)resources.add(o.material.map)}});
   resources.forEach(o=>o.dispose());scene.clear();
  }
 };
}
