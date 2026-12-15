import * as T from 'three';

const {sin,cos,abs,max,min,hypot,exp}=Math;
const {clamp,smoothstep,damp}=T.MathUtils;
const width=1.036,length=2.387,inertia=(width*width+length*length)/3;
const vec=(x=0,z=0)=>new T.Vector2(x,z);

// World-space velocities use Vector2.y for z. Contact normals face the first body.
export function buildTraffic({scene,cars,solids,blocked,floorY,smokeMap,audio}){
 const obstacles=solids.slice();
 for(const s of [-1,1])obstacles.push({x:39.64*s,z:0,w:1,d:41},{x:0,z:39.64*s,w:41,d:1});
 const boundary=(x,z,a,c)=>({x,z,w:width,d:length,c,s:sin(a),u:cos(a)});
 function extent(b,nx,nz){return abs(b.u*nx-b.s*nz)*b.w+abs(b.s*nx+b.u*nz)*b.d}
 function contact(a,b){
  const dx=a.x-b.x,dz=a.z-b.z;
  if(abs(dx)>b.w+b.d+2.64||abs(dz)>b.w+b.d+2.64)return null;
  let overlap=Infinity,nx=0,nz=0;
  function axis(x,z){
   const dot=dx*x+dz*z,depth=extent(a,x,z)+extent(b,x,z)-abs(dot);
   if(depth<=0)return false;
   if(depth<overlap){overlap=depth;nx=dot<0?-x:x;nz=dot<0?-z:z}
   return true;
  }
  if(!axis(a.u,-a.s)||!axis(a.s,a.u)||!axis(b.u,-b.s)||!axis(b.s,b.u))return null;
  const t=-nz*dx+nx*dz,r1=extent(a,-nz,nx),r2=extent(b,-nz,nx);
  const offset=(max(-r1,-t-r2)+min(r1,-t+r2))*.5;
  const front=extent(a,nx,nz)-overlap*.5;
  return {nx,nz,overlap,x:a.x-nx*front-nz*offset,z:a.z-nz*front+nx*offset,other:b.c};
 }
 const fixed=obstacles.map(b=>({...b,s:0,u:1}));
 function find(x,z,a,c){
  const body=boundary(x,z,a,c);
  for(const b of fixed){
   if(abs(x-b.x)>b.w+2.64||abs(z-b.z)>b.d+2.64)continue;
   const hit=contact(body,b);if(hit)return hit;
  }
  for(const o of cars)if(o!==c&&!o.repair){
   const hit=contact(body,boundary(o.pos.x,o.pos.z,o.g.rotation.y,o));if(hit)return hit;
  }
  return null;
 }
 function resetCar(c){
  c.turn=c.slip=c.shift=c.throttle=0;c.rev=.12;c.braking=false;c.velocity=vec();c.gear=0;c.trail=null;c.lastFloor=undefined;c.steer=c.pitchTarget=c.skid=c.jounce=c.lift=c.rollTarget=c.spin=c.speed=c.dip=c.lean=c.sway=c.tilt=c.cooldown=c.damage=0;
  c.body.rotation.set(0,0,0);c.body.position.y=0;for(const w of c.wheels)w.rotation.set(0,0,0);
  for(const m of c.body.children)if(m.userData.original){
   m.geometry.dispose();m.geometry=m.userData.original;delete m.userData.original;
  }
 }
 cars.forEach(resetCar);
 let shake=0,soundTimer=0,skidGain,skidding=false;
 // Reuse a filtered noise bed for tyre scrub. It fades with lateral slip.
 if(audio){
  const noise=audio.createBuffer(1,audio.sampleRate,audio.sampleRate),samples=noise.getChannelData(0);
  for(let j=0;j<samples.length;j++)samples[j]=Math.random()*2-1;
  const src=audio.createBufferSource(),filter=audio.createBiquadFilter();
  src.buffer=noise;src.loop=true;filter.type='bandpass';filter.frequency.value=1460;filter.Q.value=2.6;
  skidGain=audio.createGain();skidGain.gain.value=0;
  src.connect(filter);filter.connect(skidGain);skidGain.connect(audio.destination);src.start();
 }
 const fx=new T.Group();scene.add(fx);
 // Two narrow imprints per sliding rear axle. One circular buffer for every
 // car, no allocations or individual sprite draws on the physics substeps.
 const limit=320,marks=new T.BufferGeometry();
 const stamps=new T.BufferAttribute(new Float32Array(limit*18),3).setUsage(T.DynamicDrawUsage);
 marks.setAttribute('position',stamps);marks.setDrawRange(0,0);
 const rubber=new T.Mesh(marks,new T.MeshBasicMaterial({color:0x0c1013,transparent:true,
  opacity:.43,depthWrite:false,side:T.DoubleSide}));
 rubber.material.forceSinglePass=true;rubber.frustumCulled=false;rubber.layers.set(1);
 rubber.visible=false;fx.add(rubber);let cursor=0;
 function tracks(c){
  if(c.skid<.23||c.velocity.lengthSq()<7||c.repair){c.trail=null;return}
  const a=c.g.rotation.y,u=cos(a),s=sin(a);
  const x=c.pos.x+1.39*s,z=c.pos.z+1.39*u,old=c.trail;
  const y=floorY(x,z)+.014;
  if(old&&hypot(x-old.x,z-old.z)<.095)return;
  if(old&&y===old.y&&hypot(x-old.x,z-old.z)<2.6){
   for(const t of [-1,1]){
    const base=6*(cursor++%limit),l=.88*t-.112,r=.88*t+.112;
    stamps.setXYZ(base,old.x+old.u*l,y,old.z-old.s*l);
    stamps.setXYZ(base+1,old.x+old.u*r,y,old.z-old.s*r);
    stamps.setXYZ(base+2,x+u*l,y,z-s*l);
    stamps.setXYZ(base+3,x+u*l,y,z-s*l);
    stamps.setXYZ(base+4,old.x+old.u*r,y,old.z-old.s*r);
    stamps.setXYZ(base+5,x+u*r,y,z-s*r);
   }
   rubber.visible=true;stamps.needsUpdate=true;marks.setDrawRange(0,6*min(cursor,limit));
  }
  c.trail={x,y,z,u,s};
 }
 const chips=new T.BoxGeometry(1,1,1),spark=new T.MeshBasicMaterial({color:0xffda80,toneMapped:false});
 const shard=new T.MeshStandardMaterial({color:0x595653,metalness:.67,roughness:.43});
 const particles=Array.from({length:70},(_,i)=>{
  const dust=i>=61,bright=i<41;
  const o=dust?new T.Sprite(new T.SpriteMaterial({map:smokeMap,depthWrite:false,transparent:true,color:0xc2b7a7})):new T.Mesh(chips,bright?spark:shard);
  fx.add(o);o.visible=false;
  return {o,dust,bright,v:new T.Vector3(),life:0};
 });
 function impactSound(soft){
  const rate=audio.sampleRate,buf=audio.createBuffer(2,Math.floor(.77*rate),rate);
  for(let k=0;k<2;k++){
   const a=buf.getChannelData(k);
   let low=0,mid=0;
   for(let j=0;j<a.length;j++){
    const t=j/rate,n=Math.random()*2-1;
    low+=(n-low)*.035;mid+=(n-mid)*.25;
    const thump=.66*sin(6.283*(44*t+1.7*(1-exp(-39*t))))*exp(-15*t)+low*2.6*exp(-9*t);
    const crunch=.89*mid*exp(-8*t)+.28*n*exp(-36*t)+.2*mid*exp(-25*abs(t-.19))+.055*sin(4830*t)*exp(-8*t);
    a[j]=Math.tanh(thump+(soft?.12:1)*crunch);
   }
  }
  return buf;
 }
 const impacts=audio?[impactSound(false),impactSound(true)]:null;
 function knock(speed,soft=false){
  if(!audio||soundTimer>0)return;
  soundTimer=.095;
  const source=audio.createBufferSource(),gain=audio.createGain();
  source.buffer=impacts[soft?1:0];gain.gain.value=clamp(speed/14,.14,.92);
  source.connect(gain);gain.connect(audio.destination);
  source.onended=()=>{source.disconnect();gain.disconnect()};source.start();
 }
 const dentPoint=new T.Vector3();
 function dent(c,x,z,nx,nz,speed){
  const cs=cos(c.g.rotation.y),sn=sin(c.g.rotation.y);
  const u=(x-c.pos.x)*cs-(z-c.pos.z)*sn,v=(x-c.pos.x)*sn+(z-c.pos.z)*cs;
  const side=nx*cs-nz*sn,front=nx*sn+nz*cs;
  c.dip-=front*min(.83,speed*.052);c.lean-=side*min(1,speed*.076);
  if(!c.model||speed<4||c.damage>=1)return;
  const severity=min(1-c.damage,(speed-3)*.038);
  c.damage+=severity;dentPoint.set(u,.49,v);
  for(const mesh of c.body.children){
   if(!mesh.isMesh||mesh.material.transparent)continue;
   if(mesh.geometry.boundingBox?.distanceToPoint(dentPoint)>1.44)continue;
   if(!mesh.userData.original){mesh.userData.original=mesh.geometry;mesh.geometry=mesh.geometry.clone()}
   const g=mesh.geometry,p=g.attributes.position;
   for(let j=0;j<p.count;j++){
    const a=p.getX(j),h=p.getY(j),b=p.getZ(j);
    const d=hypot((a-u)*.92,(h-.49)*1.15,(b-v)*.96);
    if(d>1.32)continue;
    const strength=(1-smoothstep(d,0,1.32))*severity;
    const crease=sin(a*17+b*11+sin(h*17))*.065;
    p.setXYZ(j,a+side*(.44+crease)*strength,h+(.104+crease)*strength,b+front*(.44+crease)*strength);
   }
   p.needsUpdate=true;
   const old=g.attributes.normal.array.slice();
   g.computeVertexNormals();g.computeBoundingSphere();g.computeBoundingBox();
   const n=g.attributes.normal;
   for(let j=0;j<n.count;j++){
    const k=smoothstep(hypot(p.getX(j)-u,p.getY(j)-.49,p.getZ(j)-v),.53,1.34);
    n.setXYZ(j,n.getX(j)*(1-k)+old[3*j]*k,n.getY(j)*(1-k)+old[3*j+1]*k,n.getZ(j)*(1-k)+old[3*j+2]*k);
   }
  }
 }
 function burst(h,speed){
  const {x,z,nx,nz,other}=h;
  knock(speed);
  const strength=min(1,speed/15),y=.39+floorY(x,z);
  for(const p of particles){
   if(p.life>0||Math.random()>strength+.19)continue;
   const {o,dust,bright,v}=p;
   o.visible=true;o.position.set(x+(Math.random()-.5)*.51,y+Math.random()*.19,z+(Math.random()-.5)*.51);
   p.life=p.span=(dust?.78:bright?.17:.42)*(1+Math.random());
   const fling=(Math.random()-.5)*13*strength,normal=(Math.random()-(other?.5:0))*4;
   v.set(nx*normal-nz*fling,1+Math.random()*4*strength,nz*normal+nx*fling);
   if(dust)v.multiplyScalar(.26);
   else if(bright){o.scale.set(.012,.013,.06+Math.random()*.18);o.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),v.clone().normalize())}
   else o.scale.set(.04,.022,.05+Math.random()*.073);
  }
 }
 function impulse(c,h,active){
  const {x,z,nx,nz,other:b,overlap}=h;
  const ra=(z-c.pos.z)*nx-(x-c.pos.x)*nz,rb=b?(z-b.pos.z)*nx-(x-b.pos.x)*nz:0;
  const speed=-(nx*(c.velocity.x-(b?.velocity.x||0))+nz*(c.velocity.y-(b?.velocity.y||0))+ra*c.spin-rb*(b?.spin||0));
  c.pos.x+=nx*(overlap+.002);c.pos.z+=nz*(overlap+.002);
  if(speed<=0)return;
  const rebound=speed<1.6?0:(b?.29:.22)*clamp(1.18-speed*.027,.48,1);
  const impulse=speed*(1+rebound)/((b?2:1)+(ra*ra+rb*rb)/inertia);
  c.velocity.x+=nx*impulse;c.velocity.y+=nz*impulse;c.spin=clamp(c.spin+impulse*ra/inertia,-2.95,2.95);
  if(b){
   b.velocity.x-=nx*impulse;b.velocity.y-=nz*impulse;b.spin=clamp(b.spin-impulse*rb/inertia,-3.2,3.2);
  }
  // Tangential impulse at the same contact patch prevents frictionless wall slides.
  const tx=-nz,tz=nx,ta=(z-c.pos.z)*tx-(x-c.pos.x)*tz,tb=b?(z-b.pos.z)*tx-(x-b.pos.x)*tz:0;
  const slip=tx*(c.velocity.x-(b?.velocity.x||0))+tz*(c.velocity.y-(b?.velocity.y||0))+ta*c.spin-tb*(b?.spin||0);
  const grip=impulse*(b?.23:.32);
  const friction=clamp(-slip/((b?2:1)+(ta*ta+tb*tb)/inertia),-grip,grip);
  c.velocity.x+=friction*tx;c.velocity.y+=friction*tz;c.spin+=ta*friction/inertia;
  if(b){b.velocity.x-=friction*tx;b.velocity.y-=friction*tz;b.spin-=tb*friction/inertia}
  if(speed>1.7&&c.cooldown<=0){
   dent(c,x,z,nx,nz,speed);if(b)dent(b,x,z,-nx,-nz,speed);
   if(c===active||b===active)shake=max(shake,min(1,speed*.063));
   c.cooldown=.24;if(b)b.cooldown=.24;
   if(speed>3.5)burst(h,speed);else knock(speed);
  }
 }
 function step(dt,active,x,y,brake){
  // Short physics substeps keep a fast bumper from crossing a narrow pillar.
  const steps=max(1,Math.ceil(dt*150)),seconds=dt/steps;
  for(let j=0;j<steps;j++)for(const c of cars){
   if(c.repair)continue;
   c.cooldown-=seconds;
   const driver=c===active,a=c.g.rotation.y,u=cos(a),s=sin(a),v=c.velocity;
   if(!driver&&v.lengthSq()<.0005&&abs(c.spin)<.01){v.set(0,0);c.turn=c.slip=c.speed=c.spin=c.sway=0;continue}
   // Resolve power, braking and lateral tyre force in vehicle space (metres/second).
   const speed=-s*v.x-u*v.y,across=u*v.x-s*v.y,pace=abs(speed);
   const top=c===cars[0]?25:c===cars[1]?23:27;
   c.shift=max(0,c.shift-seconds);
   const throttle=driver&&!brake?y:0;
   c.throttle=damp(c.throttle,abs(throttle),throttle?11:18,seconds);
   const opposing=throttle*speed<-.17,stopping=driver&&(brake||opposing);
   const target=driver?-x*(.71-.41*smoothstep(pace,3,24))*(.74+.26*abs(x)):0;
   c.steer=damp(c.steer,target,abs(target)>.02?8.9:12,seconds);
   let drive=speed,sideSpeed=across;
   if(stopping||!throttle){
    const decel=!driver?2.6:stopping?13.7:1.78+.006*pace*pace;
    // Dissipate speed along the actual path. Braking along the body
    // axis alone would push a sliding car sideways after a turn.
    const coast=max(0,1-decel*seconds/max(.001,v.length()));
    drive*=coast;sideSpeed*=coast;
   }else{
    const limit=throttle>0?top:8;
    const power=throttle*(throttle>0?11.6:6.3)*(1-.43*smoothstep(c.shift,0,.09));
    drive+=power*(1-min(1,(pace/limit)**2))*seconds;
    if(pace>limit)drive=damp(drive,Math.sign(speed)*limit,2.4,seconds);
   }
   // Two contact patches. Lateral velocity at each axle includes yaw.
   // Weight transfer changes the force each axle can supply when braking.
   const rate=smoothstep(pace,1.4,5.5),leverF=1.27,leverR=1.41;
   const longitudinal=(drive-speed)/max(.00001,seconds);
   const transfer=clamp(-longitudinal*.012,-.1,.16);
   const hand=driver&&brake?smoothstep(abs(x),.16,.77)*smoothstep(pace,3,9):0;
   const yaw=c.turn+c.spin;
   const frontSlip=sideSpeed-leverF*yaw+drive*Math.tan(c.steer);
   const rearSlip=sideSpeed+leverR*yaw;
   const strength=(c.cooldown>0?8.3:15.9)*(driver?1:.71);
   const frontCap=strength*(.49+transfer*.46);
   const rearCap=strength*(.55-transfer*.46)*(1-.56*hand);
   const stiff=10.8/max(1,pace*.061);
   const front=-frontCap*Math.tanh(frontSlip*stiff/frontCap);
   const rear=-rearCap*Math.tanh(rearSlip*stiff/rearCap);
   const limit=min(1.72,(15.5+7*hand)/max(6,pace));
   const slow=clamp(speed*Math.tan(c.steer)/2.68,-limit,limit);
   const torque=(rear*leverR-front*leverF)/inertia;
   const next=c.turn+(torque-c.turn*(.86+.032*pace))*seconds;
   c.turn=driver?clamp(damp(next,slow,(1-rate)*23,seconds),-limit,limit):0;
   const heading=a+(c.turn+c.spin)*seconds;
   const latForce=front+rear;
   const slide=sideSpeed+latForce*rate*seconds-
     sideSpeed*(1-rate)*(1-exp(-14*seconds));
   c.slip=Math.atan2(slide,max(abs(drive),2.5));
   // Scrubbing off speed in a slide prevents acceleration sideways.
   const loss=abs(slide)*min(.32,abs(c.slip)*.38);
   drive*=max(0,1-loss*seconds);
   v.set(-s*drive+u*slide,-u*drive-s*slide);
   c.spin*=exp(-(c.cooldown>0?2.26:4.3)*seconds);
   c.pitchTarget=clamp(longitudinal*.0026,-.042,.033);
   c.rollTarget=clamp(latForce*.0034,-.054,.054);
   c.skid=damp(c.skid,clamp((abs(rearSlip)-1.11)*.19+hand*.51+(brake?pace*.012:0),0,1),10,seconds);
   const oldX=c.pos.x,oldZ=c.pos.z;
   c.pos.x+=v.x*seconds;c.pos.z+=v.y*seconds;c.g.rotation.y=heading;
   for(let pass=0;pass<3;pass++){
    const hit=find(c.pos.x,c.pos.z,c.g.rotation.y,c);
    if(!hit)break;
    impulse(c,hit,active);
    if(pass===2&&find(c.pos.x,c.pos.z,c.g.rotation.y,c)){
     c.pos.x=oldX;c.pos.z=oldZ;c.g.rotation.y=a;c.turn=c.spin=0;v.set(0,0);
    }
   }
   const height=floorY(c.pos.x,c.pos.z);
   if(height!==c.lastFloor&&c.lastFloor!==undefined)c.jounce+=clamp((height-c.pos.y)*pace,-.88,.88);
   c.lastFloor=height;c.pos.y=damp(c.pos.y,height,19,seconds);if(abs(height-c.pos.y)<.001)c.pos.y=height;
   c.speed=-sin(c.g.rotation.y)*v.x-cos(c.g.rotation.y)*v.y;

   for(let k=0;k<c.wheels.length;k++){
    const w=c.wheels[k],offset=k%2?-.89:.89;
    w.rotation.order='YXZ';
    if(k<2)w.rotation.y=Math.atan2(2.68*Math.tan(c.steer),2.68+offset*Math.tan(c.steer));
    w.rotation.x-=seconds*(c.speed+offset*c.turn)/(k<2?.308:.332);
   }
   // Damped body springs on the same clock as the tyres.
   if(!driver)c.pitchTarget=c.rollTarget=0;
   c.jounce+=( -195*c.lift-15*c.jounce)*seconds;c.lift+=c.jounce*seconds;
   c.dip+=((c.pitchTarget-c.tilt)*144-14*c.dip)*seconds;c.tilt+=c.dip*seconds;
   c.lean+=((c.rollTarget-c.sway)*123-11*c.lean)*seconds;c.sway+=c.lean*seconds;
  }
  if(active){
   const speed=abs(active.speed),previous=active.gear;
   if(!active.shift){
    if(speed>[9,16,22,Infinity][active.gear])active.gear++;
    else if(speed<[0,6,13,19][active.gear])active.gear--;
    if(previous!==active.gear)active.shift=.135;
   }
   const ratio=[.094,.055,.04,.031][active.gear];
   active.rev=damp(active.rev,clamp(.13+speed*ratio+.048*active.throttle,0,1),12,dt);
  }
  if(skidGain&&(active||skidding)){skidding=!!active;skidGain.gain.setTargetAtTime((active?.skid||0)*.157,audio.currentTime,.039)}
  for(const c of cars){
   if(c!==active&&c.velocity.lengthSq()<.1){
    c.skid=0;
    // A parked car must return to a bit-stable pose for shadow caching.
    c.lift=damp(c.lift,0,13,dt);c.tilt=damp(c.tilt,0,12,dt);c.sway=damp(c.sway,0,11,dt);
    if(abs(c.lift)+abs(c.tilt)+abs(c.sway)<.00012)c.lift=c.tilt=c.sway=c.jounce=c.dip=c.lean=0;
   }
   tracks(c);
   c.body.position.y=clamp(c.lift,-.067,.076);
   c.body.rotation.x=clamp(c.tilt,-.118,.118);
   c.body.rotation.z=clamp(c.sway,-.122,.122);
  }
 }
 function mute(){if(skidGain)skidGain.gain.setTargetAtTime(0,audio.currentTime,.02)}
 function updateFX(dt,camera,now){
  soundTimer-=dt;
  if(shake>.005){
   camera.position.y+=sin(now*72)*.096*shake;camera.rotation.z+=cos(now*49)*.034*shake;
   camera.rotation.x+=sin(now*38)*.031*shake;shake*=exp(-7*dt);
  }
  for(const p of particles)if(p.life>0){
   const {o,v,dust,bright}=p;
   p.life-=dt;o.visible=p.life>0;
   if(!o.visible)continue;
   o.position.addScaledVector(v,dt);
   if(dust){
    o.scale.setScalar(.5+2.93*(1-p.life/p.span));o.material.opacity=.33*p.life/p.span;
   }else{
    v.y-=10.8*dt;
    const h=floorY(o.position.x,o.position.z)+.038;
    if(o.position.y<h){o.position.y=h;v.y=abs(v.y)*.34;v.x*=.69;v.z*=.69}
    if(!bright){o.rotation.x+=dt*11;o.rotation.z+=dt*7}
   }
  }
 }
 function strike(e,c,active){
  const speed=c.velocity.length(),a=c.g.rotation.y;
  const offset=cos(a)*(e.pos.x-c.pos.x)-sin(a)*(e.pos.z-c.pos.z);
  const side=offset<0?-1:1;
  const direction=c.velocity.clone().normalize(),power=clamp(speed/18,.18,1);
  const right=vec(cos(a),-sin(a));
  e.flight={t:0,speed,power,side,dir:Math.atan2(direction.x,direction.y),
   v:direction.multiplyScalar(speed*.72).addScaledVector(right,side*(1.9+power*2.7)),landed:false};
  e.down=4.6;
  c.velocity.multiplyScalar(.91);c.dip+=.28;
  if(c===active)shake=max(shake,power*.53);
  knock(speed,true);
 }
 function tumble(e,dt){
  const f=e.flight,{power,side,v}=f;
  f.t+=dt;
  const t=f.t,rise=.19+.12*power,fall=.43+.12*power,air=rise+fall;
  const curl=smoothstep(t,0,.21),land=smoothstep(t,rise,air),settle=smoothstep(t,air,air+.29);
  const h=.906*e.pivot.scale.x,top=h+.23+.76*power;
  const arc=top-(top-h)*max(0,1-t/rise)**2-(top-.172)*min(1,max(0,t-rise)/fall)**2;
  const bounce=max(0,sin(pi01((t-air)/.265)))*.13*power;
  const height=max(.172,arc)+bounce;
  if(t>air&&!f.landed){f.landed=true;knock(4.7,true);v.multiplyScalar(.38)}
  v.multiplyScalar(exp(-(f.landed?4.55:.78)*dt));
  const nx=e.pos.x+v.x*dt,nz=e.pos.z+v.y*dt;
  if(!blocked(nx,e.pos.z,.36,height))e.pos.x=nx;else v.x*=-.28;
  if(!blocked(e.pos.x,nz,.36,height))e.pos.z=nz;else v.y*=-.28;
  e.pos.y=floorY(e.pos.x,e.pos.z);
  const twist=side*(.62*curl+.87*land+.24*settle);
  e.pivot.rotation.set(-1.18*curl-.38*land,f.dir+Math.PI+twist,side*(.28*curl+.91*land-.39*settle),'YXZ');
  const pivot=new T.Vector3(0,h,0).applyQuaternion(e.pivot.quaternion);
  e.pivot.position.set(-pivot.x,height-pivot.y,-pivot.z);
  e.g.rotation.set(.41*curl*(1-land),0,0);e.head.rotation.x=-.22*(1-land);
  for(const {thigh,shin,s} of e.legs){
   thigh.rotation.x=(-.78+.27*s*side)*curl*(1-land)-.09*land;
   thigh.rotation.z=s*.22*curl;shin.rotation.x=(1.29+.32*s)*curl*(1-land)+.1*land;
  }
  for(const {arm,fore,s} of e.arms){
   arm.rotation.z=s*curl*(1.42+.27*s*side-.67*settle);
   arm.rotation.x=-.53*(1-land);fore.rotation.x=-.61*curl+.48*land;
  }
 }
 function pi01(v){return Math.PI*clamp(v,0,1)}
 function reset(){cursor=0;rubber.visible=false;marks.setDrawRange(0,0);if(skidGain)skidGain.gain.value=0;shake=0;for(const p of particles){p.life=0;p.o.visible=false}cars.forEach(resetCar)}
 return {step,mute,updateFX,reset,resetCar,strike,tumble,blocked:(x,z,a,c)=>!!find(x,z,a,c)};
}
