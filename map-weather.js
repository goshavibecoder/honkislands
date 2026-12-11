// Snow drifts across the map independently of the six clickable island sprites.
const canvas = document.getElementById('map-snow');
const map = canvas.parentElement;
const ctx = canvas.getContext('2d');
const motion = matchMedia('(prefers-reduced-motion: reduce)');

function snowSprite(crystal) {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 40;
  const brush = tile.getContext('2d');
  brush.translate(20,20);
  const glow = brush.createRadialGradient(0,0,0,0,0,19);
  glow.addColorStop(0,'rgba(255,255,255,.96)');
  glow.addColorStop(.28,'rgba(246,253,255,.85)');
  glow.addColorStop(1,'rgba(236,249,255,0)');
  brush.fillStyle = glow;
  brush.fillRect(-20,-20,40,40);
  if (crystal) {
    brush.lineWidth = 2.2;
    brush.lineCap = 'round';
    brush.strokeStyle = '#f5fbff';
    for (let arm=0; arm<6; arm++) {
      brush.beginPath();
      brush.moveTo(0,0); brush.lineTo(0,-15);
      for (const y of [-7,-11]) {
        brush.moveTo(-3.1,y-2.6); brush.lineTo(0,y); brush.lineTo(3.1,y-2.6);
      }
      brush.stroke();
      brush.rotate(Math.PI/3);
    }
  }
  return tile;
}

const dust = snowSprite(false), crystal = snowSprite(true);
let width=0, height=0, flakes=[], frame=0, last=0, elapsed=0;
function resize() {
  width=map.clientWidth; height=map.clientHeight;
  if (!width || !height) return;
  const scale=Math.min(devicePixelRatio || 1,1.5);
  canvas.width=Math.round(width*scale); canvas.height=Math.round(height*scale);
  ctx.setTransform(scale,0,0,scale,0,0);
  const count=Math.max(100,Math.min(640,Math.round(width*height/2100)));
  flakes=Array.from({length:count},()=>{
    const depth=Math.random()**1.45;
    return {
      x:Math.random()*(width+40)-20, y:Math.random()*(height+32)-16,
      size:2.3+depth*11, speed:34+depth*92, phase:Math.random()*Math.PI*2,
      alpha:.50+.45*depth, crystal:depth>.71 && Math.random()<.57
    };
  });
  paint(0);
}

function paint(dt) {
  elapsed+=dt;
  ctx.clearRect(0,0,width,height);
  const gust=19*Math.sin(elapsed*.31)+9*Math.sin(elapsed*.83);
  for (const flake of flakes) {
    flake.y+=dt*flake.speed;
    flake.x+=dt*(flake.speed*.31+gust+8*Math.sin(elapsed*.9+flake.phase));
    if (flake.y>height+12) { flake.y=-12; flake.x=Math.random()*width; }
    if (flake.x>width+12) flake.x=-12;
    if (flake.x< -12) flake.x=width+12;
    ctx.globalAlpha=flake.alpha;
    const half=flake.size*.5;
    if (flake.crystal) {
      ctx.save(); ctx.translate(flake.x,flake.y);
      ctx.rotate(flake.phase+elapsed*.37);
      ctx.drawImage(crystal,-half,-half,flake.size,flake.size); ctx.restore();
    } else {
      ctx.drawImage(dust,flake.x-half,flake.y-half,flake.size,flake.size);
    }
  }
  ctx.globalAlpha=1;
}
function tick(now) {
  if (!last || now-last>=32) {
    paint(last ? Math.min((now-last)/1000,.09) : 0);
    last=now;
  }
  frame=requestAnimationFrame(tick);
}
function sync() {
  cancelAnimationFrame(frame); frame=0; last=0;
  if (map.hidden || document.hidden) return;
  if (width!==map.clientWidth || height!==map.clientHeight) resize();
  if (!motion.matches) frame=requestAnimationFrame(tick);
}
if (ctx) {
  new ResizeObserver(sync).observe(map);
  new MutationObserver(sync).observe(map,{attributes:true,attributeFilter:['hidden']});
  document.addEventListener('visibilitychange',sync);
  motion.addEventListener('change',sync);
  sync();
}

// Polar twilight behind the original artwork. The bridges stay registered to the map.
const style=document.createElement('style');
style.textContent=`
 #map::before,#map::after{content:"";position:absolute;inset:0;pointer-events:none}
 #map::before{background:linear-gradient(165deg,#15164ac9 0%,#2442899c 32%,#6854ae55 58%,#ffb7bc55 79%,#5767ae87),radial-gradient(ellipse at 48% 53%,transparent 34%,#11144488)}
 #map::after{background:radial-gradient(ellipse 55% 21% at 22% 18%,#54ffd75e,transparent 80%),radial-gradient(ellipse 48% 23% at 89% 30%,#c68bff85,transparent 78%),radial-gradient(ellipse 65% 19% at 60% 76%,#ffdbb064,transparent);mix-blend-mode:screen}
 #map .island:not(:hover):not(:focus-visible) img{filter:drop-shadow(0 5px 3px #23174b42) drop-shadow(0 13px 11px #18184750)}
 #map .map-social img{filter:drop-shadow(0 5px 5px #24196155)}
 .landmark-light{position:absolute;pointer-events:none;border-radius:50%;width:18%;aspect-ratio:1;transform:translate(-50%,-50%);background:radial-gradient(closest-side,#fffde7 0%,var(--light) 12%,transparent 100%);mix-blend-mode:screen}
 .landmark-light::after{content:"";position:absolute;inset:20%;background:white;clip-path:polygon(50% 0,54% 44%,93% 50%,54% 55%,50% 100%,46% 56%,7% 50%,46% 44%)}
 .island:is(:hover,:focus-visible,:active) .landmark-light{visibility:hidden}
 @media(prefers-reduced-motion:no-preference){
 .landmark-light{animation:landmarkShine 4s ease-in-out infinite}
 @keyframes landmarkShine{0%,60%,100%{opacity:.22;scale:.72}78%{opacity:.96;scale:1.08}}
 #map::after{animation:polarSky 12s ease-in-out infinite alternate}
 @keyframes polarSky{to{opacity:.48;transform:translateY(-4%)}}
 }
`;
document.head.append(style);
const beacons={
 honkhub:[[50,6],[50,56]],carnival:[[49,10],[68,20]],
 arena:[[52,8],[71,69]],'arcade-district':[[51,9],[16,33]],
 'goat-mountain':[[56,9]],citadel:[[51,21],[50,64]]
};
let delay=0;
for(const button of map.querySelectorAll('.island')){
 const slug=button.dataset.world;
 for(const [x,y] of beacons[slug]||[]){
  const flare=document.createElement('span');
  flare.className='landmark-light';
  flare.setAttribute('aria-hidden','true');
  flare.style.cssText='left:'+x+'%;top:'+y+'%;--light:'+(['citadel','goat-mountain'].includes(slug)?'#48eaff':'#ffb431')+';animation-delay:-'+(delay+=1.53)+'s';
  button.append(flare);
 }
}
