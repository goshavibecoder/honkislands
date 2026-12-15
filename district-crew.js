// Street junctions and entrances are shared. Refresh long paths at staggered
// intervals, but check the immediate next step against current traffic.
export function crewMotion({rivals,blocks,clear,occupied,floorY,rand}){
 const nodes=[];
 for(const x of [-32,0,32])for(const z of [-32,0,32])nodes.push({x,z});
 for(const b of blocks)for(const side of [-1,1]){
  nodes.push({x:b.x+side*12,z:b.z},{x:b.x,z:b.z+side*12});
 }
 const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
 const links=nodes.map(a=>nodes.map(b=>clear(a,b,.43)?dist(a,b):Infinity));
 const via=links.map(row=>row.map((_,i)=>i));
 for(let k=0;k<nodes.length;k++)for(let i=0;i<nodes.length;i++)for(let j=0;j<nodes.length;j++){
  const cost=links[i][k]+links[k][j];
  if(cost<links[i][j]){links[i][j]=cost;via[i][j]=via[i][k]}
 }
 const entry=new Float32Array(nodes.length),exit=new Float32Array(nodes.length);
 function route(a,p){
  let best=Infinity,goal=p;
  for(let i=0;i<nodes.length;i++){
   const n=nodes[i];
   entry[i]=clear(a,n,.4)?dist(a,n):Infinity;
   exit[i]=clear(p,n,.36)?dist(p,n):Infinity;
  }
  for(let i=0;i<nodes.length;i++)if(Number.isFinite(entry[i])){
   for(let j=0;j<nodes.length;j++){
    const cost=entry[i]+links[i][j]+exit[j];
    if(cost<best){best=cost;goal=nodes[entry[i]<.85?via[i][j]:i]}
   }
  }
  return goal;
 }
 const clamp=x=>Math.min(1,Math.max(0,x));
 const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
 const mix=(a,b,t)=>a+(b-a)*t;
 const damp=(a,b,rate,dt)=>mix(a,b,1-Math.exp(-rate*dt));
 function reset(e){
  Object.assign(e,{vx:0,vz:0,routeIn:0,goal:null,strafe:e.id%2?1:-1,turnIn:1+rand()*2,
   slideIn:1+e.id*.53+rand(),skid:0,sx:0,sz:0,aim:0,recoil:0,ready:false,travel:0,stuck:0});
  e.flare.visible=false;e.pivot.rotation.order='YXZ';e.head.rotation.set(0,0,0);
  for(const {thigh,shin} of e.legs){thigh.rotation.set(0,0,0);shin.rotation.set(0,0,0)}
 }
 function step(e,p,car,dt,wave,grace,clock){
  const a=e.pos,d=dist(a,p),visible=clear(a,p),go=grace<=0;
  if(visible)e.goal=null;
  else if(!e.goal||(e.routeIn-=dt)<=0||dist(a,e.goal)<.7){
   e.goal=route(a,p);e.routeIn=.31+.029*e.id;
  }
  const goal=e.goal||p,angle=Math.atan2(goal.x-a.x,goal.z-a.z);
  const x=Math.sin(angle),z=Math.cos(angle),id=e.id;
  if(go){
   e.slideIn-=dt;
   if((e.turnIn-=dt)<=0){e.turnIn=1.1+2*rand();e.strafe*=-1}
  }
  const range=5+(id%3)*2.4;
  const speed=2.45+wave*.52+.19*(id%3);
  const along=visible?Math.max(-1.65,Math.min(speed,(d-range)*.81)):speed;
  const side=visible&&d<21?e.strafe*(.54+1.39*clamp((e.turnIn-.32)*2)):0;
  let vx=along*x+side*z,vz=along*z-side*x;
  for(const other of rivals){
   if(other===e||!other.hp)continue;
   const dx=a.x-other.pos.x,dz=a.z-other.pos.z,r=Math.hypot(dx,dz);
   if(r>=1.95)continue;
   if(r<.001){vx+=id>other.id?2:-2;continue}
   const push=(1.95-r)*1.52/r;
   vx+=dx*push;vz+=dz*push;
  }
  if(e.stuck>.21){vx+=z*speed*e.strafe;vz-=x*speed*e.strafe}
  if(go&&visible&&d>4&&d<19&&e.slideIn<=0&&!e.skid&&e.flash<=0){
   const dx=z*e.strafe+.25*x,dz=-x*e.strafe+.25*z;
   let open=true;
   for(let j=1;j<=7;j++)if(occupied(a.x+dx*j*.5,a.z+dz*j*.5,.54,car)){open=false;break}
   if(open){e.skid=.87;e.sx=dx;e.sz=dz;e.slideIn=5+rand()*4}
   else{e.strafe*=-1;e.slideIn=1.2}
  }
  e.skid=Math.max(0,e.skid-dt);
  const u=1-e.skid/.87,low=ease(u/.21)*(1-ease((u-.59)/.41));
  if(e.skid){const k=7.1*ease(u/.12)*(1-ease((u-.22)/.56));vx=e.sx*k;vz=e.sz*k}
  const factor=go?(e.flash>0?.38:1)*Math.min(1,(e.skid?7.4:speed)/Math.max(.01,Math.hypot(vx,vz))):0;
  const response=e.skid?22:6.3;
  e.vx=damp(e.vx,vx*factor,response,dt);e.vz=damp(e.vz,vz*factor,response,dt);
  const ox=a.x,oz=a.z,nx=ox+dt*e.vx,nz=oz+dt*e.vz;
  if(!occupied(nx,oz,.42,car))a.x=nx;
  if(!occupied(a.x,nz,.42,car))a.z=nz;
  const moved=Math.hypot(a.x-ox,a.z-oz);
  e.stuck=go&&moved<dt*.35&&Math.hypot(vx,vz)>1?e.stuck+dt:0;
  if(e.stuck>.55){e.strafe*=-1;e.stuck=0;e.routeIn=0}
  a.y=floorY(a.x,a.z);
  e.travel=damp(e.travel,clamp(moved/Math.max(.0001,dt*2.6)),14,dt);
  const walk=e.travel,run=clamp((Math.hypot(e.vx,e.vz)-2)/2);
  e.cycle+=moved*(3.7-run*.94);
  const phase=e.cycle,beat=Math.sin(phase),sway=Math.cos(phase);
  const want=visible&&d<23&&low<.18;
  e.aim=damp(e.aim,want?1:0,10,dt);
  e.recoil=Math.max(0,e.recoil-dt);e.flash-=dt;
  const kick=e.recoil/.19,flinch=ease(e.flash/.18);
  e.flare.visible=e.recoil>.134;
  const turn=angle-e.pivot.rotation.y;
  e.pivot.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-12*dt));
  const lateral=(e.vx*z-e.vz*x)/speed,drive=(e.vx*x+e.vz*z)/speed;
  const swivel=Math.atan2(lateral,Math.max(.24,Math.abs(drive)));
  const yaw=mix(swivel*.68,Math.sign(e.sx*z-(e.sz||0)*x||1)*1.27,low);
  e.pivot.position.y=-.63*low*e.pivot.scale.y;
  for(const {thigh,shin,s} of e.legs){
   const lead=s*e.strafe>0,knee=walk*Math.max(0,-s*sway);
   thigh.rotation.set(mix(-.095+walk*(.43+.24*run)*s*beat-.25*knee,lead?-1.38:-1.99,low),yaw,s*(.055+low*.16),'YXZ');
   shin.rotation.x=mix(.14+knee*(.64+.45*run),lead?.14:1.82,low);
  }
  e.g.position.y=1.36+walk*(.018-.044*sway*sway)+.008*Math.sin(3*clock+id);
  e.g.rotation.set(.13*walk+.08*run-.45*low-.18*flinch,.11*beat*walk-.22*e.aim+.29*yaw,-.11*lateral+.19*flinch+.15*low*e.strafe,'YXZ');
  e.head.rotation.set(-e.g.rotation.x*.64,-e.g.rotation.y*.83,0);
  e.mark.position.y=2.05*e.pivot.scale.y-.63*low;
  const aim=e.aim;
  for(const {arm,fore,s} of e.arms){
   const left=s<0;
   arm.rotation.set(mix(-.12-.57*s*beat*walk,left?-1.09:-.84,aim)-kick*.16+.33*flinch,-s*.26*aim,s*(.16+.28*low),'ZXY');
   fore.rotation.set(mix(-.42-.52*run,left?-.57:-.93,aim)-.19*kick,0,-s*aim*(left?.12:.51));
  }
  e.ready=go&&want&&aim>.8&&flinch<.1&&Math.cos(turn)>.93;
 }
 return {step,reset};
}
