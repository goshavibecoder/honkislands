import * as T from 'three';

// Keep the original shadow resolution and the original meshes. Copy both
// depth and packed colour before drawing the movable objects each frame.
export function districtPasses({scene,city,sun,renderer:r,revision}){
 const gl=r.getContext(),frustum=new T.Frustum(),pv=new T.Matrix4();
 const n=sun.shadow.mapSize.x,stop=new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial());
 stop.geometry.setAttribute('position',new T.Float32BufferAttribute([0,0,0],3));
 stop.geometry.setDrawRange(0,0);stop.frustumCulled=false;stop.layers.set(1);
 stop.name='Static shadow boundary';stop.castShadow=true;scene.add(stop);
 let saved=null,framebuffer=null,shadowFbo=null,source=null,valid=false,version=-1,disabled=false;
 const boxes=new WeakMap(),casters=[],hidden=[];
 function invalidate(){
  for(const o of casters)o.castShadow=true;
  casters.length=0;valid=false;
 }
 // A parked vehicle or a stationary, fully posed character can join the
 // static pass. Any changed transform or new geometry invalidates that copy.
 const states=new Map(),parked=new Set();
 function stable(root){
  const fresh=!states.has(root),state=states.get(root)||{values:[],frames:0};
  states.set(root,state);
  let j=0,changed=false;
  function compare(x){
   if(state.values[j]!==x){state.values[j]=x;changed=true}
   j++;
  }
  root.traverse(o=>{
   compare(o.visible);compare(o.geometry?.id);
   if(!o.isBone&&!o.isGroup&&!o.isSkinnedMesh)return;
   compare(o.position.x);compare(o.position.y);compare(o.position.z);
   compare(o.quaternion.x);compare(o.quaternion.y);compare(o.quaternion.z);compare(o.quaternion.w);
   compare(o.scale.x);compare(o.scale.y);compare(o.scale.z);
  });
  state.frames=fresh?2:changed?0:state.frames+1;
  return root.visible&&state.frames>=2;
 }
 function prepare(cars){
  if(disabled||!gl.blitFramebuffer||r.shadowMap.type===T.VSMShadowMap)return;
  if(version!==revision()||source!==sun.shadow.map){
   invalidate();version=revision();source=sun.shadow.map;
  }
  if(!source||version<11)return;
  // Keep the animated actor in the dynamic pass. A new pose must not
  // invalidate and rasterize the entire district again.
  for(const {g:root} of cars){
   const fixed=stable(root);
   if(fixed!==parked.has(root)){
    invalidate();
    if(fixed)parked.add(root);else parked.delete(root);
   }
  }
  if(!saved){
   const previous=r.getRenderTarget();
   saved=new T.WebGLRenderTarget(n,n,{minFilter:T.NearestFilter,magFilter:T.NearestFilter});
   try{
    r.setRenderTarget(saved);
    framebuffer=gl.getParameter(gl.FRAMEBUFFER_BINDING);
    disabled=!framebuffer||gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE;
   }finally{r.setRenderTarget(previous)}
   if(disabled){saved.dispose();saved=null;return}
  }
  // Shadow traversal is in scene order. Keep the copy point after new arrivals.
  if(!valid){
   // All of these roots are already direct scene children with identity parents.
   const list=scene.children;
   for(const o of [city,...parked,stop])list.splice(list.indexOf(o),1);
   list.unshift(city,...parked,stop);
  }
 }
 stop.onBeforeShadow=()=>{
  if(!saved||disabled||source!==sun.shadow.map||r.getRenderTarget()!==source)return;
  if(!valid)shadowFbo=gl.getParameter(gl.FRAMEBUFFER_BINDING);
  if(!shadowFbo)return;
  const bind=valid?gl.READ_FRAMEBUFFER:gl.DRAW_FRAMEBUFFER;
  try{
   gl.bindFramebuffer(bind,framebuffer);
   gl.blitFramebuffer(0,0,n,n,0,0,n,n,gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT,gl.NEAREST);
  }finally{gl.bindFramebuffer(bind,shadowFbo)}
  if(!valid){
   for(const root of [city,...parked])root.traverse(o=>{
    if(o.castShadow){casters.push(o);o.castShadow=false}
   });
   valid=true;
  }
 };
 function cull(camera,mirror){
  // Three's bounding spheres span both sides of a long, thin avenue.
  // Use exact world bounds for the static batches, separately per view.
  camera.updateMatrixWorld();
  frustum.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  for(const o of city.children){
   if(o===stop||!o.visible||!o.isMesh||(!mirror&&o.castShadow))continue;
   if(!frustum.intersectsBox(bounds(o))){hidden.push(o);o.visible=false}
  }
 }
 function bounds(o){
  if(!boxes.has(o)){
   o.updateWorldMatrix(true,false);
   boxes.set(o,new T.Box3().setFromObject(o));
  }
  return boxes.get(o);
 }
 // Index the static city once during loading. Each range follows nearby
 // pieces in the existing index order. Glass offsets stay unchanged.
 const clusters=new WeakMap(),vertex=new T.Vector3();
 function indexCity(){
  for(const o of city.children){
   if(!o.isMesh)continue;
   bounds(o);
   const g=o.geometry,ix=g.index;
   if(o.isInstancedMesh||!ix||ix.count<1800||!o.matrixWorld.equals(identity))continue;
   const spans=[],p=g.attributes.position;
   for(let start=0;start<ix.count;start+=576){
    const count=Math.min(576,ix.count-start),box=new T.Box3();
    for(let j=start;j<start+count;j++)box.expandByPoint(vertex.fromBufferAttribute(p,ix.getX(j)));
    spans.push({box,start,count});
   }
   // Keep index offsets stable for window breakage. Prune entire spatial
   // branches outside the shot segment before testing the original triangles.
   function split(items){
    if(items.length===1)return items[0];
    const box=new T.Box3();for(const span of items)box.union(span.box);
    const size=box.getSize(vertex),axis=size.x>size.z?'x':'z';
    items.sort((a,b)=>a.box.min[axis]+a.box.max[axis]-b.box.min[axis]-b.box.max[axis]);
    const half=items.length>>1;
    return {box,left:split(items.slice(0,half)),right:split(items.slice(half))};
   }
   if(spans.length)clusters.set(o,split(spans));
  }
 }
 // Group neighbouring triangles without changing the model or its materials.
 // A dent replaces geometry, at which point native picking uses updated bounds.
 const panels=new WeakMap(),localRay=new T.Ray(),inverse=new T.Matrix4();
 function indexPanel(mesh){
  const g=mesh.geometry,ix=g.index;
  if(!ix||ix.count<1800)return;
  if(!panels.has(g)){
   const ranges=[];
   for(let i=0;i<ix.count;i+=288){
    const box=new T.Box3(),end=Math.min(i+288,ix.count);
    for(let j=i;j<end;j++)box.expandByPoint(vertex.fromBufferAttribute(g.attributes.position,ix.getX(j)));
    ranges.push({box,start:i,count:end-i});
   }
   panels.set(g,ranges);
  }
  mesh.raycast=panelCast;
 }
 function panelCast(ray,hits){
  const g=this.geometry,ranges=panels.get(g);
  if(!ranges)return T.Mesh.prototype.raycast.call(this,ray,hits);
  localRay.copy(ray.ray).applyMatrix4(inverse.copy(this.matrixWorld).invert());
  if(!localRay.intersectsBox(g.boundingBox))return;
  const {start,count}=g.drawRange;
  try{
   for(const span of ranges)if(localRay.intersectsBox(span.box)){
    g.setDrawRange(span.start,span.count);
    T.Mesh.prototype.raycast.call(this,ray,hits);
   }
  }finally{g.setDrawRange(start,count)}
 }
 const identity=new T.Matrix4();
 function nearest(o,ray){
  const spans=clusters.get(o);
  if(!spans)return ray.intersectObject(o,false)[0];
  const g=o.geometry,{start,count}=g.drawRange,hits=[];
  function visit(span){
   if(!span.box.containsPoint(ray.ray.origin)&&(!ray.ray.intersectBox(span.box,point)||point.distanceToSquared(ray.ray.origin)>ray.far*ray.far))return;
   if(span.left){visit(span.left);visit(span.right);return}
   g.setDrawRange(span.start,span.count);o.raycast(ray,hits);
  }
  try{
   visit(spans);
  }finally{g.setDrawRange(start,count)}
  return hits.reduce((a,b)=>!a||b.distance<a.distance?b:a,null);
 }
 // Visit intersected batches from front to back. Stop when the next box
 // starts farther away than the nearest already confirmed triangle.
 const point=new T.Vector3();
 function firstSurface(ray){
  const list=[],origin=ray.ray.origin;
  for(const o of city.children){
   if(!o.isMesh||!o.visible||!o.layers.test(ray.layers))continue;
   const box=bounds(o);
   if(!ray.ray.intersectBox(box,point))continue;
   const d=box.containsPoint(origin)?0:point.distanceTo(origin);
   if(d<=ray.far)list.push({o,d});
  }
  list.sort((a,b)=>a.d-b.d);
  let hit;
  for(const {o,d} of list){
   if(hit&&d>hit.distance)break;
   const h=nearest(o,ray);
   if(h&&(!hit||h.distance<hit.distance))hit=h;
  }
  return hit;
 }
 function restore(){for(const o of hidden)o.visible=true;hidden.length=0}
 function restored(){invalidate();source=null;saved?.dispose();saved=null;framebuffer=null}
 r.domElement.addEventListener('webglcontextrestored',restored);
 function dispose(){
  r.domElement.removeEventListener('webglcontextrestored',restored);
  restore();invalidate();saved?.dispose();stop.removeFromParent();
  stop.geometry.dispose();stop.material.dispose();
 }
 return {prepare,cull,restore,dispose,indexCity,indexPanel,firstSurface,get valid(){return valid}};
}
