import * as T from 'three';

// Long, separate thresholds keep a single slow frame or a menu transition
// from reallocating the drawing buffer. The HUD remains at native resolution.
export function frameBudget(mobile){
 const phone=[[2.5,2800000,850000],[2.05,1900000,560000],[1.65,1360000,360000],[1.35,960000,240000],[1.12,720000,168000]];
 const desktop=[[3,7400000,1080000],[2,4800000,820000],[1.6,3200000,580000],[1.3,2350000,400000],[1,1700000,300000]];
 const tiers=mobile?phone:desktop;
 let level=mobile?1:0,frames=0,elapsed=0,fast=0,slow=0,delay=.7;
 function reset(){frames=elapsed=fast=slow=0;delay=.7}
 function sample(dt){
  if(dt<=0||dt>.085)return;
  if(delay>0){delay-=dt;return}
  frames++;elapsed+=dt;
  if(elapsed<.63)return;
  const ms=1000*elapsed/frames;
  elapsed=frames=0;
  // On a display capped at 30 Hz there is no benefit in chasing 60
  // indefinitely. Keep the middle tier while frames stay near that cap.
  slow=ms>(level>=2?35.8:23)?slow+1:0;
  fast=ms<18.8?fast+1:0;
  if(level<tiers.length-1&&(slow>=2||ms>37)){
   level+=ms>48&&level<tiers.length-2?2:1;
   reset();
  }else if(level>0&&fast>=10){level--;reset();delay=1.35}
 }
 return {sample,reset,get tier(){return tiers[level]},get level(){return level}};
}

export function eveningSky(){
 return new T.ShaderMaterial({
 side:T.BackSide,depthWrite:false,vertexShader:`varying vec3 d;
 void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec3 d;
 float hash(vec2 a){vec3 p=fract(a.xyx*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
 float n(vec2 a){
  vec2 i=floor(a),t=fract(a);t=t*t*(3.-2.*t);
  return mix(mix(hash(i),hash(i+vec2(1,0)),t.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),t.x),t.y);
 }
 float layers(vec2 p){
  float f=0.,a=.53;
  for(int i=0;i<6;i++){f+=a*n(p);p=mat2(1.81,-.97,.97,1.81)*p;a*=.49;}
  return f;
 }
 void main(){
  vec3 u=normalize(d),sun=normalize(vec3(-.057,.36,-1.));
  float y=max(0.,u.y),r=length(u-sun),a=exp(-r*2.5);
  vec3 horizon=mix(vec3(.44,.38,.51),vec3(1.,.43,.21),a);
  vec3 c=mix(horizon,vec3(.072,.142,.32),smoothstep(.03,.52,y));
  c=mix(c,vec3(.012,.033,.112),smoothstep(.38,.98,y));
  vec2 p=u.xz/(y+.073)*vec2(2.2,4.1);
  float f=layers(p+.56*n(p*.59));
  float cloud=smoothstep(.416,.624,f)*smoothstep(.03,.17,y);
  vec3 edge=mix(vec3(.41,.414,.61),vec3(1.15,.49,.21),a);
  vec3 deep=mix(vec3(.062,.083,.163),vec3(.225,.13,.17),a);
  c=mix(c,mix(edge,deep,smoothstep(.44,.735,f)),cloud);
  float halo=exp(-r*5.2)*.82+exp(-r*17.)*.89;
  c+=vec3(1.,.48,.174)*halo*(1.-.73*cloud);
  c+=vec3(1.8,1.32,.77)*(1.-smoothstep(.022,.024,r))*(1.-.88*cloud);
  gl_FragColor=vec4(clamp(c,vec3(0.),vec3(1.)),1.);
  #include <colorspace_fragment>
 }`});
}

// All the halos share one depth-tested draw. Geometry hides fixtures on the
// other side of a wall, without an extra full-screen blur or per-lamp lights.
export function streetLights(scene,blocks,cars,paint){
 const capacity=220,geometry=new T.BufferGeometry();
 const centers=new Float32Array(capacity*12),dims=new Float32Array(capacity*8),rgb=new Float32Array(capacity*12);
 const ix=[],uv=[];let count=0;
 function write(id,x,y,z,w,h,r,g,b){
  for(let j=0;j<4;j++){
   const k=4*id+j;
   centers[k*3]=x;centers[k*3+1]=y;centers[k*3+2]=z;
   dims[k*2]=w;dims[k*2+1]=h;
   rgb[k*3]=r;rgb[k*3+1]=g;rgb[k*3+2]=b;
  }
 }
 function add(...a){
  const k=4*count;ix.push(k,k+1,k+2,k,k+2,k+3);uv.push(-1,-1,1,-1,1,1,-1,1);
  write(count++,...a);
 }
 for(const c of cars)for(let j=0;j<6;j++)add(0,0,0,0,0,0,0,0);
 for(const x of [-27,27])for(const z of [-27,-5,5,27])for(const s of [-1,1]){
  add(x+.87*s,5.32,z,2.55,2.55,.58,.315,.12);
  add(x+.87*s,5.32,z,2.9,.18,.27,.142,.065);
 }
 for(const b of blocks)for(let side=0;side<4;side++){
  const a=side*Math.PI*.5,s=Math.sin(a),c=Math.cos(a);
  for(const u of [-9.61,-1.94,1.94,9.61])
   add(b.x+c*u+s*10.35,2.41,b.z-s*u+c*10.35,1.38,1.77,.55,.22,.075);
 }
 for(let i=0;i<4;i++)for(let j=-4;j<4;j++){
  const a=i*Math.PI*.5,s=Math.sin(a),c=Math.cos(a);
  add(c*j*9.75+s*38.78,3.06,-s*j*9.75+c*38.78,2.35,2.37,.56,.31,.145);
 }
 geometry.setIndex(ix);geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 for(const [name,data,size] of [['position',centers,3],['sizeXY',dims,2],['tint',rgb,3]])
  geometry.setAttribute(name,new T.BufferAttribute(data,size).setUsage(T.DynamicDrawUsage));
 const material=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
 vertexShader:`attribute vec2 sizeXY;attribute vec3 tint;varying vec2 st;varying vec3 glow;
 void main(){
  vec4 p=modelViewMatrix*vec4(position,1.);
  glow=tint*smoothstep(.24,2.1,-p.z)*(1.-smoothstep(36.,83.,-p.z));
  p.xy+=uv*sizeXY*.5;p.z+=.065;st=uv;gl_Position=projectionMatrix*p;
 }`,
 fragmentShader:`varying vec2 st;varying vec3 glow;
 void main(){float r=dot(st,st);float light=.58*exp(-5.2*r)+.42*exp(-46.*r);
 gl_FragColor=vec4(glow*light,1.);}`});
 const halos=new T.Mesh(geometry,material);halos.frustumCulled=false;halos.renderOrder=3;scene.add(halos);
 for(let k=0;k<4;k++)for(const side of [-1,1]){
  const a=k*Math.PI*.5,s=Math.sin(a),c=Math.cos(a);
  const x=side*2.32,green=k%2===0;
  add(x*c+s*6.62,green?4.60:5.36,-x*s+c*6.62,1.16,1.16,green?.058:.95,green?.69:.104,green?.51:.032);
 }
 const blades=['HOTEL','SOLE','FORMA','CLUB'],colors=['#69fff3','#ffad57','#a6d5ff','#ff5082'];
 const signs=new T.Group();scene.add(signs);
 for(const b of blocks){
  const i=b.i,label=blades[i],color=colors[i];
  const map=paint(192,1024,(c,w,h)=>{
   c.fillStyle='#101827';c.fillRect(0,0,w,h);
   c.strokeStyle=color;c.shadowColor=color;c.shadowBlur=22;c.lineWidth=4;
   c.beginPath();c.roundRect(12,12,w-24,h-24,62);c.stroke();
   c.textAlign='center';c.textBaseline='middle';c.font='700 129px sans-serif';c.fillStyle=color;
   for(let j=0;j<label.length;j++)c.fillText(label[j],w/2,h/2+(j-(label.length-1)*.5)*168);
   c.shadowBlur=0;c.fillStyle='#fff6dd';
   for(const y of [62,h-62])for(const x of [72,96,120]){c.beginPath();c.arc(x,y,5,0,Math.PI*2);c.fill()}
  });
  const m=new T.MeshBasicMaterial({map,toneMapped:false});
  const frame=new T.MeshStandardMaterial({color:0x172031,roughness:.36,metalness:.55});
  const side=-Math.sign(b.x),x=b.x+side*10.69,z=b.z+Math.sign(b.z)*3.46;
  const sign=new T.Mesh(new T.BoxGeometry(1.03,5.47,.21),frame);sign.position.set(x,7.88,z);signs.add(sign);
  for(const dir of [-1,1]){
   const face=new T.Mesh(new T.PlaneGeometry(.99,5.41),m);
   face.position.set(x,7.88,z+dir*.108);face.rotation.y=dir<0?Math.PI:0;signs.add(face);
   const bracket=new T.Mesh(new T.BoxGeometry(.79,.095,.13),frame);
   bracket.position.set(x-side*.61,7.88+dir*2.19,z);signs.add(bracket);
   const tint=new T.Color(color);
   add(x,7.88,z+dir*.18,2.12,7.69,tint.r*.15,tint.g*.15,tint.b*.15);
  }
 }
 const toEye=new T.Vector3();
 return function update(camera){
  let k=0;
  for(const car of cars){
   const a=car.g.rotation.y,s=Math.sin(a),c=Math.cos(a),p=car.pos;
   toEye.copy(camera.position).sub(p).normalize();
   const facing=toEye.x*s+toEye.z*c;
   const rear=car.repair?0:T.MathUtils.smoothstep(facing,.06,.79)*(car.braking?1:.48);
   const front=car.repair?0:T.MathUtils.smoothstep(-facing,.09,.84);
   for(const side of [-1,1]){
    const x=p.x+c*side*.65+s*2.19,z=p.z-s*side*.65+c*2.19,y=p.y+.73+car.body.position.y;
    write(k++,x,y,z,1.44,.78,rear,.052*rear,.012*rear);
    write(k++,x,y,z,1.9,.125,.69*rear,.093*rear,.039*rear);
    write(k++,p.x+c*side*.64-s*2.08,p.y+.50,p.z-s*side*.64-c*2.08,1.51,1.06,front*.53,front*.68,front*.94);
   }
  }
  for(const name of ['position','sizeXY','tint']){
   const attr=geometry.attributes[name];attr.clearUpdateRanges();attr.addUpdateRange(0,k*4*attr.itemSize);attr.needsUpdate=true;
  }
 };
}

// Setback towers behind the perimeter. Shared boxes keep the entire distant
// street in one draw, with windows and lit floors evaluated at world scale.
export function skyline(scene){
 const lots=[];
 function add(x,y,z,w,h,d){lots.push(new T.Matrix4().makeScale(w,h,d).setPosition(x,y+h*.5,z))}
 for(let k=0;k<4;k++){
  const sn=Math.sin(k*Math.PI/2),cs=Math.cos(k*Math.PI/2);
  for(let j=-3;j<=3;j++){
   const x=j*24+(k%2?5:-10),z=93+(j%2===0?18:0);
   const h=[44,56,42,39,61,47,32][(j+3+2*k)%7];
   const X=x*cs+z*sn,Z=z*cs-x*sn;
   add(X,0,Z,17,h,17);add(X,h,Z,12,4,12);
   if(h>48){add(X,h+4,Z,7,4,7);add(X,h+8,Z,.34,5,.34)}
  }
 }
 const mat=new T.ShaderMaterial({vertexShader:`
 varying vec3 p;varying vec2 coord;varying float side;
 void main(){
  vec4 world=instanceMatrix*vec4(position,1.);
  p=world.xyz;side=abs(normal.x);coord=vec2(mix(p.x,p.z,side),p.y);
  gl_Position=projectionMatrix*viewMatrix*world;
 }`,fragmentShader:`
 varying vec3 p;varying vec2 coord;varying float side;
 float hash(vec2 v){vec3 a=fract(vec3(v.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
 void main(){
  vec2 grid=coord/vec2(1.85,3.02);
  vec2 cell=floor(grid),edge=abs(fract(grid)-.5);
  float w=1.-smoothstep(.24,.39,max(edge.x*.89,edge.y));
  float lit=step(.77,hash(cell+side*5.))*.43+.21*step(.86,hash(floor(cell/vec2(5.,1.))));
  vec3 base=mix(vec3(.036,.052,.092),vec3(.093,.099,.146),side);
  base+=w*(vec3(.029,.025,.027)+mix(vec3(.55,.68,1.),vec3(1.,.57,.25),hash(cell+3.1))*lit);
  base*=1.-.31*step(.441,edge.y);
  base+=vec3(.14,.145,.17)*step(.46,edge.x)*(.3+.7*side);
  float haze=clamp(.63-p.y*.004+(length(cameraPosition-p)-106.)*.0018,.28,.84);
  gl_FragColor=vec4(mix(base,vec3(.304,.261,.354),haze),1.);
  #include <colorspace_fragment>
 }`});
 const towers=new T.InstancedMesh(new T.BoxGeometry(),mat,lots.length);
 lots.forEach((m,i)=>towers.setMatrixAt(i,m));
 towers.renderOrder=7;scene.add(towers);
}

// A camera-facing mist ribbon emerges from each rear tyre on wet tarmac.
// Only active droplets are submitted; all particles share a single buffer.
export function spray(scene,texture){
 const total=64,buf=new Float32Array(total*3),life=new Float32Array(total),vel=new Float32Array(total*3);
 const geometry=new T.BufferGeometry();
 const points=new T.BufferAttribute(buf,3).setUsage(T.DynamicDrawUsage),ages=new T.BufferAttribute(life,1).setUsage(T.DynamicDrawUsage);
 geometry.setAttribute('position',points);geometry.setAttribute('life',ages);
 const uniforms={mist:{value:texture},size:{value:640}};
 const material=new T.ShaderMaterial({uniforms,depthWrite:false,transparent:true,
 vertexShader:`attribute float life;uniform float size;varying float opacity;
 void main(){
  vec4 eye=modelViewMatrix*vec4(position,1.);
  opacity=life*.29;
  gl_PointSize=clamp((.31+.61*(1.-life))*size/max(1.,-eye.z),1.,155.);
  gl_Position=projectionMatrix*eye;
  if(life<=0.)gl_Position=vec4(3.,3.,3.,1.);
 }`,fragmentShader:`uniform sampler2D mist;varying float opacity;
 void main(){gl_FragColor=vec4(.74,.80,.91,opacity*texture2D(mist,gl_PointCoord).a);}`});
 const wake=new T.Points(geometry,material);wake.frustumCulled=false;wake.layers.set(1);wake.visible=false;scene.add(wake);
 let remainder=0,next=0;
 return function update(dt,car,screenHeight){
  if(!dt){life.fill(0);wake.visible=false;remainder=0;return}
  const speed=car?Math.max(0,car.speed):0;
  if(!wake.visible&&speed<5)return;
  let alive=false;
  for(let j=0;j<total;j++){
   if(life[j]<=0)continue;
   const k=j*3;life[j]-=dt*2.45;alive=true;
   buf[k]+=vel[k]*dt;buf[k+1]+=vel[k+1]*dt;buf[k+2]+=vel[k+2]*dt;
   vel[k+1]-=dt*1.45;
  }
  if(speed>=5&&car.pos.y<.09){
   const s=Math.sin(car.g.rotation.y),c=Math.cos(car.g.rotation.y);
   remainder+=dt*Math.min(66,4.5*(speed-5));
   while(remainder>=1){
    remainder--;alive=true;
    for(const side of [-1,1]){
     const j=next++%total,k=3*j;
     life[j]=.7+.3*Math.random();const offset=side*(.87+.12*Math.random());
     buf[k]=car.pos.x+c*offset+s*1.79;buf[k+1]=.092;buf[k+2]=car.pos.z-s*offset+c*1.79;
     vel[k]=car.velocity.x*.21+c*side*.87;vel[k+1]=.58+.77*Math.random();vel[k+2]=car.velocity.y*.21-s*side*.87;
    }
   }
  }
  uniforms.size.value=screenHeight*.69;
  wake.visible=alive;if(alive)points.needsUpdate=ages.needsUpdate=true;
 };
}
