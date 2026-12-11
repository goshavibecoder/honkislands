import * as THREE from 'three';

const TAU = 2 * Math.PI;
const profiles = {
  'goat-mountain': {
    ground: /^(Faceted_mountain_(?!cloud)|Angular_flank_rock)/,
    cover: /^(Faceted_mountain_(?!cloud)|Angular_flank_rock|Loose_foothill_stone|Gatehouse_roof)/,
    trees: [[-5.5,8.4,2.8],[-7,7.8,2],[-8.6,5.4,2.6],[-6.6,4.9,1.5],[7.4,-5.4,2.6],[8.9,-4.5,1.8],[6.1,-7.1,2.1],[4.3,-8.2,1.5],[-9.4,1.5,2.3]],
    extent: 21, ceiling: 24
  },
  citadel: {
    ground: /^Courtyard_inset_square_paver|^Irregular_island_plateau$/,
    cover: /^(Courtyard_inset_square_paver|Irregular_island_plateau|Tier_parapet_merlon|Side_tower_thick_coping|Stepped_tower_roof|Facade_cornice_recessed_shadow_band)/,
    trees: [[-3.2,6.2,2.1],[3.3,6.4,2.7],[4.9,5.9,1.6],[-7.3,4.8,2.2],[8.4,3.8,2.1]],
    shelter: [-4.7,-4.3,4.7,1.8,3.5], extent: 17, ceiling: 20
  },
  arena: {
    ground: /^Island_continuous_grassy_top/,
    cover: /^(Island_continuous_grassy_top|Dense_island_garden_shrub|Exterior_oval_carved_upper_cornice|Top_square_stone_parapet_post|Royal_rear_red_pitched_roof|Arena_complete_sand_floor)/,
    trees: [[-12.5,1.8,2.3],[-11.8,3.8,1.7],[12.3,-2.4,2.1],[11.9,-4,1.6],[-4.9,9.7,1.9]],
    shelter: [4.2,2,9,7,3.5], extent: 19, ceiling: 17
  },
  'arcade-district': {
    ground: /^Arcade_track_island$/,
    cover: /^(Arcade_track_island$|Entrance_upper_header)/,
    trees: [[-2.4,6.25,1.25],[2.4,6.25,1.55],[-2.7,-6.15,1.3],[2.6,-6.15,1.6]],
    indoor: [[-1.4,.055,1.6,1.35]],
    shelter: [-3.8,-5.4,3.8,5.4,3.75], extent: 18, ceiling: 13
  },
  carnival: {
    cover: /^Upper_gallery_concrete_crown/,
    indoor: [[-3.55,.018,4.32,2.65],[2.9,.018,3.7,1.35]],
    shelter: [-9,-9,9,9,12.2], extent: 17, ceiling: 18
  },
  honkhub: {
    cover: /^(Castle_royal_blue_dome|Castle_storey_cornice|Castle_terrace_planter|Library_stone_bridge_deck|Castle_window_sill)/,
    indoor: [[-.75,.61,3.78,.53]],
    shelter: [-3.25,-2.1,6.5,6.48,4.12], extent: 23, ceiling: 23
  }
};

function seeded(seed) {
  return () => ((seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296);
}

function paintedMesh(positions, colors, name) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({name, vertexColors:true, roughness:.92}));
  mesh.name = name;
  return mesh;
}

// Sample the exposed faces before the viewer merges the original named meshes.
function snowCover(meshes, slug) {
  const positions = [], colors = [];
  const tri = new THREE.Triangle(), normal = new THREE.Vector3(), color = new THREE.Color();
  const ice = new THREE.Color(0xa8cadd), powder = new THREE.Color(0xf4faff);
  for (const mesh of meshes) {
    const {index, attributes:{position}} = mesh.geometry;
    const corners = [tri.a,tri.b,tri.c];
    for (let i=0; i<(index?.count ?? position.count); i+=3) {
      corners.forEach((p,k) => p.fromBufferAttribute(position,index ? index.getX(i+k) : i+k).applyMatrix4(mesh.matrixWorld));
      tri.getNormal(normal);
      const threshold = mesh.name.startsWith('Castle_royal_blue_dome') ? .79 : .47;
      if (normal.y < threshold) continue;
      color.copy(ice).lerp(powder,THREE.MathUtils.smoothstep(normal.y,.46,.96));
      for (const p of corners) {
        positions.push(p.x,p.y+.003,p.z);
        color.toArray(colors,colors.length);
      }
    }
  }
  const cover = paintedMesh(positions,colors,'Wind-packed snow');
  // Painted lanes, rugs and machine floors sit very close to the foundations.
  // Cut out the entire indoor footprint on the arcade and server hall bases.
  const dryFloor = slug==='arcade-district' || slug==='citadel';
  const shelter=profiles[slug].shelter;
  cover.material.polygonOffset=true;
  cover.material.polygonOffsetFactor=-1;
  cover.material.polygonOffsetUnits=-1;
  cover.material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 snowPoint;\n' + shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsnowPoint = (modelMatrix * vec4(position,1.)).xyz;');
    shader.fragmentShader = 'varying vec3 snowPoint;\n' + shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float wind = sin(snowPoint.x*2.4 + snowPoint.z*.68 + .8*sin(snowPoint.z*1.5));
      float drift = smoothstep(-.75,.85,wind);
      diffuseColor.rgb *= mix(vec3(.79,.88,.97),vec3(1.),drift);`);
    if (dryFloor) {
      const [x0,z0,x1,z1,y] = shelter.map(n=>n.toFixed(2));
      shader.fragmentShader = shader.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
        if(snowPoint.y < ${y} && snowPoint.x > ${x0} && snowPoint.x < ${x1} && snowPoint.z > ${z0} && snowPoint.z < ${z1}) discard;`);
    }
  };
  cover.material.customProgramCacheKey = () => 'winter-cover-'+slug;
  return cover;
}

// Each bough has a shaded underside, a folded ridge and a smaller snow pillow.
// All branches on an island share one pair of vertex buffers.
function growFir(positions, colors, x,y,z, height, snowy, random, ornaments) {
  const vertex = (r,a,h) => [x+height*r*Math.cos(a), y+height*h, z+height*r*Math.sin(a)];
  const shades = [0x164f4d,0x1f6557,0x307962,0x428571].map(c=>new THREE.Color(c));
  const deep = new THREE.Color(0x163f3b), bark = new THREE.Color(0x765341);
  const white = new THREE.Color(0xe5f5ff), blue = new THREE.Color(0xb6d7e9);
  function face(a,b,c,tint) {
    positions.push(...a,...b,...c);
    for(let k=0;k<3;k++) tint.toArray(colors,colors.length);
  }
  for(let j=0;j<8;j++) {
    const a=j*TAU/8, b=(j+1)*TAU/8;
    const p=vertex(.038,a,0), q=vertex(.038,b,0), u=vertex(.026,a,.62), v=vertex(.026,b,.62);
    face(p,u,q,bark); face(q,u,v,bark);
  }
  for(let level=0;level<8;level++) {
    const t=level/8, count=11-Math.floor(level*.65), base=.22+t*.80, phase=random()*TAU;
    for(let j=0;j<count;j++) {
      const a=j*TAU/count+phase, reach=(.31-.27*t)*(.9+random()*.2);
      const end=base-(.07-.045*t)*(.7+random()*.5), spread=TAU/count*.73;
      const top=vertex(.008,a,base+.16*(1-t)+.045);
      const left=vertex(reach*.76,a-spread,end+.026), right=vertex(reach*.76,a+spread,end+.026);
      const tip=vertex(reach,a,end), ridge=vertex(reach*.56,a,base+.045);
      const tint=shades[(j+level)%shades.length];
      face(top,ridge,left,tint); face(top,right,ridge,tint);
      face(ridge,tip,left,tint); face(ridge,right,tip,tint);
      face(left,tip,right,deep);
      if(snowy) {
        const mid=vertex(reach*.52,a,base+.063), tipSnow=vertex(reach*.91,a,end+.017);
        const wingL=vertex(reach*.70,a-spread*.78,end+.049), wingR=vertex(reach*.70,a+spread*.78,end+.049);
        const crown=vertex(.015,a,base+.16*(1-t)+.052);
        face(crown,mid,wingL,white); face(crown,wingR,mid,white);
        face(mid,tipSnow,wingL,blue); face(mid,wingR,tipSnow,white);
      }
      if(ornaments && j%2===level%2 && level<7) ornaments.push(vertex(reach*.96,a,end-.013));
    }
  }
}

function starGeometry(radius) {
  const points = [];
  const rim = Array.from({length:10},(_,i) => {
    const a=Math.PI/2+i*Math.PI/5, r=i%2 ? radius*.44 : radius;
    return [r*Math.cos(a), r*Math.sin(a), 0];
  });
  for(let i=0;i<10;i++){
    const a=rim[i], b=rim[(i+1)%10];
    points.push(0,0,radius*.36,...a,...b,0,0,-radius*.36,...b,...a);
  }
  const geo=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  geo.computeVertexNormals();
  return geo;
}

function snowfall(profile) {
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const count=matchMedia('(pointer:coarse)').matches ? 2200 : 4200;
  const random=seeded(1997), positions=[], speeds=[];
  for(let i=0;i<count;i++) {
    positions.push((random()-.5)*2*profile.extent, random()*profile.ceiling, (random()-.5)*2*profile.extent);
    speeds.push(.75+random()*.91);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('speed',new THREE.Float32BufferAttribute(speeds,1));
  const [x0,z0,x1,z1,roof]=profile.shelter ?? [0,0,0,0,-10];
  const uniforms={t:{value:0},height:{value:profile.ceiling},viewport:{value:600},
    room:{value:new THREE.Vector4(x0,z0,x1,z1)},roof:{value:roof}};
  const material=new THREE.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      attribute float speed;
      uniform float t, height, viewport, roof;
      uniform vec4 room;
      varying float opacity;
      void main(){
        vec3 p=position;
        p.y=mod(p.y-t*speed,height)-.2;
        p.x+=.70*sin(p.z*.65+t*.52)+.35*sin(p.y*.48+t*.39);
        p.z+=.18*sin(p.x*.65+t*.37);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(viewport*(.014+.009*speed)/max(.45,-mv.z),1.2,7.);
        opacity=.91*smoothstep(.28,1.45,-mv.z)*smoothstep(-.18,.18,p.y);
        if(p.x>room.x && p.x<room.z && p.z>room.y && p.z<room.w && p.y<roof) opacity=0.;
      }`,
    fragmentShader:`
      varying float opacity;
      void main(){
        float a=(1.-smoothstep(.20,.50,length(gl_PointCoord-.5)))*opacity;
        if(a<.025) discard;
        gl_FragColor=vec4(.90,.96,1.,a);
        #include <colorspace_fragment>
      }`});
  const points=new THREE.Points(geometry,material);
  points.name='Outdoor snowfall'; points.frustumCulled=false; points.visible=!reduced;
  points.raycast=()=>{}; // Weather particles must never block interaction rays.
  return {points,update(dt,viewport){uniforms.t.value+=dt;uniforms.viewport.value=viewport;}};
}

export function prepareWinter(root,slug) {
  const profile=profiles[slug], grounds=[], surfaces=[];
  root.updateMatrixWorld(true);
  root.traverse(o=>{
    if(!o.isMesh) return;
    if(profile.ground?.test(o.name)) grounds.push(o);
    if(profile.cover.test(o.name) || o.name==='Balloon_access_walkway') surfaces.push(o);
  });
  const group=new THREE.Group(), extraBoxes=[], random=seeded(574);
  group.name='Winter on '+slug;
  // All seasonal geometry is authored in world space, including imported Z-up models.
  root.add(group);
  group.matrix.copy(root.matrixWorld).invert().decompose(group.position,group.quaternion,group.scale);
  group.add(snowCover(surfaces,slug));
  const positions=[],colors=[],ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0);
  const gold=new THREE.MeshStandardMaterial({name:'Gilded tree stars',color:0xffd265,emissive:0xffa936,emissiveIntensity:.35,metalness:.38,roughness:.32});
  const baubles=[0xed3c56,0xffcf58,0x40b3d7].map(color=>new THREE.MeshStandardMaterial({name:'Glass bauble',color,emissive:color,emissiveIntensity:.18,metalness:.35,roughness:.22}));
  const lights=[];
  const bulb=new THREE.IcosahedronGeometry(1,1);
  function tree(x,y,z,height,snowy,festive,solid=true) {
    const ornaments=festive ? [] : null;
    growFir(positions,colors,x,y,z,height,snowy,random,ornaments);
    if(solid) {
      const r=height*.125;
      extraBoxes.push(new THREE.Box3(new THREE.Vector3(x-r,y,z-r),new THREE.Vector3(x+r,y+height*.8,z+r)));
    }
    if(!festive) return;
    ornaments.forEach((p,i)=>{
      lights.push([...p,height*.115]);
      const mesh=new THREE.Mesh(bulb,baubles[i%3]); mesh.position.fromArray(p); mesh.scale.setScalar(height*.020); group.add(mesh);
    });
    const star=new THREE.Mesh(starGeometry(.097*height),gold);
    star.position.set(x,y+height*1.047,z);lights.push([...star.position.toArray(),height*.29]);star.rotation.y=.22;group.add(star);
  }
  for(const [i,[x,z,h]] of (profile.trees ?? []).entries()) {
    ray.set(new THREE.Vector3(x,32,z),down);
    const hit=ray.intersectObjects(grounds,false)[0];
    if(hit) tree(x,hit.point.y,z,h,true,i%3===0);
  }
  for(const [x,y,z,h] of profile.indoor ?? []) {
    const base=new THREE.Mesh(new THREE.CylinderGeometry(h*.105,h*.085,h*.15,12),gold);
    base.position.set(x,y+h*.075,z);group.add(base);
    tree(x,y+h*.15,z,h,false,true,h>1);
  }
  // The castle's blue-and-gold turrets have a pair of planted balconies.
  if(slug==='honkhub') {
    for(const x of [-2.16,5.43]) tree(x,4.31,5.36,1.45,true,true,false);
  }
  // Two snow-topped potted spruces on the far corners of each landing deck.
  const pad=root.getObjectByName('Balloon_boarding_deck');
  if(pad) for(const sign of [-1,1]) {
    const p=pad.localToWorld(new THREE.Vector3(sign*1.70,.015,1.45));
    const pot=new THREE.Mesh(new THREE.CylinderGeometry(.235,.18,.35,12),gold);
    pot.position.copy(p);pot.position.y+=.175;group.add(pot);
    tree(p.x,p.y+.35,p.z,1.25,true,false);
  }
  // Branch triangles share their edges across the folded boughs.
  winterHorizon(positions,colors,slug.charCodeAt(0)*37+slug.length);
  const glow=treeLights(lights);group.add(glow.points);
  const firs=paintedMesh(positions,colors,'Spruce needles and snow pillows');
  firs.material.side=THREE.DoubleSide;
  group.add(firs);
  group.updateWorldMatrix(true,true);
  const weather=snowfall(profile);
  root.add(weather.points);
  weather.points.matrix.copy(root.matrixWorld).invert().decompose(weather.points.position,weather.points.quaternion,weather.points.scale);
  return {extraBoxes,update(dt,height){weather.update(dt,height);glow.update(dt,height)}};
}
// Distant, non-walkable satellites. Share the spruce vertex buffer and material.
function winterHorizon(positions,colors,seed) {
  const rand=seeded(seed);
  const stone=[0x626588,0x74799c,0x505879,0x828eac].map(c=>new THREE.Color(c));
  const powder=new THREE.Color(0xeaf7ff), ice=new THREE.Color(0x9ec7e3);
  function face(a,b,c,tint){
    positions.push(...a,...b,...c);
    for(let k=0;k<3;k++) tint.toArray(colors,colors.length);
  }
  for(let n=0;n<9;n++){
    const angle=(n+rand()*.5)*TAU/9, distance=64+rand()*34;
    const x=Math.cos(angle)*distance,z=Math.sin(angle)*distance;
    const y=rand()*19-8,r=2.4+rand()*4.6;
    const rings=[[1,0],[1.04,-.11],[.81,-.52],[.49,-1.04],[.06,-1.56]].map(([radius,h],j)=>
      Array.from({length:11},(_,i)=>{
        const a=i*TAU/11+j*.065, w=r*radius*(.87+.24*rand());
        return [x+w*Math.cos(a)+j*j*.008*r,y+r*(h-(j>1?.27:.035)*rand()),z+w*Math.sin(a)];
      }));
    for(let i=0;i<11;i++){
      const k=(i+1)%11;
      face([x,y,z],rings[0][k],rings[0][i],powder);
      for(let j=0;j<4;j++){
        const a=rings[j],b=rings[j+1];
        face(a[i],a[k],b[i],j?stone[Math.floor(rand()*4)]:powder);
        face(b[i],a[k],b[k],j?stone[Math.floor(rand()*3)]:ice);
      }
      face([x+r*.13,y-r*1.9,z],rings[4][i],rings[4][k],stone[2]);
    }
    for(const [dx,dz,h] of [[-.23,0,1.25],[.28,.22,.81],[.31,-.36,.59]])
      growFir(positions,colors,x+r*dx,y-.04*r,z+r*dz,r*h,true,rand,null);
  }
}

// Single transparent draw for the warm haloes around ornaments and stars.
function treeLights(lights){
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(lights.flatMap(p=>p.slice(0,3)),3));
  geometry.setAttribute('radius',new THREE.Float32BufferAttribute(lights.map(p=>p[3]),1));
  const uniforms={time:{value:0},viewport:{value:720}};
  const material=new THREE.ShaderMaterial({
    uniforms, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    vertexShader:`
      attribute float radius;
      uniform float time,viewport;
      varying float strength;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        float d=max(.1,-p.z);
        strength=(.72+.22*sin(time*2.1+position.y*13.+position.x*3.))*smoothstep(.4,1.6,d);
        p.z+=radius*.20;
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(radius*viewport*projectionMatrix[1][1]/d,1.,120.);
      }`,
    fragmentShader:`
      varying float strength;
      void main(){
        float r=length(gl_PointCoord-.5)*2.;
        float light=pow(max(0.,1.-r),3.);
        gl_FragColor=vec4(1.,.66,.25,light*strength*.52);
      }`
  });
  const points=new THREE.Points(geometry,material);
  points.raycast=()=>{};
  points.name='Spruce candlelight';
  const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
  return {points,update(dt,height){
    if(!still) uniforms.time.value+=dt;
    uniforms.viewport.value=height;
  }};
}
