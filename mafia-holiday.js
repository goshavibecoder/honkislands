import * as THREE from 'three';
import {batchRideMeshes} from './ride-performance.js?v=59';

const TAU = Math.PI * 2;

function fabric(color, emissive) {
  return new THREE.MeshStandardMaterial({color, emissive, roughness: .96});
}

function place(parent, geometry, material, x, y, z) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

export function createGroypSantaHat() {
  const hat = new THREE.Group();
  hat.name = 'Groyp Santa hat';
  const velvet = fabric(0xc42139, 0x640915);
  const fur = fabric(0xfff4dd, 0x544c40);

  // Cross sections turn with the fold so the stocking curls down to the bobble.
  const rings = [
    [0, 0, .202, 0], [0, .075, .197, .05], [.012, .15, .167, .18],
    [.039, .217, .133, .38], [.084, .274, .099, .69], [.137, .305, .071, 1.15],
    [.19, .307, .047, 1.78], [.231, .278, .029, 2.37], [.25, .228, .006, 2.86]
  ];
  const vertices = [], indices = [], sides = 32;
  for (const [cx, cy, radius, bend] of rings) {
    for (let i = 0; i < sides; i++) {
      const a = i * TAU / sides, pleat = radius * (1 + .028 * Math.cos(6 * a + bend));
      vertices.push(cx + pleat * Math.cos(a) * Math.cos(bend),
        cy - pleat * Math.cos(a) * Math.sin(bend), pleat * Math.sin(a));
    }
  }
  for (let j = 0; j < rings.length - 1; j++) {
    for (let i = 0; i < sides; i++) {
      const a = j * sides + i, b = j * sides + (i + 1) % sides;
      indices.push(a, a + sides, b, b, a + sides, b + sides);
    }
  }
  const cloth = new THREE.BufferGeometry();
  cloth.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  cloth.setIndex(indices);
  cloth.computeVertexNormals();
  place(hat, cloth, velvet, 0, 0, 0);
  const cuff = new THREE.LatheGeometry([[0,-.036],[.198,-.037],[.216,-.022],
    [.218,.014],[.21,.043],[.192,.053],[.172,.045]].map(([x,y])=>new THREE.Vector2(x,y)),32);
  place(hat, cuff, fur, 0, 0, 0);
  const pom = place(hat, new THREE.IcosahedronGeometry(.061, 2), fur, .251, .207, 0);
  pom.scale.y = 1.08;
  batchRideMeshes(hat);
  return hat;
}

export function decorateMafiaRoom(scene, barrels) {
  const decor = new THREE.Group();
  decor.name = 'Christmas garlands and wreaths';
  scene.add(decor);
  const pine = fabric(0x21563c, 0x0a2417);
  const leaf = fabric(0x367857, 0x113321);
  const velvet = fabric(0xd93143, 0x73101c);
  const gold = new THREE.MeshStandardMaterial({
    color: 0xf5bc55, emissive: 0x66401a, metalness: .46, roughness: .32
  });
  const lights = [0xffdf96, 0xff6b55, 0x83dbbf].map(color => new THREE.MeshBasicMaterial({color}));
  const bulb = new THREE.SphereGeometry(1, 8, 6);
  const twig = new THREE.ConeGeometry(1, 1, 6);
  const ornament = (x,y,z,r,material) => place(decor, bulb, material,x,y,z).scale.set(r,r*1.15,r);

  function swag(x1,z1,x2,z2,sag) {
    const point = t => new THREE.Vector3(
      THREE.MathUtils.lerp(x1,x2,t), 3.62 - 4*sag*t*(1-t), THREE.MathUtils.lerp(z1,z2,t)
    );
    const curve = new THREE.CatmullRomCurve3([0,.25,.5,.75,1].map(point));
    place(decor,new THREE.TubeGeometry(curve,18,.035,5,false),pine,0,0,0);
    for (let i=1; i<12; i++) {
      const p = point(i/12);
      const lamp = place(decor,bulb,lights[(i%4===0)?1:(i%4===2)?2:0],p.x,p.y-.075,p.z);
      lamp.scale.set(.045,.075,.045);
    }
  }
  for (let i=0; i<3; i++) {
    const from=2*i/3-1, to=2*(i+1)/3-1;
    for (const x of [-5.27,5.27]) swag(x,7.52*from,x,7.52*to,.48);
    for (const z of [-7.52,7.52]) swag(5.27*from,z,5.27*to,z,.30);
  }

  function wreath(x,z,facing) {
    const y=2.6;
    place(decor,new THREE.TorusGeometry(.48,.125,8,36),pine,x,y,z);
    for (let i=0;i<36;i++) {
      const a=i*TAU/36, radius=i%2?.50:.43;
      const sprig=place(decor,twig,i%2?pine:leaf,x+radius*Math.cos(a),y+radius*Math.sin(a),z+.095*facing);
      sprig.scale.set(.094,.33,.073);
      sprig.rotation.z=a-1.05;
      if(i%3===1) ornament(x+.47*Math.cos(a),y+.47*Math.sin(a),z+.205*facing,.049,i%2?gold:velvet);
    }
    const bowY=y+.48, bowZ=z+.23*facing;
    for(const side of [-1,1]) {
      const loop=place(decor,bulb,velvet,x+.138*side,bowY+.03,bowZ);
      loop.scale.set(.16,.093,.064);
      loop.rotation.z=side*.31;
      const tail=place(decor,new THREE.BoxGeometry(.095,.26,.03),velvet,x+.09*side,bowY-.12,bowZ);
      tail.rotation.z=side*.4;
    }
    ornament(x,bowY,bowZ+.04*facing,.074,gold);
  }
  for (const x of [-3.8,3.8]) wreath(x,-7.72,1);
  for (const x of [-2.32,2.32]) wreath(x,7.69,-1);

  const outline = new THREE.Shape();
  for (let i=0; i<10; i++) {
    const a=i*TAU/10, radius=i%2?.05:.115;
    const x=radius*Math.sin(a), y=radius*Math.cos(a);
    if(i===0) outline.moveTo(x,y);
    else outline.lineTo(x,y);
  }
  outline.closePath();
  const star = new THREE.ExtrudeGeometry(outline,{depth:.028,bevelEnabled:false});
  // Stand the little firs on existing barrels to keep the aisles clear.
  for (const [x,z] of barrels) {
    place(decor,new THREE.CylinderGeometry(.18,.14,.24,12),velvet,x,1.17,z);
    place(decor,new THREE.CylinderGeometry(.18,.17,.035,12),gold,x,1.23,z);
    for (let tier=0; tier<4; tier++) {
      const y=1.28+tier*.22, radius=.36-tier*.059;
      place(decor,new THREE.ConeGeometry(radius,.45,12),tier%2?leaf:pine,x,y+.225,z);
      for (let i=0; i<8; i++) {
        const a=i*TAU/8+tier*.43;
        ornament(x+radius*.89*Math.cos(a),y+.052,z+radius*.89*Math.sin(a),
          .032,i%2?velvet:lights[0]);
      }
    }
    place(decor,star,lights[0],x,2.4,z).rotation.y=Math.atan2(-x,-z);
  }
  batchRideMeshes(decor);
}
