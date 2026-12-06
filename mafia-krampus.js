import {loadGuest} from './guest-actors.js?v=193';
import * as THREE from 'three';
import {capturePoseAt,MAFIA_CAPTURE} from './mafia-capture.js?v=187';
import {batchRideMeshes} from './ride-performance.js?v=59';

const v=(x,y,z)=>new THREE.Vector3(x,y,z);
function group(parent,x=0,y=0,z=0) {
  const g=new THREE.Group();
  g.position.set(x,y,z);
  parent.add(g);
  return g;
}
function mesh(parent,geo,mat,x,y,z) {
  const m=new THREE.Mesh(geo,mat);
  parent.add(m);
  m.position.set(x,y,z);
  return m;
}
function ball(parent,mat,x,y,z,w,h,d) {
  const o=mesh(parent,new THREE.SphereGeometry(1,12,9),mat,x,y,z);
  o.scale.set(w,h,d);
  return o;
}
function tapered(parent,mat,a,b,r,s) {
  const delta=b.clone().sub(a);
  const o=mesh(parent,new THREE.CylinderGeometry(s,r,delta.length(),10),mat,0,0,0);
  o.position.lerpVectors(a,b,.5);
  o.quaternion.setFromUnitVectors(v(0,1,0),delta.normalize());
}

export function makeKrampusEntrance(scene,box,m) {
  // Leave a real opening and a short, moonlit passage behind the two leaves.
  const doors=[];
  for (const side of [-1,1]) {
    box(5,4,.2,m.wall,scene,3.5*side,2,8);
    box(.14,2.87,.26,m.wood,scene,1.07*side,1.435,7.87);
    box(.12,3,3,m.wall,scene,1.06*side,1.5,9.5);
    const hinge=group(scene,side,0,7.86);
    box(1,2.79,.12,m.wood,hinge,-.5*side,1.395,0);
    for(const y of [.65,2.04]){
      box(.81,1.11,.025,m.gold,hinge,-.5*side,y,-.065);
      box(.76,1.06,.04,m.trim,hinge,-.5*side,y,-.08);
    }
    mesh(hinge,new THREE.TorusGeometry(.075,.015,8,18),m.gold,-.82*side,1.33,-.12);
    batchRideMeshes(hinge);
    doors.push({hinge,side});
  }
  box(2,1.2,.2,m.wall,scene,0,3.4,8);
  box(2.3,.14,.26,m.wood,scene,0,2.87,7.87);
  box(2,.2,3,m.floor,scene,0,-.1,9.5);
  box(2,.1,3,m.trim,scene,0,2.85,9.5);
  box(2,3,.1,new THREE.MeshBasicMaterial({color:0x386484}),scene,0,1.5,11);

  const cloth=(color,emissive)=>new THREE.MeshStandardMaterial({color,emissive,roughness:.87});
  const fur=cloth(0x382733,0x160f19), mane=cloth(0x66505a,0x231924);
  const ivory=cloth(0xe5c293,0x503621), crimson=cloth(0xa31c38,0x410919);
  const eye=new THREE.MeshBasicMaterial({color:0xff6928});
  const ice=new THREE.MeshBasicMaterial({color:0x6dfff3});
  const actor=group(scene);
  actor.name='Krampus';
  actor.rotation.y=Math.PI;
  const torso=group(actor),head=group(torso,0,1.86,.12);
  ball(torso,fur,0,1.19,-.04,.38,.55,.29);
  ball(torso,mane,0,1.54,-.06,.54,.32,.35);
  ball(torso,crimson,0,1.66,.02,.49,.107,.34);
  // Shaggy mantle, crossed gold chain and sleigh bell.
  for(let i=0;i<20;i++){
    const a=i*Math.PI/10,x=Math.cos(a),z=Math.sin(a);
    tapered(torso,i%2?mane:fur,v(.43*x,1.54,.27*z-.06),
      v(.56*x,1.14+.09*Math.cos(a*5),.33*z-.06),.092,.004);
  }
  for(let i=-6;i<=6;i++){
    const link=mesh(torso,new THREE.TorusGeometry(.041,.009,6,12),m.gold,
      .052*i,1.18+.047*Math.abs(i),.31-.003*i*i);
    link.rotation.y=i%2?.85:0;
  }
  ball(torso,m.gold,0,1.10,.33,.091,.10,.09);
  ball(torso,m.black,0,1.085,.416,.012,.04,.009);
  ball(head,fur,0,0,0,.275,.287,.235);
  ball(head,m.black,0,-.119,.236,.154,.087,.094);
  ball(head,mane,0,-.046,.23,.155,.084,.14);
  ball(head,m.black,0,-.009,.35,.089,.047,.04);
  tapered(head,mane,v(0,-.158,.14),v(0,-.409,.21),.125,.006);
  ball(head,crimson,.012,-.194,.309,.038,.084,.024);

  const limbs=[];
  for(const side of [-1,1]){
    const pt=(x,y,z)=>v(x*side,y,z);
    tapered(head,mane,pt(.19,.05,0),pt(.47,.142,-.04),.108,.006);
    ball(head,m.black,.124*side,.053,.189,.088,.061,.049);
    ball(head,eye,.119*side,.052,.226,.047,.026,.025);
    ball(head,m.black,.119*side,.055,.249,.008,.019,.004);
    ball(head,mane,.122*side,.095,.21,.114,.033,.039).rotation.z=side*.31;
    tapered(head,ivory,pt(.095,-.09,.305),pt(.081,-.178,.326),.022,.001);
    tapered(head,fur,pt(.195,-.043,.11),pt(.235,-.272,.155),.087,.003);
    const horn=new THREE.CatmullRomCurve3([pt(.15,.163,-.01),pt(.335,.335,-.055),
      pt(.405,.53,-.12),pt(.349,.68,-.09),pt(.251,.76,.01)]);
    for(let i=0;i<15;i++){
      const t=i/15;
      tapered(head,ivory,horn.getPoint(t),horn.getPoint(t+1/15),
        .1*(1-t),.089*(1-t-1/15)+.002);
    }
    const leg=group(actor,.19*side,.85,0);
    ball(leg,fur,0,-.215,0,.165,.32,.155);
    const knee=group(leg,0,-.37,0);
    ball(knee,mane,0,-.181,-.019,.095,.236,.105);
    for(const toe of [-1,1])ball(knee,m.black,toe*.062,-.373,.048,.063,.107,.145);
    const arm=group(torso,.413*side,1.51,0);
    ball(arm,fur,0,-.33,0,.125,.432,.134);
    ball(arm,crimson,0,-.624,0,.144,.071,.143);
    ball(arm,mane,0,-.733,0,.107,.131,.113);
    for(const x of [-.06,0,.06])tapered(arm,ivory,v(x,-.791,.042),v(x,-.885,.081),.019,0);
    limbs.push({arm,leg,knee,side});
  }

  // A glowing ice crystal in the raised hand launches a matching enchanted dart.
  const casting=limbs[0].arm;
  const gem=mesh(casting,new THREE.OctahedronGeometry(.102),ice,0,-.914,0);
  const ring=mesh(casting,new THREE.TorusGeometry(.14,.014,8,24),m.gold,0,-.912,0);
  ring.rotation.x=Math.PI/2;
  const dart=group(scene);
  dart.name='Sleep dart';
  tapered(dart,ivory,v(0,0,-.07),v(0,0,0),.013,.001);
  tapered(dart,ice,v(0,0,-.19),v(0,0,-.065),.019,.019);
  for(const z of [-.19,-.07])
    tapered(dart,m.gold,v(0,0,z),v(0,0,z+.012),.022,.022);
  for(const side of [-1,1])
    tapered(dart,crimson,v(0,0,-.137),v(side*.052,0,-.234),.024,.003);
  tapered(dart,ice,v(0,0,-.19),v(0,0,-.54),.014,0);
  for(const part of [torso,head,dart,...limbs.flatMap(l=>[l.arm,l.leg,l.knee])])
    batchRideMeshes(part,{keep:o=>o===gem});
  const origin=v(0,0,0),target=v(-.022,1.51,3.56);
  const down=v(0,-1,0),grip=v(0,0,0),reachQ=new THREE.Quaternion();

  function pose(p) {
    actor.visible=!!p&&p.door>0;
    dart.visible=!!p&&p.flight>=0&&p.flight<1;
    for(const {hinge,side} of doors)hinge.rotation.y=-side*1.69*(p?.door??0);
    if(!actor.visible)return;
    actor.position.z=3.45+p.distance+p.carry;
    const bend=.94*p.crouch, sink=.74*(1-Math.cos(bend));
    const lean=.26*p.crouch;
    torso.rotation.x=lean;
    torso.position.set(0,.032*Math.abs(p.stride)-sink+.85*(1-Math.cos(lean)),-.85*Math.sin(lean));
    head.rotation.x=.08+.14*p.aim+.42*p.reach+.16*p.crouch;
    for(const {arm,leg,knee,side} of limbs){
      leg.position.y=.85-sink;
      leg.rotation.x=.38*p.stride*side-bend;
      knee.rotation.x=2*bend;
      const aim=arm===casting?p.aim:0;
      arm.rotation.set(-.29*p.stride*side*(1-aim)-1.58*aim,0,side*(.16-.44*aim));
      arm.rotation.x=THREE.MathUtils.lerp(arm.rotation.x,-1.30,p.arms);
      arm.rotation.z=THREE.MathUtils.lerp(arm.rotation.z,-side*.30,p.arms);
      arm.scale.y=1;
      if(p.reach){
        // Bring both hands to the viewer's shoulders and maintain contact during the lift.
        grip.set(-side*.22,p.height-.09+.33*Math.sin(Math.PI*p.reach),3.54+p.carry);
        torso.worldToLocal(grip).sub(arm.position);
        arm.scale.y=THREE.MathUtils.lerp(1,grip.length()/.733,p.reach);
        grip.normalize();
        arm.quaternion.slerp(reachQ.setFromUnitVectors(down,grip),p.reach);
      }
    }
    ring.visible=gem.visible=p.flight<1;
    const glow=p.flight<0 ? 1 : Math.max(0,1-4*p.flight);
    gem.scale.setScalar(.24+.72*p.aim*glow);
    if(dart.visible){
      dart.position.lerpVectors(origin,target,p.flight);
      dart.lookAt(target);
    }
  }
  // Freeze the release point even if a slow frame skips the exact launch time.
  pose({...capturePoseAt(MAFIA_CAPTURE.release),flight:-1});
  gem.getWorldPosition(origin);
  pose(null);
  const guest=loadGuest("Krampus",{actor,torso,head,limbs,gem});
  return {pose,actor,dart,doors,dispose:guest.dispose};
}
