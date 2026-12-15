import {streetProps} from './district-props.js?v=206';
import * as T from 'three';

// Tileable CC0 surfaces from Poly Haven, with tangent-space normal maps.
// https://polyhaven.com/a/ followed by the corresponding asset ID.
const surfaces={
 leather:['leather_white',.67,.55],fabric:['wool_boucle',.82,.96],concrete:['concrete_floor_02',3.4,.72],
 brick:['red_brick_03',1.25,.84,true], sandstone:['brown_brick_02',1.34,.84,true],
 stone:['concrete_wall_007',3.15,.79,true], parquet:['wood_floor',3.6,.44,true],
 oak:['wood_table_001',2.15,.42],tile:['floor_tiles_06',2.86,.33,true],marble:['marble_01',3.4,.29]
};
const url=(id,n)=>'./assets/'+id+(['leather_white','wool_boucle','concrete_floor_02'].includes(id)?'-205.webp':n?'-n204.webp':'-204.webp');
// Share in-flight image decodes with the game. Drop this staging cache on exit.
let staged;
export function releaseArchitectureImages(){staged=null}
function prepareImage(path){
 const batch=staged;
 if(batch.has(path))return batch.get(path);
 const image=new Image();
 image.addEventListener('error',()=>{if(batch.get(path)===image)batch.delete(path)},{once:true});
 image.src=path;batch.set(path,image);return image;
}
export async function warmArchitecture(){
 const batch=staged=new Map();
 prepareImage('./assets/foliage-206.webp');
 const rows=Object.values(surfaces);
 for(let i=0;i<rows.length;i++){
  if(i%2===0)await new Promise(resolve=>requestAnimationFrame(resolve));
  const [id,,,normal]=rows[i];
  if(staged!==batch)return;
  prepareImage(url(id));
  if(normal)prepareImage(url(id,true));
 }
 await Promise.allSettled([...batch.values()].map(img=>img.decode()));
}

export function buildDistrict({city,renderer,sun,solid,blocks,paint,pool}){
 staged??=new Map();
 const props=streetProps(city);
 const pi=Math.PI,tau=2*pi,materials={};
 let seed=28263;
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 function texture(id,normal=false){
  const t=new T.Texture(),image=prepareImage(url(id,normal));
  function ready(){t.image=image;t.needsUpdate=true}
  if(image.naturalWidth)ready();else image.addEventListener('load',ready,{once:true});
  t.colorSpace=normal?T.NoColorSpace:T.SRGBColorSpace;
  t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return t;
 }
 function mat(key,opt){materials[key]=new T.MeshStandardMaterial({vertexColors:true,...opt})}
 for(const [key,[id,,roughness,n]] of Object.entries(surfaces)){
  mat(key,{map:texture(id),normalMap:n?texture(id,true):null,normalScale:new T.Vector2(.68,.68),roughness});
 }
 mat('metal',{roughness:.32,metalness:.66,envMapIntensity:.82});
 mat('matte',{roughness:.87});mat('bottle',{metalness:.39,roughness:.13});
 mat('pane',{roughness:.105,metalness:.67,envMapIntensity:.87});
 mat('glass',{transparent:true,depthWrite:false,opacity:.19,roughness:.13,metalness:.46,envMapIntensity:1.15,side:T.DoubleSide});
 materials.glass.forceSinglePass=true;
 materials.light=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
 let leafReady=false;
 const leaves=prepareImage('./assets/foliage-206.webp'),leafMap=new T.Texture();
 function leavesLoaded(){leafMap.image=leaves;leafMap.needsUpdate=true;leafReady=true}
 if(leaves.naturalWidth)leavesLoaded();else leaves.addEventListener('load',leavesLoaded,{once:true});
 leafMap.colorSpace=T.SRGBColorSpace;leafMap.anisotropy=4;
 materials.leaf=new T.MeshStandardMaterial({map:leafMap,side:T.DoubleSide,alphaTest:.37,
  vertexColors:true,roughness:.83,envMapIntensity:.44});
 const iron=0x383b3b,bronze=0xad804d,brass=0xd0a162,warm=0xffebc0,ivory=0xe3d4bb,ink=0x222426;
 const cube=new T.BoxGeometry(),round=new T.BoxGeometry(1,1,1,4,4,4);
 const q=round.attributes.position;
 for(let i=0;i<q.count;i++){
  const p=new T.Vector3().fromBufferAttribute(q,i),b=p.clone().clampScalar(-.372,.372);
  p.sub(b).setLength(.128).add(b);q.setXYZ(i,p.x,p.y,p.z);
 }
 round.computeVertexNormals();
 const pipe=new T.CylinderGeometry(.5,.5,1,12),bulb=new T.SphereGeometry(.5,10,7),cone=new T.CylinderGeometry(.29,.5,1,12);
 let batches=new Map();const color=new T.Color(),signMaps=new Map();
 let X=0,Z=0,cs=1,sn=0,angle=0;
 function origin(x,z,a=0){X=x;Z=z;angle=a;cs=Math.cos(a);sn=Math.sin(a)}
 // Bake per surface in metre coordinates. This keeps texel size independent of wall area.
 function piece(x,y,z,w,h,d,m,c=0xffffff,shape=cube,roll=0){
  let b=batches.get(m);
  if(!b){b={p:[],n:[],uv:[],col:[],ix:[]};batches.set(m,b)}
  const {position:P,normal:N}=shape.attributes,idx=shape.index.array,base=b.p.length/3;
  const size=surfaces[m]?.[1]||1,co=Math.cos(roll),si=Math.sin(roll);
  color.setHex(c);
  for(let i=0;i<P.count;i++){
   const a=w*P.getX(i),j=h*P.getY(i),k=d*P.getZ(i),u=x+a*co-j*si,v=y+a*si+j*co,t=z+k;
   b.p.push(X+cs*u+sn*t,v,Z-sn*u+cs*t);
   const nx=N.getX(i)/w,ny=N.getY(i)/h,nz=N.getZ(i)/d,l=1/Math.hypot(nx,ny,nz);
   const dx=(nx*co-ny*si)*l,dy=(nx*si+ny*co)*l,dz=nz*l;
   b.n.push(cs*dx+sn*dz,dy,-sn*dx+cs*dz);
   const light=m==='light'?1:dy<-.5?.56:dy>.5?1.04:.88+.12*P.getY(i);
   const ao=m==='light'?1:.66+.34*T.MathUtils.smoothstep(v,.1,1.35);
   b.col.push(light*color.r*ao,light*color.g*ao,light*color.b*ao);
   if(Math.abs(dy)>.6)b.uv.push(u/size,-t/size);
   else b.uv.push((Math.abs(dx)>.6?t:u)/size,v/size);
  }
  for(let i=0;i<idx.length;i++)b.ix.push(base+idx[i]);
 }
 // Separate room shaders keep the sources fixed to the fixtures even when viewed through the street glass.
 const finishMats={};
 function roomFinish(key){
  if(key==='light')return materials.light;
  if(finishMats[key])return finishMats[key];
  const m=materials[key].clone();
  m.envMapIntensity=.29;
  m.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 roomCoord;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nroomCoord=position;');
   shader.fragmentShader='varying vec3 roomCoord;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec2 q=abs(abs(roomCoord.xz)-16.0);
    vec2 diff=q-vec2(5.62,5.5);
    float dist2=dot(diff,diff);
    float centre2=dot(q,q);
    float height=roomCoord.y;
    bool club=roomCoord.x>0.0 && roomCoord.z>0.0;
    bool gallery=roomCoord.x<0.0 && roomCoord.z>0.0;
    vec3 warmth=club?vec3(1.0,.41,.23):gallery?vec3(1.,.9,.75):vec3(1.,.694,.385);
    float lamp=exp(-.21*dist2)+.32*exp(-.126*centre2);
    float window=smoothstep(6.5,10.,max(q.x,q.y))*(1.-smoothstep(2.7,4.1,height));
    float wash=exp(-1.75*abs(q.y-9.19))*smoothstep(2.8,3.7,q.x);
    float pool=lamp*(.43+.57*smoothstep(.15,1.45,height))+.6*wash;
    vec3 fill=vec3(.51,.55,.63)*(club?.66:1.)+vec3(.49,.52,.58)*window;
    outgoingLight=outgoingLight*fill+diffuseColor.rgb*warmth*pool*(gallery?1.31:1.77);
    if(height<.2){
      vec3 eye=normalize(cameraPosition-roomCoord);
      vec2 shine=q-vec2(5.62,5.5)+2.45*eye.xz*sign(roomCoord.xz)*(sign(abs(roomCoord.xz)-16.))/-max(.45,eye.y);
      outgoingLight+=warmth*(.078*exp(-.46*dot(shine,shine))+.022*lamp);
    }
    #include <opaque_fragment>`);
  };
  m.customProgramCacheKey=()=> 'fixture-lighting-v205';
  finishMats[key]=m;return m;
 }
 // One indexed batch per building. Two triangles per framed pane.
 function pane(u,y,v,w,h,tint){
  if(!batches.has('glass'))batches.set('glass',{p:[],n:[],uv:[],col:[],ix:[],panes:[]});
  const b=batches.get('glass'),x=X+cs*u+sn*v,z=Z-sn*u+cs*v,base=b.p.length/3;
  b.panes.push({x,y,z,cs,sn,w,h});color.setHex(tint);
  for(const [i,j] of [[0,0],[1,0],[1,1],[0,1]]){
   const delta=(i-.5)*w;
   b.p.push(x+cs*delta,y+(j-.5)*h,z-sn*delta);b.n.push(sn,0,cs);
   b.uv.push(i,j);b.col.push(color.r,color.g,color.b);
  }
  b.ix.push(base,base+1,base+2,base,base+2,base+3);
 }
 function finish(interior=false){
  for(const [key,b] of batches){
   const g=new T.BufferGeometry();
   for(const [attr,arr,n] of [['position',b.p,3],['normal',b.n,3],['color',b.col,3],['uv',b.uv,2]])g.setAttribute(attr,new T.Float32BufferAttribute(arr,n));
   g.setIndex(b.ix);g.computeBoundingSphere();if(b.panes)g.userData.panes=b.panes;
   const obj=new T.Mesh(g,interior?roomFinish(key):materials[key]);obj.castShadow=key!=='glass'&&key!=='light';obj.receiveShadow=true;
   if(interior)obj.layers.set(1);
   obj.name='District / '+key;obj.matrixAutoUpdate=false;g.computeBoundingBox();city.add(obj);
  }
  batches.clear();
 }
 function contact(u,v,w,d,opacity=.72,y=.181){
  const o=pool(city,w,d,0x090622,opacity,y);o.position.set(X+cs*u+sn*v,y,Z-sn*u+cs*v);
  o.rotation.order='YXZ';o.rotation.y=angle;o.raycast=()=>{};o.layers.set(1);
 }
 function text(label,u,y,z,w,h,col='#f7e6c0',bg='#1b2527',family='Georgia'){
  const key=label+bg;
  if(!signMaps.has(key)){
   const map=paint(1024,192,(c,W,H)=>{
    c.fillStyle=bg;c.fillRect(0,0,W,H);c.fillStyle=col;c.textAlign='center';c.textBaseline='middle';
    c.strokeStyle=col;c.lineWidth=2;c.strokeRect(9,8,W-18,H-16);c.font='600 102px '+family;
    c.fillText(label,W*.5,H*.52,W-68);
   });
   signMaps.set(key,new T.MeshBasicMaterial({map,toneMapped:false}));
  }
  const o=new T.Mesh(new T.PlaneGeometry(w,h),signMaps.get(key));o.rotation.y=angle;
  o.position.set(X+cs*u+sn*z,y,Z-sn*u+cs*z);city.add(o);
 }
 function pendant(a,b,drop,r){
  const bottom=4.12-drop;
  piece(a,4.12-drop*.5,b,.023,drop,.023,'metal',bronze);
  piece(a,bottom,b,r,.26,r,'metal',bronze,cone);
  piece(a,bottom-.125,b,r*.94,.022,r*.94,'light',warm,pipe);
  piece(a,bottom-.15,b,.13,.14,.13,'light',warm,bulb);
 }
 function plant(a,b,s){
  piece(a,.17+.29*s,b,.63*s,.58*s,.63*s,'stone',0x87837b,pipe);
  piece(a,.17+.59*s,b,.68*s,.065*s,.68*s,'metal',bronze,pipe);
  piece(a,.17+.63*s,b,.6*s,.02,.6*s,'matte',0x32251c,pipe);
  for(let k=0;k<20;k++){
   const len=s*(.67+.55*random());
   frond(a,.79,b,k*2.39,.44+.96*random(),len,len*.44,0xc5d7ab);
  }
  contact(a,b,1.8,1.65);
 }
 const names=['G R A N D   H O T E L','C A F F È   S O L E','F O R M A    /    A R T','C L U B    2 4'];
 const accents=[0x34544c,0x90452c,0x395270,0x683643],facade=['stone','sandstone','marble','brick'];
 function detailRoom(i,x,z){
  const club=i===3,gallery=i===2,cafe=i===1;
  // Coffers, tracks and wall returns frame the sight lines between entrances.
  for(const s of [-1,1]){
   for(const j of [-1,1]){
    const a=s*5.62,b=j*5.5;
    for(const side of [-1,1]){
     piece(a+side*2.12,4.04,b,.105,.18,4.32,'metal',iron);
     piece(a,4.04,b+side*2.11,4.27,.18,.092,'metal',iron);
     if(!gallery)piece(a,3.98,b+side*1.99,4.17,.018,.04,'light',club?0xe68952:0xf5c793);
    }
    for(let n=-2;n<=2;n++){
     if(cafe||club)piece(a+n*.76,4.044,b,.144,.184,4.04,'oak',0xaa8c6c);
     else for(const r of [-1,1]){
      piece(a+n*.83,3.85,b+2.08*r,.14,.3,.14,'metal',iron,pipe);
      piece(a+n*.83,3.69,b+2.08*r,.109,.012,.109,'light',warm,pipe);
     }
    }
    if(!gallery){
     for(const t of [-1,1]){
      piece(a+2.14*t,.253,b+j*.98,.44,.143,.44,'metal',bronze,pipe);
      piece(a+2.14*t,1.055,b+j*.98,.044,1.57,.044,'metal',brass,pipe);
      piece(a+2.14*t,1.87,b+j*.98,.55,.44,.55,'fabric',0xdcb68a,cone);
      piece(a+2.14*t,1.65,b+j*.98,.48,.038,.48,'light',0xffdaa0,pipe);
      solid(x+a+2.14*t,z+b+j*.98,.32,.32,2.08);
     }
    }
    // Timber-clad wall bays and the recessed display shelving.
    const u=s*5.57,v=j*9.46;
    piece(u,2.09,v,4.96,3.85,.22,gallery?'concrete':club?'brick':'oak',gallery?0xd2cfca:0xbdab9b);
    solid(x+u,z+v,4.99,.44,4.08);
    for(const t of [-1,1]){
     piece(u+2.45*t,2.1,v-j*.073,.1,3.87,.34,'metal',bronze);
     for(let l=0;l<4;l++)piece(u+t*(2.05+.097*l),2.09,v-j*.15,.066,3.77,.12,'oak');
    }
    if(cafe||club){
     for(let n=0;n<4;n++){
      const y=1.06+n*.62;
      piece(u,y,v-j*.24,4.09,.055,.4,'oak');
      piece(u,y-.036,v-j*.41,4,.023,.023,'light',0xfbc487);
      for(let m=-7;m<=7;m++){
       const X0=u+m*.25,Y=y+.034,H=.19+.11*random(),G=[0x59422a,0x324735,0x814b2c,0x294335][Math.floor(random()*4)];
       piece(X0,Y+H*.5,v-j*.23,.119,H,.119,'bottle',G,pipe);
       piece(X0,Y+H+.033,v-j*.23,.061,.117,.061,'bottle',G,pipe);
       piece(X0,Y+H+.095,v-j*.23,.065,.048,.065,'metal',brass,pipe);
       piece(X0,Y+.094,v-j*.23,.121,.094,.121,'matte',m%3?0xdbc6a5:0x9a775c,pipe);
      }
     }
    }else{
     piece(u,2.16,v-j*.15,3.69,2.47,.15,'metal',brass);
     piece(u,2.16,v-j*.243,3.59,2.36,.052,'matte',ivory);
     piece(u,2.16,v-j*.287,3.26,2.04,.054,'concrete',gallery?0x929da5:0xc58a68);
     for(let n=-5;n<=5;n++){
      const t=1.08+.42*Math.sin(n*.73+s)+random()*.24;
      piece(u+n*.256,2.16,v-j*.35,.112,t,.059,'metal',n%3===0?brass:ink,cube,.31*s);
     }
     piece(u,3.57,v-j*.38,2.26,.097,.23,'metal',bronze);
     piece(u,3.515,v-j*.4,2.21,.02,.175,'light',warm);
    }
   }
  }
  if(cafe||club){
   for(const dir of [-1,1]){
    const a=dir*5.65,b=dir*8.58;
    if(cafe){
     piece(a-.8,1.668,b,.94,.503,.62,'metal',0x8c8881,round);
     piece(a-.8,1.722,b-dir*.306,.85,.28,.021,'metal',iron);
     for(const u of [-1,1]){
      piece(a-.8+u*.246,1.718,b-dir*.387,.128,.089,.153,'metal',brass);
      piece(a-.8+u*.246,1.49,b-dir*.291,.159,.14,.159,'matte',ivory,pipe);
     }
     for(let k=0;k<5;k++)piece(a-.8+(k-2)*.17,1.989,b,.136,.11,.136,'matte',ivory,pipe);
    }
    for(let l=0;l<3;l++)pendant(a-1.45+l*1.45,b,1.42,.433);
   }
  }
 }
 // The furniture already on the site remains present until its replacement
 // has finished decoding. Keep these batches if the device is offline.
 const previews=new Map();
 function preview(key,build){
  const previous=batches;
  if(!previews.has(key))previews.set(key,new Map());
  batches=previews.get(key);build();batches=previous;
 }
 function interior(i,x,z){
  origin(x,z);
  const trim=[0x7a5138,0x6d4829,0x44494a,0x542737][i];
  piece(0,.142,0,19.77,.04,19.77,['marble','parquet','concrete','tile'][i],i===3?0x655959:0xe5dbd1);
  piece(0,4.35,0,20,.42,20,'stone',i===3?0x443943:0xb39f88);
  for(const s of [-1,1]){
   piece(0,4.045,s*3.1,19.45,.2,.24,'oak');piece(3.1*s,4.045,0,.24,.2,19.45,'oak');
   piece(0,3.95,s*3.1,19.45,.024,.045,'light',i===3?0xfba890:warm);
   piece(3.1*s,3.95,0,.045,.024,19.45,'light',i===3?0xfba890:warm);
   for(const j of [-1,1]){
    const a=5.62*s,b=5.5*j;
    for(const side of [-1,1]){
     piece(a+side*2.46,.177,b,.038,.012,5.12,'metal',brass);
     piece(a,.177,b+side*2.54,4.96,.012,.04,'metal',brass);
    }
    if(i!==1)piece(a,.169,b,4.86,.013,5.02,'fabric',i===2?0x494244:i===3?0x39292d:0x524335);
    pendant(a,b,.93,.94);
    if(i===1){
     piece(a,.62,b,.16,.86,.16,'metal',iron,pipe);piece(a,.23,b,.88,.12,.88,'metal',iron,pipe);
     piece(a,1.05,b,1.76,.1,1.76,'oak',0xffeac9,pipe);
     solid(x+a,z+b,1.56,1.56,1.1);
     for(const dir of [-1,1]){
      const v=b+dir*1.2;
      preview('dining',()=>{
      for(const t of [-1,1])for(const k of [-1,1])piece(a+t*.25,.425,v+k*.225,.055,.53,.055,'oak');
      piece(a,.71,v,.7,.13,.66,'leather',trim,round);
      for(const t of [-1,1])piece(a+t*.26,1.01,v+dir*.29,.055,.72,.065,'oak');
      piece(a,1.26,v+dir*.29,.665,.27,.089,'oak',0xffffff,round);
      });
      props.place('dining',i,x+a,.172,z+v,dir===1?pi:0,1.38,1.19,1.19,0xfff6e9);
      piece(a,1.119,b+dir*.49,.32,.027,.32,'matte',0xeadfca,pipe);
      piece(a,1.184,b+dir*.49,.144,.13,.144,'matte',ivory,pipe);
      piece(a,1.25,b+dir*.49,.119,.007,.119,'matte',0x442918,pipe);
      solid(x+a,z+v,.71,.67,1.41);
     }
     piece(a,1.22,b,.2,.25,.2,'metal',brass,cone);piece(a,1.47,b,.13,.29,.13,'light',warm,bulb);
    }else if(i===2){
     piece(a,.69,b,1.45,1.03,1.45,'marble');piece(a,1.22,b,1.52,.055,1.52,'metal',iron);
     const knot=new T.TorusKnotGeometry(.53,.135,84,10,2+(s>0?1:0),j>0?5:7);
     piece(a,2.14,b,1,1,1,'metal',j===s?0xd2995b:0x73929d,knot,.45*s);knot.dispose();
     solid(x+a,z+b,1.53,1.53,2.85);
    }else{
     const seat=b+j*.89;
     preview(i===0?'lounge':'chester',()=>{
     piece(a,.325,seat,3.59,.29,1.2,'oak',0x998273,round);
     for(let k=-1;k<=1;k++){
      piece(a+k*1.09,.579,seat,1.087,.28,1.12,'leather',trim,round);
      piece(a+k*1.09,.965,seat+j*.48,1.08,.75,.31,'leather',trim,round);
      piece(a+k*1.09,.695,seat-j*.5,1.04,.018,.015,'fabric',0xbda889);
     }
     for(const v of [-1,1]){
      piece(a+v*1.736,.74,seat,.26,.73,1.24,'leather',trim,round);
      piece(a+v*1.24,.97,seat+j*.085,.62,.59,.27,'fabric',v===1?0xbe945e:0xbeb39f,round,v*.29);
     }
     });
     preview('coffee',()=>{
     piece(a,.719,b-j*.82,2.05,.085,1.04,'marble',0xdcd2c4);
     for(const k of [-1,1])piece(a+k*.82,.435,b-j*.82,.071,.53,.84,'metal',bronze);
     });
     props.place(i===0?'lounge':'chester',i,x+a,.179,z+seat,j===1?pi:0,
      i===0?1.28:1.86,i===0?1.035:1.54,i===0?1.29:1.48,i===0?0xfff8ef:0xffd3c4);
     solid(x+a,z+seat,i===0?3.51:3.39,1.22,1.34);
     props.place('coffee',i,x+a,.18,z+b-j*.82,pi*.5,1.635,1.465,1.685,0xfff6ec);
     piece(a-.37,.79,b-j*.8,.54,.065,.36,'matte',0x5f4d3f);
     piece(a-.29,.853,b-j*.75,.47,.051,.28,'matte',ivory);
     piece(a+.5,.88,b-j*.84,.18,.27,.18,'metal',brass,cone);
     solid(x+a,z+b-j*.82,2.05,1.04,.77);
    }
    contact(a,b,5.87,5.81,.95);
    if(i===0||i===3){
     contact(a,b+j*.89,5.3,2.61,.94);contact(a,b-j*.82,3.1,1.76,.88);
    }else if(i===1){
     contact(a,b,2.86,2.86,.96);
     for(const t of [-1,1])contact(a,b+t*1.2,1.49,1.31,.87);
    }else contact(a,b,3.63,3.63,.98);
    const bounce=pool(city,5.6,5.6,i===3?0xea7747:0xffb771,.072,.195);
    bounce.position.set(x+a,.194,z+b);bounce.raycast=()=>{};bounce.layers.set(1);
    plant(a+s*2.95,b+j*2.97,1.12);solid(x+a+s*2.95,z+b+j*2.97,.67,.67,1.82);
   }
  }
  for(let k=0;k<10;k++){
   const a=tau*k/10;pendant(Math.cos(a)*1.4,Math.sin(a)*1.4,.57+.35*Math.cos(2*a),.36);
  }
  // Brass inlay under the central cluster of pendant lights.
  for(let j=0;j<3;j++){
   const ring=new T.TorusGeometry(1.95+.12*j,j===1?.024:.012,5,80);
   ring.rotateX(-pi/2);piece(0,.166,0,1,.5,1,'metal',brass,ring);ring.dispose();
  }
  if(i===3){
   for(let k=0;k<7;k++)piece(0,4.05,k*.7-2.1,4.5,.043,.045,'light',k%2?0xdc836f:0xac97df);
   piece(0,3.51,0,.85,.85,.85,'metal',0xcacdd6,bulb);
  }
  if(i===0||i===1||i===3){
   for(let k=0;k<2;k++){
    const s=k?1:-1,a=s*5.65,b=s*8.58;
    piece(a,.746,b,4.02,1.16,.66,'oak');
    for(let j=-13;j<=13;j++)piece(a+j*.141,.74,b-s*.344,.049,1.11,.05,'metal',bronze);
    piece(a,1.35,b,4.21,.105,.85,'marble');
    solid(x+a,z+b,4.21,.85,1.48);
    if(i===0){
     piece(a,1.61,b,.103,.4,.08,'metal',iron);
     piece(a,1.79,b,.85,.5,.09,'metal',ink,round);
     piece(a+1,1.453,b,.22,.115,.22,'metal',brass,bulb);
    }else{
     for(let l=-5;l<=5;l++){
      const h=.18+random()*.2;
      piece(a+l*.261,1.41+h*.5,b,.107,h,.107,'matte',l%2?0x506243:0x85502e,pipe);
      piece(a+l*.261,1.44+h,b,.046,.12,.046,'metal',brass,pipe);
     }
    }
   }
  }
  detailRoom(i,x,z);finish(true);
 }
 function street(i,x,z,side,levels){
  origin(x,z,pi*side/2);
  const frame=i===0?bronze:iron,trim=i===3?0x9d846e:0xe1d5c2,m=facade[i];
  const bays=i===2?5:6,span=20/bays;
  for(const s of [-1,1]){
   const a=s*5.8;
   solid(x+cs*a+sn*9.86,z-sn*a+cs*9.86,side%2?.29:8.4,side%2?8.4:.29);
   piece(a,.433,9.84,8.4,.56,.32,'stone',0x99928a);
   piece(a,.731,9.85,8.4,.1,.47,'marble',trim);
   for(let j=0;j<5;j++){
    const u=s*(1.61+(j+.5)*1.655);
    pane(u,1.795,9.85,1.59,1.926,0x899ba8);
    pane(u,3.035,9.85,1.59,.464,0x899ba8);
   }
   for(let j=0;j<=5;j++){
    const u=s*(1.61+j*1.655);
    piece(u,1.99,9.87,.084,2.7,.19,'metal',frame);
    piece(u,1.99,9.978,.023,2.68,.033,'metal',brass);
   }
   for(const y of [.81,2.78,3.29])piece(a,y,9.88,8.39,.074,.19,'metal',frame);
   piece(s*9.65,1.73,9.87,.66,3.13,.53,'stone',trim);
   piece(s*1.63,1.76,9.858,.235,3.2,.56,'oak');
   piece(s*1.63,1.74,10.145,.052,3.11,.046,'metal',brass);
   for(const u of [s*1.94,s*9.61]){
    piece(u,2.4,10.15,.205,.78,.16,'metal',iron);
    piece(u,2.4,10.249,.135,.61,.089,'light',warm);
   }
   piece(s*5.83,3.32,10.45,7.46,.122,1.07,'metal',frame);
   piece(s*5.83,3.202,10.893,7.48,.245,.12,'fabric',accents[i]);
   piece(s*5.83,3.09,10.966,7.46,.038,.016,'light',0xe8c490);
   for(const k of [-1,1])piece(s*5.83+k*3.19,3.68,10.91,.034,.71,.034,'metal',brass);
  }
  piece(0,3.775,9.86,20,.95,.32,'stone',0xc0b8ac);
  piece(0,3.543,10.143,4.2,.788,.33,'metal',frame);
  text(names[i],0,3.55,10.324,4.07,.69,'#ffedc4',['#192e29','#5f3123','#1f3036','#301b29'][i]);
  for(const s of [-1,1]){
   for(let j=0;j<3;j++){
    const u=s*(3.26+2.69*j);
    piece(u,3.24,10.43,.19,.061,.19,'light',warm,pipe);
   }
  }
  piece(0,4.19,10,20.43,.211,.49,'marble',trim);
  piece(0,4.07,10.12,20.35,.06,.14,'metal',frame);
  for(let j=0;j<levels;j++){
   const base=4.27+j*3.19;
   piece(0,base+.364,9.72,20,.729,.52,m);
   piece(0,base+2.946,9.72,20,.491,.52,m);
   for(let k=0;k<bays;k++){
    const a=(k+.5)*span-10,w=i===2?3.32:i===3?1.9:1.69;
    const lit=random()<(i===3?.33:.5);
    for(const dir of [-1,1]){
     piece(a+dir*(span+w)*.25,base+1.716,9.72,(span-w)/2,1.98,.52,m);
     piece(a+dir*(w*.5-.047),base+1.717,9.804,.097,2,.16,'metal',frame);
    }
    // Deep reveals, outer glazing, separate sashes and recessed blinds.
    piece(a,base+1.718,9.53,w,2,.048,lit?'light':'pane',lit?[0xffc282,0xb37754,0xffe0a8][k%3]:[0x455468,0x223745,0x3b464b][k%3]);
    if(lit){
     const wide=w*(.15+.23*random());
     piece(a+(w-wide)*.49,base+1.7,9.62,wide,1.94,.035,'fabric',0x927350);
     piece(a,base+2.46,9.621,w,.43*random()+.12,.06,'fabric',0xb89e7d);
    }
    for(const dir of [-1,1]){
     const u=a+dir*(w*.25-.03);
     pane(u,base+1.472,9.708,w*.5-.111,1.389,0x8697af);
     pane(u,base+2.427,9.708,w*.5-.111,.424,0x8697af);
    }
    for(const y of [.754,2.19,2.664])piece(a,base+y,9.8,w,.073,.19,'metal',frame);
    piece(a,base+1.707,9.8,.06,1.94,.22,'metal',frame);
    piece(a,base+.669,9.91,w+.38,.145,.52,'stone',trim);
    if(i!==2)piece(a,base+2.78,9.931,w+.23,.145,.19,'stone',trim);
    if((i===0||i===3)&&k%3!==0){
     piece(a,base+.57,10.275,w+.55,.13,.974,'stone',trim);
     for(const y of [.76,1.56])piece(a,base+y,10.698,w+.51,.061,.074,'metal',iron);
     for(let r=0;r<=10;r++)piece(a+(r/10-.5)*(w+.47),base+1.14,10.697,.027,.858,.027,'metal',iron);
     for(const s of [-1,1])piece(a+s*(w+.45)/2,base+1.56,10.3,.061,.061,.824,'metal',iron);
    }
   }
   if(i===0||i===2)piece(0,base+3.14,9.99,20.2,.088,.228,'stone',trim);
  }
  const roof=4.27+levels*3.19;
  piece(0,roof,9.85,20.54,.27,.87,'stone',trim);
  piece(0,roof+.21,9.85,20.74,.11,.978,'metal',iron);
 }
 for(let i=0;i<4;i++){
  const x=i%2?16:-16,z=i<2?-16:16,levels=[4,3,3,4][i],roof=4.27+levels*3.19;
  blocks.push({x,z,i});interior(i,x,z);origin(x,z);
  piece(0,.059,0,22,.19,22,'stone',0xbcb8b1);
  piece(0,(roof+4.16)*.5,0,18.72,roof-4.16,18.72,'stone',0x66615e);
  piece(0,roof-.09,0,20,.19,20,'stone');
  for(let j=-10;j<=10;j+=2){
   piece(j,.156,0,.012,.002,22,'matte',0x4f5053);
   piece(0,.156,j,22,.002,.012,'matte',0x4f5053);
  }
  for(let k=0;k<4;k++){
   street(i,x,z,k,levels);
   piece(0,.11,10.92,21.77,.148,.154,'stone');
   piece(-5,roof+.9,4,1.72,1.73,2.76,'metal',0x827d78);
   for(let j=0;j<8;j++)piece(-5,roof+.45+j*.133,5.392,1.45,.048,.039,'metal',ink);
  }
  finish();
 }
 // The avenues outside the fence have planted beds and a second row of lots.
 // Leaf clusters curve around the branch axis and share a cutout leaf atlas.

 function frond(x,y,z,heading,elevation,len,width,tint){
  let b=batches.get('leaf');
  if(!b){b={p:[],n:[],uv:[],col:[],ix:[]};batches.set('leaf',b)}
  const base=b.p.length/3,ax=Math.cos(heading),az=Math.sin(heading);
  const tilt=.7*(random()-.5),atlas=random()>.5;
  color.setHex(tint);
  for(let k=0;k<=3;k++)for(const side of [-1,1]){
   const t=k/3,reach=t*len*Math.cos(elevation),across=side*.5*width;
   const u=x+ax*reach-az*across,v=z+az*reach+ax*across;
   const h=y+t*len*Math.sin(elevation)+across*tilt+Math.sin(t*pi)*len*.19;
   b.p.push(X+cs*u+sn*v,h,Z-sn*u+cs*v);
   const pitch=elevation+(.5-t)*.92;
   b.n.push(-Math.sin(pitch)*(cs*ax+sn*az),Math.cos(pitch),-Math.sin(pitch)*(-sn*ax+cs*az));
   const light=.56+t*.65;
   b.col.push(color.r*light,color.g*light,color.b*light);
   b.uv.push((atlas?.443:0)+(side+1)*.216,t);
   if(k&&side===1){const n=base+2*k;b.ix.push(n-2,n-1,n,n,n-1,n+1)}
  }
 }
 function limb(x,y,z,dx,dy,dz,size){
  const len=Math.hypot(dx,dy,dz);
  const twig=new T.CylinderGeometry(size*.56,size,len,7,1,true);
  twig.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(dx,dy,dz).normalize()));
  piece(x+dx*.5,y+dy*.5,z+dz*.5,1,1,1,'oak',0x67564a,twig);twig.dispose();
 }
 function tree(x,z,h){
  const lean=(random()-.5)*.87;
  limb(x,0,z,lean,.69*h,.12,h*.029);
  for(let k=0;k<12;k++){
   const a=k*2.399,t=k/12,r=h*(.114+.185*random())*(1-.45*t);
   const x0=x+lean*(.57+.42*t),y0=h*(.39+.29*t);
   const dx=r*Math.cos(a),dz=r*Math.sin(a),dy=h*(.15+.12*random());
   limb(x0,y0,z+.09,dx,dy,dz,.069);
   for(let m=0;m<6;m++){
    const p=a+2.4*m,u=x0+dx,v=z+.09+dz,w=y0+dy;
    const spread=h*(.06+random()*.084),lx=spread*Math.cos(p),lz=spread*Math.sin(p),ly=spread*(random()-.2);
    limb(u,w,v,lx,ly,lz,.021);
    for(let j=0;j<4;j++){
     const size=.76+random()*.65;
     frond(u+lx*.6,w+ly*.6,v+lz*.6,p+j*1.59,random()*1.7-.73,size,size*.56,
      [0xc7d18c,0xffffff,0x9eb985,0xa6b28a][(j+k)%4]);
    }
   }
  }
 }
 // Suspended lights at the central crossing. Each cable runs between
 // real corners of the buildings, clear of all four entrances.
 for(let k=0;k<4;k++){
  origin(0,0,pi*k/2);
  const sag=x=>5.97+.014*x*x;
  for(let j=-10;j<10;j++){
   const x=j*.68,y=sag(x),dy=sag(x+.68)-y;
   piece(x+.34,y+dy*.5,6.28,.695,.027,.027,'metal',0x1e2231,cube,Math.atan2(dy,.68));
  }
  for(const x of [-2.32,2.32]){
   piece(x,5.76,6.28,.055,.61,.055,'metal',iron);
   piece(x,4.98,6.28,.51,1.32,.26,'metal',0x191e24);
   piece(x,4.98,6.421,.448,1.245,.055,'metal',0x473820);
   for(let j=0;j<3;j++){
    const y=5.36-.38*j,on=j===(k%2===0?2:0);
    piece(x,y,6.459,.36,.365,.115,'metal',0x11151d);
    piece(x,y,6.535,.266,.266,.091,on?'light':'matte',on?(j===2?0x47ffcd:0xff4424):0x252733,bulb);
    piece(x,y+.155,6.56,.36,.04,.22,'metal',0x212129);
   }
  }
 }
 finish();
 const spike=new T.ConeGeometry(.5,1,5);
 for(let k=0;k<4;k++){
  origin(0,0,k*pi/2);
  piece(0,-.22,59,156,.36,38,'stone');
  piece(0,.251,39,78,.51,.639,'stone',0x928a80);
  piece(0,.545,39,78,.133,.72,'marble',0xbdb6a8);
  for(const y of [.758,2.06,2.21])piece(0,y,39,78,.065,.102,'metal',iron);
  for(let j=0;j<16;j++){
   const u=-39+j*4.875;
   piece(u,1.222,39,.71,2.44,.71,'brick');
   piece(u,.324,39,.81,.65,.81,'stone');
   piece(u,2.412,39,.79,.152,.79,'stone');
   piece(u,2.551,39,.904,.14,.904,'marble',0xbfb79f);
   if(j%2===0){
    piece(u,2.706,39,.373,.16,.373,'metal',iron);
    piece(u,3.035,39,.29,.566,.29,'light',0xffe4a9);
    for(const a of [-1,1])for(const b of [-1,1])piece(u+.146*a,3.02,39+.146*b,.034,.57,.034,'metal',iron);
    piece(u,3.365,39,.58,.18,.58,'metal',iron,cone);
    piece(u,3.52,39,.122,.164,.122,'metal',bronze,bulb);
   }
   for(let r=0;r<21;r++){
    const a=u+.454+r*.198;
    piece(a,1.485,39,.038,1.76,.038,'metal',iron);
    piece(a,2.411,39,.089,.168,.089,'metal',bronze,spike);
   }
  }
  // A raised planting strip runs behind the railing, beyond the collision edge.
  piece(0,.354,40.1,78,.72,1.24,'stone',0x8f876d);
  piece(0,.725,40.1,78,.064,1.14,'matte',0x392f24);
  for(let i=0;i<56;i++){
   const a=(i-27.5)*1.386,h=.46+.6*random();
   if(i%2===0)props.place('shrub',4+k*4+Math.floor(i/14),sn*40.17+cs*a,.665,cs*40.17-sn*a,
    angle+tau*random(),1.16,h*.97,.91,i%3===0?0xe1dbad:0xf9f6ce);
   for(let j=0;j<13;j++){
    const len=.5+random()*.62;
    frond(a+random()*1.32-.66,.72,40.12+(random()-.5)*.5,random()*tau,.28+random()*1.2,
     len,len*.48,[0xc5b585,0xcedcad,0xe7e5ca,0x9dbe84][j%4]);
   }
  }
  for(let j=-3;j<=3;j++)tree(j*11.1+random()*2,42.8+random()*1.5,5.4+random()*3.16);
  finish();
  for(let j=-4;j<=4;j++){
   const a=j*11.91,kind=(k*7+j+9)%3;
   const facade=kind===0?'brick':kind===1?'sandstone':'stone';
   const tint=[0xab7860,0xc4b5a2,0x858d91][kind],edge=kind===0?0xcebd9e:kind===1?0xcacec9:0x697179;
   const floors=4+Math.floor(random()*6),height=3.12*floors,front=49+random()*4.6+Math.max(0,Math.abs(j)-3)*6;
   piece(a,height/2,front+5.25,11.75,height,10.1,facade,tint);
   piece(a,height+.25,front+4.72,12,.54,10.57,'stone',edge);
   piece(a,height+.64,front-.16,11.78,.41,.2,'stone',edge);
   piece(a+1.8,height+1.37,front+3.7,4.02,2.26,4.2,'metal',iron);
   for(let m=0;m<5;m++)piece(a+1.8,height+.84+m*.25,front+1.55,3.82,.08,.18,'metal',0xa59e92);
   if(j%3===0){
    piece(a-2.38,height+2.13,front+2.25,2.64,3.2,2.64,'oak',0x785343,pipe);
    for(let t=0;t<4;t++)piece(a-2.38,height+.89+t*.84,front+2.25,2.69,.09,2.69,'metal',iron,pipe);
    piece(a-2.38,height+3.87,front+2.25,2.93,.44,2.93,'metal',iron,cone);
   }
   for(let m=0;m<floors;m++){
    const y=m*3.12;
    if(kind!==0||m%3===0)piece(a,y+3.02,front+.04,11.87,.19,.44,'stone',edge);
    for(let l=-1;l<=1;l++){
     const u=a+l*3.78,lit=random()>.66,w=kind===2?3.48:2.51;
     piece(u,y+1.62,front+.112,w+.24,2.33,.19,'metal',0x302f2c);
     piece(u,y+1.63,front-.002,w,2.16,.055,'pane',lit?0x916b43:[0x303a41,0x35404a,0x48515b][(l+1+m)%3]);
     if(lit){
      const shade=.38+random()*.48;
      piece(u,y+1.51,front-.048,w-.19,1.91,.021,'light',[0xe2ab73,0x9c694c,0x827b72,0xffd695][Math.floor(random()*4)]);
      piece(u,y+2.55-shade*.5,front-.076,w,shade,.044,'fabric',0x938675);
     }
     for(const s of [-1,1])piece(u+s*w*.23,y+1.62,front-.117,.07,2.22,.09,'metal',iron);
     piece(u,y+2.18,front-.122,w,.087,.096,'metal',iron);
     piece(u,y+.45,front-.09,w+.38,.14,.59,'stone',edge);
     if(kind===1&&m>0&&l===0){
      piece(u,y+.21,front-.58,3.27,.218,1.51,'stone',edge);
      piece(u,y+1.28,front-1.29,3.25,.065,.077,'metal',iron);
      for(let t=-7;t<=7;t++)piece(u+t*.22,y+.785,front-1.29,.035,.99,.04,'metal',iron);
     }
    }
   }
   if(j===-2||j===1||j===4)finish();
  }
 }
 for(const x of [-27,27])for(const z of [-27,-5,5,27]){
  origin(x,z);solid(x,z,.185,.185,6);
  piece(0,2.83,0,.117,5.66,.117,'metal',iron,pipe);
  piece(0,.49,0,.219,.82,.219,'metal',iron,cone);
  piece(0,5.65,0,1.96,.092,.151,'metal',iron);
  for(const s of [-1,1]){
   piece(s*.87,5.54,0,.44,.18,.51,'metal',iron,cone);
   piece(s*.87,5.405,0,.31,.21,.36,'light',warm,bulb);
  }
  const halo=pool(city,6,5,0xffac66,.218);halo.position.set(x,.188,z);
 }
 finish();
 for(const g of [cube,round,pipe,bulb,cone,spike])g.dispose();
 for(const [key,data] of previews){
  const offset=city.children.length;
  batches=data;finish(true);
  props.preview(key,city.children.slice(offset));
 }
 previews.clear();
 const furniture=props.start();
 city.updateMatrixWorld(true);
 city.traverse(o=>{o.matrixAutoUpdate=false});
 sun.castShadow=true;
 sun.shadow.autoUpdate=false;sun.shadow.needsUpdate=true;
 const resolution=renderer.capabilities.maxTextureSize>=4096&&devicePixelRatio<=1.5&&!matchMedia('(pointer:coarse)').matches?4096:2048;
 sun.shadow.mapSize.set(resolution,resolution);
 Object.assign(sun.shadow.camera,{left:-48,right:48,top:48,bottom:-48,near:.2,far:171});
 sun.position.multiplyScalar(1.4);sun.shadow.camera.updateProjectionMatrix();
 sun.shadow.bias=-.00012;sun.shadow.normalBias=.032;sun.shadow.radius=1.6;
 const release=()=>{
  props.dispose();
  sun.shadow.dispose();
  for(const m of new Set([...Object.values(materials),...Object.values(finishMats)])){
   m.map?.dispose();m.normalMap?.dispose();m.dispose();
  }
 };
 release.ready=furniture;
 release.revision=()=>props.revision*2+Number(leafReady);
 return release;
}
