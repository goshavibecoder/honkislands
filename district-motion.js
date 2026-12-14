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
   const hit=contact(body,b);if(hit)return hit;
  }
  for(const o of cars)if(o!==c&&!o.repair){
   const hit=contact(body,boundary(o.pos.x,o.pos.z,o.g.rotation.y,o));if(hit)return hit;
  }
  return null;
 }
 function resetCar(c){
  c.velocity=vec();c.spin=c.speed=c.dip=c.lean=c.sway=c.tilt=c.cooldown=c.damage=0;
  c.body.rotation.set(0,0,0);
  for(const m of c.body.children)if(m.userData.original){
   m.geometry.dispose();m.geometry=m.userData.original;delete m.userData.original;
  }
 }
 cars.forEach(resetCar);
 let shake=0,soundTimer=0;
 const fx=new T.Group();scene.add(fx);
 const chips=new T.BoxGeometry(1,1,1),spark=new T.MeshBasicMaterial({color:0xffda80,toneMapped:false});
 const shard=new T.MeshStandardMaterial({color:0x595653,metalness:.67,roughness:.43});
 const particles=Array.from({length:70},(_,i)=>{
  const dust=i>=61,bright=i<41;
  const o=dust?new T.Sprite(new T.SpriteMaterial({map:smokeMap,depthWrite:false,transparent:true,color:0xc2b7a7})):new T.Mesh(chips,bright?spark:shard);
  fx.add(o);o.visible=false;
  return {o,dust,bright,v:new T.Vector3(),life:0};
 });
 function knock(speed,soft=false){
  if(!audio||soundTimer>0)return;
  soundTimer=.095;
  const rate=audio.sampleRate,buf=audio.createBuffer(2,Math.floor(.77*rate),rate),power=clamp(speed/14,.14,.92);
  for(let k=0;k<2;k++){
   const a=buf.getChannelData(k);
   let low=0,mid=0;
   for(let j=0;j<a.length;j++){
    const t=j/rate,n=Math.random()*2-1;
    low+=(n-low)*.035;mid+=(n-mid)*.25;
    const thump=.66*sin(6.283*(44*t+1.7*(1-exp(-39*t))))*exp(-15*t)+low*2.6*exp(-9*t);
    const crunch=.89*mid*exp(-8*t)+.28*n*exp(-36*t)+.2*mid*exp(-25*abs(t-.19))+.055*sin(4830*t)*exp(-8*t);
    a[j]=power*Math.tanh(thump+(soft?.12:1)*crunch);
   }
  }
  const source=audio.createBufferSource();source.buffer=buf;source.connect(audio.destination);
  source.onended=()=>source.disconnect();source.start();
 }
 function dent(c,x,z,nx,nz,speed){
  const cs=cos(c.g.rotation.y),sn=sin(c.g.rotation.y);
  const u=(x-c.pos.x)*cs-(z-c.pos.z)*sn,v=(x-c.pos.x)*sn+(z-c.pos.z)*cs;
  const side=nx*cs-nz*sn,front=nx*sn+nz*cs;
  c.dip+=front*min(.83,speed*.052);c.lean-=side*min(1,speed*.076);
  if(!c.model||speed<4||c.damage>=1)return;
  const severity=min(1-c.damage,(speed-3)*.038);
  c.damage+=severity;
  for(const mesh of c.body.children){
   if(!mesh.isMesh||mesh.material.transparent)continue;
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
   g.computeVertexNormals();g.computeBoundingSphere();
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
  const impulse=speed*(1+(speed<2?0:b?.26:.17))/((b?2:1)+(ra*ra+rb*rb)/inertia);
  c.velocity.x+=nx*impulse;c.velocity.y+=nz*impulse;c.spin=clamp(c.spin+impulse*ra/inertia,-2.95,2.95);
  if(b){
   b.velocity.x-=nx*impulse;b.velocity.y-=nz*impulse;b.spin=clamp(b.spin-impulse*rb/inertia,-3.2,3.2);
  }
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
   if(!driver&&v.lengthSq()<.0005&&abs(c.spin)<.01){v.set(0,0);c.speed=c.spin=c.sway=0;continue}
   const speed=-s*v.x-u*v.y,steer=driver?-x*clamp(speed/2,-1,1):0;
   const top=c===cars[0]?19:c===cars[1]?16:23;
   const drive=driver?damp(speed,brake?0:y*(y<0?8:top),brake?9:y?1.85:2.3,seconds):speed*exp(-1.64*seconds);
   const slide=(u*v.x-s*v.y)*exp(-(driver&&c.cooldown<0?10:2.45)*seconds);
   // Steering changes the travel direction. A collision spins the chassis
   // independently, with tyre grip progressively redirecting momentum.
   const travel=a+steer*1.87*seconds,heading=travel+c.spin*seconds;
   v.set(-sin(travel)*drive+cos(travel)*slide,-cos(travel)*drive-sin(travel)*slide);
   c.spin*=exp(-2.9*seconds);
   const oldX=c.pos.x,oldZ=c.pos.z;
   c.pos.x+=v.x*seconds;c.pos.z+=v.y*seconds;c.g.rotation.y=heading;
   for(let pass=0;pass<3;pass++){
    const hit=find(c.pos.x,c.pos.z,c.g.rotation.y,c);
    if(!hit)break;
    impulse(c,hit,active);
    if(pass===2&&find(c.pos.x,c.pos.z,c.g.rotation.y,c)){
     c.pos.x=oldX;c.pos.z=oldZ;c.g.rotation.y=a;c.spin=0;v.set(0,0);
    }
   }
   c.pos.y=floorY(c.pos.x,c.pos.z);
   c.speed=-sin(c.g.rotation.y)*v.x-cos(c.g.rotation.y)*v.y;
   c.sway=damp(c.sway,steer*.023,8,seconds);
   c.wheels.forEach((w,k)=>w.rotation.x-=seconds*c.speed/(k<2?.308:.332));
  }
  for(const c of cars){
   c.tilt+=c.dip*dt;c.dip=(c.dip-c.tilt*131*dt)*exp(-7.5*dt);
   c.body.rotation.x=c.tilt;
   const roll=c.body.rotation.z-c.sway;
   c.lean=(c.lean-roll*118*dt)*exp(-7*dt);
   c.body.rotation.z=c.sway+roll+c.lean*dt;
  }
 }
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
 function reset(){shake=0;for(const p of particles){p.life=0;p.o.visible=false}cars.forEach(resetCar)}
 return {step,updateFX,reset,resetCar,strike,tumble,blocked:(x,z,a,c)=>!!find(x,z,a,c)};
}
