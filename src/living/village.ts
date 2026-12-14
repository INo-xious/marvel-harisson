import * as T from 'three'
import {places,toWorld,clamp,type Place,type House,type Vec} from '../geo'
import type {Travel} from '../world/travel'
import {point,angles} from '../world/lenses'
import type {Lens} from '../world/valley'
import type {HUD} from '../ui/hud'
import type {Overlay} from '../ui/overlay'
import {glyph} from '../ui/glyphs'
import {btn} from '../ui/destinations'
import {Furnishings} from '../rooms'
import type {Floor,Focus,HouseHost,Prop,Rect,Upper,UpperFloor} from './contracts'
import {up} from './footing'
import {Sluice} from './sluice'
import {Undercroft} from './undercroft'
import {Meadow} from './meadow'
import {Gear} from './gear'
import {Boats} from './boats'
import {Pocket} from './pocket'
import {Directions} from './directions'
import './living.css'

type Services={
 guide:(id:Place)=>void
 plant:()=>void
 greet:()=>void
 open:(kind:string,label:string)=>HTMLElement
 close:()=>void
 release:()=>void
 sound:(value?:boolean)=>boolean
 audio:()=>AudioContext|undefined
 timing:(gentle?:boolean)=>boolean
 cue:(key:string,n?:number)=>void
 notify:(msg:string)=>void
 redraw:()=>void
}
type Hit={p:Prop,bounds:T.Box3,inverse?:T.Matrix4,enabled:()=>boolean,label:()=>string,where:Vec}
const local=(house:House,height:number)=>{
 const [x,z,y,yaw]=places[house].house
 return new T.Matrix4().makeRotationY(yaw).setPosition(x,y+height,z)
}
const v=(p:Vec)=>new T.Vector3(...p)
export class Living implements HouseHost{
 readonly pocket=new Pocket()
 readonly directions:Directions
 private rooms:Furnishings
 private boats:Boats
 readonly gear:Gear
 readonly meadow:Meadow
 readonly underground:Undercroft
 readonly sluice:Sluice
 readonly props=new Map<string,Hit>()
 private outside=new Set<House>()
 private inside=new Set<House>()
 private view?:Focus
 private cleanup?:()=>void
 private viewing={yaw:0,tilt:0}
 private test=new T.Ray()
 private pos=new T.Vector3()
 revision=0
 get world(){return this.t.world}
 get level(){return this.t.inside.level}
 get night(){return this.t.light>.64}
 get still(){return this.t.reduced}
 get rain(){return this.world.rain}
 get state(){return [this.revision,this.pocket.light,this.pocket.items.size,this.meadow?.near,this.sluice?.state].join('-')}
 constructor(readonly t:Travel,private hud:HUD,private overlay:Overlay,readonly io:Services){
  this.world.structures.owns=this.has
  this.directions=new Directions(t)
  this.underground=new Undercroft(this)
  this.sluice=new Sluice(this)
  this.gear=new Gear(this)
  this.meadow=new Meadow(this)
  this.rooms=new Furnishings(this)
  this.boats=new Boats(this)
 }
 private changed(){
  this.revision++
  this.io.redraw()
 }
 redraw=()=>this.changed()
 audio=()=>this.io.audio()
 sound=(enabled?:boolean)=>this.io.sound(enabled)
 notify=(message:string)=>this.io.notify(message)
 time=(phase:'morning'|'evening')=>{
  this.t.day=phase==='morning'?0:1
  this.changed()
 }
 collect=(id:string,label:string,detail:string)=>{
  if(!this.pocket.find(id,label,detail))return false
  this.io.cue('star',3)
  this.notify(label+' · Saved in your satchel')
  this.changed()
  return true
 }
 has=(id:string)=>this.pocket.items.has(id)
 close=()=>this.io.close()
 block=(level:Floor,r:Rect)=>this.t.inside.ground.block(level,r)
 floor=(id:Upper,plan:UpperFloor)=>{
  const group=plan.group
  this.t.inside.ground.floors.set(id,plan)
  group.visible=false
  const [x,z,y,angle]=places[plan.house].house
  group.position.set(x,y+plan.height,z)
  group.rotation.y=angle
  this.world.scene.add(group)
  group.updateMatrixWorld()
 }
 go=(level:Upper|'down')=>{
  if(!this.t.inside.change(level))return
  this.io.release();this.io.cue('open')
  this.changed()
  this.hud.update()
  document.getElementById('landscape')?.focus({preventScroll:true})
 }
 arrive(id:House){
  if(!this.inside.has(id)){
   this.inside.add(id)
   this.rooms.ensure(id)
   if(id==='mill')this.underground.mill()
  }
  this.changed()
 }
 prop=(p:Prop)=>{
  const room=p.floor!=='outside'?p.floor:undefined
  const plan=room&&up(room)?this.t.inside.ground.floors.get(room):undefined
  const matrix=room?local(plan?.house??(room as House),plan?.height??0):undefined
  const label=()=>typeof p.label==='string'?p.label:p.label()
  const enabled=()=>this.level===room&&!this.t.boat&&(!p.enabled||p.enabled())
  const bounds=new T.Box3().setFromCenterAndSize(v(p.center),v(p.size))
  const ref=v(p.pin||p.center)
  if(matrix)ref.applyMatrix4(matrix)
  const where=ref.toArray()
  this.props.set(p.id,{p,label,enabled,bounds,inverse:matrix?.invert(),where})
  if(p.pin!==false){
   const pin=this.hud.addPin(p.id,label(),'leaf',where,p.reach??(room?5.7:7),Math.min(.28,Math.max(.125,Math.min(p.size[0],p.size[1])*.32)))
   pin.custom=true;pin.enabled=enabled;pin.label=label
  }
 }
 pick(ray:T.Ray){
  let distance=Infinity,id=''
  for(const obj of this.props.values()){
   if(!obj.enabled())continue
   const local=this.test.copy(ray)
   if(obj.inverse)local.applyMatrix4(obj.inverse)
   if(obj.bounds.containsPoint(local.origin)||!local.intersectBox(obj.bounds,this.pos))continue
   const d=obj.p.surface?.(ray)??this.pos.distanceTo(local.origin)
   if(d<distance&&d<(obj.p.reach??(this.level?6.5:8))){distance=d;id=obj.p.id}
  }
  return id?{id,distance}:undefined
 }
 focus=(cfg:Focus)=>{
  this.io.release()
  const root=this.io.open('furnishing',cfg.title)
  this.t.body.start(cfg.posture??'lean',true,this.t.current,this.still)
  this.view=cfg;this.viewing={yaw:0,tilt:0}
  root.className='furnishing'
  this.camera(0,false)
  const abort=new AbortController()
  const opt={signal:abort.signal}
  if(cfg.look){
   let p:{x:number,y:number,id:number}|undefined
   root.addEventListener('pointerdown',e=>{
    if(e.button!==0||p||e.target!==root)return
    p={x:e.clientX,y:e.clientY,id:e.pointerId}
    root.setPointerCapture(e.pointerId)
   },opt)
   root.addEventListener('pointermove',e=>{
    if(!p||p.id!==e.pointerId)return
    this.viewing.yaw+=.0046*(e.clientX-p.x)
    this.viewing.tilt=clamp(this.viewing.tilt-.0046*(e.clientY-p.y),-.94,.91)
    p.x=e.clientX;p.y=e.clientY
   },opt)
   root.addEventListener('lostpointercapture',()=>p=undefined,opt)
   root.addEventListener('keydown',e=>{
    if(!e.key.startsWith('Arrow'))return
    e.preventDefault()
    this.viewing.yaw+=(e.key==='ArrowRight'?.1:e.key==='ArrowLeft'?-.1:0)
    this.viewing.tilt=clamp(this.viewing.tilt+(e.key==='ArrowUp'?.08:e.key==='ArrowDown'?-.08:0),-.94,.91)
   },opt)
  }
  let cleanup:void|(()=>void)
  if(cfg.setup)cleanup=cfg.setup(root,this.close)
  else{
   root.innerHTML='<button class="stand-up" data-do="close">'+glyph('return')+'Stand up</button>'
   root.querySelector('button')!.focus()
  }
  this.cleanup=()=>{abort.abort();cleanup?.();cfg.end?.()}
  this.changed()
 }
 dismiss(){
  const cleanup=this.cleanup
  if(this.view)this.t.body.start(this.view.posture??'lean',false,this.t.current,this.still)
  this.cleanup=undefined;this.view=undefined
  cleanup?.()
  this.changed()
 }
 camera(dt:number,frame=true):Lens|undefined{
  const cfg=this.view
  if(!cfg)return
  const pose=typeof cfg.pose==='function'?cfg.pose():cfg.pose
  const lens=this.level?this.t.inside.pose(pose):{...pose,day:this.t.light,mist:0,fov:pose.fov??60}
  if(cfg.look){
   const [yaw,pitch]=angles(lens)
   if(cfg.lookBounds){
    const [x,y,X,Y]=cfg.lookBounds
    this.viewing.yaw=clamp(this.viewing.yaw,x,X)
    this.viewing.tilt=clamp(this.viewing.tilt,y,Y)
   }
   lens.target=point(lens.eye,yaw+this.viewing.yaw,clamp(pitch+this.viewing.tilt,-1.19,1.19))
  }
  const shown=frame?this.t.body.view(lens,dt,this.still):lens
  this.world.pose(shown)
  if(frame)cfg.frame?.(dt)
  return shown
 }
 tick(dt:number){
  for(const id of this.world.structures.outside.keys())if(!this.outside.has(id)){
   this.outside.add(id)
   this.rooms.exterior(id)
  }
  this.rooms.tick(dt)
  this.boats.tick(dt)
  this.meadow.tick(dt)
  this.underground.tick(dt)
  this.sluice.tick(dt)
 }
 upperActions(){
  const candidates=[...this.props.values()].filter(({p,enabled})=>enabled()&&!p.id.includes('down-')&&p.pin!==false).slice(0,2)
  return candidates.map(({p,label})=>btn(p.id,label())).join('')
 }
 private nearby(){
  if(!this.level)return
  const title=this.t.inside.plan?.title??places[this.t.room!].title
  const root=this.io.open('nearby',title)
  root.className='paper'
  root.innerHTML='<section class="settings close-by"><button class="close" data-do="close" aria-label="Close">'+glyph('close')+'</button><h2>'+title+'</h2><p>Touch an object, or choose it here.</p><div class="near-list"></div></section>'
  const list=root.querySelector('.near-list')!
  const buttons=new Set<string>()
  const put=(label:string,click:()=>void,parent:Element=list,key='')=>{
   if(buttons.has(label))return
   buttons.add(label)
   const b=document.createElement('button')
   b.textContent=label
   if(key)b.dataset.near=key
   b.onclick=e=>{e.preventDefault();this.close();click()}
   parent.appendChild(b)
  }
  const eye=this.world.camera.position
  const found=[...this.props.values()].filter(o=>o.enabled()).sort((a,b)=>v(a.where).distanceTo(eye)-v(b.where).distanceTo(eye))
  const drawers=new Map<string,Hit[]>()
  for(const o of found){
   const match=o.p.id.match(/^room-\w+-drawer-(\d+)-\d+$/)
   const group=match?.[1]??(o.p.id.startsWith('nursery-')?'plants':'')
   if(group){
    const rows=drawers.get(group)??[]
    rows.push(o)
    drawers.set(group,rows)
   }else put(o.label(),()=>this.act(o.p.id),list,o.p.id)
  }
  for(const a of document.querySelectorAll<HTMLElement>('#stop .stop-actions > :is(button,a)'))put(a.innerText||a.textContent||'',()=>a.click())
  for(const [group,rows] of drawers){
   const panel=document.createElement('details')
   const title=document.createElement('summary')
   const desk=rows[0].label().replace(/^Open /,'').replace(/ drawer \d+$/,'')
   title.textContent=group==='plants'?'Greenhouse plants':desk.charAt(0).toUpperCase()+desk.slice(1)+' drawers'
   panel.appendChild(title)
   for(const o of rows.sort((a,b)=>a.p.id.localeCompare(b.p.id)))put(o.label(),()=>this.act(o.p.id),panel,o.p.id)
   list.appendChild(panel)
  }
  focusFirst(root)
 }
 private bag(selected?:string){
  this.cleanup=this.gear.open(this.io.open('satchel','Satchel'),selected)
 }
 private toggleLamp(){
  if(!this.pocket.light&&!this.t.room&&this.t.mode==='tour'&&!this.t.boat)this.t.walk(false)
  this.pocket.light=!this.pocket.light
  const on=this.t.boat?'Lantern ready for shore.':this.t.rest?'Lantern ready for your walk.':'You’re carrying the lantern.'
  this.notify(this.pocket.light?on:'Lantern stowed.')
  this.changed()
 }
 act(key:string){
  if(this.sluice.act(key))return true
  const prop=this.props.get(key)
  if(prop){
   if(prop.enabled()&&!this.t.busy&&!this.t.crossing){
    this.io.release()
    prop.p.act()
    this.changed()
   }
   return true
  }
  switch(key){
   case 'row-boat':this.boats.board('skiff');break
   case 'sail-boat':this.boats.board('sail');break
   case 'sail-route':this.boats.sailRoute();break
   case 'paddle':this.boats.paddle();break
   case 'boat-turn':this.boats.about();break
   case 'nearby':this.nearby();break
   case 'satchel':this.bag();break
   case 'inspect-seeds':if(this.has('moon-seeds'))this.bag('moon-seeds');break
   case 'inspect-glass':this.bag('moon-leaf');break
   case 'carry-light':this.toggleLamp();break
   case 'exit':if(this.t.upper)this.go('down');else if(this.t.boat)this.disembark();else return false
    break
   default:return false
  }
  return true
 }
 boatPanel(){return this.boats.panel()}
 disembark(){this.boats.land()}
 paddleTo(x:number,y:number){this.boats.tap(x,y)}
 steer(dt:number){this.boats.steer(dt)}
 turnBoat(dx:number,dy:number){this.boats.turn(dx,dy)}
}
function focusFirst(root:HTMLElement){
 root.querySelector('button')?.focus({preventScroll:true})
}
