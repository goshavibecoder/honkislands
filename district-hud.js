const icon=(body,cls='')=>`<svg aria-hidden="true" class="${cls}" viewBox="0 0 24 24">${body}</svg>`;
const target=icon('<circle cx="12" cy="12" r="8"/><path d="M12 1v6m0 10v6M1 12h6m10 0h6"/><circle cx="12" cy="12" r=".8"/>');
const shoot=icon('<path d="M5 10V5h5m4 0h5v5m0 4v5h-5m-4 0H5v-5"/><circle cx="12" cy="12" r="3" fill="currentColor"/>','foot');
const brake=icon('<circle cx="12" cy="12" r="7"/><path d="M4 5a11 11 0 0 0 0 14M20 5a11 11 0 0 1 0 14M12 8v5m0 3h.01"/>','auto');
const enter=icon('<path d="M3 17v-5l2-2 2-5h10l2 5 2 2v5H3Zm2-7h14M3 10H2m19 0h1M6 14h2m8 0h2M5 17v2m14-2v2"/>','foot');
const exit=icon('<path d="M12 4H4v16h8m-2-8h12m-5-5 5 5-5 5"/>','auto');
const css=`
.signal-hud:has(.midnight:not([hidden])){background:none}
.signal-hud:has(.midnight:not([hidden]))>:not(.midnight){display:none!important}
.midnight{position:absolute;inset:0;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;--gold:#ffcf62;--base:#0b1119ac;--t:max(14px,env(safe-area-inset-top));--l:max(16px,env(safe-area-inset-left));--r:max(16px,env(safe-area-inset-right));--b:max(22px,env(safe-area-inset-bottom));--map:clamp(94px,21vmin,144px);--pad:clamp(110px,26vmin,146px);--main:clamp(78px,17vmin,96px);font:700 12px/1.2 system-ui,sans-serif;font-variant-numeric:tabular-nums;color:white;background:linear-gradient(#05091277,transparent 24%,transparent 73%,#05091260)}
.midnight *{box-sizing:border-box}
.midnight svg{width:23px;height:23px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linejoin:round;stroke-linecap:round;pointer-events:none}
.signal-hud .midnight button,.midnight .stick{display:flex;align-items:center;justify-content:center;padding:0;border-radius:50%;border:1px solid #ffffff61;background:var(--base);color:white;box-shadow:0 2px 10px #0003,inset 0 1px #fff1;touch-action:none;font:inherit;min-width:44px;min-height:44px;-webkit-tap-highlight-color:transparent}
.signal-hud .midnight button:active,.signal-hud .midnight button[aria-pressed=true],.signal-hud .midnight .dancing{background:var(--gold);color:#11161c;scale:.95}
.midnight .topline,.midnight .vitals{position:absolute;left:var(--l);top:var(--t);display:flex;align-items:center;gap:8px}
.signal-hud .midnight .out{border-radius:23px;padding:0 14px 0 10px;gap:4px;font-size:13px}
.midnight .out svg{width:18px}
.midnight .vitals{top:calc(var(--t) + 54px);display:grid;gap:6px;text-shadow:0 1px 4px #000,0 1px 10px #0009;pointer-events:none}
.midnight .hp,.midnight .mission{display:flex;align-items:center;gap:7px}
.midnight .hp{--health:#92f5ca;font-size:14px}
.midnight .hp.low{--health:#ff6556}
.midnight .hp svg{height:16px;width:16px;fill:var(--health);stroke:none}
.midnight .life{width:clamp(85px,23vw,148px);height:7px;border-radius:2px;background:#0b1119aa;box-shadow:0 0 0 2px #080f1899}
.midnight .life i{display:block;height:100%;background:var(--health);transform-origin:left;border-radius:inherit}
.midnight .mission{font-size:11px;letter-spacing:1px;text-transform:uppercase}
.midnight .mission b{color:var(--gold)}
.midnight .mission span{border-left:1px solid #fffa;padding-left:8px;display:flex;align-items:center;gap:5px}
.midnight .mission svg{width:15px;height:15px}
.midnight .radar{position:absolute;right:var(--r);top:var(--t);width:var(--map);text-align:center;pointer-events:none}
.midnight .radar canvas{display:block;width:100%;border-radius:50%;box-shadow:0 0 0 1px #fff8,0 0 0 4px #0b111947,0 3px 16px #0005}
.midnight .speed{margin-top:10px;text-shadow:0 2px 6px #000;font-size:10px;letter-spacing:1px;font-weight:800}
.midnight .speed b{font:italic 900 29px/1 system-ui;letter-spacing:-1px;margin-right:5px}
.midnight .speed i{color:var(--gold);font-style:normal}
.midnight .stick,.midnight .blast,.midnight .scope,.midnight .ride,.midnight .offhand{position:absolute;bottom:var(--b);right:var(--r)}
.midnight .stick{left:var(--l);right:auto;width:var(--pad);height:var(--pad);background:#0b111949}
.midnight .stick svg{width:100%;height:100%;stroke-width:.45;opacity:.7}
.midnight .stick i{position:absolute;inset:30%;background:linear-gradient(#fffffff0,#cbd2dbca);border:1px solid white;border-radius:50%;box-shadow:0 3px 12px #0004}
.signal-hud .midnight .blast{width:var(--main);height:var(--main);background:#17181299;border:2px solid var(--gold);color:var(--gold);box-shadow:inset 0 0 0 4px #0003,inset 0 0 0 5px #ffdc803d,0 2px 12px #0004}
.midnight .blast svg{width:49%;height:49%;stroke-width:1.6}
.midnight .scope,.midnight .offhand{width:56px;height:56px}
.midnight .scope{right:calc(var(--r) + var(--main) + 12px)}
.midnight .scope svg,.midnight .offhand svg{width:28px;height:28px}
.midnight .offhand{right:auto;left:calc(var(--l) + 5px);bottom:max(48%,calc(var(--b) + var(--pad) + 18px))}
.signal-hud .midnight .ride{bottom:calc(var(--b) + var(--main) + 14px);right:calc(var(--r) + 6px);width:64px;height:64px;flex-direction:column;gap:1px;text-transform:uppercase;font-size:9px;letter-spacing:1px}
.midnight .ride svg{width:25px;height:25px}
.midnight:not(.driving) .auto,.midnight.driving .foot{display:none}
.midnight .cross{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:4px;height:4px;border-radius:50%;background:white;box-shadow:0 0 2px 1px #0009;pointer-events:none}
.midnight .cross:before,.midnight .cross:after{content:'';position:absolute;left:1px;top:-2px;width:2px;height:8px;box-shadow:0 -11px white,0 11px white;filter:drop-shadow(0 0 1px black)}
.midnight .cross:after{transform:rotate(90deg)}
.midnight .cross.tight{transform:translate(-50%,-50%) scale(.76)}
.midnight .cross.confirmed{background:#ff7755;transform:translate(-50%,-50%) rotate(45deg)}
.midnight .cross.confirmed:before,.midnight .cross.confirmed:after{box-shadow:0 -11px #ff7755,0 11px #ff7755}
.midnight .note,.midnight .keys{position:absolute;left:50%;translate:-50% 0;display:flex;align-items:center;width:max-content;pointer-events:none}
.midnight .note{top:calc(var(--t) + 118px);gap:12px;font-size:13px;text-transform:uppercase;letter-spacing:2px;text-shadow:0 1px 5px black,0 1px 14px black}
.midnight .note:before,.midnight .note:after{content:'';width:28px;height:2px;background:var(--gold);box-shadow:0 1px 6px #0007}
.midnight .keys{bottom:var(--b);gap:8px;background:var(--base);border-radius:14px;padding:10px 15px;font-size:11px}
.midnight kbd{font:inherit;padding:3px 6px;border-radius:5px;background:#fff2;border:1px solid #fff4}
.midnight .result,.midnight .emote-menu{position:absolute;inset:0;background:#070e19a6;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:13px}
.midnight .emote-grid{display:grid;grid-template-columns:repeat(2,110px);gap:9px}
.signal-hud .midnight .emote-grid button,.signal-hud .midnight .result button{border-radius:16px;padding:13px;gap:8px;flex-direction:column;background:#111821e6}
.midnight .emote-grid svg{width:44px;height:44px;color:var(--gold);stroke-width:3}
.signal-hud .midnight .dismiss{grid-column:span 2}
.midnight .result strong{font:italic 900 clamp(27px,6vmin,58px) system-ui;letter-spacing:-1px}
.midnight .result small,.midnight .emote-menu small{letter-spacing:4px;color:var(--gold);font-size:11px}
.signal-hud .midnight .result button{width:210px;font-size:15px}
.signal-hud .midnight .result .again{background:var(--gold);color:#15191e;border:none}
.midnight .credits{color:#fff9;font-size:10px;padding:8px}
.midnight .out{position:relative;z-index:2}
.midnight .mission em{font-style:normal}
.midnight:has(.emote-menu:not([hidden]),.result:not([hidden]))>:not(.topline,.emote-menu,.result),
.midnight:has(.emote-menu:not([hidden]),.result:not([hidden])) .dance{visibility:hidden}
@media(orientation:portrait){
 .midnight .note{top:calc(var(--t) + var(--map) + 26px);max-width:95%;text-align:center}
 .midnight.driving .note{top:calc(var(--t) + var(--map) + 56px)}
}
@media(max-width:360px){.midnight .note{font-size:11px;letter-spacing:1px}}
@media(pointer:coarse),(max-width:850px){.midnight .keys{display:none}}
@media(pointer:fine){.midnight .stick,.signal-hud .midnight .offhand{display:none}}
@media(orientation:landscape){.midnight .note{top:calc(var(--t) + 18px)}}
@media(max-height:480px){.midnight{--b:max(12px,env(safe-area-inset-bottom));--t:max(9px,env(safe-area-inset-top));--map:80px;--pad:96px;--main:68px}
.midnight .offhand{bottom:calc(var(--b) + 104px);width:49px;height:49px}
.signal-hud .midnight .ride{width:55px;height:55px;bottom:calc(var(--b) + 78px)}
.midnight .emote-grid{grid-template-columns:repeat(4,92px)}.signal-hud .midnight .dismiss{grid-column:2/4}}
@media(max-width:630px) and (orientation:landscape){.midnight .note{top:35%;font-size:11px;letter-spacing:1px}}
@media(max-height:480px) and (max-width:540px){.midnight .emote-grid{grid-template-columns:repeat(4,72px)}.signal-hud .midnight .emote-grid button{padding:8px}}
`;
export function mountHUD(ui,blocks,rivals,pickups,cars){
 ui.innerHTML=`<style>${css}</style>
 <div class="topline"><button class="out">${icon('<path d="m15 5-7 7 7 7"/>')}Arcade</button>
 <button class="dance" aria-expanded="false" aria-label="Emotes">${icon('<circle cx="12" cy="5" r="2.5"/><path d="M3 4l4 7 9-1 4-7M12 10l1 6-7 6M13 16l6 5"/>')}</button></div>
 <div class="vitals"><div class="hp">${icon('<path d="M9 2h6v7h7v6h-7v7H9v-7H2V9h7Z"/>')}<div class="life"><i></i></div><b></b></div>
 <div class="mission"><b></b><span>${target}<em></em></span></div></div>
 <div class="radar"><canvas width="320" height="320"></canvas><div class="speed auto"><b></b><i>KM/H</i></div></div>
 <div class="cross"></div><div class="note" hidden></div>
 <div class="stick">${icon('<path d="m11 2 1-1 1 1m9 9 1 1-1 1M11 22l1 1 1-1M2 11l-1 1 1 1"/>')}<i></i></div>
 <button class="offhand" aria-label="Fire left">${shoot}</button>
 <button class="scope" aria-label="Aim" aria-pressed="false">${target}</button>
 <button class="ride">${enter}${exit}<span class="foot">Drive</span><span class="auto">Exit</span></button>
 <button class="blast" aria-label="Fire">${shoot}${brake}</button>
 <div class="keys"><kbd>WASD</kbd>Move <kbd>Drag</kbd>Look <kbd>E</kbd>Car <kbd class="foot">Q</kbd><span class="foot">Aim</span><kbd>Space</kbd><span class="foot">Fire</span><span class="auto">Brake</span><kbd class="foot">B</kbd><span class="foot">Emotes</span></div>
 <div class="emote-menu" hidden><small>EMOTES</small><div class="emote-grid">
 <button data-emote="shuffle"><svg viewBox="0 0 48 48"><circle cx="26" cy="9" r="5"/><path d="M9 12l5 10 9-4 10 3 7-7M23 18l-3 11 12 2-6 11M20 29l-6 9-9-4"/></svg>Shuffle</button>
 <button data-emote="disco"><svg viewBox="0 0 48 48"><circle cx="20" cy="10" r="5"/><path d="M8 28l5-8 9-2 8-4 7-11M22 18l3 11 12 12M25 29l-10 13"/></svg>Disco</button>
 <button data-emote="wave"><svg viewBox="0 0 48 48"><circle cx="22" cy="10" r="5"/><path d="M10 30l4-10 15-2 6 3 4-13M22 19v11l8 12M22 30l-7 12M32 7l-2 5M44 11l-1 5"/></svg>Wave</button>
 <button data-emote="spin"><svg viewBox="0 0 48 48"><circle cx="24" cy="9" r="5"/><path d="M6 10l10 8h16l9-9M24 19v9l10 12M24 28l-9 9-6-4M36 24q16 7-5 9l3-4"/></svg>Spin</button>
 <button class="dismiss">Close</button></div></div>
 <div class="result" hidden><small>MIDNIGHT RUN</small><strong></strong><button class="again">Replay</button><button class="free">Free ride</button><a class="credits" rel="noopener" target="_blank" href="./aventador-credits.txt">Aventador · BlackCube · CC BY 4.0</a></div>`;
 const get=s=>ui.querySelector(s);
 const dance=get('.dance'),scope=get('.scope'),ride=get('.ride'),fire=get('.blast'),left=get('.offhand');
 const hp=get('.hp'),bar=get('.life i'),value=get('.hp b'),mission=get('.mission b'),score=get('.mission span'),kills=get('.mission em'),speed=get('.speed b'),note=get('.note');
 const radar=get('canvas'),c=radar.getContext('2d'),base=document.createElement('canvas');
 base.width=base.height=320;
 const bg=base.getContext('2d');
 bg.translate(160,160);bg.fillStyle='#0b121ce0';bg.fillRect(-160,-160,320,320);
 bg.fillStyle='white';bg.textAlign='center';bg.font='bold 24px system-ui';bg.fillText('N',0,-121);
 for(let i=1;i<60;i++){
  bg.rotate(Math.PI/30);bg.fillStyle=i%5?'#ffffff60':'white';bg.fillRect(-1,-155,2,i%5?5:11);
 }
 bg.setTransform(3,0,0,3,160,160);
 bg.fillStyle='#414c58';bg.fillRect(-35,-35,70,70);
 bg.strokeStyle='#b0bec988';bg.lineWidth=.45;bg.setLineDash([2,1.5]);
 bg.beginPath();bg.moveTo(-35,0);bg.lineTo(35,0);bg.moveTo(0,-35);bg.lineTo(0,35);bg.stroke();bg.setLineDash([]);
 for(const {x,z} of blocks){
  bg.fillStyle='#6d7986';bg.fillRect(x-11,z-11,22,22);
  bg.fillStyle='#1c2731';bg.fillRect(x-10,z-10,20,20);
  bg.strokeRect(x-8,z-8,16,16);
  bg.fillStyle='#fff1cb';
  for(const s of [-1,1]){bg.fillRect(x-1.4,z+10*s-.65,2.8,1.3);bg.fillRect(x+10*s-.65,z-1.4,1.3,2.8)}
 }
 c.setTransform(3,0,0,3,160,160);
 const last=new Float64Array(3+2*(cars.length+rivals.length+pickups.length)).fill(NaN);
 let cursor,dirty;
 function track(n){if(last[cursor]!==n){dirty=true;last[cursor]=n}cursor++}
 function marker(p,visible){track(visible?Math.round(p.x*3):999);track(visible?Math.round(p.z*3):999)}
 function drawMap(p,yaw,car){
  cursor=0;dirty=false;track(p.x);track(p.z);track(yaw);
  for(const e of rivals)marker(e.pos,e.hp);
  for(const o of pickups)marker(o.root.position,o.root.visible);
  for(const o of cars)marker(o.pos,o!==car&&!o.repair);
  if(!dirty)return;
  c.save();c.resetTransform();c.clearRect(0,0,320,320);c.drawImage(base,0,0);c.restore();
  for(const o of pickups)if(o.root.visible){const p=o.root.position;c.fillStyle='#92ffca';c.fillRect(p.x-2.5,p.z-.8,5,1.6);c.fillRect(p.x-.8,p.z-2.5,1.6,5)}
  for(const o of cars)if(o!==car&&!o.repair){c.fillStyle='#70d6ff';c.fillRect(o.pos.x-2,o.pos.z-1.6,4,3.2)}
  c.strokeStyle='#281515';c.lineWidth=.65;c.fillStyle='#ff6759';
  for(const e of rivals)if(e.hp){c.beginPath();c.arc(e.pos.x,e.pos.z,2.45,0,Math.PI*2);c.fill();c.stroke()}
  c.save();c.translate(p.x,p.z);c.rotate(-yaw);
  c.fillStyle='#ffcf6245';c.beginPath();c.moveTo(0,0);c.arc(0,0,17,-2.16,-.98);c.fill();
  c.beginPath();c.moveTo(0,-6);c.lineTo(4,4);c.lineTo(0,2.4);c.lineTo(-4,4);c.closePath();c.fillStyle='#ffcf62';c.fill();c.stroke();c.restore();
 }
 let mode,life,progress,points,mph,damage,active,zoom;
 return function update(car,p,yaw,available,emote,end,aiming,health,free,wave,count,hit,notice){
  const driving=!!car;
  if(mode!==driving){
   mode=driving;ui.classList.toggle('driving',driving);
   fire.setAttribute('aria-label',driving?'Brake':'Fire');
   scope.hidden=driving;
  }
  if(dance.hidden!==(driving||end))dance.hidden=left.hidden=driving||end;
  if(active!==!!emote){active=!!emote;dance.classList.toggle('dancing',active);dance.setAttribute('aria-label',active?'Stop':'Emotes')}
  if(zoom!==aiming){zoom=aiming;scope.setAttribute('aria-pressed',String(zoom))}
  if(ride.hidden!==(!car&&!available))ride.hidden=!car&&!available;
  if(car){
   const rate=Math.round(Math.abs(car.speed)*3.6);
   if(rate!==mph){mph=rate;speed.textContent=rate}
  }
  if(life!==health){life=health;value.textContent=life;bar.style.transform='scaleX('+life/100+')';hp.classList.toggle('low',life<=30)}
  if(progress!==(free?-1:wave)){progress=free?-1:wave;mission.textContent=free?'Free ride':'Wave 0'+wave+' / 03';score.hidden=free}
  if(points!==count){points=count;kills.textContent=count+' / 15'}
  if(damage!==(hit>0)){damage=hit>0;ui.style.boxShadow=damage?'inset 0 0 55px #ff164e99':'none'}
  if(note.hidden!==(notice<=0||end))note.hidden=notice<=0||end;
  drawMap(p,yaw,car);
 };
}
