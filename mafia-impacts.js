import * as THREE from 'three';

// Intersect a few rounded volumes in the animated body's coordinates. The
// decorative cap and the empty space around the shoulders aren't targets.
export function groypContact(ray,groyp){
  const body=groyp.body;
  body.updateWorldMatrix(true,true);
  const inverse=body.matrixWorld.clone().invert();
  const local=ray.clone().applyMatrix4(inverse);
  const contact={distance:Infinity,zone:null,side:0};
  const sphere=new THREE.Sphere(new THREE.Vector3(),1),point=new THREE.Vector3();
  function oval(x,y,z,w,h,d,zone){
    const center=new THREE.Vector3(x,y,z),scale=new THREE.Vector3(w,h,d);
    const test=local.clone();
    test.origin.sub(center).divide(scale);
    test.direction.divide(scale).normalize();
    if(!test.intersectSphere(sphere,point))return;
    point.multiply(scale).add(center);
    const distance=local.origin.distanceTo(point);
    if(distance<contact.distance)Object.assign(contact,{distance,zone,side:Math.sign(point.x)});
  }
  const crown=groyp.hat.getWorldPosition(new THREE.Vector3()).applyMatrix4(inverse);
  oval(crown.x,crown.y-.16,crown.z+.017,.25,.205,.26,'head');
  oval(0,.34,0,.37,.46,.30,'body');
  oval(0,.07,0,.36,.28,.27,'body');
  const joint=name=>groyp.bones[name]?.getWorldPosition(new THREE.Vector3()).applyMatrix4(inverse);
  for(const side of ['l','r']){
    for(const [chain,r] of [[['upperarm','lowerarm','hand'],.092],[['thigh','calf','foot'],.115]]){
      const joints=chain.map(name=>joint(name+'_'+side));
      if(!joints.every(Boolean))continue;
      for(let i=1;i<3;i++){
        const a=joints[i-1],b=joints[i],count=Math.max(1,Math.ceil(a.distanceTo(b)/r));
        for(let j=0;j<=count;j++){
          const p=a.clone().lerp(b,j/count);
          oval(p.x,p.y,p.z,r,r,r,'limb');
        }
      }
    }
    if(!groyp.bones.head)oval(side==='l'?.2:-.2,-.34,0,.13,.32,.145,'limb');
  }
  return contact;
}

export function roomBoundary(origin,dir){
  const distance=(p,d,low,high)=>d===0?Infinity:((d>0?high:low)-p)/d;
  return Math.max(0,Math.min(distance(origin.x,dir.x,-5.9,5.9),
    distance(origin.z,dir.z,-7.9,7.9),distance(origin.y,dir.y,0,3.82)));
}

// Fixed-size pools for chips and small dark pocks on crates and masonry.
export function createImpacts(scene){
  const capacity=64;
  const geo=new THREE.IcosahedronGeometry(1,0);
  const marks=new THREE.InstancedMesh(geo,new THREE.MeshBasicMaterial({color:0x1c1211}),capacity);
  const chips=new THREE.InstancedMesh(geo,new THREE.MeshBasicMaterial(),capacity);
  scene.add(chips,marks);
  marks.frustumCulled=chips.frustumCulled=false;
  const particles=[],dummy=new THREE.Object3D();
  let next=0;
  function clear(){
    marks.count=chips.count=particles.length=next=0;
  }
  function emit(point,dir,wood){
    dummy.position.copy(point).addScaledVector(dir,.005);
    dummy.scale.setScalar(.025);
    dummy.updateMatrix();
    marks.setMatrixAt(next,dummy.matrix);
    marks.count=Math.min(capacity,marks.count+1);
    marks.instanceMatrix.needsUpdate=true;
    next=(next+1)%capacity;
    for(let i=0;i<6;i++){
      const velocity=new THREE.Vector3().randomDirection().addScaledVector(dir,-1.2);
      velocity.y+=1;
      particles.push({pos:point.clone(),velocity,life:.3,color:wood?0xc79364:0xb2aba3});
    }
    if(particles.length>capacity)particles.splice(0,particles.length-capacity);
  }
  function update(dt){
    if(!particles.length)return;
    chips.count=0;
    for(let i=particles.length-1;i>=0;i--){
      const chip=particles[i];
      chip.life-=dt;
      if(chip.life<=0){particles.splice(i,1);continue}
      chip.velocity.y-=8*dt;
      chip.pos.addScaledVector(chip.velocity,dt);
      dummy.position.copy(chip.pos);
      dummy.rotation.set(chip.life*14,i,0);
      dummy.scale.set(.015,.031,.011).multiplyScalar(chip.life/.3);
      dummy.updateMatrix();
      chips.setMatrixAt(chips.count,dummy.matrix);
      chips.setColorAt(chips.count++,new THREE.Color(chip.color));
    }
    chips.instanceMatrix.needsUpdate=true;
    if(chips.instanceColor)chips.instanceColor.needsUpdate=true;
  }
  clear();
  return {emit,clear,update,dispose(){marks.dispose();chips.dispose()}};
}
