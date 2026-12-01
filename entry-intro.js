const PLAYER_URL='./vendor/lottie_light-5.13.0.min.js';
let playerPromise;
function loadPlayer(){
 if(window.lottie)return Promise.resolve(window.lottie);
 return playerPromise??=new Promise((resolve,reject)=>{
  const script=document.createElement('script');script.src=PLAYER_URL;script.async=true;
  script.onload=()=>{if(window.lottie)resolve(window.lottie);else{playerPromise=null;reject(Error('Animation unavailable'))}};
  script.onerror=()=>{playerPromise=null;script.remove();reject(Error('Animation unavailable'))};document.head.append(script);
 });
}

// A decorative visitor on the live map: no dialog, focus trap or entry gate.
export function mountEntryIntro({audioUrl,animationUrl='./assets/honk-entry-v29.json'}={}){
 const root=document.createElement('div');root.id='entry-intro';root.setAttribute('aria-hidden','true');
 const stage=document.createElement('div');stage.className='entry-stage';const actor=document.createElement('div');actor.className='entry-actor';stage.append(actor);root.append(stage);document.getElementById('map').append(root);
 const reduced=!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 let animation=null,disposed=false,ready=false,sessionType=null,audio=null;
 try{if(audioUrl){audio=new Audio(audioUrl);audio.preload='auto';audio.volume=.9;audio.setAttribute('playsinline','');audio.load()}}catch{}
 const restoreSession=()=>{try{if(sessionType!==null&&navigator.audioSession)navigator.audioSession.type=sessionType}catch{}sessionType=null};
 function stopSound(){if(audio){audio.pause();try{audio.currentTime=0}catch{}}restoreSession()}
 function finish(){
  if(disposed)return;disposed=true;stopSound();animation?.destroy();root.remove();
  document.removeEventListener('pointerdown',gesture,true);document.removeEventListener('keydown',gesture,true);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',pause);window.removeEventListener('pageshow',visibility);
  if(audio){audio.removeAttribute('src');audio.load();audio=null}
 }
 function pause(){
  root.classList.add('is-paused');animation?.pause();audio?.pause();
 }
 function visibility(){
  if(document.hidden){pause();return}
  root.classList.remove('is-paused');
  if(ready&&!reduced)animation.play();
 }
 function sound(){
  if(disposed||!audio)return;
  try{if(navigator.audioSession){sessionType??=navigator.audioSession.type;navigator.audioSession.type='playback'}}catch{}
  let playback;try{playback=audio.play()}catch(error){playback=Promise.reject(error)}
  Promise.resolve(playback).then(()=>{
   if(disposed)return;document.removeEventListener('pointerdown',gesture,true);document.removeEventListener('keydown',gesture,true);
  }).catch(()=>{if(!disposed)restoreSession()});
 }
 function gesture(event){
  if(disposed||!root.classList.contains('is-playing'))return;
  // Navigating into a room dismisses the visitor; leave that tap to the map.
  if(event.target?.closest?.('[data-world],a'))return;
  if(event.type==='keydown'&&!['Enter',' '].includes(event.key))return;
  sound();
 }
 async function prepare(){
  try{
   const [player,response]=await Promise.all([loadPlayer(),fetch(animationUrl)]);if(!response.ok)throw Error('Animation unavailable');const data=await response.json();if(disposed)return;
   animation=player.loadAnimation({container:actor,renderer:'svg',loop:!reduced,autoplay:false,animationData:data,rendererSettings:{preserveAspectRatio:'xMidYMid meet'}});
   const start=()=>{
    if(disposed||ready)return;ready=true;
    root.classList.toggle('is-still',reduced);
    root.classList.add('is-playing');
    animation.goToAndStop(0,true);
    visibility();
    document.addEventListener('pointerdown',gesture,true);document.addEventListener('keydown',gesture,true);
    if(!document.hidden)sound();
   };
   animation.addEventListener('data_failed',finish);
   if(animation.isLoaded)start();else animation.addEventListener('DOMLoaded',start);
  }catch{finish()}
 }
 actor.addEventListener('animationend',event=>{
  if(event.target===actor && (event.animationName==='honk-map-hops'||event.animationName==='honk-map-rest'))finish();
 });
 document.addEventListener('visibilitychange',visibility);
 window.addEventListener('pagehide',pause);window.addEventListener('pageshow',visibility);
 prepare();return {finish};
}
