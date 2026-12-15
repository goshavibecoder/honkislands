import {windowEffects} from './district-glass.js?v=208';
import {districtPasses} from './district-render.js?v=208';
import {prefetchProps} from './district-props.js?v=206';
import {buildTraffic} from './district-motion.js?v=206';
import {loadDriverArmWeights} from './original-honk-driver-weights.js?v=180';
import {installDriverVolumeSkin} from './driver-volume-skin.js?v=180';
import {buildDistrict,warmArchitecture,releaseArchitectureImages} from './district-architecture.js?v=208';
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

let carAsset,readyCar;
function warmCar(){
 return carAsset??=fetch('./assets/aventador-v203.bin').then(r=>{
  if(!r.ok)throw Error('Car mesh unavailable');return r.arrayBuffer();
 }).then(data=>readyCar=data).catch(e=>{console.warn(e);carAsset=null;return null});
}
// Start the district requests in parallel with the island, once per visit.
export function warmMidnight(){
 return Promise.allSettled([warmCar(),warmArchitecture(),warmDistrict('crew').decode(),prefetchProps()]);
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
 let engine,volume;
 if(audio){
  engine=audio.createOscillator();volume=audio.createGain();
  const filter=audio.createBiquadFilter();filter.frequency.value=195;
  engine.type='sawtooth';engine.frequency.value=42;volume.gain.value=0;
  engine.connect(filter);filter.connect(volume);volume.connect(audio.destination);engine.start();
 }
 const T=THREE,V=T.Vector3,pi=Math.PI,tau=2*pi,clamp=T.MathUtils.clamp;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(65,1,.045,230);
 scene.fog=new T.FogExp2(0xb9947f,.014);
 scene.environment=viewer.environment;scene.environmentIntensity=.34;
 scene.add(new T.HemisphereLight(0xe1eaff,0x988579,1.22));
 const sun=new T.DirectionalLight(0xffd5a4,3.68);sun.position.set(-3.42,21.6,-60);scene.add(sun);
 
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
 const sky=mesh(scene,new T.SphereGeometry(160,48,32),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,vertexShader:`varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 d;
  float hash(vec2 a){vec3 p=fract(a.xyx*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
  float n(vec2 a){
   vec2 i=floor(a),t=fract(a);t=t*t*(3.-2.*t);
   return mix(mix(hash(i),hash(i+vec2(1,0)),t.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),t.x),t.y);
  }
  void main(){
   vec3 u=normalize(d);float y=max(.0,u.y);
   float r=length(u-normalize(vec3(-.057,.36,-1.)));
   vec3 c=mix(vec3(.93,.53,.31),vec3(.22,.33,.47),smoothstep(.0,.46,y));
   c=mix(c,vec3(.025,.072,.15),smoothstep(.32,1.,y));
   vec2 p=u.xz/(y+.065)*vec2(1.85,3.1);
   float f=0.,a=.5;
   for(int i=0;i<6;i++){f+=a*n(p);p=mat2(1.75,-1.05,1.05,1.75)*p;a*=.51;}
   float cloud=smoothstep(.385,.69,f);
   c=mix(c,mix(vec3(.91,.66,.51),vec3(.145,.18,.25),smoothstep(.45,.77,f)),cloud*.88);
   c+=vec3(1.,.53,.19)*(exp(-r*6.)*.92+1.75*exp(-r*36.)+smoothstep(.018,.022,.039-r));
   gl_FragColor=vec4(c,1.);
   #include <colorspace_fragment>
  }`}),0,0,0);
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
 const ground=mesh(scene,new T.PlaneGeometry(80,80),new T.ShaderMaterial({
  uniforms:{road:{value:road},reflection:{value:mirror.texture},grain:{value:rough},time:{value:0}},
  vertexShader:`varying vec2 st;varying vec4 proj;varying vec3 world;
   void main(){st=uv;world=(modelMatrix*vec4(position,1.)).xyz;proj=projectionMatrix*viewMatrix*vec4(world,1.);gl_Position=proj;}`,
  fragmentShader:`varying vec2 st;varying vec4 proj;varying vec3 world;
   uniform sampler2D road,reflection,grain;uniform float time;
   void main(){
    vec2 uv=proj.xy/proj.w*vec2(.5,-.5)+.5;
    vec2 q=world.xz;
    vec3 sand=texture2D(grain,q*.085).rgb-.5;
    float wet=texture2D(grain,q*.00076).r*.7+texture2D(grain,q*.0027).b*.3;
    float puddle=smoothstep(.41,.68,wet+sand.x*.1);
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
    float level=(.055+.27*puddle+.19*fresnel)*(1.-.85*paint);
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
   for(const c of cars)c.body.traverse(o=>{
    if(!o.isMesh)return;
    o.material.envMap=streetProbe.texture;
    o.material.envMapIntensity=o.material.metalness>.4?1.96:.84;
    o.material.needsUpdate=true;
   });
  }catch(err){console.warn('Street reflection unavailable',err)}
  finally{
   sky.position.copy(skyPos);keep.forEach(o=>o.visible=true);ground.material=roadShader;
   filter.dispose();cube.dispose();asphalt.dispose();r.setRenderTarget(before);
  }
 }
 function renderDistrict(){
  const r=viewer.renderer,canvas=r.domElement;
  paintReflections(r);
  // Use the actual display density inside the cabinet, independently of island scaling.
  const wCSS=canvas.clientWidth||innerWidth,hCSS=canvas.clientHeight||innerHeight;
  const ultra=viewer.ultra?.active,mobile=viewer.renderQuality.mobile;
  const budget=mobile?(ultra?5200000:3500000):(ultra?10000000:5500000);
  const ratio=Math.min(3,Math.max(ultra?2:1.4,devicePixelRatio),Math.sqrt(budget/(wCSS*hCSS)),r.capabilities.maxTextureSize/Math.max(wCSS,hCSS));
  if(Math.abs(r.getPixelRatio()-ratio)>.001)r.setPixelRatio(ratio);
  const factor=Math.min(.78,Math.sqrt((ultra?1080000:480000)/(canvas.width*canvas.height)));
  const w=Math.max(1,Math.floor(canvas.width*factor)),h=Math.max(1,Math.floor(canvas.height*factor));
  if(mirror.width!==w||mirror.height!==h)mirror.setSize(w,h);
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
  passes.prepare(cars);passes.cull(eye,true);
  ground.visible=false;sky.position.copy(eye.position);
  try{r.setRenderTarget(mirror);r.render(scene,eye)}
  finally{passes.restore();r.setRenderTarget(prev);ground.visible=true;sky.position.copy(camera.position)}
  sun.shadow.needsUpdate=true;
  r.shadowMap.needsUpdate=true;
  passes.cull(camera,false);
  try{r.render(scene,camera)}finally{passes.restore()}
 }
 const shade=paint(64,64,c=>{const g=c.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'white');g.addColorStop(.43,'#ffffff91');g.addColorStop(1,'#ffffff00');c.fillStyle=g;c.fillRect(0,0,64,64)});
 function pool(parent,w,d,color=0x090622,opacity=.82,y=.019){
  const m=new T.MeshBasicMaterial({map:shade,color,opacity,transparent:true,depthWrite:false,blending:color===0x090622?T.NormalBlending:T.AdditiveBlending});
  const o=mesh(parent,new T.PlaneGeometry(w,d),m,0,y,0);o.rotation.x=-pi/2;return o;
 }
 const blocks=[],solids=[],palette=[cream,gold,cream,cream];
 const solid=(x,z,w,d,h=20)=>solids.push({x,z,w:w/2,d:d/2,h});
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
   if(f.parts.length>1)f.parts.forEach(g=>g.dispose());
  }
  for(const [k,c] of cars.entries()){
   c.body.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});c.body.clear();
   for(const w of c.wheels){w.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});w.removeFromParent()}
   c.wheels=[1,2,3,4].map(j=>group(c.g,j%2?.888:-.888,j<3?.308:.332,j<3?-1.269:1.412));
   for(const {geometry,id,wheel} of finishes.values()){
    const paint=id===7,glass=id===4,bright=id===17||id===19,trim=id===5||id===18||id===9;
    const m=new T.MeshStandardMaterial({
     color:paint?[0xe53816,0x2073ac,0xfdb318][k]:id===0||trim?0xffffff:palette[id],vertexColors:id===0||trim,
     roughness:paint?.255:glass?.16:trim?.32:id===6?.83:.44,
     metalness:paint?.52:glass?.57:trim?.78:.24,envMapIntensity:paint||glass?.78:.43,
     emissive:id===2?0xff1105:bright?0xd8f7ff:0,emissiveIntensity:id===2?1.6:1.3,
     side:T.DoubleSide
    });
    if(id===1){m.transparent=true;m.opacity=.25;m.depthWrite=false}
    const panel=mesh(wheel?c.wheels[wheel-1]:c.body,geometry,m,0,0,0);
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
   const spine=joint('spine'),upper=joint('shoulder'+side),elbow=joint('elbow'+side),hand=joint('hand'+side);
   for(let i=0;i<attrs.position.count;i++){
    const y=attrs.position.getY(i),x=attrs.position.getX(i);
    if(x*side<=0||y<=.20||y>.56)continue;
    const a=influence[i]/65535;
    if(a===0){
     if(attrs.skinIndex.getY(i)===upper||attrs.skinIndex.getY(i)===elbow||attrs.skinIndex.getY(i)===hand){
      attrs.skinIndex.setXYZW(i,spine,0,0,0);attrs.skinWeight.setXYZW(i,1,0,0,0);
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
 const hero=group(scene),pos=hero.position;hero.add(actor.group);actor.mesh.receiveShadow=actor.mesh.castShadow=true;pool(hero,1.75,1.25);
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
 let report;
 if(audio){
  report=audio.createBuffer(2,Math.ceil(audio.sampleRate*.84),audio.sampleRate);
  for(let ch=0;ch<2;ch++){
   const data=report.getChannelData(ch);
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
    data[i]=Math.tanh(1.26*(snap+thump+body*1.1*Math.exp(-6*t)+echo));
   }
  }
 }
 function pop(){
  if(!report)return;
  const sound=audio.createBufferSource();sound.buffer=report;sound.playbackRate.value=.96+.08*Math.random();
  sound.connect(audio.destination);sound.start();sound.onended=()=>sound.disconnect();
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
    colors.push(light,light,light);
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
  tailor(g,[[-.49,.186,.128,u,623,107],[-.36,.205,.14,u,548,115],[-.19,.182,.137,u,422,116],[-.02,.214,.156,u,310,122],[.089,.236,.125,u,232,124],[.13,.159,.105,u,200,94],[.171,.084,.083,u,173,49]],true);
  const head=group(g,0,.15,0);
  tailor(head,[[-.02,.066,.07,u,202,31],[.066,.067,.068,u,158,32],[.072,.044,.061,u,164,28,.048],[.094,.078,.102,u,148,41,.019],[.155,.095,.116,u,110,52,.012],[.2,.098,.122,u,78,53,.005],[.254,.092,.107,u,46,47],[.282,.068,.077,u,32,35],[.3,.006,.006,u,24,4]],true);
  round(g,0,.365,-.046,.105,.106,.091,cap);
  if(!alt){
   round(g,0,.421,0,.11,.06,.136,cap);
   round(g,0,.396,.118,.106,.011,.104,cap);
  }
  round(g,0,.30,.128,.016,.024,.019,skin);
  for(const s of [-1,1]){
   round(g,s*.096,.305,0,.014,.031,.019,skin);
   const arm=group(g,s*.204,.048,0),fore=group(arm,0,-.29,0);arms.push({arm,fore,s});
   arm.rotation.z=s*.22;
   tailor(arm,[[-.309,.065,.068,u+s*185,405,33],[-.235,.075,.077,u+s*165,357,35],[-.088,.09,.1,u+s*144,289,33],[.02,.082,.08,u+s*134,247,25],[.062,.037,.042,u+s*126,236,18]]);
   tailor(fore,[[-.287,.045,.048,u+s*243,552,20],[-.235,.061,.06,u+s*237,520,24],[-.11,.073,.073,u+s*215,460,28],[.025,.064,.069,u+s*188,395,28]]);
   round(fore,0,-.328,.006,.044,.073,.055,skin);
   if(s<0){
    part(fore,0,-.373,.012,.091,.205,.089,0x282836);
    part(fore,0,-.477,.012,.064,.026,.061,pink,true);
   }
   bake(fore);
   const thigh=group(pivot,s*.104,.906,0),shin=group(thigh,0,-.442,0);legs.push({thigh,shin,s});
   tailor(thigh,[[-.474,.069,.082,u+s*91,866,35],[-.395,.082,.089,u+s*84,810,39],[-.22,.105,.125,u+s*77,719,50],[.02,.111,.134,u+s*65,591,48],[.078,.09,.097,u+s*65,577,41]]);
   tailor(shin,[[-.359,.069,.083,u+s*109,1107,34],[-.302,.066,.073,u+s*109,1071,35],[-.132,.082,.09,u+s*103,939,38],[.027,.077,.082,u+s*94,845,34]]);
   tailor(shin,[[-.46,.065,.129,u+s*115,1224,34,.053],[-.437,.078,.152,u+s*115,1202,34,.053],[-.401,.074,.144,u+s*115,1183,34,.042],[-.36,.064,.084,u+s*110,1136,30],[-.327,.06,.07,u+s*110,1115,29]]);
  }
  bake(g);
  const mark=group(root,0,2.1,0);
  for(const s of [-1,1])part(mark,s*.045,0,0,.12,.027,.016,0xff5349,true,'Z',s*.58);
  bake(mark);
  pivot.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true});
  rivals.push({root,g,pos:root.position,id:i,legs,arms,pivot,mark,head,down:0,cycle:0});
 }
 for(let i=0;i<16;i++){
  const orb=mesh(scene,new T.IcosahedronGeometry(.036,1),flat(0xffdeb1),0,0,0);
  const glow=new T.Sprite(new T.SpriteMaterial({map:shade,color:0xff943e,blending:T.AdditiveBlending,depthWrite:false}));
  glow.scale.setScalar(.23);orb.add(glow);orb.visible=false;shots.push({orb,v:new V()});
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
   const buffer=audio.createBuffer(1,Math.floor(audio.sampleRate*1.65),audio.sampleRate),data=buffer.getChannelData(0);
   for(let i=0;i<data.length;i++)data[i]=(rand()*2-1)*Math.exp(-i/audio.sampleRate*3.1);
   const source=audio.createBufferSource(),low=audio.createBiquadFilter(),gain=audio.createGain();
   const now=audio.currentTime;source.buffer=buffer;low.frequency.setValueAtTime(3200,now);low.frequency.exponentialRampToValueAtTime(105,now+.57);
   gain.gain.value=.53;source.connect(low);low.connect(gain);gain.connect(audio.destination);
   source.onended=()=>{source.disconnect();low.disconnect();gain.disconnect()};source.start();
  }
  tone(147,32,.82);
  for(const e of rivals)if(e.hp&&distance(c.pos,e.pos)<5.7&&clear(c.pos,e.pos))kill(e,c.pos);
 }
 function effects(dt){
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
   e.pivot.position.set(-delta.x,hip*(1-.36*fold)*(1-fall)+.175*fall-delta.y,-delta.z);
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
 ui.innerHTML=`<style>
 .signal-hud:has(.midnight:not([hidden])){background:none}
 .signal-hud:has(.midnight:not([hidden]))>:not(.midnight){display:none!important}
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
 .midnight .scope{position:absolute;right:calc(95px + var(--x));bottom:var(--y);width:62px;height:62px;border-radius:50%!important;background:#202027be!important}
 .midnight .scope[aria-pressed=true]{color:#111!important;background:#ffe8b7!important}
 .midnight .cross{width:4px;height:4px;box-sizing:border-box;background:white;border:0;box-shadow:0 0 2px 1px #000}
 .midnight .cross:before,.midnight .cross:after{content:'';position:absolute;left:1px;top:-5px;width:2px;height:14px;box-shadow:0 -10px 0 -0.2px white,0 10px 0 -.2px white;filter:drop-shadow(0 0 1px black)}
 .midnight .cross:after{transform:rotate(90deg)}
 .midnight .cross.tight{transform:translate(-50%,-50%) scale(.76)}
 .midnight .cross.confirmed{background:#ff7755;transform:translate(-50%,-50%) rotate(45deg)}
 .midnight .cross.confirmed:before,.midnight .cross.confirmed:after{box-shadow:0 -10px #ff7755,0 10px #ff7755}
 .midnight .cross[hidden]{display:none}
 .midnight .scope[hidden]{display:none}
 .midnight .credits{font-size:11px;color:#eedac0;max-width:80%;text-align:center}
 .midnight .dance{display:flex;align-items:center;gap:6px}
 .midnight .dance svg{width:19px;height:20px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
 .midnight .emote-menu{position:absolute;inset:0;z-index:6;display:grid;place-items:center;background:#03081060;backdrop-filter:blur(3px)}
 .midnight .emote-grid{width:min(330px,85vw,94vh);display:grid;grid-template-columns:1fr 1fr;gap:8px}
 .signal-hud .midnight .emote-grid button{padding:13px 8px;display:grid;justify-items:center;gap:8px;background:#10191fef;border-color:#d0dde56e}
 .midnight .emote-grid svg{width:clamp(44px,11vmin,78px);height:auto;stroke:#fff3d1;stroke-linecap:round;fill:none;stroke-width:3.3;stroke-linejoin:round}
 .midnight .emote-grid button:active{outline:2px solid #f9c871}
 .midnight .emote-grid .dismiss{grid-column:span 2}
 .midnight .dance[hidden],.midnight .emote-menu[hidden],.midnight .offhand[hidden]{display:none}
 .midnight .offhand{position:absolute;left:max(26px,env(safe-area-inset-left));top:43%;height:57px;width:57px;border-radius:50%!important;background:#1218207a!important}
 .midnight .offhand svg{fill:none;stroke:white;stroke-width:1.5;pointer-events:none}
 @media(pointer:fine),(max-height:430px){.midnight .offhand{display:none}}
 @media(max-width:520px){.signal-hud .midnight button.blast{width:88px;height:88px}.midnight .ride{bottom:calc(102px + var(--y))}}
 </style>
 <div class="topline"><button class="out">‹ Arcade</button><button class="dance" aria-expanded="false" aria-label="Emotes"><svg viewBox="0 0 24 24"><circle cx="12" cy="5" r="3"/><path d="M3 4l4 7 9-1 4-7M12 10l1 6-7 6M13 16l6 5"/></svg><span>Emotes</span></button></div>
 <div class="emote-menu" hidden><div class="emote-grid">
 <button data-emote="shuffle"><svg viewBox="0 0 48 48"><circle cx="26" cy="9" r="5"/><path d="M9 12l5 10 9-4 10 3 7-7M23 18l-3 11 12 2-6 11M20 29l-6 9-9-4"/></svg>Shuffle</button>
 <button data-emote="disco"><svg viewBox="0 0 48 48"><circle cx="20" cy="10" r="5"/><path d="M8 28l5-8 9-2 8-4 7-11M22 18l3 11 12 12M25 29l-10 13"/></svg>Disco</button>
 <button data-emote="wave"><svg viewBox="0 0 48 48"><circle cx="22" cy="10" r="5"/><path d="M10 30l4-10 15-2 6 3 4-13M22 19v11l8 12M22 30l-7 12M32 7l-2 5M44 11l-1 5"/></svg>Wave</button>
 <button data-emote="spin"><svg viewBox="0 0 48 48"><circle cx="24" cy="9" r="5"/><path d="M6 10l10 8h16l9-9M24 19v9l10 12M24 28l-9 9-6-4M36 24q16 7-5 9l3-4"/></svg>Spin</button>
 <button class="dismiss">Close</button></div></div>
 <button class="offhand" aria-label="Fire left"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 0v7M12 17v7M0 12h7M17 12h7"/><circle cx="12" cy="12" r="1"/></svg></button>
 <div class="race"><b>MIDNIGHT RUN</b><div class="life"><i></i></div><span></span></div>
 <canvas width="200" height="200"></canvas><div class="cross"></div>
 <div class="stick"><i></i></div><button class="ride">Drive</button><button class="scope" aria-pressed="false">Aim</button><button class="blast">Fire</button>
 <div class="keys">WASD · Move / drive　 Drag · Look　 E · Car　 Q · Aim　 Space · Fire　 B · Emotes</div>
 <div class="note"></div><div class="result" hidden><strong></strong><button class="again">Replay</button><button class="free">Free ride</button><a class="credits" rel="noopener" target="_blank" href="./aventador-credits.txt">Aventador · BlackCube · CC BY 4.0</a></div>`;
 ui.hidden=true;hud.append(ui);
 const $=s=>ui.querySelector(s),radar=$('canvas').getContext('2d'),stick=$('.stick'),stickKnob=$('.stick i'),cross=$('.cross'),ride=$('.ride'),fire=$('.blast');
 let stride=0,queued=false,raised=0,aiming=false,confirmHit=0;
 const velocity=new T.Vector2(),palm=new V(),wrist=new T.Quaternion(),bend=new V(-.42,-1,.05);
 let car=null,yaw=0,pitch=-.11,drag=null,finger=null,trigger=null,axisX=0,axisY=0,clock=0,step=0,cool=0,health=100,count=0,wave=0,gap=0,notice=0,hit=0,flare=0,end=false,free=false,grace=0,idle=0;
 const keys=new Set(),focus=new V(),dest=new V(),target=new V(),mid=new V(),forward=new V();
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
 // Contacts use the same rectangles as walls, trimmed doorways and furniture.
 function circleBox(x,z,r,b){
  const dx=Math.max(0,Math.abs(x-b.x)-b.w),dz=Math.max(0,Math.abs(z-b.z)-b.d);
  return dx*dx+dz*dz<=r*r;
 }
 function blocked(x,z,r,height=0){
  return Math.max(Math.abs(x),Math.abs(z))>38.64-r||solids.some(b=>height<b.h&&circleBox(x,z,r,b));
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
 const traffic=buildTraffic({scene,cars,solids,blocked,floorY,smokeMap,audio});
 const driveBlocked=traffic.blocked;
 function clear(a,b,r=.08){
  const n=Math.ceil(distance(a,b)/.38);
  for(let i=1;i<n;i++)if(blocked(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n,r))return false;
  return true;
 }
 const say=(msg,d=1.65)=>{$('.note').textContent=msg;notice=d};
 function waveStart(){
  wave++;grace=2.6;
  const slots=[[.4,12],[-2.8,3],[2.3,-10],[-32,0],[32,0],[20,32],[-23,-32]];
  rivals.forEach((e,i)=>{
   e.hp=i<1+wave*2?3:0;e.root.visible=!!e.hp;
   const [x,z]=slots[i];e.pos.set(x,0,z);if(distance(e.pos,car?.pos||pos)<7)e.pos.z+=z>0?-13:13;
   e.flight=null;e.g.rotation.set(0,0,0);e.head.rotation.x=0;
   for(const {arm,fore} of e.arms){arm.rotation.set(0,0,0);fore.rotation.set(0,0,0)}
   e.pivot.rotation.set(0,0,0);e.pivot.position.set(0,0,0);e.head.rotation.x=0;for(const l of e.legs)l.thigh.rotation.z=0;e.mark.visible=true;e.down=0;e.g.rotation.z=0;e.timer=1+i*.6;e.flash=0;
  });
  say('WAVE 0'+wave+'   /   03',1.4);
 }
 let emote='',danceTime=0,danceYaw=0;
 const menu=$('.emote-menu'),danceButton=$('.dance'),actions=['shuffle','disco','wave','spin'];
 function closeMenu(){menu.hidden=true;danceButton.setAttribute('aria-expanded','false')}
 function cancelDance(){
  emote='';danceTime=0;actor.group.position.set(0,0,0);pistol.visible=true;
  closeMenu();
 }
 function toggleMenu(){
  if(car||end)return;
  if(!menu.hidden||emote){cancelDance();return}
  menu.hidden=false;danceButton.setAttribute('aria-expanded','true');
 }
 function perform(name){
  if(car||end||!actions.includes(name))return;
  stop();emote=name;danceTime=0;danceYaw=yaw;pistol.visible=false;
  pitch=-.095;stride=0;cool=flare=0;
  tone(295,518,.12);tone(445,738,.14,.1);
 }
 function press(el,run){
  el.onpointerdown=e=>{if(e.button===0){e.stopPropagation();e.preventDefault();el.setPointerCapture(e.pointerId);run()}};
  el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();run()}};
 }
 press(danceButton,toggleMenu);
 menu.onpointerdown=e=>{if(e.target===menu){e.stopPropagation();closeMenu()}};
 for(const btn of menu.querySelectorAll('[data-emote]'))press(btn,()=>perform(btn.dataset.emote));
 press($('.dismiss'),closeMenu);
 function animateHonk(dt){
  danceTime+=dt;
  const t=danceTime,spin=emote==='spin',wave=emote==='wave',shuffle=emote==='shuffle';
  if(t>(spin?2.35:wave?2.9:10.5)){cancelDance();return false}
  const f=T.MathUtils.smoothstep(t,.04,.41),beat=(t-.37)*tau*(shuffle?1.17:1),swing=Math.sin(beat),rock=Math.cos(beat);
  const leap=spin?clamp((t-.63)/.93,0,1):0,jump=4*leap*(1-leap);
  actor.reset();hero.rotation.y=danceYaw+pi*(1-f)+tau*T.MathUtils.smoothstep(leap,0,1);
  const body=actor.bones;
  const sway=wave?.022*swing:spin?0:.052*swing;
  const bend=spin?.065*Math.exp(-Math.pow((t-.58)*9,2))+.049*Math.exp(-Math.pow((t-1.6)*8,2)):wave?.013:.022+.034*rock*rock;
  actor.group.position.y=jump*.69;
  body.root.position.x+=f*sway;body.root.position.y-=f*bend;
  body.spine.rotation.set(f*(spin?.28*jump:shuffle?.14+.075*rock:.041),f*(wave?.1:.235)*rock,-f*swing*(wave?.068:.146));
  body.head.rotation.set(.074*Math.sin(beat*2)*f,-.14*rock*f,.10*swing*f);
  for(const side of [-1,1]){
   const foot=side*swing,lift=spin?jump*.079:wave?0:.072*Math.max(0,-foot);
   const lateral=shuffle?.024*rock*side:.032*side*lift/.072;
   const forward=shuffle?-.105*side*rock:spin?side*.108*jump:wave?0:.047*rock*side;
   actor.leg(side,new V(side*.1+lateral*f,.045+lift*f,.035+forward*f));
   const arm=body['shoulder'+side],elbow=body['elbow'+side],hand=body['hand'+side];
   let out,front,bent,twist;
   if(wave){
    const active=side===-1;
    out=active?2.45+.25*Math.sin(beat*2):.14;front=active?-.32:0;
    bent=active?-.22:-.16;twist=active?.29*Math.sin(beat*2):0;
   }else if(spin){
    out=.23+jump*1.91;front=-.34;twist=0;bent=-.24;
   }else if(shuffle){
    out=.44+.34*foot;front=.72*side*rock-.11;twist=.15*foot;bent=-.92-.26*foot;
   }else{
    out=1.19+1.04*foot;front=-.28+.21*rock;twist=.23*rock;bent=-.34-.15*foot;
   }
   arm.rotation.set(front*f,0,side*out*f,'ZXY');elbow.rotation.set(bent*f,0,side*twist*f);
   hand.rotation.z=side*twist*.64*f;
  }
  return true;
 }
 function stop(){traffic.mute();cancelDance();queued=aiming=false;velocity.set(0,0);keys.clear();finger=drag=trigger=null;axisX=axisY=0;stickKnob.style.transform='none'}
 function reset(){
  idle=confirmHit=0;velocity.set(0,0);tip.visible=impact.visible=blasts.visible=false;
  light.intensity=lamp.intensity=0;camera.fov=65;camera.updateProjectionMatrix();
  glazing.reset();traffic.reset();stop();step=stride=raised=0;for(const item of pickups)item.t=0;car=null;hero.visible=true;pos.set(0,0,23);yaw=0;pitch=-.11;ageFX=10;wave=count=gap=hit=cool=flare=0;health=100;end=free=false;
  cars.forEach((c,i)=>{const [x,z,a]=parking[i];c.dents=c.repair=0;c.g.visible=true;c.pos.set(x,0,z);c.g.rotation.y=a;c.speed=0;c.body.rotation.z=0});
  shots.forEach(s=>s.orb.visible=false);$('.result').hidden=true;waveStart();say('Clear the streets  /  3 waves',2.1);
 }
 function finish(won){
  end=true;stop();$('.result').hidden=false;$('.result strong').textContent=won?'DISTRICT CLEAR':'HONK DOWN';
  $('.free').hidden=!won;tone(won?240:123,won?820:36,.7)
 }
 function nearest(){return cars.find(c=>!c.repair&&c.velocity.length()<2&&distance(pos,c.pos)<3.55)}
 function interact(){
  cancelDance();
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
  trigger=null;aiming=queued=false;velocity.set(0,0);keys.delete('Space');
 }
 function cameraPose(dt){
  const p=car?.pos||pos,cs=Math.cos(yaw),sn=Math.sin(yaw),portrait=clamp((1-camera.aspect)*2,0,1);
  const room=insideRoom(p.x,p.z),zoom=aiming&&!car;
  if(room){
   downlight.position.set(room.x,3.39,room.z);
   downlight.color.setHex(room.i===3?0xff765e:0xffd6a3);
  }
  downlight.intensity=T.MathUtils.damp(downlight.intensity,room?13:0,8,dt);
  if(!car){camera.fov=T.MathUtils.damp(camera.fov,zoom?39:65,18,dt);camera.updateProjectionMatrix()}
  const d=car?6.65+portrait*1.3:zoom?1.78+.31*portrait:room?2.93:3.72+portrait*1.1;
  const offset=car||emote?0:zoom?.48+.13*portrait:.63-portrait*.18;
  const tilt=car?clamp(pitch,-.65,-.09):pitch;
  focus.set(p.x,floorY(p.x,p.z)+(emote?.87:car?.84:zoom?1.54:room?1.41:1.65),p.z);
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
   const minRange=room?3.6:5.6+.86*portrait;
   camera.position.y=Math.min(room?3.94:8,Math.max(camera.position.y,focus.y+Math.sqrt(Math.max(0,minRange*minRange-back*back))));
   camera.fov=T.MathUtils.damp(camera.fov,room?74:65+6*T.MathUtils.smoothstep(Math.abs(car.speed),9,26),6,dt);
   camera.updateProjectionMatrix();
   camera.rotation.set(-Math.atan2(camera.position.y-focus.y,Math.max(.001,back))+.115,yaw,0,'YXZ');
  }else{
   hero.visible=distance(camera.position,pos)>(zoom?1.13:.91);
   camera.rotation.set(pitch,yaw,0,'YXZ');
  }
  camera.updateMatrixWorld();sky.position.copy(camera.position);
 }
 function move(dt){
  const key=(k,a)=>Number(keys.has('Key'+k)||keys.has('Arrow'+a));
  let x=axisX+key('D','Right')-key('A','Left'),y=axisY+key('W','Up')-key('S','Down');
  if(emote){
   if(x||y||aiming||trigger!==null||queued||keys.has('Space'))cancelDance();
   else if(animateHonk(dt)){traffic.step(dt,null,0,0,false);return}
  }
  const length=Math.max(1,Math.hypot(x,y));x/=length;y/=length;
  traffic.step(dt,car,x,y,trigger!==null||keys.has('Space'));
  for(const c of cars)if(c.lamps){
   const braking=c===car&&(trigger!==null||keys.has('Space')||c.speed*y<-.17);
   for(const lamp of c.lamps)lamp.material.emissiveIntensity=braking?5.4:1.6;
   for(const o of c.g.children)if(o.userData.tail)o.material.opacity=braking?.61:.21;
  }
  if(car){
   const c=car;
   const a=c.g.rotation.y;
   if(idle>.55&&Math.abs(c.speed)>.4)yaw+=Math.atan2(Math.sin(a-yaw),Math.cos(a-yaw))*(1-Math.exp(-5.4*dt));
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
    actor.leg(side,new V(side*.10-velocity.x/norm*reach*.66,.045+(.052+.036*run)*lift*stride,.035+velocity.y/norm*reach));
   }
   actor.bones['shoulder1'].rotation.x=.15+.31*stride*Math.cos(tau*step);
   actor.bones['elbow1'].rotation.x=-.24;
   const kick=clamp((cool-.145)/.105,0,1);
   raised=aiming||trigger!==null||queued||keys.has('Space')?1:T.MathUtils.damp(raised,cool>-.85?1:0,9,dt);
   pistol.rotation.set(-pitch-.21*kick+.035*sway+.68*(1-raised),.085,.065*(1-raised),'YXZ');
   palm.set(-.308+.007*sway,.393+.107*raised+.09*pitch+.019*kick,.205+.038*raised-.026*kick+.012*sway);
   wrist.setFromEuler(new T.Euler(-1.12+.26*(1-raised)-.46*pitch,.085,-.12));
   actor.arm(-1,palm,bend,wrist);
   pistol.position.copy(palm).multiplyScalar(actor.height);
   pistol.position.y-=.036;
   pistol.position.z-=.027;
  }
 }
 function kill(e,source=car?.pos||pos){
  e.hp=0;e.mark.visible=false;e.down=3.2;count++;tone(126,47,.22);
  e.dir=Math.atan2(source.x-e.pos.x,source.z-e.pos.z);
  e.roll=(e.id%2?1:-1)*(.09+.16*rand());
  e.slide=new V(-Math.sin(e.dir),0,-Math.cos(e.dir)).multiplyScalar(2.2);
  if(blocked(e.pos.x+e.slide.x*.33,e.pos.z+e.slide.z*.33,.9))e.slide.setScalar(0);
  if(!rivals.some(o=>o.hp>0)){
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

  if(gap>0&&(gap-=dt)<=0)waveStart();
  camera.getWorldDirection(forward);

  for(const e of rivals){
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
   const side=grace<=0&&visible&&d<13?Math.cos(clock*1.15+e.id)*dt*1.15:0;
   const nx=e.pos.x+Math.sin(a)*pace+Math.cos(a)*side,nz=e.pos.z+Math.cos(a)*pace-Math.sin(a)*side;
   if(!occupied(nx,e.pos.z,.6,car))e.pos.x=nx;
   if(!occupied(e.pos.x,nz,.6,car))e.pos.z=nz;
   e.pos.y=floorY(e.pos.x,e.pos.z);
   const walking=Math.hypot(pace,side)>.0001;
   e.cycle+=Math.hypot(pace,side)*4.1;
   for(const {thigh,shin,s} of e.legs){
    const phase=e.cycle+(s>0?pi:0);
    thigh.rotation.x=walking?-.13+.54*Math.sin(phase):.07*s;
    shin.rotation.x=walking?.14+.82*Math.max(0,Math.cos(phase)):.04;
   }
   e.g.position.y=1.345+(walking?.045*Math.abs(Math.sin(e.cycle)):.012*Math.cos(clock*3+e.id));
   e.pivot.rotation.y=a;e.mark.quaternion.copy(camera.quaternion);
   e.g.rotation.y=.07*Math.sin(e.cycle);e.g.rotation.x=walking?.12:0;
   e.arms[0].arm.rotation.x=visible&&d<23?-.83:Math.sin(e.cycle)*.45;
   e.arms[0].fore.rotation.x=visible&&d<23?-.76:-.18;
   e.arms[0].arm.rotation.z=-.11;
   e.arms[1].fore.rotation.x=-.39;
   e.arms[1].arm.rotation.x=walking?-.48*Math.sin(e.cycle):-.12;
   e.flash-=dt;e.g.rotation.z=e.flash>0?.16:.025*Math.cos(e.cycle);
   const vehicle=cars.find(c=>!c.repair&&c.velocity.length()>3.3&&touches(e.pos.x,e.pos.z,.245,c));
   if(vehicle){kill(e,vehicle.pos);traffic.strike(e,vehicle,car);continue}
   mid.copy(e.pos);mid.y=e.g.position.y;
   if(grace<=0&&visible&&d<23&&(e.timer-=dt)<0){
    const s=shots.find(s=>!s.orb.visible);e.timer=3.55-wave*.41+rand();
    if(s){s.orb.position.copy(mid);s.orb.visible=true;s.v.copy(p).setY(1).sub(mid).normalize().multiplyScalar(7+wave);tone(365,104,.18)}
   }
  }
  cross.hidden=!!car||!!emote;
  cross.classList.toggle('tight',aiming);
  if(!car&&!end&&(queued||trigger!==null||keys.has('Space'))&&cool<=.00001){
   queued=false;cool=.25;flare=.052;pop();
   // Pick the first visible triangle under the center pixel. No proximity scoring.
   const ray=new T.Raycaster(camera.position,forward,.035,85);
   ray.layers.enable(1);
   let hitObject=null,surface=null;
   function test(object,owner){
    object.updateWorldMatrix(true,true);
    const h=ray.intersectObject(object,true)[0];
    if(h&&h.distance<ray.far){surface=h;hitObject=owner;ray.far=h.distance}
   }
   surface=passes.firstSurface(ray);if(surface)ray.far=surface.distance;
   test(ground,null);
   for(const c of cars)if(!c.repair){
    test(c.body,c);for(const wheel of c.wheels)test(wheel,c);
   }
   for(const e of rivals)if(e.hp)test(e.pivot,e);
   target.copy(camera.position).addScaledVector(forward,ray.far);
   // Keep walls and cars between Honk and the visible point solid at corners.
   if(hitObject){
    const origin=tip.getWorldPosition(new V()),dir=target.clone().sub(origin);
    const obstruction=new T.Raycaster(origin,dir.clone().normalize(),.01,Math.max(.02,dir.length()-.025));
    obstruction.layers.enable(1);
    const wall=passes.firstSurface(obstruction);
    if(wall){surface=wall;hitObject=null;target.copy(wall.point)}
    for(const c of cars)if(!c.repair&&c!==hitObject){
     const h=obstruction.intersectObject(c.body,true)[0];
     if(h&&h.distance<origin.distanceTo(target)){hitObject=c;target.copy(h.point)}
    }
   }
   if(!hitObject)glazing.smash(surface,forward);
   if(hitObject?.pivot){
    hitObject.flash=.11;confirmHit=.145;
    if(--hitObject.hp===0)kill(hitObject);
   }else if(hitObject&&++hitObject.dents>=5)boom(hitObject);
   impact.position.copy(target).addScaledVector(forward,-.055);impact.quaternion.copy(camera.quaternion);
   impact.rotation.z+=Math.random()*pi;
   if(hitObject?.pivot)impact.position.y=-5;
  }
  confirmHit-=dt;cross.classList.toggle('confirmed',confirmHit>0);
  tip.visible=flare>0&&!car;
  if(tip.visible)tip.getWorldPosition(light.position);
  light.intensity=tip.visible?2.9:0;
  impact.visible=cool>.16&&!car;
  impact.scale.setScalar(Math.max(0,(.26-cool)*3.8));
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
 let previousHUD;
 function sync(){
  const speed=car?Math.round(Math.abs(car.speed)*3.6):0;
  const available=!car&&!!nearest();
  const signature=[!!car,speed,available,!!emote,!!end,aiming,health,free,wave,count,hit>0,notice>0].join('/');
  if(signature!==previousHUD){
   previousHUD=signature;updateHUD(available,speed);
  }
  const p=car?.pos||pos;
  updateRadar(p);
 }
 function updateHUD(available,speed){
  danceButton.hidden=!!car||end;
  $('.dance span').textContent=emote?'Stop':'Emotes';
  $('.offhand').hidden=!!car||end;
  $('.scope').hidden=!!car;
  $('.scope').setAttribute('aria-pressed',String(aiming));
  ride.hidden=!car&&!available;ride.textContent=car?'Exit car':'Drive';fire.textContent=car?'Brake':'Fire';
  $('.life i').style.width=health+'%';$('.life i').style.background=health>30?'#4ffbd2':'#ff3653';
  $('.race span').textContent=(free?'FREE RIDE':'WAVE '+wave+'/3   ·   '+count+'/15')+(car?'   ·   '+speed+' km/h':'');
  ui.style.boxShadow=hit>0?'inset 0 0 55px #ff164e99':'none';
  $('.note').hidden=notice<=0||end;
 }
 function updateRadar(p){
  const c=radar;c.fillStyle='#0b0a24de';c.clearRect(0,0,200,200);c.fillRect(0,0,200,200);
  c.save();c.translate(100,100);c.scale(2.5,2.5);
  blocks.forEach((b,i)=>{c.fillStyle='#'+palette[i].toString(16)+'60';c.fillRect(b.x-10,b.z-10,20,20)});
  c.fillStyle='#ffe0a9';
  for(const b of blocks)for(const s of [-1,1]){c.fillRect(b.x-1.4,b.z+10*s-.6,2.8,1.2);c.fillRect(b.x+10*s-.6,b.z-1.4,1.2,2.8)}
  for(const e of rivals)if(e.hp){c.fillStyle='#ff4269';c.beginPath();c.arc(e.pos.x,e.pos.z,1.75,0,tau);c.fill()}
  for(const o of pickups)if(o.root.visible){const p=o.root.position;c.fillStyle='#8bff65';c.fillRect(p.x-2,p.z-.6,4,1.2);c.fillRect(p.x-.6,p.z-2,1.2,4)}
  for(const o of cars)if(o!==car&&!o.repair){c.fillStyle='#51ffeb';c.fillRect(o.pos.x-1.65,o.pos.z-1.65,3.3,3.3)}
  c.translate(p.x,p.z);c.rotate(-yaw);c.fillStyle='#fff';c.beginPath();c.moveTo(0,-4.2);c.lineTo(3,3);c.lineTo(0,1.5);c.lineTo(-3,3);c.fill();c.restore();
 }
 const events=new AbortController();
 const listen=(o,k,f)=>o.addEventListener(k,f,{signal:events.signal});
 function key(e){
  if(e.altKey||e.metaKey||e.ctrlKey)return;
  if(e.code==='KeyB'&&!e.repeat){toggleMenu();e.preventDefault();e.stopImmediatePropagation();return}
  if(!menu.hidden&&/^Digit[1-4]$/.test(e.code)){perform(actions[Number(e.code.at(-1))-1]);return}
  if(e.code==='Escape'&&(emote||!menu.hidden)){cancelDance();e.preventDefault();e.stopImmediatePropagation();return}
  if(e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation();leave();return}
  if(e.code==='Space'&&!car&&!e.repeat&&!end)queued=true;
  if(e.code==='KeyQ'&&!car&&!end&&!e.repeat)aiming=!aiming;
  if(e.code==='KeyE'&&!e.repeat)interact();
  if(e.code==='Enter'&&end)reset();
  keys.add(e.code);e.stopImmediatePropagation();e.preventDefault();
 }
 listen(document,'visibilitychange',()=>{if(document.hidden&&volume)volume.gain.value=0});
 listen(window,'keyup',e=>keys.delete(e.code));listen(window,'blur',stop);
 function look(e){
  if(!drag||drag.id!==e.pointerId)return;
  // Fast traversal with deliberate fine movement while zoomed.
  const scale=(aiming?1.82:3.92)/clamp(Math.min(ui.clientWidth,ui.clientHeight),338,610);
  yaw-=(e.clientX-drag.x)*scale;pitch=clamp(pitch-(e.clientY-drag.y)*scale*.72,-.72,.36);
  drag.x=e.clientX;drag.y=e.clientY;idle=0;
 }
 press($('.scope'),()=>{if(!car&&!end)aiming=!aiming});
 ui.oncontextmenu=e=>e.preventDefault();
 ui.onpointerdown=e=>{
  if(e.target.closest('button,.stick,.emote-menu')||end)return;
  if(drag&&drag.id!==trigger)return;
  if(!car&&e.button===2)aiming=!aiming;
  if(!car&&e.pointerType==='mouse'&&e.button===0){queued=true;trigger=e.pointerId}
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
  if(end||trigger!==null)return;queued=!car;trigger=e.pointerId;fire.setPointerCapture(trigger);
  if(!drag)drag={id:trigger,x:e.clientX,y:e.clientY};
 };
 $('.offhand').onpointerdown=e=>{
  if(car||end||trigger!==null)return;
  trigger=e.pointerId;queued=true;e.currentTarget.setPointerCapture(trigger);
 };
 ui.onpointerup=ui.onpointercancel=ui.onlostpointercapture=e=>{
  if(e.pointerId===finger){finger=null;axisX=axisY=0;stickKnob.style.transform='none'}
  if(e.pointerId===trigger)trigger=null;
  if(e.pointerId===drag?.id)drag=null;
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
  start(){clock=0;reset();ui.hidden=false},
  pause(){
   stop();ui.hidden=true;
   if(volume){volume.gain.cancelScheduledValues(audio.currentTime);volume.gain.value=0}
  },
  draw(dt){
   if(camera.aspect!==viewer.camera.aspect){camera.aspect=viewer.camera.aspect;camera.updateProjectionMatrix()}
   clock+=dt;idle+=dt;notice-=dt;
   if(!end){move(dt);cameraPose(dt);combat(dt)}
   else {tip.visible=impact.visible=false;light.intensity=0}
   effects(dt);
   if(engine){
    volume.gain.setTargetAtTime(car&&!end&&!document.hidden ? .045 : 0,audio.currentTime,.08);
    engine.frequency.setTargetAtTime(39+Math.abs(car?.speed||0)*[9.4,6.1,4.7,3.97][car?.gear||0],audio.currentTime,.07);
   }
   sync();renderDistrict();
  },
  dispose(){
   disposed=true;passes.dispose();streetProbe?.dispose();traffic.reset();releaseDistrict();smokeMap.dispose();mirror.dispose();road.dispose();rough.dispose();engine?.stop();volume?.disconnect();events.abort();ui.remove();stop();actor.dispose();actor.group.removeFromParent();actor.mesh.material.dispose();
   const resources=new Set();
   scene.traverse(o=>{if(o.geometry&&!o.isSprite)resources.add(o.geometry);if(o.material){resources.add(o.material);if(o.material.map)resources.add(o.material.map)}});
   resources.forEach(o=>o.dispose());scene.clear();
  }
 };
}
