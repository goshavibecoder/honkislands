import * as THREE from 'three';
import {batchRideMeshes} from './ride-performance.js?v=59';

export function makeSummitGear(deck) {
 const mat=color=>new THREE.MeshStandardMaterial({color,roughness:.42,metalness:.16});
 const teal=mat(0x068492),navy=mat(0x193457),gold=mat(0xffb338),oak=mat(0xb85429),red=mat(0xbb223e),cream=mat(0xffeecb);
 const skis=new THREE.Group(),sled=new THREE.Group(),runners=[],poles=[];
 deck.add(skis,sled);
 const box=(g,m,x,y,z,w,h,d)=>{
  const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);g.add(o);return o;
 };
 function tube(g,m,r,points){
  const path=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
  g.add(new THREE.Mesh(new THREE.TubeGeometry(path,20,r,8,false),m));
 }
 for(const side of [-1,1]){
  const ski=new THREE.Group(),pole=new THREE.Group();
  skis.add(ski,pole);ski.position.x=.168*side;
  runners.push(ski);poles.push(pole);
  const geo=new THREE.BoxGeometry(.112,.042,2.04,1,1,36);
  const p=geo.attributes.position;
  for(let i=0;i<p.count;i++){
   const z=p.getZ(i),tip=Math.max(0,z-.77);
   p.setXYZ(i,p.getX(i)*(1+.21*z*z-.37*(tip/.25)**3),
    p.getY(i)+.033+tip*tip*2.18+.52*Math.min(0,z+.8)**2,z);
  }
  geo.computeVertexNormals();ski.add(new THREE.Mesh(geo,teal));
  box(ski,cream,0,.057,0,.023,.006,1.55);
  for(const z of [-.66,.57,.65])box(ski,gold,0,.062,z,.115,.005,.043);
  box(ski,navy,0,.083,.04,.16,.054,.31);
  box(ski,gold,0,.116,-.10,.154,.04,.046);
  box(pole,navy,0,-.42,0,.015,.92,.015);
  box(pole,gold,0,0,0,.032,.14,.032);
  const basket=new THREE.Mesh(new THREE.CylinderGeometry(.048,.048,.015,10),teal);
  basket.position.y=-.79;pole.add(basket);
  const x=.267*side;
  tube(sled,oak,.034,[[x,.05,-.72],[x,.05,.36],[x,.09,.61],[x,.28,.78],[x,.42,.69],[x,.395,.52]]);
  box(sled,navy,x,.025,-.17,.057,.024,1.04);
  for(const z of [-.46,-.075])box(sled,oak,x,.182,z,.05,.265,.049);
  box(sled,gold,x,.295,-.27,.057,.045,.64);
  batchRideMeshes(ski);batchRideMeshes(pole);
 }
 for(let i=-2;i<=2;i++)box(sled,i%2?oak:gold,i*.113,.314,-.275,.103,.048,.62);
 box(sled,red,0,.35,-.25,.54,.04,.55);
 box(sled,oak,0,.108,.20,.565,.045,.31);
 tube(sled,gold,.025,[[-.27,.4,.57],[0,.42,.59],[.27,.4,.57]]);
 batchRideMeshes(sled);
 const ropes=[-1,1].map(side=>{
  const rope=new THREE.Mesh(new THREE.CylinderGeometry(.012,.012,1,8),red);
  const anchor=new THREE.Vector3(side*.267,.4,.57);
  sled.add(rope);
  return {rope,anchor};
 });
 return {skis,sled,runners,poles,ropes};
}
