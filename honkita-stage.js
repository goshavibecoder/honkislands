import * as THREE from 'three';
import {batchRideMeshes} from './ride-performance.js?v=59';

export function createDanceStage(environment){
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(42,1,.03,40);
  scene.background=new THREE.Color(0x140929);
  scene.fog=new THREE.FogExp2(0x210d39,.084);
  scene.environment=environment;
  scene.environmentIntensity=.35;
  const satin=(color,metalness=.1)=>new THREE.MeshStandardMaterial({color,metalness,roughness:.37});
  const neon=color=>new THREE.MeshBasicMaterial({color,toneMapped:false});
  const teal=neon(0x54f5ec),pink=neon(0xff479b),amber=neon(0xffd68b);
  const skin=satin(0x8ac660),dark=satin(0x221434),red=satin(0xc51351,.24);
  const gold=satin(0xffb943,.54),white=satin(0xfff4dd),black=satin(0x120e24);
  const sphere=new THREE.SphereGeometry(1,20,14);
  function group(parent,x=0,y=0,z=0){
    const g=new THREE.Group();g.position.set(x,y,z);parent.add(g);return g;
  }
  function shape(parent,geo,mat,x,y,z){
    const mesh=new THREE.Mesh(geo,mat);
    mesh.position.set(x,y,z);parent.add(mesh);return mesh;
  }
  function ball(parent,mat,x,y,z,w,h=w,d=w){
    const o=shape(parent,sphere,mat,x,y,z);
    o.scale.set(w,h,d);return o;
  }
  function cone(parent,mat,y,top,bottom,height,depth=1){
    const o=shape(parent,new THREE.CylinderGeometry(top,bottom,height,24),mat,0,y,0);
    o.scale.z=depth;return o;
  }
  const ring=(parent,mat,x,y,z,r,t)=>shape(parent,new THREE.TorusGeometry(r,t,8,64),mat,x,y,z);
  const box=(parent,mat,x,y,z,w,h,d)=>shape(parent,new THREE.BoxGeometry(w,h,d),mat,x,y,z);
  const room=group(scene);
  box(room,dark,0,-.23,0,20,.1,15);
  for(let i=-12;i<=12;i++){
    box(room,teal,i*.72,-.173,0,.009,.008,14);
    box(room,pink,0,-.173,i*.55,18,.008,.009);
  }
  cone(room,black,-.09,1.18,1.25,.18);
  for(const [r,y,m] of [[1.16,.005,teal],[1.22,-.08,pink]])
    ring(room,m,0,y,0,r,.014).rotation.x=Math.PI/2;
  ball(room,black,0,.007,0,.48,.009,.25);
  for(const [r,t,m] of [[1.47,.026,pink],[1.56,.008,amber],[1.65,.017,teal]])
    ring(room,m,0,1.4,-2,r,t);
  for(const side of [-1,1]){
    for(let i=0;i<8;i++)box(room,i%2?teal:pink,side*(2+i*.37),1.65,-3,.033,2.6+Math.sin(i)*.8,.02);
    const x=side*1.59;
    box(room,black,x,.64,-.72,.63,1.64,.46);
    for(const y of [.24,.77,1.23]){
      const r=y>1?.128:.206;
      ball(room,dark,x,y,-.48,r,r,.045);
      ring(room,y>1?teal:pink,x,y,-.45,r,.011);
      ball(room,black,x,y,-.44,r*.4,r*.4,.04);
    }
  }
  const sparkle=group(scene,0,1.3,-2.2);
  for(let i=0;i<106;i++){
    const a=i*2.4,r=.38+Math.sqrt(i)*.34;
    const o=shape(sparkle,new THREE.OctahedronGeometry(i%5?.011:.024),i%2?teal:amber,
      r*Math.cos(a),r*Math.sin(a),.08*Math.sin(i));
    o.scale.y=2;
  }

  // One supporting foot stays planted while the other steps with the beat.
  const dancer=group(scene);
  dancer.name='Honkita';
  const top=group(dancer,0,.98),head=group(top,0,.72,.012);
  cone(top,skin,.19,.158,.127,.32,.79);
  ball(top,skin,0,.397,0,.227,.091,.123);
  cone(top,red,.293,.195,.148,.214,.8);
  cone(top,gold,.192,.152,.15,.016,.8);
  cone(top,skin,.498,.083,.091,.17);
  cone(top,black,.495,.091,.091,.036);
  ball(top,gold,0,.482,.087,.023);
  cone(dancer,red,.923,.144,.204,.215,.82);
  cone(dancer,gold,1.024,.15,.15,.021,.84);
  ball(head,skin,0,0,0,.23,.201,.207);
  ball(head,skin,0,-.06,.095,.213,.113,.151);
  const curls=[0xc63368,0xff8434,0xffd84e,0x2bc9a1,0x439fec,0x9961ed].map(c=>satin(c));
  for(let i=0;i<13;i++){
    const angle=(i-6)*.34;
    ball(head,curls[Math.floor(i/2)%6],.229*Math.sin(angle),.204*Math.cos(angle),-.075,.094,.095,.124);
  }
  const boots=satin(0x662b70,.24),arms=[];
  const emblem=shape(top,new THREE.OctahedronGeometry(.05),gold,0,.298,.14);
  emblem.scale.set(.72,1,.31);
  for(const side of [-1,1]){
    const leg=group(dancer,side*.11,.83);
    leg.rotation.z=side*.13;
    cone(leg,skin,-.2,.087,.064,.40);
    cone(leg,red,-.047,.105,.099,.173);
    cone(leg,gold,-.124,.101,.101,.012);
    const knee=group(leg,0,-.40);
    cone(knee,boots,-.158,.083,.061,.413);
    cone(knee,gold,.034,.086,.084,.02);
    ball(knee,boots,0,-.364,.043,.082,.065,.135);
    ball(knee,red,0,-.401,.046,.084,.028,.137);
    ball(top,red,.15*side,.402,0,.024,.076,.109);
    const arm=group(top,.205*side,.386);
    const elbow=group(arm,0,-.28);
    ball(arm,skin,0,-.128,0,.06,.188,.061);
    ball(elbow,boots,0,-.123,0,.054,.164,.054);
    cone(elbow,gold,-.06,.055,.055,.026);
    ball(elbow,boots,0,-.286,0,.055,.079,.044);
    ball(elbow,boots,-side*.043,-.263,.018,.026,.044,.027);
    arms.push({leg,knee,arm,elbow,side});
    const x=.096*side;
    ball(head,skin,x,.09,.11,.104,.113,.099);
    ball(head,white,x,.083,.173,.09,.082,.046);
    ball(head,black,x,.081,.216,.043,.058,.017);
    ball(head,white,x-.012,.107,.23,.012);
    for(let i=0;i<3;i++)ball(head,black,side*(.151+.015*i),.145-.012*i,.19,.005,.024,.007).rotation.z=-side*.65;
    ball(head,red,.069*side,-.08,.232,.076,.013,.016).rotation.z=side*.17;
    ring(head,gold,.239*side,-.118,.064,.057,.009);
    ball(head,amber,.236*side,-.06,.068,.014);
  }
  ball(head,red,0,.001,.242,.056);
  ball(head,white,-.015,.019,.29,.009);
  const nodes=[];
  scene.traverse(o=>{if(o.isGroup)nodes.push(o)});
  nodes.forEach(g=>batchRideMeshes(g));
  scene.add(new THREE.HemisphereLight(0xfff1fc,0xa380df,1.45));
  for(const [color,x,z] of [[0xffeadb,2,4],[0xff4184,-3,-1],[0x4afffe,2,-2]]){
    const light=new THREE.DirectionalLight(color,2.3);
    light.position.set(x,3,z);scene.add(light);
  }
  function animate(beat,accent){
    const a=beat*Math.PI;
    top.rotation.set(.04*Math.cos(a*2),.24*Math.sin(a/2),.086*Math.sin(a));
    head.rotation.set(.067*Math.cos(a*2),-.28*Math.sin(a/2),-.16*Math.sin(a));
    for(const {leg,knee,arm,elbow,side} of arms){
      const step=Math.max(0,side*Math.sin(a))**2;
      leg.rotation.x=-.41*step;
      leg.rotation.z=side*(.13+.115*step);
      knee.rotation.x=.69*step;
      const wave=(1+side*Math.sin(a/2))*.5;
      arm.rotation.set(-.18,0,side*(.35+1.44*wave+.26*accent));
      elbow.rotation.set(-.16,0,side*(.61+.54*wave+.12*Math.cos(a*2)));
    }
    sparkle.rotation.z=beat*.045;
  }
  function dispose(){
    const resources=new Set();
    scene.traverse(o=>{if(o.isMesh){resources.add(o.geometry);resources.add(o.material)}});
    resources.forEach(r=>r.dispose());
  }
  return {scene,camera,animate,dispose};
}
