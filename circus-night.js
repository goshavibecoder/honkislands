// Feed 0 is the booth, 1 the ring, 2 and 3 the left and right corridors.
export class CircusNight {
 constructor(random=Math.random){
  this.random=random;
  this.chase=null;this.fuses=0;this.carry=false;
  this.route=random()<.5?-1:1;
  this.time=0;this.feed=0;this.power=100;this.result='';
  this.doors=[false,false];
  this.red={side:-1,next:6,near:false};
  this.mime={feed:0,next:24,focus:0};
 }
 get hour(){return Math.floor(this.time/20)}
 door(side){
  if(this.power>0&&!this.result)this.doors[side]=!this.doors[side];
 }
 switchFeed(feed){
  if(feed!==this.feed)this.mime.focus=0;
  this.feed=feed;
 }
 get fuseX(){return this.route*(this.fuses===1?-2.45:2.45)}
 nearTarget(p){
  return !this.feed&&Math.hypot(p.x-(this.carry||this.fuses===3?0:this.fuseX),
    p.z-(this.carry||this.fuses===3?4.43:.53))<.92;
 }
 useExit(p){
  if(this.result||(this.chase&&!this.carry)||!this.nearTarget(p))return;
  if(this.fuses===3){this.result='escape';return}
  if(this.carry){this.carry=false;this.fuses++;if(this.chase)this.evade();return}
  this.carry=true;
  this.breach(this.branch==='free'?'mime':'red',p.x>0?0:1);
 }
 breach(kind,side){
  this.feed=0;this.doors.fill(false);
  this.chase={kind,x:side?1.88:-1.88,z:.06,age:0,stun:0,flash:true};
  this.red.near=false;this.red.side=-1;this.mime.feed=this.mime.focus=0;
  return ['breach'];
 }
 flash(){
  if(!this.chase?.flash)return;
  this.chase.flash=false;this.chase.stun=3.2;
 }
 evade(){
  this.chase=null;
  this.red.next=this.branch==='free'?Infinity:this.time+4;
  this.mime.next=this.branch==='seal'?Infinity:this.time+8;
 }
 pursue(dt,p){
  const c=this.chase;c.age+=dt;
  if(c.age>=8){
   this.evade();
   return ['evaded'];
  }
  if(c.stun>0){c.stun-=dt;return []}
  if(c.age<.92)return [];
  // Route around the projecting desk on either side.
  let x=p.x,z=p.z;
  if(c.z<1.93&&Math.sign(c.x)*x<1.63){x=Math.sign(c.x)*1.72;z=2.04}
  else if(z<1.93&&Math.sign(x)*c.x<1.63){x=Math.sign(x)*1.72;z=2.04}
  const dx=x-c.x,dz=z-c.z;
  const step=Math.min(1,dt*(1.85+.16*this.fuses+.06*this.hour)/(Math.hypot(dx,dz)||1));
  c.x+=dx*step;c.z+=dz*step;
  if(Math.hypot(p.x-c.x,p.z-c.z)<.59){
   this.result=c.kind;this.chase=null;return [this.result];
  }
  return [];
 }
 step(dt,player={x:0,z:2}){
  if(this.result)return [];
  const events=[],red=this.red,mime=this.mime;
  this.time+=dt;
  if(this.time>=120){
   this.time=120;this.result='dawn';this.doors.fill(false);
   return ['dawn'];
  }
  if(this.chase)return this.pursue(dt,player);
  if(this.power>0){
   this.power=Math.max(0,this.power-2.55*dt*this.doors.filter(Boolean).length);
   if(this.power===0){this.doors.fill(false);events.push('empty')}
  }
  if(this.time>=red.next){
   if(red.side===-1){
    red.side=this.random()<.5?0:1;
    red.start=this.time;red.next=this.time+8.7-this.hour*.63;
    events.push('steps');
   }else if(!red.near){
    red.near=true;red.next=this.time+3.1-this.hour*.17;
    events.push('knock');
   }else if(this.doors[red.side]){
    red.side=-1;red.near=false;red.next=this.time+(this.branch==="seal"?1:5)+this.random()*3;
    events.push('blocked');
   }else{
    return this.breach('red',red.side);
   }
  }
  if(!mime.feed&&this.time>=mime.next){
   mime.feed=1+Math.floor(this.random()*3);
   mime.next=this.time+12-this.hour*.7;events.push('music');
  }
  if(mime.feed){
   mime.focus=this.feed===mime.feed?mime.focus+dt:0;
   if(mime.focus>=2){
    mime.focus=0;mime.feed=0;mime.next=this.time+(this.branch==="free"?8:16)-this.hour+this.random()*6;
    events.push('cleared');
   }else if(this.time>=mime.next){
    return this.breach('mime',player.x>0?0:1);
   }
  }
  return events;
 }
}
