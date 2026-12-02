import {createDanceStage} from './honkita-stage.js?v=188';

const tracks=[
  {name:'Frost Funk', bpm:100, roots:[38,43,36,41], notes:[7,0,10,12,3,10,7,5]},
  {name:'Neon Rush', bpm:128, roots:[33,41,36,43], notes:[0,12,7,15,7,12,19,12]}
];

function danceAudio(){
  const Audio=window.AudioContext||window.webkitAudioContext;
  if(!Audio)return null;
  const ctx=new Audio();
  void ctx.resume().catch(()=>{});
  function note(time,type,pitch,volume,length,glide=0){
    const osc=ctx.createOscillator(),gain=ctx.createGain();
    osc.type=type;
    osc.frequency.setValueAtTime(pitch,time);
    if(glide)osc.frequency.exponentialRampToValueAtTime(glide,time+length);
    gain.gain.setValueAtTime(.0001,time);
    gain.gain.linearRampToValueAtTime(volume,time+.009);
    gain.gain.exponentialRampToValueAtTime(.0001,time+length);
    osc.connect(gain);gain.connect(ctx.destination);
    osc.onended=()=>{osc.disconnect();gain.disconnect()};
    osc.start(time);osc.stop(time+length+.01);
  }
  const hz=midi=>440*2**((midi-69)/12);
  return {
    pulse(track,i,delay){
      if(ctx.state!=='running')return;
      const t=ctx.currentTime+Math.max(0,delay),base=track.roots[Math.floor(i/8)%4];
      if(i%2===0)note(t,'sine',155,.18,.25,42);
      else note(t,'triangle',hz(base+(i%8===7?7:0)),.105,.24);
      if(i%4===2)note(t,'triangle',740,.043,.095,136);
      note(t,'sine',hz(base+24+track.notes[i%8]),.052,.29);
      if(i%8===0)for(const n of [12,19,26])note(t,'triangle',hz(base+n),.019,1.65);
    },
    close(){void ctx.close().catch(()=>{})}
  };
}

export function mountDanceClub(viewer){
  const world=document.getElementById('world'),ui=document.createElement('section');
  ui.className='dance-club';
  ui.innerHTML=`<button class="club-enter">♫ Honkita Club <kbd>B</kbd></button>
    <div class="club-show" hidden>
      <header><button class="club-exit">‹ Arcade</button>
        <h2>HONKITA</h2><select aria-label="Dance track"></select></header>
      <button class="club-pad" aria-label="Tap to the beat">
        <span class="beat-lane"><i></i><b></b><i></i></span>
        <span class="beat-text">Tap when the lights meet</span><strong></strong>
      </button>
    </div>`;
  world.append(ui);
  const get=s=>ui.querySelector(s),enter=get('.club-enter'),show=get('.club-show');
  const select=get('select'),pad=get('.club-pad'),label=get('.beat-text'),count=get('strong');
  select.innerHTML=tracks.map((track,i)=>'<option value="'+i+'">'+track.name+' · '+track.bpm+'</option>').join('');
  const carol=document.getElementById('holiday-carol');
  let stage,audio,start,track,next,last,streak,pressed,wasMuted,active=false;
  const beat=()=>((performance.now()-start)*track.bpm)/60000;
  function restart(){
    audio?.close();
    try{audio=danceAudio()}catch{audio=null}
    track=tracks[Number(select.value)]||tracks[0];
    next=streak=0;last=-2;pressed=-Infinity;start=performance.now()+650;
    label.textContent='Tap when the lights meet';count.textContent='';
  }
  function close(){
    if(!active)return;
    active=false;show.hidden=true;enter.hidden=false;
    world.classList.remove('club-open');
    audio?.close();audio=null;
    carol.muted=wasMuted;
    viewer.clearWalkInput();
    viewer.host.focus({preventScroll:true});
  }
  function available(){
    return viewer.active&&viewer.mode==='walk'&&!viewer.balloonTravel?.active&&
      !viewer.balloonTravel?.mapOpen&&!viewer.islandTransport?.active&&!viewer.desktopControls?.menuOpen;
  }
  function open(){
    if(active||!available())return;
    stage??=createDanceStage(viewer.environment);
    viewer.clearWalkInput();viewer.desktopControls?.reset();
    active=true;enter.hidden=true;show.hidden=false;
    world.classList.add('club-open');
    wasMuted=carol.muted;carol.muted=true;
    restart();pad.focus({preventScroll:true});
  }
  function tap(){
    const at=beat(),i=Math.round(at);
    if(i<0||i===last)return;
    const error=Math.abs(at-i)*60000/track.bpm;
    const hit=error<135;
    streak=hit?(i===last+1?streak+1:1):0;
    last=i;
    if(hit)pressed=at;
    label.textContent=error<66?'Perfect':hit?'Nice':at<i?'Early':'Late';
    count.textContent=streak?'× '+streak:'';
  }
  function key(e){
    if(!active){
      if(e.code==='KeyB'&&!e.repeat&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&
         !e.target?.matches?.('input,select,textarea,[contenteditable]')&&available()){
        e.preventDefault();open();
      }
      return;
    }
    if(e.key==='Escape'){e.preventDefault();close()}
    else if(e.code==='Space'&&e.target!==select){
      e.preventDefault();if(!e.repeat)tap();
    }
    e.stopImmediatePropagation();
  }
  enter.addEventListener('click',open);
  get('.club-exit').addEventListener('click',close);
  select.onchange=()=>{restart();pad.focus({preventScroll:true})};
  pad.onpointerdown=e=>{if(e.button===0)tap()};
  pad.onclick=e=>{if(e.detail===0)tap()};
  window.addEventListener('keydown',key,true);
  function render(){
    if(!active){enter.hidden=!available();return false}
    const now=beat(),seconds=60/track.bpm;
    next=Math.max(next,Math.ceil((now-.04)*2));
    while(next/2<now+.14/seconds){
      audio?.pulse(track,next,(next/2-now)*seconds);
      next++;
    }
    if(streak&&now>last+1+.135/seconds){
      streak=0;label.textContent='Tap when the lights meet';count.textContent='';
    }
    const gap=Math.abs(now-Math.round(now))*90;
    pad.style.setProperty('--gap',gap+'%');
    const accent=Math.max(0,1-(now-pressed)*2);
    stage.animate(now,accent);
    const {camera}=stage,aspect=viewer.camera.aspect;
    const viewportHeight=viewer.renderer.domElement.clientHeight||720;
    const margin=viewportHeight<500?114:162;
    const height=Math.max(2.32/Math.max(.45,1-margin/viewportHeight),1.61/aspect);
    camera.aspect=aspect;camera.updateProjectionMatrix();
    camera.position.set(0,1.08,height/(2*Math.tan(Math.PI*21/180)));
    camera.lookAt(0,.94,0);
    viewer.renderer.render(stage.scene,camera);
    return true;
  }
  return {get active(){return active},render,close,dispose(){
    close();stage?.dispose();ui.remove();window.removeEventListener('keydown',key,true);
  }};
}
