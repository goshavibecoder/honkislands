import * as THREE from 'three';

// Only the aperture is visible. Keep the landscape beyond the entrance path.
export function makeInferno(scene){
 const world=new THREE.Group();
 world.name='Inferno';world.visible=false;scene.add(world);
 const clock={value:0};
 const lava=new THREE.ShaderMaterial({
  uniforms:{clock},side:THREE.DoubleSide,
  vertexShader:`varying vec3 p;void main(){
   p=(modelMatrix*vec4(position,1.)).xyz;
   gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }`,
  fragmentShader:`
  uniform float clock;
  varying vec3 p;
  float hash2(vec2 v){return fract(4375.32*sin(dot(v,vec2(17.23,79.31))));}
  float noise2d(vec2 v){
   vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);
   return mix(mix(hash2(i),hash2(i+vec2(1,0)),f.x),
              mix(hash2(i+vec2(0,1)),hash2(i+1.),f.x),f.y);
  }
  float smoke(vec2 p){
   return .56*noise2d(p)+.29*noise2d(p*2.3)+.15*noise2d(p*5.1);
  }
  void main(){
   float x=p.x,y=p.y,t=clock;
   vec3 coal=vec3(.105,.028,.091),red=vec3(.88,.105,.025),gold=vec3(1.,.81,.24);
   float cloud=smoke(vec2(x*2.1,y*3.-t*.45));
   vec3 c=mix(red,coal,smoothstep(1.,3.8,y+cloud));
   c+=vec3(.6,.32,.05)*cloud;
   float d=length(vec2(x,y-2.56));
   c+=gold*exp(-8.*abs(d-.46))*(.65+cloud);
   if(d<.445)c=coal*(.48+cloud);
   // Two overlapping banks of needle-shaped basalt.
   for(int i=0;i<2;i++){
    float a=float(i),q=x*(6.-2.*a)+a*18.;
    float peak=pow(1.-abs(fract(q)*2.-1.),2.);
    float ridge=.64-.28*a+abs(x)*(.78+.09*a)+
       peak*(.32+hash2(vec2(floor(q),2.))*1.28);
    if(y<ridge)c=coal*(1.+fract(q))+
       red*(.36-.27*a+.18*exp(-13.*(ridge-y)));
   }
   float stream=abs(abs(x)-.91-.028*sin(7.*y));
   if(y<1.23)c+=exp(-stream*38.)*mix(red,gold,noise2d(vec2(65.*x,y*8.+t*5.)))*1.9;
   float flame=smoke(vec2(x*7.,y*2.-t*2.))-.62*y;
   c+=mix(red,gold,smoothstep(.27,.58,flame))*smoothstep(.02,.39,flame);
   if(y<-.01){
    float flow=smoke(vec2(x*4.,p.z*6.+t*.65));
    c=mix(red,gold,smoothstep(.38,.73,flow));
    c=mix(c,coal,smoothstep(.65,.71,flow));
   }
   gl_FragColor=vec4(c,1.);
  }`
 });
 const sky=new THREE.Mesh(new THREE.PlaneGeometry(6,6),lava);
 sky.position.set(0,2.4,10.45);world.add(sky);
 const pool=new THREE.Mesh(new THREE.PlaneGeometry(6,2.6),lava);
 pool.rotation.x=-Math.PI/2;pool.position.set(0,-.08,9.31);world.add(pool);
 const stone=new THREE.MeshStandardMaterial({color:0x382334,emissive:0x240804});
 const slab=new THREE.BoxGeometry(1.12,.16,.475);
 for(let i=0;i<5;i++){
  const bridge=new THREE.Mesh(slab,stone);
  bridge.position.set(0,-.08,8.24+.49*i);world.add(bridge);
 }
 const glow=new THREE.PointLight(0xff5315,0,7,1.7);
 glow.position.set(.1,2.1,9.62);world.add(glow);
 const geo=new THREE.BufferGeometry(),pos=new THREE.Float32BufferAttribute(new Float32Array(144),3);
 geo.setAttribute('position',pos);
 const sparks=new THREE.Points(geo,new THREE.PointsMaterial({color:0xffbc47,size:.026,toneMapped:false}));
 sparks.frustumCulled=false;world.add(sparks);
 const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
 return (open,time)=>{
  world.visible=open>0;
  if(!world.visible)return;
  const t=clock.value=reduced?.matches?0:time;
  glow.intensity=open*(42+3*Math.sin(t*4.5));
  for(let i=0;i<pos.count;i++)
   pos.setXYZ(i,1.36*Math.sin(i*2.4)+.09*Math.sin(i+t*2),
    (i*1.73+t*(.48+i%5*.14))%3.7,8.06+i%11*.19);
  pos.needsUpdate=true;
 };
}
