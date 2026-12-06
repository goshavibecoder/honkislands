// Optional investigation. The clock stops while reading or operating the lock.
export function nightStory(get,phase,tone){
 const prompt=get('.night-task'),page=get('.night-file'),options=get('.file-choices');
 const recordings=[
  ['Dress rehearsal','The ring is empty. A guard in your uniform bows to the empty seats. From the loudspeakers, a girl calls, “Dad?”'],
  ['Wardrobe','The guard pulls on the red coat. The sleeves tighten around his wrists. He mouths a name at the lens. The mime winds a little brass box.'],
  ['Last show','In the glass, the red clown still wears a guard’s badge. It reads MILO. He knocks three times. On the other side of the mirror, his daughter knocks back.']
 ];
 let stage,code,seen,action,branch,entered,wait;
 function close(){page.hidden=true;phase('play')}
 function show(id,title,body,choices){
  phase('file');page.hidden=false;
  get('.file-id').textContent=id;
  get('.file-title').textContent=title;
  get('.file-text').textContent=body;
  options.textContent='';
  for(const [label,fn] of choices){
   const b=document.createElement('button');b.textContent=label;
   b.onclick=()=>{tone(240,160,.12);fn()};options.append(b);
  }
 }
 function lock(){
  show('ARCHIVE / STAFF ONLY','Locker 13',
   'Reel order     01 → 02 → 03     /     '+entered.padEnd(3,'_'),
   [...[1,2,3,4].map(d=>[String(d),()=>{
    entered+=d;
    if(entered.length<3)return lock();
    if(entered!==code){
     entered='';show('ARCHIVE','Latch stuck','Check the digits stamped on the reels.',[['Retry',lock],['Leave',close]]);return;
    }
    stage=3;
    show('LOCKER 13 / LOST PROPERTY','A wax cylinder','The label says “Milo, singing Nell to sleep”. Inside the lid, someone scratched a warning. “Play it on the house line and he remembers. The mime will come for whoever picked up.”',[['Take cylinder',close]]);
   }]),['Leave',close]]);
 }
 function choose(n){
  const decide=free=>{
   branch=free?'free':'seal';stage=4;
   if(free){
    [392,494,587,494,440,392,330,392].forEach((f,i)=>tone(f,f*.998,.48,i*.34));
    Object.assign(n.red,{side:-1,near:false,next:Infinity});
    n.doors.fill(false);if(!n.mime.feed)n.mime.next=n.time+3;
   }else{
    Object.assign(n.mime,{feed:0,focus:0,next:Infinity});
    if(n.red.side<0)n.red.next=n.time+2;
   }
   n.branch=branch;close();
  };
  show('HOUSE LINE / NELL','“Is he still there?”','Play the lullaby to free Milo. The mime will hunt you more often. Cut the line to silence the mime. Milo will keep coming back faster.',[['Play lullaby',()=>decide(true)],['Cut line',()=>decide(false)]]);
 }
 function reset(){
  stage=0;seen=0;wait=0;action=null;branch='';
  code=Array.from({length:3},()=>1+Math.floor(4*Math.random())).join('');
 }
 prompt.onclick=()=>{const fn=action;action=null;fn?.()};
 function update(n,pos){
  let line;action=null;
  const phone=!n.feed&&Math.hypot(pos.x+2.65,pos.z-4.55)<1.18;
  if(stage===0||stage===3){
   line=phone?'Answer phone':'Phone · rear wall';
   if(phone)action=stage===3?()=>choose(n):()=>{
    stage=1;
    show('HOUSE LINE / NELL','“Don’t hang up.”','“My dad worked your shift. Now he only comes home on TV. Look at the three camera reels. He left one digit on each for his locker. Please find out what happened.”',[['Search CCTV',close]]);
   };
   if(n.time>=wait){tone(446,440,.23);tone(446,440,.23,.29);wait=n.time+13}
  }else if(stage===1||stage===2){
   const digits=Array.from(code,(v,i)=>seen&(1<<i)?v:'–').join(' ');
   line=(stage===1?'Reels':'Locker 13')+'   '+digits;
   if(n.feed){
    const i=n.feed-1;
    line='Read reel 0'+n.feed+'   '+digits;
    action=()=>{
     seen|=1<<i;if(seen===7)stage=2;
     show('REEL 0'+n.feed+' / STAMP '+code[i],...recordings[i],[['Resume live feed',close]]);
    };
   }else if(stage===2&&Math.hypot(pos.x-2.65,pos.z-4.55)<1.18){
    line='Unlock   '+digits;action=()=>{entered='';lock()};
   }
  }else line=branch==='free'?'Hold out · mime':'Hold out · Milo';
  if(prompt.textContent!==line)prompt.textContent=line;
  if(prompt.disabled!==!action)prompt.disabled=!action;
  return stage;
 }
 function ending(){
  return branch==='free'?'Milo folds the red coat over your chair. Outside, Nell is waiting. Two sets of footprints cross the snow.':
   branch==='seal'?'Nell waits until the lights go out. A fresh name appears on the circus poster. MILO · EVERY NIGHT.':
   'You clock out. From inside the unplugged cabinet, a little girl asks for her dad again.';
 }
 return {reset,update,ending};
}
