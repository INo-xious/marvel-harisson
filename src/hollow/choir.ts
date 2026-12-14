import type {Scene,Vector3} from 'three'
import {smooth} from '../geo'
import type {Living} from '../living/village'
import {button,type Panel} from './line'
import {jellies} from './jellies'
import {reefs,shoals} from './shoals'
import {tap} from '../rooms/fittings'

const recorded='willow.mooncap.reef.'
const voices=[[392,493.88,587.33],[493.88,659.255,784],[587.33,784,987.77]]
const visited=new WeakMap<Living,Set<number>>()
const {max,min}=Math
export class Choir{
 private fish
 private bells
 private known:Set<number>
 private light=[0,0,0]
 private open=[0,0,0]
 private echo=[0,0,0]
 private clock=0
 private missed=0
 private reply=0
 private singing=-1
 private school=-1
 private offered=-1
 private solo=false
 private tune=true
 get gentle(){return this.host.still||this.host.io.timing?.()===true}
 get complete(){return this.known.size===3}
 get listening(){return this.school>=0}
 get answering(){return this.reply>0}
 get engaged(){return this.offered>=0}
 get focus(){return this.answering&&this.singing>=0?reefs[this.singing]:this.listening?reefs[this.school]:this.goal}
 get goal(){return this.engaged?reefs[this.offered]:undefined}
 get ready(){return this.listening&&(this.gentle||this.tune)}
 get stamp(){return [this.school,this.offered,this.known.size,this.missed>0,this.reply>0,this.ready,this.gentle].join('/')}
 constructor(scene:Scene,private host:Living,simple:boolean){
  this.fish=shoals(scene,simple)
  this.bells=jellies(scene,simple)
  this.known=visited.get(host)??new Set<number>()
  visited.set(host,this.known)
  for(let i=0;i<3;i++){
   try{if(localStorage.getItem(recorded+i)==='lit')this.known.add(i)}catch{}
   if(host.has('jelly-bell'))this.known.add(i)
   if(this.known.has(i))this.open[i]=1
  }
  if(this.complete)this.award()
 }
 private award(){
  if(!this.host.has('jelly-bell'))this.host.collect('jelly-bell','Moon jelly bell','Three shoals taught me this tune in the crystal garden. The fish glow gold when they hear it.')
 }
 reset(){
  this.offered=this.school=this.singing=-1
  this.missed=this.reply=this.clock=0
  this.solo=false
 }
 seek(p:Vector3){
  const choices=reefs.map((v,i)=>({d:p.distanceTo(v),i})).filter(o=>!this.known.has(o.i))
  if(!choices.length)return
  this.offered=choices.sort((a,b)=>a.d-b.d)[0].i
  this.reply=0
  return this.goal
 }
 get label(){return this.complete?'Sing with the fish':this.known.size?'Find the next shoal':'Follow the lanternfish'}
 get panel():Panel|undefined{
  if(this.answering){
   const line=this.complete?(this.solo?'The lanternfish sing along.':'The moon jelly bell is in your satchel.'):
    this.known.size===2?'One little bell is still asleep.':'Two more shoals are waiting.'
   return [this.solo?'':this.complete?'The garden sings':'A moon jelly wakes','',line]
  }
  if(this.listening){
   const hint=this.gentle?'The fish are waiting for your song.':
    this.ready?'The shoal is glowing gold.':this.missed?'Listen for the chime and try again.':'Sing when the fish turn gold.'
   return ['The sleeping jelly',button('sing-back',this.ready?'Sing now':'Sing')+button('free','Swim on'),hint]
  }
  if(this.engaged)return ['',button('seek','Swim to the shoal')+button('free','Swim on'),'Follow the light to the coral.']
 }
 private notes(hz:number[],gain:number){
  if(!this.host.sound())return
  const audio=this.host.audio()
  hz.forEach((v,i)=>tap(audio,v,1.673,gain,.166*i))
 }
 sing(){
  if(this.answering)return
  if(this.complete){
   this.solo=true
   this.singing=-1
   this.notes([392,493.88,587.33,784,987.77,784,587.33,392],.025)
   this.reply=3.4
   this.echo.fill(1)
   this.offered=this.school=-1
   return
  }
  if(!this.listening)return
  if(!this.ready){
   this.missed=1.614
   this.notes([293.66],.012)
   return
  }
  const i=this.school
  this.solo=false
  this.known.add(i)
  try{localStorage.setItem(recorded+i,'lit')}catch{}
  this.notes([...voices[i],...voices[i].map(v=>v*1.501)],.021)
  this.singing=i
  this.reply=this.host.still?1.71:3.219
  this.echo[i]=1
  this.missed=this.clock=0
  this.offered=this.school=-1
  if(this.complete)this.award()
 }
 update(t:number,dt:number,player:Vector3,available:boolean){
  const {still}=this.host
  this.missed=max(0,this.missed-dt)
  this.reply=max(0,this.reply-dt)
  this.clock+=dt
  if(available&&!this.answering&&this.engaged){
   const i=this.offered
   const gap=reefs[i].distanceTo(player)
   if(!this.listening&&gap<3.41){
    this.clock=0
    this.school=i
    this.tune=false
   }else if(this.listening&&gap>3.93)this.school=-1
  }
  const phase=this.clock%3.52
  const lit=this.listening&&(this.gentle||phase>=1.45&&phase<=2.895)
  if(lit&&!this.tune)this.notes([659.25,987.77],.018)
  this.tune=lit
  for(let i=0;i<3;i++){
   const call=this.school===i?(this.gentle?1:smooth(1.265,1.469,phase)*(1-smooth(2.875,3.082,phase))):0
   this.open[i]=this.known.has(i)?still?1:min(1,this.open[i]+dt*.553):0
   this.echo[i]=still?0:max(0,this.echo[i]-dt*.429)
   this.light[i]=max(call,this.solo?.66*this.echo[i]:0)
  }
  this.bells(t,this.light,this.open,this.echo)
  this.fish(t,dt,player,this.light,this.echo,still)
 }
}
