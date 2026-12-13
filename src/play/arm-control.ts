import {aim,claw,type Joints} from '../world/demonstrator.ts'

export const rad=Math.PI/180
export const joints=['Base','Shoulder','Elbow']
export const castings=['Cog','Bearing','Star']
export const sockets=[2,0,1]
export type Axis=0|1|2
export const limits=[[ -37,37 ],[25,142],[-8,30]]
export function station(i:number){return {x:i<3?.583:.884,z:(i%3-1)*.397}}
export function trayName(n:number){return n<3?'Rack '+(n+1):castings[sockets[n-3]]+' mould'}
export const gripHeight=.145
const clearance=.343, spread=.303
const home=():State=>({angles:aim(-.572,.69,.466),gap:spread,slots:[0,1,2]})
export type State={angles:Joints;gap:number;slots:number[]}
type Command={joint:Axis;angle:number}|{station:number}|{point:Joints}|'claw'
type Tape={start:State;commands:Command[]}
type DriveSound=(cue:'click'|'turn'|'bell'|'success',index?:number)=>void
type Frame={angles:Joints;gap:number;duration:number;manual?:boolean;attach?:number;release?:number}
const key='willow.brook.arm.1'
const copy=(s:State):State=>({angles:[...s.angles],gap:s.gap,slots:[...s.slots]})

// Leave a little room above the taller castings while swinging the arm.
// Only an aligned vertical stroke can take the jaws into the jig.
function safe(angles:Joints){
 const {height,reach}=claw(angles)
 return height>=.288&&height<=.555&&reach>=.535&&reach<=.972&&angles[1]-angles[2]>9*rad
}
function valid(angles:Joints){
 return Array.isArray(angles)&&angles.length===3&&angles.every((v,i)=>Number.isFinite(v)&&v>=limits[i][0]*rad&&v<=limits[i][1]*rad)&&safe(angles)
}
function sane(t:Tape){
 if(!t||!Array.isArray(t.commands)||!t.start)return false
 const {angles,gap,slots}=t.start
 if(!valid(angles))return false
 if(!Array.isArray(slots)||slots.length!==3||!slots.every(i=>Number.isInteger(i)&&i>=-1&&i<6)||new Set(slots).size!==3)return false
 if(gap!==0&&gap!==spread||slots.includes(-1)&&gap!==0)return false
 return t.commands.length>0&&t.commands.length<=256&&t.commands.every(c=>c==='claw'||(c&&typeof c==='object'&&(
  'station' in c?Number.isInteger(c.station)&&c.station>=0&&c.station<6:'point' in c?valid(c.point):
  Number.isInteger(c.joint)&&c.joint>=0&&c.joint<3&&Number.isFinite(c.angle)&&Math.abs(c.angle)<=Math.PI)))
}
let memory:Tape|undefined
function saved(){
 try{
  const tape=JSON.parse(localStorage.getItem(key)??'null')
  if(sane(tape))return tape as Tape
 }catch{/* Local storage is optional. */}
 return memory
}
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t

/** A tiny program is made of arm commands, not a recording of screen
 * coordinates. A saved take runs through the very same joint limits and
 * grasp checks as a visitor's hand, including after a change of screen. */
export class ArmControl{
 state=home()
 recording?:Tape
 tape=saved()
 playing=false
 private cursor=0
 private frames:Frame[]=[]
 private from=home()
 private age=0
 private sweep=0
 private sound:DriveSound
 constructor(sound:DriveSound){this.sound=sound}
 get moving(){return !!this.frames.length}
 get locked(){return this.moving||this.playing}
 get held(){return this.state.slots.indexOf(-1)}
 get fitted(){return this.state.slots.filter((slot,i)=>slot>=3&&sockets[slot-3]===i).length}
 get nearest(){
  const {x,z}=claw(this.state.angles)
  for(let i=0;i<6;i++){
   const place=station(i)
   if(Math.hypot(place.x-x,place.z-z)<.144)return i
  }
  return -1
 }
 get length(){return this.recording?.commands.length??this.tape?.commands.length??0}
 get progress(){return this.cursor}
 start(){
  if(this.locked)return
  this.recording={start:copy(this.state),commands:[]}
  this.sweep=0
 }
 save(){
  const take=this.recording
  this.recording=undefined
  if(!take?.commands.length)return
  this.tape=memory=take
  try{localStorage.setItem(key,JSON.stringify(take))}catch{/* Can still replay here. */}
 }
 replay(){
  if(!this.tape||this.locked||this.recording)return
  this.state=copy(this.tape.start)
  this.cursor=0
  this.playing=true
  this.next()
 }
 stop(){
  this.playing=false
  this.cursor=0
 }
 reset(){
  this.stop()
  this.save()
  this.state=home()
  this.frames=[]
 }
 private next(){
  while(this.playing&&!this.moving){
   const step=this.tape?.commands[this.cursor]
   if(!step){this.stop();return}
   this.cursor++
   this.execute(step)
  }
 }
 private note(command:Command,delta=0){
  const list=this.recording?.commands
  if(!list)return
  const previous=list.at(-1)
  // A drag yields dozens of pointer events. Save its extrema to retain
  // reversals without tying the length of a take to the display rate.
  if(delta&&typeof previous==='object'&&typeof command==='object'&&'joint' in previous&&'joint' in command&&previous.joint===command.joint&&delta*this.sweep>0)list.pop()
  list.push(command)
  this.sweep=delta
  if(list.length>=256)this.save()
 }
 move(index:Axis,angle:number){
  if(this.locked||!Number.isFinite(angle))return
  const step=this.adjust(index,angle)
  const delta=step[index]-this.state.angles[index]
  if(!delta)return
  this.note({joint:index,angle:step[index]},delta)
  this.state.angles=step
 }
 // When the visitor drags the gripper, lower the yoke
 // a little at the outer limit, well above the tops of all the pieces.
 guide(x:number,z:number,height:number){
  if(this.locked)return
  const turn=Math.max(-37*rad,Math.min(37*rad,Math.atan2(z,x)))
  const r=Math.max(.578,Math.min(.969,Math.hypot(x,z)))
  const pose=aim(turn,r,Math.min(Math.max(clearance,height),clearance+.52*(.969-r)))
  if(valid(pose))this.state.angles=pose
 }
 point(){this.note({point:[...this.state.angles]})}
 private adjust(index:Axis,angle:number){
  const [low,high]=limits[index],origin=this.state.angles
  const result:Joints=[...origin]
  const goal=Math.max(low*rad,Math.min(high*rad,angle))
  const n=Math.ceil(Math.abs(goal-origin[index])/(rad*.5))
  for(let j=1;j<=n;j++){
   result[index]=lerp(origin[index],goal,j/n)
   if(!safe(result)){
    result[index]=lerp(origin[index],goal,(j-1)/n)
    break
   }
  }
  return result
 }
 tap(slot:number){
  if(this.locked||slot<0||slot>5)return
  if(this.held>=0&&this.state.slots.includes(slot))return false
  const command={station:slot}
  this.note(command)
  this.execute(command)
  return true
 }
 squeeze(){
  if(this.locked)return
  const slot=this.nearest
  if(this.held>=0||this.state.slots.includes(slot)&&slot>=0)return slot>=0&&this.tap(slot)
  this.note('claw')
  this.execute('claw')
  return true
 }
 private execute(command:Command){
  this.age=0
  this.from=copy(this.state)
  const {angles,gap,slots}=this.state
  if(command==='claw'){
   this.frames.push({angles,gap:gap?0:spread,duration:.21})
   return
  }
  if('point' in command){
   const a=claw(angles),b=claw(command.point)
   this.frames.push({angles:command.point,gap,duration:.093+Math.hypot(a.x-b.x,a.height-b.height,a.z-b.z)*.71})
   return
  }
  if('joint' in command){
   const end=this.adjust(command.joint,command.angle)
   const duration=.055+Math.abs(end[command.joint]-angles[command.joint])*.56
   this.frames.push({angles:end,gap,duration,manual:true})
   return
  }
  const {station:index}=command
  const item=slots.indexOf(index),held=this.held
  if(item>=0&&held>=0)return
  const {x,z}=station(index),turn=Math.atan2(z,x),radius=Math.hypot(x,z)
  const start=claw(angles)
  const top=aim(turn,radius,clearance)
  const down=aim(turn,radius,gripHeight)
  const travel=Math.hypot(start.x-x,start.z-z,start.height-clearance)
  const open=held<0?spread:0
  this.frames.push({angles:top,gap:open,duration:.136+travel*.59})
  if(!this.playing)this.sound('turn')
  if(item<0&&held<0)return
  this.frames.push({angles:down,gap:open,duration:.268})
  const closed=held<0?0:spread
  this.frames.push({angles:down,gap:closed,duration:.162,...(held<0?{attach:item}:{release:index})})
  this.frames.push({angles:top,gap:closed,duration:.314})
 }
 // Every contact is a distinct boundary, even if a slow frame or reduced
 // motion crosses multiple boundaries in one update.
 tick(dt:number,still=false){
  if(!this.moving)return
  while(this.frames.length){
   const frame=this.frames[0],a=this.from.angles,b=frame.angles
   const remain=frame.duration-this.age
   const end=still||dt>=remain
   this.age+=Math.min(remain,dt)
   const f=this.age/frame.duration,u=f*f*(3-2*f)
   const result=this.state
   if(end){
    result.angles=b
    result.gap=frame.gap
   }else{
    result.gap=lerp(this.from.gap,frame.gap,u)
    if(frame.manual)result.angles=[lerp(a[0],b[0],u),lerp(a[1],b[1],u),lerp(a[2],b[2],u)]
    else{
     const start=claw(a),finish=claw(b)
     result.angles=aim(lerp(a[0],b[0],u),lerp(start.reach,finish.reach,u),lerp(start.height,finish.height,u))
    }
    return
   }
   if(frame.attach!==undefined){
    result.slots[frame.attach]=-1
    if(!still||!this.playing)this.sound('click')
   }
   if(frame.release!==undefined&&this.held>=0){
    const held=this.held
    result.slots[held]=frame.release
    if(!still||!this.playing)this.sound(this.fitted===3?'success':'bell',held+2)
   }
   this.from=copy(this.state)
   this.frames.shift()
   this.age=0
   dt=Math.max(0,dt-remain)
   this.next()
  }
 }
}
