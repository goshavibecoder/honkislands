import * as THREE from 'three';

// One continuous spherical field, baked once into six adjoining cube faces.
// The background uses world directions: no cursor, camera-position or time input.
export const skyFragment = `
precision highp float;
varying vec3 vSkyDirection;
float hash3(vec3 p) {
 p=fract(p*.1031);p+=dot(p,p.yzx+33.33);
 return fract((p.x+p.y)*p.z);
}
float noise3(vec3 p) {
 vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),
                mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),
                mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z);
}
float fbm(vec3 p) {
 float n=0.,a=.56;
 for(int i=0;i<5;i++){n+=a*noise3(p);p=p*2.03+vec3(7.13,3.71,9.37);a*=.49;}
 return n;
}
// Sampling along a unit circle keeps the mountain range continuous at north.
float ridge(vec2 az,float frequency,float seed){
 vec3 p=vec3(az*frequency,seed);
 float broad=noise3(p),crags=1.-abs(2.*noise3(p*2.7)-1.);
 return .64*broad+.23*crags+.13*noise3(p*8.1);
}

vec3 skyColor(vec3 direction) {
 vec3 d=normalize(direction);
 float y=d.y;
 vec2 az=d.xz/max(length(d.xz),.0001);
 vec3 sun=normalize(vec3(-.49,.28,1.));
 float alignment=max(0.,dot(d,sun));
 vec3 zenith=vec3(.30,.46,.65),horizon=vec3(.83,.89,.94);
 vec3 sky=mix(horizon,zenith,smoothstep(-.04,.82,y));
 // Flatten the cloud noise vertically to form long bands of snow cloud.
 vec3 air=d*vec3(3.2,7.8,3.2)+vec3(11.9,4.7,21.5);
 float broad=fbm(air),wisps=fbm(air*2.8+vec3(8.,3.,17.));
 float cloud=smoothstep(.37,.70,broad*.82+wisps*.18);
 float light=clamp(.57+3.5*(fbm(air+sun*.32)-broad),.05,1.);
 vec3 bank=mix(vec3(.46,.56,.71),vec3(.89,.93,.97),light);
 sky=mix(sky,bank,cloud*.93);
 // A low, diffuse winter sun is dimmed by thicker cloud cover.
 sky=mix(sky,vec3(1.,.92,.82),pow(alignment,18.)*(.54-.31*cloud));
 sky=mix(sky,vec3(1.,.97,.89),(.68-.45*cloud)*smoothstep(.9982,.99945,alignment));

 float farHeight=-.065+.205*ridge(az,3.5,17.);
 float crest=-.135+.225*ridge(az,4.2,4.2);
 vec2 tangent=vec2(-az.y,az.x);
 float depth=clamp(crest-y,0.,.36);
 vec2 face=az+tangent*depth*(.38+.35*noise3(vec3(az*9.,4.)));
 float slope=(ridge(face+tangent*.007,4.2,4.2)-ridge(face,4.2,4.2))*19.;
 vec3 distant=mix(vec3(.64,.74,.85),vec3(.86,.91,.96),smoothstep(farHeight-.075,farHeight,y));
 sky=mix(sky,distant,1.-smoothstep(farHeight-.0015,farHeight+.0015,y));
 // Snow settles in hollows between the rock faces below each ridge.
 float rock=fbm(vec3(face*60.,y*29.));
 float snow=smoothstep(.11,.87,.44+slope*.35+(rock-.42)*1.35+.24*exp(-14.*depth));
 vec3 mountain=mix(vec3(.48,.59,.72),vec3(.89,.94,.98),snow);
 sky=mix(sky,mountain,1.-smoothstep(crest-.0015,crest+.0015,y));

 // A sea of mist lies below the floating islands, softening the lower slopes.
 float sea=1.-smoothstep(-.19,-.055+.10*(wisps-.5),y);
 vec3 mist=mix(vec3(.66,.76,.87),vec3(.94,.96,.99),smoothstep(.34,.68,fbm(d*6.8+vec3(3.,15.,7.))));
 return mix(sky,mist,sea);
}
void main(){
 vec3 col=skyColor(vSkyDirection);
 gl_FragColor=vec4(pow(col,vec3(2.2)),1.);
 #include <colorspace_fragment>
}
`;

export function createPanoramicSky(renderer){
 const target=new THREE.WebGLCubeRenderTarget(768,{
  type:THREE.UnsignedByteType,colorSpace:THREE.SRGBColorSpace,
  generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter,
  depthBuffer:false
 });
 const material=new THREE.ShaderMaterial({
  side:THREE.BackSide,depthWrite:false,toneMapped:false,
  vertexShader:`varying vec3 vSkyDirection;void main(){vSkyDirection=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:skyFragment
 });
 const geometry=new THREE.SphereGeometry(100,48,32),sphere=new THREE.Mesh(geometry,material);
 const scene=new THREE.Scene();scene.add(sphere);
 const camera=new THREE.CubeCamera(.1,200,target);
 const previous=renderer.getRenderTarget();camera.update(renderer,scene);renderer.setRenderTarget(previous);
 geometry.dispose();material.dispose();
 return target;
}
