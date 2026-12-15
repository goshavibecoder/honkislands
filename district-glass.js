import * as T from 'three';

// Clip each cell against the other seeds' bisectors. Extra seeds near the
// contact produce fine chips there and larger, irregular facets farther away.
function fracture(w,h,x,y){
 const points=[[x,y]],rand=Math.random;
 for(let i=0;i<96;i++){
  const a=i*2.4+rand()*.45,r=.018+Math.pow((i+1)/96,1.65)*Math.hypot(w,h)*.69;
  const u=x+Math.cos(a)*r,v=y+Math.sin(a)*r;
  if(u>0&&u<w&&v>0&&v<h)points.push([u,v]);
 }
 for(let i=0;i<34;i++)points.push([rand()*w,rand()*h]);
 return points.map(p=>{
  let poly=[[0,0],[w,0],[w,h],[0,h]];
  // A bisector outside the cell cannot clip it. Tighten the enclosing
  // radius as the cell shrinks, avoiding thousands of short-lived arrays.
  let radiusSq=w*w+h*h;
  for(const q of points){
   if(q===p||!poly.length)continue;
   const dx=q[0]-p[0],dy=q[1]-p[1],k=(dx*(p[0]+q[0])+dy*(p[1]+q[1]))*.5;
   if(dx*dx+dy*dy>4*radiusSq)continue;
   let outside=false;
   for(let j=0;j<poly.length;j++)if(dx*poly[j][0]+dy*poly[j][1]>k){outside=true;break}
   if(!outside)continue;
   const next=[];
   let a=poly.at(-1),da=dx*a[0]+dy*a[1]-k;
   for(const b of poly){
    const db=dx*b[0]+dy*b[1]-k;
    if((da<0)!==(db<0)){
     const f=da/(da-db);
     next.push([a[0]+f*(b[0]-a[0]),a[1]+f*(b[1]-a[1])]);
    }
    if(db<=0)next.push(b);
    a=b;da=db;
   }
   poly=next;radiusSq=0;
   for(const v of poly)radiusSq=Math.max(radiusSq,(v[0]-p[0])**2+(v[1]-p[1])**2);
  }
  return poly;
 }).filter(p=>p.length>=3);
}
function chime(audio){
 const rate=audio.sampleRate,b=audio.createBuffer(1,Math.floor(rate*1.65),rate),v=b.getChannelData(0);
 for(let j=0;j<61;j++){
  const start=Math.floor(rate*(j<19?.035*Math.random():.32+Math.random()*.74));
  const tone=(1150+Math.random()*6800)*2*Math.PI/rate,vol=(j<19?.087:.05)*Math.random();
  const damping=Math.exp(-(18+Math.random()*38)/rate);
  let a=vol;
  for(let i=0;i<rate*.22;i++){
   v[start+i]+=a*(Math.sin(i*tone)+Math.sin(i*tone*1.357)*.36+(Math.random()-.5)*1.15);
   a*=damping;
  }
 }
 for(let i=0;i<rate*.14;i++)v[i]+=(Math.random()-.5)*.56*Math.exp(-45*i/rate);
 return b;
}
export function windowEffects(scene,audio,floorY){
 const broken=new Map(),events=[],rand=Math.random;
 const pos=new T.BufferAttribute(new Float32Array(27000*3),3).setUsage(T.DynamicDrawUsage);
 const rgba=new T.BufferAttribute(new Float32Array(27000*4),4).setUsage(T.DynamicDrawUsage);
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',pos);geo.setAttribute('color',rgba);geo.setDrawRange(0,0);
 const mat=new T.MeshBasicMaterial({transparent:true,vertexColors:true,depthWrite:false,side:T.DoubleSide,toneMapped:false});
 mat.forceSinglePass=true;
 const mesh=new T.Mesh(geo,mat);
 mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=4;mesh.raycast=()=>{};
 scene.add(mesh);
 const q=new T.Quaternion(),euler=new T.Euler(),normal=new T.Vector3(),eye=new T.Vector3();
 let sound=audio?chime(audio):null,dirty=false;
 function smash(hit,dir){
  const g=hit?.object.geometry,idx=Math.floor(hit?.faceIndex/2),p=g?.userData.panes?.[idx];
  if(!p||broken.has(p))return false;
  const {cs,sn,w,h,x,y,z}=p;
  const u=T.MathUtils.clamp((hit.point.x-x)*cs-(hit.point.z-z)*sn+w/2,.001,w-.001);
  const v=T.MathUtils.clamp(hit.point.y-y+h/2,.001,h-.001);
  const sign=dir.x*sn+dir.z*cs<0?-1:1;
  broken.set(p,{g,idx,saved:g.index.array.slice(idx*6,idx*6+6)});
  g.index.array.fill(idx*4,idx*6,idx*6+6);g.index.addUpdateRange(idx*6,6);g.index.needsUpdate=true;
  const pieces=[];
  for(const poly of fracture(w,h,u,v)){
   let a=0,b=0,rim=0;
   for(const [i,j] of poly){a+=i;b+=j;if(i<.0001||j<.0001||i>w-.0001||j>h-.0001)rim++}
   a/=poly.length;b/=poly.length;
   const d=Math.hypot(a-u,b-v),power=1/(.32+d),side=rand()>.14?sign:-sign;
   const speed=side*(.41+power*(.48+rand()*1.37)),lateral=(a-u)*power*2.17+rand()-.5;
   const vertices=poly.map(([i,j])=>new T.Vector3((i-a)*.993,(j-b)*.993,0));
   const radius=Math.max(...vertices.map(t=>t.length()));
   pieces.push({vertices,points:vertices.map(()=>new T.Vector3()),center:new T.Vector3(x+cs*(a-w/2),y+b-h/2,z-sn*(a-w/2)),
    velocity:new T.Vector3(sn*speed+cs*lateral,(b-v)*power*1.6+rand()*1.3,cs*speed-sn*lateral),
    spin:new T.Vector3(rand()-.5,rand()-.5,rand()-.5).multiplyScalar(13+power*8),
    angle:Math.atan2(sn,cs),radius,delay:.041+d*.084+rand()*.054,
    stuck:rim>=2&&d>.18&&rand()<.26,bounces:0,turn:0,tint:.62+rand()*.38});
  }
  if(events.length>=7)events.shift();
  events.push({pieces,age:0});dirty=true;
  if(audio){

   const src=audio.createBufferSource();src.buffer=sound;src.playbackRate.value=.89+rand()*.25;
   src.connect(audio.destination);src.onended=()=>src.disconnect();src.start();
  }
  return true;
 }
 function update(dt,camera){
  if(!events.length&&!dirty)return;
  let count=0;
  function vertex(p,r,g,b,a){pos.setXYZ(count,p.x,p.y,p.z);rgba.setXYZW(count++,r,g,b,a)}
  for(let j=events.length-1;j>=0;j--){
   const event=events[j];event.age+=dt;
   if(event.age>10){events.splice(j,1);continue}
   for(const f of event.pieces){
    const t=event.age-f.delay,s=f.center,v=f.velocity,spin=f.spin;
    const moving=!f.stuck&&t>0;
    if(moving&&f.bounces<3){
     const step=Math.min(dt,t);
     s.addScaledVector(v,step);s.y-=4.905*step*step;v.y-=9.81*step;
     f.turn+=step;
     const floor=floorY(s.x,s.z)+.014;
     if(s.y<floor+f.radius*.2&&v.y<0){
      f.bounces++;s.y=floor+(f.bounces<3?f.radius*.2:0);
      v.y*=-.27;v.x*=.52;v.z*=.52;
      if(v.y<.43){f.bounces=3;s.y=floor}
     }
    }
    const k=f.turn;
    euler.set(f.bounces===3?Math.PI*.5:k*spin.x,f.angle+k*spin.y,k*spin.z,'YXZ');
    q.setFromEuler(euler);
    normal.set(0,0,1).applyQuaternion(q);eye.copy(camera.position).sub(s).normalize();
    const fresnel=(1-Math.abs(normal.dot(eye)))**3;
    const shine=Math.pow(Math.max(0,eye.reflect(normal).y),12);
    const alpha=Math.min(1,(10-event.age)*.65),brightness=f.tint*(.38+shine*2.3+fresnel*.73);
    const faceAlpha=alpha*(.16+.46*fresnel+.32*shine),lineAlpha=alpha*(moving?.57:.91);
    const pts=f.points;
    if(count+pts.length*9>=pos.count)break;
    for(let i=0;i<pts.length;i++)pts[i].copy(f.vertices[i]).applyQuaternion(q).add(s);
    for(let i=0;i<pts.length;i++){
     const a=pts[i],b=pts[(i+1)%pts.length];
     const red=.55*brightness,green=.87*brightness;
     vertex(a,red,green,brightness,faceAlpha);vertex(b,red,green,brightness,faceAlpha);
     vertex(s,red,green,brightness,faceAlpha);
     const f0=Math.min(.23,.0045/f.radius);
     const c=normal.copy(a).lerp(s,f0),d=eye.copy(b).lerp(s,f0);
     const r=.63+shine,g=.91+shine;
     vertex(a,r,g,1,lineAlpha);vertex(b,r,g,1,lineAlpha);vertex(c,r,g,1,lineAlpha);
     vertex(b,r,g,1,lineAlpha);vertex(c,r,g,1,lineAlpha);vertex(d,r,g,1,lineAlpha);
    }
   }
  }
  mesh.visible=count>0;geo.setDrawRange(0,count);
  for(const attr of [pos,rgba]){
   attr.clearUpdateRanges();if(count)attr.addUpdateRange(0,count*attr.itemSize);attr.needsUpdate=true;
  }
  dirty=false;
 }
 function reset(){
  for(const {g,idx,saved} of broken.values()){g.index.array.set(saved,idx*6);g.index.addUpdateRange(idx*6,6);g.index.needsUpdate=true}
  broken.clear();events.length=0;mesh.visible=false;
 }
 function warmBuffers(warm){
  // Three can upload the full dynamic buffers with one degenerate triangle.
  mesh.visible=warm;geo.setDrawRange(0,warm?3:0);
 }
 return {smash,update,reset,broken,events,warmBuffers};
}
