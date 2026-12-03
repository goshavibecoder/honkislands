import * as THREE from 'three';
import {createGroypSantaHat} from './mafia-holiday.js?v=186';
import {batchRideMeshes} from './ride-performance.js?v=59';

const goods={board:['Snowboard',35,'Step on'],skis:['Skis',40,'Clip in'],sled:['Sled',25,'Sit down']};
const owned=new Set();
const ease=t=>THREE.MathUtils.smoothstep(t,0,1);
const vec=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);

function shopScene(source,environment){
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(43,1,.035,32);
 scene.environment=environment;scene.environmentIntensity=.45;
 scene.background=new THREE.Color(0x274367);
 const wood=new THREE.MeshStandardMaterial({color:0x603632});
 const snow=new THREE.MeshStandardMaterial({color:0xdbefff});
 const spruce=new THREE.MeshStandardMaterial({color:0x194b49});
 const light=new THREE.MeshBasicMaterial({color:0xffc361,toneMapped:false});
 function put(geometry,material,x,y,z){
  const o=new THREE.Mesh(geometry,material);o.position.set(x,y,z);scene.add(o);return o;
 }
 put(new THREE.BoxGeometry(14,.14,9),snow,0,-.07,3.95);
 for(let i=0;i<16;i++)put(new THREE.BoxGeometry(10,.24,.13),wood,0,.25*i-.12,-2.15);
 for(const x of [-1.66,1.66]){
  put(new THREE.BoxGeometry(.19,3,.25),spruce,x,1.5,-1.91);
  for(let i=0;i<4;i++){
   put(new THREE.ConeGeometry(.45-i*.075,.57,14),spruce,x,.29+i*.27,-.52);
   put(new THREE.ConeGeometry(.37-i*.062,.48,14),snow,x,.36+i*.27,-.52);
  }
  put(new THREE.OctahedronGeometry(.122),light,x,1.44,-.52);
 }
 for(let i=-18;i<=18;i++){
  const y=2.42+.16*Math.cos(i*Math.PI/8);
  put(new THREE.SphereGeometry(.042,10,8),light,.21*i,y,-1.56);
 }
 const shade=new THREE.MeshBasicMaterial({color:0x5b7197,transparent:true,opacity:.25});
 put(new THREE.SphereGeometry(1,24,12),shade,0,.005,0).scale.set(1.05,.004,.31);
 batchRideMeshes(scene);
 scene.add(new THREE.HemisphereLight(0xffefdc,0xabcaff,1.6));
 const sun=new THREE.DirectionalLight(0xffe6c0,2.4);sun.position.set(-2,4,3);scene.add(sun);

 const vendor=new THREE.Group(),fit=new THREE.Group();
 scene.add(vendor);vendor.add(fit);
 const bounds=new THREE.Box3().setFromObject(source),center=bounds.getCenter(vec()),scale=1.8/bounds.getSize(vec()).y;
 fit.scale.setScalar(scale);fit.position.set(-center.x*scale,-bounds.min.y*scale,-center.z*scale);fit.add(source);
 source.traverse(o=>{if(o.isSkinnedMesh){o.frustumCulled=false;o.material.metalness=0;o.material.roughness=.86}});
 const hat=createGroypSantaHat();hat.position.set(-.006,1.725,.009);hat.rotation.x=-.12;
 vendor.add(hat);source.getObjectByName('head')?.attach(hat);
 const arms=['r','l'].map(side=>['upperarm','lowerarm','hand'].map(n=>source.getObjectByName(n+'_'+side)));
 const rest=new Map(arms.flat().filter(Boolean).map(b=>[b,b.quaternion.clone()]));
 function point(bone,end,goal){
  const from=bone.getWorldPosition(vec());
  const turn=new THREE.Quaternion().setFromUnitVectors(end.getWorldPosition(vec()).sub(from).normalize(),goal.clone().sub(from).normalize());
  const parent=bone.parent.getWorldQuaternion(new THREE.Quaternion());
  bone.quaternion.premultiply(turn.premultiply(parent.clone().invert()).multiply(parent));
 }
 function deliver(kind,lower,release){
  const y=(1-lower)*.91;
  const tilt=kind==='sled'?0:.53*(1-lower);
  const bend=lower*(1-release);
  // Groyp works behind the raised snow platform and bends down with the equipment.
  vendor.position.set(-.91*release,-.12-.75*bend,-.56-.24*release-.43*bend);
  vendor.rotation.x=.44*bend;
  for(const [bone,q] of rest)bone.quaternion.copy(q);
  for(const [upper,elbow,wrist] of arms){
   if(!upper||!elbow||!wrist)continue;
   const shoulder=upper.getWorldPosition(vec()),side=Math.sign(shoulder.x-vendor.position.x);
   const target=vec(side*.39,kind==='sled'?.22:.10,kind==='sled'?-.29:-.15);
   target.applyAxisAngle(vec(1,0,0),tilt);target.y+=y;
   target.lerp(vendor.position.clone().add(vec(side*.41,.76,.16)),release);
   const joint=elbow.getWorldPosition(vec()),l1=joint.distanceTo(shoulder),l2=joint.distanceTo(wrist.getWorldPosition(vec()));
   const axis=target.clone().sub(shoulder).normalize(),d=Math.min(l1+l2,Math.max(.02,target.distanceTo(shoulder)));
   const along=(l1*l1-l2*l2+d*d)/(2*d),out=vec(side,-.6,-.25);
   out.addScaledVector(axis,-axis.dot(out)).normalize();
   joint.copy(shoulder).addScaledVector(axis,along).addScaledVector(out,Math.sqrt(Math.max(0,l1*l1-along*along)));
   point(upper,elbow,joint);point(elbow,wrist,target);
  }
  return {y,tilt};
 }
 return {scene,camera,deliver};
}

function disposeScene(scene){
 scene.traverse(o=>{
  o.geometry?.dispose();o.skeleton?.dispose();
  if(o.material){
   for(const t of Object.values(o.material))if(t?.isTexture)t.dispose();
   o.material.dispose();
  }
 });
}

export function mountSummitStore(viewer,skier,beginRide){
 const home=skier.group.parent,host=document.getElementById('world');
 const overlay=document.createElement('section');
 overlay.className='summit-shop';overlay.hidden=true;
 overlay.innerHTML=`<header><button class="shop-close">‹ Mountain</button><strong>GROYP · SUMMIT SHOP</strong><output></output></header>
 <footer><nav></nav><button class="shop-confirm"></button><span role="status"></span></footer>`;
 host.append(overlay);
 const get=s=>overlay.querySelector(s),nav=get('nav'),confirm=get('.shop-confirm'),status=get('span');
 let phase='',kind='board',elapsed=0,store,pending,disposed=false;
 const buttons=new Map();
 function sync(){
  for(const [id,[name,price]] of Object.entries(goods)){
   try{if(localStorage.getItem('summit-'+id)==='owned')owned.add(id)}catch{}
   const button=buttons.get(id);
   button.textContent=name+' · '+(owned.has(id)?'✓':price);
   button.setAttribute('aria-pressed',String(id===kind));
  }
  get('output').textContent=(100-[...owned].reduce((sum,id)=>sum+goods[id][1],0))+' coins';
  nav.hidden=phase!=='browse'&&phase!=='ready';
  confirm.hidden=nav.hidden&&phase!=='failed';
  confirm.textContent=phase==='failed'?'Retry':phase==='ready'?goods[kind][2]:
   owned.has(kind)?'Take '+goods[kind][0]:'Buy · '+goods[kind][1]+' coins';
  status.textContent=({loading:'Opening shop…',failed:'Groyp could not load.',lower:'Groyp is setting it down…',mount:'Get ready…'})[phase]||'';
 }
 for(const id of Object.keys(goods)){
  const button=document.createElement('button');
  buttons.set(id,button);nav.append(button);
  button.onclick=()=>{
   if(id===kind||!['browse','ready'].includes(phase))return;
   kind=id;skier.select(id);phase='browse';sync();
  };
 }
 function close(){
  if(!phase)return;
  phase='';overlay.hidden=true;host.classList.remove('summit-open');
  skier.group.visible=false;home.add(skier.group);viewer.clearWalkInput();
 }
 async function open(){
  if(phase&&phase!=='failed')return;
  viewer.clearWalkInput();viewer.desktopControls?.reset();
  phase='loading';overlay.hidden=false;host.classList.add('summit-open');sync();
  try{
   if(!store){
    pending??=viewer.loadGroypActor().then(source=>{
     if(disposed){disposeScene(source);return}
     store=shopScene(source,viewer.environment);
    }).finally(()=>{pending=null});
    await pending;
   }
   if(phase!=='loading'||disposed)return;
   store.scene.add(skier.group);skier.group.visible=true;skier.select(kind);
   phase='browse';sync();
  }catch{if(phase==='loading'){phase='failed';sync()}}
 }
 confirm.onclick=()=>{
  if(phase==='failed'){open();return}
  if(phase==='browse'){
   owned.add(kind);
   try{localStorage.setItem('summit-'+kind,'owned')}catch{}
   phase='lower';
  }else if(phase==='ready')phase='mount';
  elapsed=0;sync();
 };
 get('.shop-close').onclick=close;
 function key(e){
  if(!phase)return;
  if(e.key==='Escape'){e.preventDefault();close()}
  e.stopImmediatePropagation();
 }
 window.addEventListener('keydown',key,true);
 function render(dt){
  if(!phase)return false;
  if(!store||phase==='loading'||phase==='failed')return true;
  elapsed+=dt;
  const lower=phase==='browse'?0:phase==='lower'?ease(elapsed/1.08):1;
  const release=phase==='lower'?ease((elapsed-1.08)/.72):lower;
  const {y,tilt}=store.deliver(kind,lower,release);
  const riding=phase==='mount',mount=ease(elapsed/1.09);
  skier.pose(vec(0,y,0),-Math.PI/2,0,0,0,{display:!riding,mount:riding?mount:1,
    landing:riding?Math.max(0,1-Math.abs(elapsed-1.10)*6):0});
  skier.group.rotation.z=-tilt;
  const {scene,camera}=store;
  const h=viewer.renderer.domElement.clientHeight||720,aspect=viewer.camera.aspect;
  const span=Math.max(2.88/Math.max(.48,1-(h<500?120:180)/h),2.92/aspect);
  camera.aspect=aspect;camera.updateProjectionMatrix();
  camera.position.set(.36*lower,1.58+.65*lower,span/.81);camera.lookAt(0,.78,0);
  viewer.renderer.render(scene,camera);
  if(phase==='lower'&&elapsed>=1.8){phase='ready';sync()}
  if(riding&&elapsed>=1.42){close();beginRide(kind)}
  return true;
 }
 return {open,close,render,get active(){return !!phase},dispose(){
  close();disposed=true;overlay.remove();window.removeEventListener('keydown',key,true);
  if(store)disposeScene(store.scene);
 }};
}
