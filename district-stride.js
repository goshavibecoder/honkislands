import * as T from 'three';

const {clamp,damp,smoothstep,lerp}=T.MathUtils;
const tau=2*Math.PI;

// Local to Midnight Run. The full-size source has outward-facing shoes and
// straight arms. Bind at the centres of the tubes, not at their front edges.
export function streetMotion(actor,prop){
 const {bones:b,mesh,rest}=actor;
 for(const s of [-1,1]){
  rest['hip'+s].set(.079*s,.285,-.008);
  rest['knee'+s].set(.068*s,.148,-.008);
  rest['ankle'+s].set(.065*s,.046,-.008);
  rest['shoulder'+s].set(.211*s,.518,-.009);
  rest['elbow'+s].set(.239*s,.404,-.009);
  rest['hand'+s].set(.241*s,.335,-.009);
 }
 // Bind in normalized model space, before the actor enters the scene.
 actor.reset();mesh.scale.setScalar(1);mesh.updateMatrixWorld(true);
 mesh.skeleton.calculateInverses();mesh.scale.setScalar(actor.height);
 mesh.updateMatrixWorld(true);

 const v=()=>new T.Vector3(),q=()=>new T.Quaternion();
 const legs=[-1,1].map(s=>{
  const hip=b['hip'+s],knee=b['knee'+s],ankle=b['ankle'+s];
  return {s,hip,knee,ankle,a:knee.position.length(),c:ankle.position.length(),
   thigh:knee.position.clone().normalize(),shin:ankle.position.clone().normalize(),delta:v()};
 });
 const axis=v(),joint=v(),lower=v(),upperQ=q(),lowerQ=q(),parent=q();
 function plant({hip,knee,ankle,a,c,thigh,shin,delta,roll}){
  // Two fixed links. Project the knee forward in the plane of the step.
  const d=clamp(delta.length(),Math.abs(a-c)+.001,a+c-.00001);
  const along=(a*a-c*c+d*d)/(2*d);
  axis.copy(delta).normalize();
  joint.set(0,0,1).addScaledVector(axis,-axis.z).normalize()
   .multiplyScalar(Math.sqrt(Math.max(0,a*a-along*along))).addScaledVector(axis,along);
  lower.copy(axis).multiplyScalar(d).sub(joint).normalize();
  upperQ.setFromUnitVectors(thigh,joint.normalize());
  lowerQ.setFromUnitVectors(shin,lower);
  hip.quaternion.copy(b.root.quaternion).invert().multiply(upperQ);
  knee.quaternion.copy(upperQ).invert().multiply(lowerQ);
  ankle.rotation.set(roll,0,0);
  ankle.quaternion.premultiply(lowerQ.invert());
 }

 const grip=v(),wrist=q(),angles=new T.Euler();
 let phase,weight,run,dx,dz,raise;
 function reset(){phase=weight=run=dx=raise=0;dz=1}
 reset();
 function update(dt,right,forward,ready,kick,pitch,clock){
  const speed=Math.hypot(right,forward);
  weight=damp(weight,smoothstep(speed,0,1.14),17,dt);
  run=damp(run,smoothstep(speed,2.25,4.1),9,dt);
  raise=damp(raise,ready?1:0,ready?24:10,dt);
  if(speed>.04){
   dx=damp(dx,-right/speed,19,dt);
   dz=damp(dz,forward/speed,19,dt);
  }
  // Cycle by distance travelled, including backwards and along walls.
  const cycle=1.24+.61*run-.23*Math.abs(dx);
  phase=(phase+speed*dt/cycle)%1;
  const angle=phase*tau,beat=Math.cos(angle),shift=Math.sin(angle);
  const swing=beat*weight*dz,side=shift*weight;
  const breath=Math.sin(clock*3.1)*(1-weight);
  b.root.rotation.set(0,.158*swing,.022*side);
  b.root.position.x=-.013*side;
  b.spine.rotation.set(.025*weight+.083*run+.008*breath,-.26*swing*(1-.39*raise),-.041*side);
  b.head.rotation.set(-.016*weight-.049*run-.005*breath,.09*swing*(1-raise),.014*side);
  // Shorter ground contact at running speed. Support feet move backwards
  // at travel speed. A cubic swing returns each shoe to the next contact.
  const stance=.445-.15*run,span=cycle/actor.height;
  let drop=weight*(.014+.028*beat*beat);
  for(const leg of legs){
   const {s,hip,delta,a,c}=leg;
   const t=(phase+1+(s>0?.5:0)+(stance-.5)*.5)%1,u=Math.max(0,(t-stance)/(1-stance));
   const lift=Math.sin(u*Math.PI)**2;
   const swingZ=(stance*.5-t+u*u*(3-2*u))*span;
   const reach=weight*Math.sign(swingZ)*(Math.min(.126,Math.abs(swingZ))+.034*Math.tanh(Math.max(0,Math.abs(swingZ)-.126)/.034));
   const lateral=dx*reach;
   const x=s*.065+lateral*(s*lateral<0?.25:.84);
   leg.roll=lift*weight*(.14+.28*run)*dz*Math.cos(Math.PI*u);
   delta.copy(hip.position).applyQuaternion(b.root.quaternion).negate();
   delta.x+=x-b.root.position.x;
   delta.y+=.046-rest.root.y+lift*weight*(.06+.038*run);
   delta.z+=-.008+dz*reach;
   const limit=a+c-.001;
   drop=Math.max(drop,-delta.y-Math.sqrt(Math.max(0,limit*limit-delta.x*delta.x-delta.z*delta.z)));
  }
  b.root.position.y=rest.root.y-drop;
  for(const leg of legs){leg.delta.y+=drop;plant(leg)}

  // Counter-swing to the opposite foot. Elbows lag the shoulder and flex
  // through the return rather than swinging the whole arm as a rigid rod.
  const pump=weight*(.36+.23*run)*dz,lag=Math.cos(angle-.38);
  b.shoulder1.rotation.set(.08-.18*run-beat*pump,.04,.075+.08*run+.075*weight*Math.abs(dx));
  b.elbow1.rotation.set(-.23-.49*run-.33*lag*pump,0,.025);
  b.hand1.rotation.set(.045+.11*pump*Math.sin(angle-.28),0,-.07);
  const free=1-raise;
  b['shoulder-1'].rotation.set(lerp(-.055+.67*pump*beat,-.97-.63*pitch+.11*kick,raise),
   -.09,-.125-.06*run*free);
  b['elbow-1'].rotation.set(lerp(-.63-.21*run+.21*lag*pump,-.76-.21*pitch-.16*kick,raise),0,-.035);
  // The held object follows the palm. Never stretch a limb to reach it.
  parent.copy(b.root.quaternion).multiply(b.spine.quaternion);
  grip.copy(b['shoulder-1'].position).applyQuaternion(parent).add(axis.copy(b.spine.position).applyQuaternion(b.root.quaternion)).add(b.root.position);
  parent.multiply(b['shoulder-1'].quaternion);
  grip.add(axis.copy(b['elbow-1'].position).applyQuaternion(parent));
  parent.multiply(b['elbow-1'].quaternion);
  grip.add(axis.copy(b['hand-1'].position).applyQuaternion(parent));
  wrist.setFromEuler(angles.set(lerp(-.82+.32*pump*beat,-1.39-.85*pitch-.17*kick,raise),.055,-.075,'YXZ'));
  b['hand-1'].quaternion.copy(parent).invert().multiply(wrist);
  prop.position.copy(grip).add(axis.set(-.005,-.038,.007).applyQuaternion(wrist)).multiplyScalar(actor.height);
  prop.rotation.set(lerp(.84+.32*pump*beat,-pitch-.21*kick,raise),.055,.07*free,'YXZ');
 }
 return {reset,update};
}
