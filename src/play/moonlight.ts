import {smooth,type Vec} from '../geo'
import type {Finish} from '../world/finish'
import type {Lens} from '../world/valley'
import type {PlayContext} from './context'

export type Reflection={pond:boolean;age:number;lens:Lens;still:boolean}
type Shot='sky'|'river'|'pond'|'return'
const next={sky:'river',river:'pond',pond:'return'} as const
const length={sky:.583,river:3.34,pond:3.49,return:.861}

// Keep the traveller in the dome. Each match dissolve uses one saved
// colour buffer, then renders the next outdoor lens on the same device.
export class Moonlight{
 private last?:Reflection
 private cut?:Finish
 private pending=false
 private age=0
 private lastCue=0
 private shot?:Shot
 private end?:()=>void
 constructor(private ctx:PlayContext){}
 get water(){return this.shot==='river'||this.shot==='pond'}
 get playing(){return !!this.shot}
 begin(done:()=>void){
  if(this.playing)return
  this.end=done
  this.start('sky')
 }
 private start(shot:Shot){
  this.age=0;this.lastCue=0
  this.pending=false
  this.ctx.stage.dataset.moon=shot
  this.shot=shot
 }
 stop(announce=true){
  if(!this.shot)return
  this.cut?.clearCut()
  this.cut=undefined
  this.last=undefined
  this.shot=undefined;this.pending=false
  delete this.ctx.stage.dataset.moon
  if(announce)this.end?.()
  this.end=undefined
 }
 frame(dt:number,finish:Finish):Reflection|undefined{
  if(!this.shot)return
  this.cut=finish
  if(this.ctx.paused())return this.last
  this.last=undefined
  const still=this.ctx.reduced()
  if(this.pending&&this.shot!=='return')this.start(next[this.shot])
  const shot=this.shot
  if(shot!=='sky'&&!still)finish.reveal(smooth(0,shot==='return'?.813:.659,this.age))
  const t=this.age
  this.age+=dt
  if(this.age>=(still?(this.water?2.6:0):length[shot])){
   if(shot==='return'){this.stop();return}
   if(!still)finish.hold()
   this.pending=true
  }
  if(!this.water)return
  const pond=shot==='pond',aspect=innerWidth/innerHeight
  const f=still?.51:smooth(.019,3.37,t)
  const eye:Vec=pond?[24.08+.71*f,2.915-.461*f,-9.013-.105*f]:[5.236+.186*f,4.276-.337*f,.257+.543*f]
  const target:Vec=pond?[24.62,.031,-13.01-f*.323]:[8.42+f*.16,.023,.53]
  const d=Math.hypot(...eye.map((v,i)=>v-target[i]))
  const fov=Math.max(pond?49:44,Math.atan((pond?2.747:2.739)/(aspect*d))*360/Math.PI)
  if(!still){
   const notes=[.37,.558,.746,.934,1.122,1.31,1.538,2.544]
   if(this.lastCue<notes.length&&t>=notes[this.lastCue]){
    const i=this.lastCue++
    if(i<6)this.ctx.sound('star',[0,2,4,5,7,5][pond?5-i:i]+(pond?3:0))
    else this.ctx.sound('splash',i===6?.36:.65)
   }
  }
  return this.last={pond,age:still?2.013:t,lens:{eye,target,fov,day:1,mist:0},still}
 }
}
