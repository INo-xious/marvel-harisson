import {anglingHud,inHand} from '../play/angling-hud'
import {find,focus} from '../play/context'
import {glyph} from '../ui/glyphs'
import type {Glassfin} from './glassfin'
import type {Keeper} from './keeper'
import type {Living} from '../living/village'

export const button=(id:string,label:string)=>`<button data-hollow="${id}">${label}</button>`
export type Panel=[string,string,string?]

// The lake owns the chime, the creature and the offering. Every press,
// drag, key, timing prompt and meter on the rod belongs to anglingHud.
export class Line{
 private screen=document.createElement('div')
 private nav:HTMLElement
 private controls:ReturnType<typeof anglingHud>
 private landed?:HTMLElement
 private last=''
 private lenses:HTMLButtonElement
 private sound:HTMLButtonElement
 private stage=document.createElement('div')
 constructor(private fish:Glassfin,root:HTMLElement,signal:AbortSignal,
  private keeper:Keeper,private host:Living,act:(name:string)=>void){
  this.nav=root.querySelector('nav')!
  this.screen.className='wbp'
  this.screen.dataset.activity='fish'
  this.stage.className='wbp-stage'
  this.screen.append(this.stage)
  const controls=this.controls=anglingHud({
   stage:this.stage,signal,close:()=>act('back'),
   paused:()=>root.inert||!fish.playing||fish.state==='calling'||fish.game.phase==='landed',
   tools:`<button type="button" data-hollow="goggles" aria-keyshortcuts="G" aria-label="Glassfin goggles" title="Glassfin goggles · G" hidden>
     <svg viewBox="0 0 32 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
      <path d="M2 11V7l2-4h4M30 11V7l-2-4h-4M14 11q2-3 4 0"/>
      <circle cx="8" cy="11" r="6"/><circle cx="24" cy="11" r="6"/><path d="M5 11l2-2m14 2 2-2"/>
     </svg>
    </button><button type="button" data-hollow="sound"></button>`,
   act:()=>{
    switch(fish.game.phase){
     case 'idle':fish.cast();break
     case 'cast':case 'wait':fish.retrieve();break
     case 'bite':fish.lift();break
     case 'fight':fish.reel();break
    }
    this.update()
   },
   aim:()=>fish.aimed(),
   choose:()=>{fish.aimed();host.io.cue('click')},
   timing:on=>{host.io.timing(on);host.io.cue('click')},
   warn:()=>host.io.cue('bell',1)
  },fish.game)
  find(controls.top,'[data-exit]').dataset.hollow='back'
  this.lenses=find(controls.top,'[data-hollow=goggles]')
  this.lenses.onclick=()=>this.glasses()
  this.sound=find(controls.top,'[data-hollow=sound]')
  this.sound.onclick=()=>act('sound')
  controls.gentle.dataset.hollow='gentle'
  controls.previous.dataset.hollow='previous'
  controls.after.dataset.hollow='next'
  // A click on a catch must not also be a tap on the lake behind it.
  this.screen.addEventListener('click',e=>e.stopPropagation(),{signal})
 }
 glasses(){
  if(this.lenses.hidden||!this.fish.playing)return
  this.host.pocket.goggles=!this.host.pocket.goggles
  this.host.io.cue('click')
  this.frameLenses()
  if(this.fish.game.phase==='idle')focus(this.controls.action)
 }
 private frameLenses(){
  const worn=this.host.pocket.goggles
  this.lenses.setAttribute('aria-pressed',String(worn))
  this.stage.toggleAttribute('data-lenses',worn)
 }
 get stamp(){return this.fish.game.phase}
 reset(){this.controls.stopInput()}
 update(){
  const {state,game,playing}=this.fish
  if(!playing){
   if(this.screen.isConnected){
    this.reset()
    this.screen.replaceWith(this.nav)
    this.landed?.remove()
    this.landed=undefined
    this.last=''
   }
   return
  }
  if(!this.screen.isConnected)this.nav.replaceWith(this.screen)
  const on=this.host.sound()
  if(this.sound.getAttribute('aria-pressed')!==String(on)){
   this.sound.setAttribute('aria-pressed',String(on))
   this.sound.setAttribute('aria-label',on?'Mute sound':'Turn on sound')
   this.sound.innerHTML=glyph(on?'on':'off')
  }
  const change=state+'-'+game.phase+'-'+this.host.has('glassfin-goggles')
  if(this.last===change)return
  this.last=change
  const {bottom,status,hud,gentle,action,surface,meters,sync}=this.controls
  const phase=game.phase,landing=phase==='landed',calling=state==='calling'
  this.lenses.hidden=landing||!this.host.has('glassfin-goggles')
  this.frameLenses()
  if(game.phase!=='fight')this.reset()
  gentle.setAttribute('aria-pressed',String(game.gentle))
  gentle.hidden=surface.hidden=hud.hidden=calling||landing
  status.hidden=landing
  delete action.dataset.hollow
  if(calling){
   meters.hidden=true
   status.textContent=this.lenses.hidden?'The mill wren can fetch goggles to see the glassfins.':'Listen for the glassfins.'
   return
  }
  if(landing){
   this.stage.dataset.phase='landed'
   meters.hidden=true
   if(state==='caught'&&!this.landed){
    const can=this.keeper.canOffer
    this.landed=inHand(bottom,'<span id="wbp-kind">Glassfin</span> · An opal scale for your satchel',
     can?'Leave an offering':'',gift=>{
      if(gift)this.keeper.act('offer')
      else this.fish.release()
      this.update()
     })
    find(this.landed,'[data-release]').dataset.hollow='release'
    if(can)find(this.landed,'[data-feed]').dataset.hollow='offer'
   }else if(state==='release')this.landed?.remove()
   return
  }
  const names={idle:'cast',cast:'retrieve',wait:'retrieve',bite:'lift',fight:'reel'} as const
  action.dataset.hollow=names[phase]
  sync()
  if(game.phase==='idle')focus(action)
 }
 frame(dt:number){
  if(this.fish.state==='fight')this.controls.updateFight(dt)
 }
}
