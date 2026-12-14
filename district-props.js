import * as T from 'three';

// Mesh and surface bundles derived from Poly Haven CC0 assets. Source IDs:
// sofa_03, sofa_02, modern_coffee_table_01, dining_chair_02 and shrub_02.
// Foliage atlas: tree_small_02. https://polyhaven.com/a/<asset ID>
const cache=new Map();
const order=['shrub','chester','coffee','lounge','dining'];
const tick=()=>new Promise(resolve=>requestAnimationFrame(resolve));
function request(key){
 if(!cache.has(key))cache.set(key,fetch('./assets/'+key+'-206.bin',{priority:'low'}).then(r=>{
  if(!r.ok)throw Error('Missing district model: '+key);
  return r.arrayBuffer();
 }).catch(e=>{cache.delete(key);console.warn(e);return null}));
 return cache.get(key);
}
export async function prefetchProps(){
 // One bundle at a time, after the arcade transition has started.
 for(const key of order){await tick();await request(key)}
}
async function surface(buffer,start,size,normal){
 const src=URL.createObjectURL(new Blob([buffer.slice(start,start+size)],{type:'image/webp'}));
 try{
  const t=await new T.TextureLoader().loadAsync(src);
  t.flipY=false;t.anisotropy=4;
  if(!normal)t.colorSpace=T.SRGBColorSpace;
  return t;
 }finally{URL.revokeObjectURL(src)}
}
async function unpack(key,data){
 const [count,length,diff,norm]=new Uint32Array(data,0,4);
 const end=16+count*13+length*2;
 if(!count||!length||end+diff+norm!==data.byteLength)throw Error('Invalid mesh data');
 const g=new T.BufferGeometry();
 const p=new Int16Array(data,16,count*3);
 g.setAttribute('position',new T.BufferAttribute(Float32Array.from(p,x=>x/19000),3));
 g.setAttribute('normal',new T.BufferAttribute(new Int8Array(data,16+count*6,count*3),3,true));
 const start=16+9*count;
 g.setAttribute('uv',new T.BufferAttribute(new Uint16Array(data.slice(start,start+4*count)),2,true));
 g.setIndex(new T.BufferAttribute(new Uint16Array(data.slice(end-length*2,end)),1));
 const map=await surface(data,end,diff,false);
 const normalMap=norm?await surface(data,end+diff,norm,true):null;
 const leaves=key==='shrub';
 const mat=new T.MeshStandardMaterial({map,normalMap,roughness:leaves?.84:key==='chester'?.47:.59,
  normalScale:new T.Vector2(.85,.85),side:leaves?T.DoubleSide:T.FrontSide,alphaTest:leaves?.46:0,envMapIntensity:leaves?.52:.36});
 return {g,mat,dispose(){g.dispose();map.dispose();normalMap?.dispose();mat.dispose()}};
}
export function streetProps(city){
 const previews=new Map(),requests=new Map(),owned=[],groups=[];
 let closed=false,revision=0;
 function place(key,zone,x,y,z,yaw,w,h,d,color){
  if(!requests.has(key))requests.set(key,new Map());
  const byZone=requests.get(key);
  if(!byZone.has(zone))byZone.set(zone,[]);
  byZone.get(zone).push({x,y,z,yaw,w,h,d,color});
 }
 async function start(){
  for(const key of order){
   await tick();if(closed)return;
   try{
    const data=await request(key);
    if(!data||closed)continue;
    const asset=await unpack(key,data);
    if(closed){asset.dispose();return}
    owned.push(asset);
    const obj=new T.Object3D(),color=new T.Color();
    for(const [zone,items] of requests.get(key)||[]){
     const mesh=new T.InstancedMesh(asset.g,asset.mat,items.length);
     mesh.name='Street / '+key;mesh.castShadow=mesh.receiveShadow=true;
     if(zone<4)mesh.layers.set(1);
     items.forEach(({x,y,z,yaw,w,h,d,color:tint},i)=>{
      obj.position.set(x,y,z);obj.rotation.y=yaw;obj.scale.set(w,h,d);obj.updateMatrix();
      mesh.setMatrixAt(i,obj.matrix);mesh.setColorAt(i,color.setHex(tint));
     });
     mesh.computeBoundingBox();mesh.computeBoundingSphere();mesh.matrixAutoUpdate=false;
     city.add(mesh);groups.push(mesh);
    }
    for(const old of previews.get(key)||[]){old.removeFromParent();old.geometry.dispose()}
    previews.delete(key);revision++;
   }catch(e){console.warn('Street detail',e)}
  }
 }
 return {place,start,preview:(key,items)=>previews.set(key,items),get revision(){return revision},dispose(){
  closed=true;groups.forEach(m=>{m.removeFromParent();m.dispose()});owned.forEach(a=>a.dispose());
 }};
}
