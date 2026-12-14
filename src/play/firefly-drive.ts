// A tabletop game in metres and radians. The little fireflies run along
// the same curved rail as the palm. Only a closed, aligned claw can lift one.
export const arc=.598, reach=.844, cup=.642, deposit=.262
const {sin,abs,min,max}=Math
const clamp=(x:number,a=0,b=1)=>max(a,min(x,b))
const ease=(x:number,a:number,b:number)=>{const f=clamp((x-a)/(b-a));return f*f*(3-2*f)}
const towards=(x:number,y:number,d:number)=>x+clamp(y-x,-d,d)
const lerp=(x:number,y:number,t:number)=>x+(y-x)*t
export type DriveEvent='grip'|'miss'|'land'|'sing'|'finish'
type Phase='hunt'|'aim'|'grab'|'miss'|'carry'|'light'|'fly'|'done'
const height=.292,open=.358,home=.492
const lengths={hunt:Infinity,aim:Infinity,grab:.191,miss:.412,carry:1.13,light:.903,fly:3.8,done:Infinity}

export class FireflyDrive{
 phase:Phase='hunt'
 age=0
 clock=0
 count=0
 attempts=0
 fetching=true
 slow=false
 still=false
 turned=0
 target=0
 angle=0
 private held=0
 private caughtAt=0
 bloom=1
 private lap=0
 private stillAngle=0
 emit:(event:DriveEvent)=>void=()=>{}
 get live(){return this.phase==='hunt'}
 get ready(){return this.live&&Math.abs(this.turned-this.angle)<=this.tolerance}
 get tolerance(){return this.still||this.slow?.214:.139}
 get flying(){return this.phase==='fly'?this.age/this.duration:0}
 get charged(){return this.phase==='light'||this.count===3}
 get pulse(){return this.phase==='light'?ease(this.age,.012,.799):0}
 get duration(){return this.phase==='fly'&&this.fetching?5.45:lengths[this.phase]}
 motion(still:boolean){
  if(this.still===still)return
  this.still=still
  if(still)this.stillAngle=this.angle
  if(still&&!this.live&&this.phase!=='done')this.finishMove()
 }
 steer(position:number,immediate=false){
  if(!this.live)return
  this.target=clamp(position,-arc,arc)
  if(immediate||this.still)this.turned=this.target
 }
 catch(angle?:number){
  if(this.phase==='done'){
   this.count=this.attempts=this.lap=this.angle=this.stillAngle=0
   this.bloom=1
   this.turned=this.target=0
   this.set('hunt')
   return
  }
  if(!this.live)return
  if(angle!==undefined)this.steer(angle)
  this.attempts++
  this.set(abs(this.turned-this.target)>.001?'aim':'grab')
  if(this.still)this.finishMove()
 }
 private finishMove(){
  for(let k=0;k<8&&!this.live&&this.phase!=='done';k++)this.tick(4)
 }
 private set(phase:Phase){this.phase=phase;this.age=0}
 private wave(){
  const t=this.lap
  if(this.still)return this.stillAngle
  return this.count===0?.504*sin(t*1.38)
   :this.count===1?.564*sin(t*1.976+1.946+.308*sin(4.2*t))
   :.512*sin(2.57*t-1.357)+.107*sin(6.114*t)
 }
 tick(dt:number){
  if(this.still&&this.live)return
  this.clock+=dt
  // Integrate to the next mechanical stop, even on slow frames.
  while(dt>1e-8&&this.phase!=='done'){
   const aiming=this.phase==='aim'
   const time=aiming?abs(this.target-this.turned)/3.23:this.duration-this.age
   const step=min(time,dt)
   dt-=step
   this.age+=step
   if(this.live||aiming){
    this.turned=towards(this.turned,this.target,step*(aiming?3.23:2.78))
   }
   if(this.live||aiming||this.phase==='grab'||this.phase==='miss'){
    this.lap+=step*(this.slow?.418:1)*(this.phase==='grab'?.082:1)
    this.angle=this.wave()
    this.bloom=Math.min(1,this.bloom+step*4.71)
   }
   if(step<time)break
   switch(this.phase){
    case 'aim':
     this.turned=this.target
     this.set('grab')
     break
    case 'grab':
     // The last few centimetres of travel are the closing pads.
     if(abs(this.angle-this.turned)<=this.tolerance){
      this.held=this.turned
      this.caughtAt=this.angle
      this.set('carry')
      this.emit('grip')
     }else{
      this.set('miss')
      this.emit('miss')
     }
     break
    case 'carry':
     this.target=this.turned=0
     this.count++
     this.set('light')
     this.emit('land')
     break
    case 'light':
     if(this.count===3){
      this.set('fly')
      this.emit('sing')
     }else{
      this.lap=0
      this.bloom=this.still?1:0
      this.stillAngle=this.count===1?.46:-.488
      this.angle=this.wave()
      this.set('hunt')
     }
     break
    case 'fly':this.set('done');this.emit('finish');break
    case 'miss':this.set('hunt');break
   }
   if(this.still&&this.live)break
  }
 }
 pose(){
  const s=this.phase,t=this.age
  let turn=this.turned,y=home,r=reach,gap=open
  let angle=this.angle,altitude=height,distance=reach
  const bob=this.still?0:.021*sin(this.clock*6.77)
  altitude+=bob
  if(s==='grab'){
   y=lerp(home,height,ease(t,0,.169))
   gap=lerp(open,.085,ease(t,.111,.191))
  }else if(s==='miss'){
   y=lerp(height,home,ease(t,0,.36))
   gap=lerp(.085,open,ease(t,.07,.38))
   altitude+=.071*sin(Math.PI*t/lengths.miss)
  }else if(s==='carry'){
   const f=ease(t,.261,.818)
   turn=this.held*(1-f)
   r=lerp(reach,cup,f)
   gap=.085*(1-ease(t,0,.087))+open*ease(t,.981,1.12)
   y=height+(home-height)*ease(t,.069,.365)-(home-deposit)*ease(t,.712,.986)
   distance=r
   angle=turn+(this.caughtAt-this.held)*(1-ease(t,0,.101))
   altitude=y-.063*ease(t,.984,1.13)
  }else if(s==='light'){
   y=lerp(deposit,home,ease(t,.038,.465))
   r=lerp(cup,reach,ease(t,.169,.551))
  }
  return {turn,r,y,gap,angle,altitude,distance}
 }
}
