// Feed 0 is the booth, 1 the ring, 2 and 3 the left and right corridors.
export class CircusNight {
 constructor(random=Math.random){
  this.random=random;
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
 step(dt){
  if(this.result)return [];
  const events=[],red=this.red,mime=this.mime;
  this.time+=dt;
  if(this.time>=120){
   this.time=120;this.result='dawn';this.doors.fill(false);
   return ['dawn'];
  }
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
    this.result='red';return ['red'];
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
    this.result='mime';return ['mime'];
   }
  }
  return events;
 }
}
