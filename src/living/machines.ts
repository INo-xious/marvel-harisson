import * as T from 'three'
import {TAU,clamp,smooth,type Vec} from '../geo'
import {P,Brush,rgb} from '../world/mesh'
import type {Living} from './village'
import {glyph} from '../ui/glyphs'
import type {Pose} from './contracts'
const {sin,cos,PI}=Math
const oak='#ae582b',brass='#e6aa45',aqua='#2f8c85',ivory='#ffe9ae',ebony='#302532',red='#b63423'

function group(parent:T.Group,name:string,at:Vec=[0,0,0]){
 const node=new T.Group()
 node.name=name;node.position.set(...at);parent.add(node)
 return node
}
function teeth(b:Brush,r:number,n:number){
 b.ring(brass,0,0,0,r*.84)
 b.pole(oak,0,0,0,r*.36,.068,16,[PI/2,0,0])
 b.pole(brass,0,0,0,r*.181,.114,7,[PI/2,0,0])
 for(let j=0;j<n;j++){
  const a=TAU*j/n
  b.box(brass,r*cos(a),r*sin(a),0,r*.25,r*.17,.051,[0,0,a])
  if(j%3===0)b.bar(brass,P(),P(r*.828*cos(a),r*.828*sin(a),0),.036,.037)
 }
}
function bench(host:Living,root:T.Group){
 const b=new Brush(),mat=host.world.art.ink('HOUSE INSIDE')
 const bed=group(root,'Launch cradle',[-.6,.952,-6.719])
 b.box(ebony,0,.072,0,1.033,.144,.566)
 b.box(oak,0,.127,0,1.066,.043,.597)
 b.box(aqua,0,.087,.284,.341,.087,.009)
 for(const k of [-1,1]){
  b.box(brass,.42*k,.094,0,.022,.182,.608)
  b.bar(ebony,P(k*.268,.148,0),P(k*.143,.295,0),.054)
  b.ring(brass,k*.16,.273,0,.074,[0,PI/2,0])
 }
 const ink='#397772'
 b.box(ink,.571,.088,.014,.139,.123,.274)
 b.box(brass,.612,.087,.011,.027,.167,.304)
 b.end(mat,bed,'Brass foot and cedar rest',false)
 const left=group(bed,'Main spring',[.871,.431,-.28]),right=group(bed,'Ratchet',[1.218,.242,-.28])
 teeth(b,.23,18);b.end(mat,left,'Eighteen teeth',false)
 teeth(b,.151,12);b.end(mat,right,'Twelve teeth',false)
 const stand=group(bed,'Winding post')
 b.box(ebony,1.013,.143,-.374,.709,.274,.096)
 b.bar(oak,P(.883,0,-.39),P(.872,.428,-.39),.091)
 b.pole(brass,.871,.431,-.34,.033,.176,9,[PI/2,0,0])
 b.end(mat,stand,'Corner block',false)
 const plane=group(bed,'Kingfisher • unfinished glider',[0,.385,0])
 const blades=group(plane,'Ash propeller',[.437,0,0])
 b.pole(ebony,0,0,0,.045,.125,10,[0,0,PI*.5])
 for(const k of [-1,1]){
  b.rock('#d2773e',0,k*.092,0,.021,.118,.035,[.27*k,0,0],1)
  b.rock(ivory,0,k*.174,k*.019,.024,.031,.031)
 }
 b.rock(brass,.049,0,0,.036)
 b.end(mat,blades,'Twisted propeller blades',false)
 b.limb(aqua,[P(-.518,.022,0),P(-.107,0,0),P(.214,0,0),P(.391,0,0)],[.023,.071,.102,.076],12,.12,.007,.024)
 b.pole(brass,.39,0,0,.081,.029,12,[0,0,PI*.5])
 b.rock('#225469',-.004,.069,0,.141,.078,.069,[0,0,.172],1)
 b.ring(brass,.02,.086,0,.065,[0,PI/2,0])
 b.box(red,-.421,.092,0,.145,.164,.024,[0,0,.174])
 b.box(ivory,-.425,.128,0,.154,.032,.028,[0,0,.174])
 for(const k of [-1,1]){
  b.box(aqua,-.401,.029,k*.107,.149,.022,.22,[0,.25*k,0])
  b.bar(ebony,P(.184,-.043,0),P(.29,-.166,k*.128),.017)
  b.pole(ebony,.292,-.166,k*.131,.064,.041,12,[PI/2,0,0])
  b.pole(brass,.292,-.166,k*.131,.021,.057,12,[PI/2,0,0])
 }
 b.end(mat,plane,'Jade fuselage, tailplane and wheels',false)
 const wings=[-1,1].map(k=>{
  const wing=group(plane,'Silk on bent ribs',[.093,.076,k*.055])
  const point=(i:number,v:number)=>P((v-.5)*(.316-i*.143)-.083*i,.022*sin(PI*v)+.018*i,k*.763*i)
  for(let i=0;i<12;i++){
   for(let j=0;j<5;j++){
    const paint=i===9||i===11?red:i===10?ivory:'#efb056'
    const a=point(i/12,j/5),d=point(i/12,(j+1)/5)
    b.face(a,d,point((i+1)/12,(j+1)/5),point((i+1)/12,j/5),rgb(paint,.84),paint)
    if(i%2===0)b.bar('#87432d',a,d,.004)
   }
  }
  for(const v of [0,1])b.bar(ebony,point(0,v),point(1,v),.011)
  b.bar(ebony,P(-.132,-.121,0),point(.51,.226),.01)
  b.end(mat,wing,'Fabric skin and spars',false)
  return wing
 })
 return {blades,wings,plane,left,right}
}

function orrery(host:Living,root:T.Group){
 const mat=host.world.art.ink('HOUSE INSIDE'),b=new Brush()
 const foot=group(root,'Unfinished planetarium',[-2.67,.945,-3.338])
 b.pole(oak,0,.099,0,.519,.177,16)
 b.pole(aqua,0,.19,0,.49,.041,16)
 b.ring(brass,0,.194,0,.49,[PI/2,0,0])
 b.pole(ebony,0,.362,0,.056,.481,9)
 for(let i=0;i<24;i++){
  const a=i*TAU/24
  b.box(brass,.419*sin(a),.214,.418*cos(a),.015,.012,i%3?.046:.084,[0,a,0])
 }
 b.end(mat,foot,'Star dial and unfilled slots',false)
 const dial=group(foot,'Rotating sky',[0,.687,0])
 dial.rotation.z=.19
 b.rock('#ffcb63',0,0,0,.137,.137,.137,undefined,2)
 b.end(host.world.art.ink('GLOW'),dial,'A little model sun',false)
 const orbs=[.246,.443,.612].map((r,i)=>{
  const m=group(dial,'Orbit '+i)
  m.rotation.z=-.37+i*.51
  const path=Array.from({length:49},(_,j)=>P(r*cos(j*TAU/48),0,r*sin(j*TAU/48)))
  b.limb(brass,path,path.map(()=>.0064),6,0,0,0)
  b.pole('#ab7946',0,-.212,0,.067,.052,9)
  b.end(mat,m,'Etched orbit',false)
  const orb=group(m,'Planet')
  b.bar(brass,P(0,-.193,0),P(r,0,0),.011)
  const size=[.044,.106,.081][i]
  b.rock([red,'#3781a2','#e18845'][i],r,0,0,size,size,size,undefined,2)
  if(i===1){
   b.ring('#7dbe8c',r,.019,0,.092,[1.524,0,-.587])
   b.rock(ivory,r+.111,.124,0,.024)
   b.bar(ebony,P(r,0,0),P(r+.111,.124,0),.006)
  }
  if(i===2)b.ring('#f1c483',r,0,0,.118,[1.367,.42,.021])
  b.end(mat,orb,'Travelling world',false)
  return orb
 })
 return orbs
}
function controls(ui:HTMLElement,title:string){
 ui.innerHTML='<section class="basement"><button data-do="close">'+glyph('return')+'Step back</button><h2>'+title+'</h2><div></div><p role="status"></p></section>'
 const row=ui.querySelector('.basement div')!
 const note=ui.querySelector('p')!
 const add=(label:string,key:string,act:()=>void)=>{
  const b=document.createElement('button')
  b.textContent=label;b.dataset.machine=key;b.onclick=act
  row.appendChild(b);return b
 }
 return {add,note}
}
export class Machines {
 private glider:ReturnType<typeof bench>
 private planets:ReturnType<typeof orrery>
 private running=false
 private winding=0
 private folded=true
 private gear=0
 private age=-1
 private time=.87
 private wing=1
 private refresh?:()=>void
 constructor(private host:Living,root:T.Group){
  this.glider=bench(host,root);this.planets=orrery(host,root)
  host.prop({floor:'cellar',id:'clockwork',label:'Turn the planets',center:[-2.631,1.522,-3.401],size:[1.48,1.32,1.411],pin:[-2.76,2.29,-3.311],reach:4.64,act:()=>this.sky()})
  host.prop({floor:'cellar',id:'flying-machine',label:'Test the glider',center:[-.591,1.414,-6.877],size:[2.28,1.182,1.06],pin:[-.654,1.999,-6.801],reach:5.36,act:()=>this.try()})
 }
 private sky(){
  const host=this.host
  host.focus({title:'Orrery',pose:{eye:[-.713,2.383,-2.931],target:[-2.666,1.521,-3.34],fov:innerWidth<innerHeight?84:46},setup:ui=>{
   const {add,note}=controls(ui,'Orrery')
   const run=add(this.running?'Stop':'Start','run',()=>{
    this.running=!this.running
    run.textContent=this.running?'Stop':'Start'
    note.textContent=this.running?'The long brass arm turns once for every four turns of the small one.':''
    host.io.cue('open')
   })
   run.disabled=host.still
   const step=add('Turn by hand','orbit',()=>{this.time+=.46;host.io.cue('chime',3)})
   if(host.still)note.textContent='Turn the handle to move the planets.'
   ;(host.still?step:run).focus()
  }})
 }
 private try(){
  const host=this.host
  const pose=():Pose=>{
   const aspect=innerWidth/innerHeight,narrow=aspect<1
   return narrow?{eye:[-.612,2.142,-2.541],target:[-.591,1.652,-6.67],fov:clamp(Math.atan(.476/aspect)*360/PI,53,96)}:
    {eye:[-.309,2.101,-3.491],target:[-.571,1.67,-6.614],fov:clamp(Math.atan(.609/aspect)*360/PI,39,64)}
  }
  host.focus({title:'Wind-up glider',pose,setup:ui=>{
   const {add,note}=controls(ui,'Wind-up glider')
   const wings=add('Open wings','wings',()=>{
    this.folded=!this.folded;host.io.cue('open');this.refresh?.()
   })
   const wind=add('Wind up','wind',()=>{
    this.winding=1;this.gear+=1.12;host.io.cue('chime',2);this.refresh?.()
   })
   const launch=add('Release','release',()=>{
    if(this.folded||this.winding<.981)return
    this.age=0;this.winding=0
    host.io.cue('open');this.refresh?.()
    if(host.still)this.land()
   })
   this.refresh=()=>{
    const flying=this.age>=0
    wings.textContent=this.folded?'Open wings':'Fold wings'
    wings.disabled=flying;wind.disabled=this.winding>.98||flying
    launch.disabled=flying||this.folded||this.winding<.98
    note.textContent=flying?'':this.folded?'Unfold the wings.':this.winding?'The spring is tight.':'Turn the small brass gear.'
   }
   this.refresh();wings.focus()
   return ()=>{this.refresh=undefined}
  }})
 }
 private land(){
  this.age=-1;this.refresh?.()
  this.host.collect('glider','Brass glider','A working model from the workshop under the mill. Its cloth wings fold along the grain of the wood.')
 }
 tick(dt:number){
  const {glider:{left,right,plane,wings,blades},host:h}=this
  if(!h.still){
   if(this.running)this.time+=dt*.71
   this.gear-=Math.sign(this.gear)*Math.min(Math.abs(this.gear),dt*1.54)
   this.wing+=clamp(+this.folded-this.wing,-dt*1.63,dt*1.63)
  }else this.wing=+this.folded
  left.rotation.z=-this.gear;right.rotation.z=1.5*this.gear
  wings[0].rotation.x=1.391*this.wing;wings[1].rotation.x=-1.391*this.wing
  for(const [i,m] of this.planets.entries())m.rotation.y=this.time*(4/(1<<i))+i*2.72
  if(this.age>=0){
   this.age+=dt
   blades.rotation.x+=dt*26
   const u=clamp(this.age/4.83),f=smooth(0,.21,u)*smooth(1,.847,u)
   const a=TAU*smooth(0,1,u)
   plane.position.set(.838*sin(a),.385+f*(.686+.102*sin(2*a)),f*(.361-.374*cos(a)))
   plane.rotation.set(-.18*f,-a,.137*cos(a)*f,'YXZ')
   if(u>=1||h.still)this.land()
  }
  if(this.age<0){
   plane.position.set(0,.385,0);plane.rotation.set(0,0,0)
   if(this.winding&&!h.still)blades.rotation.x+=dt*2
  }
 }
}
