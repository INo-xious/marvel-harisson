import {result,pools} from '../play/angling'
import type {Glassfin} from './glassfin'

export const button=(id:string,label:string)=>`<button data-hollow="${id}">${label}</button>`
export type Panel=[string,string,string?]

const meters=['Catch','Tension'].map((name,i)=>`<label>${name}<span role="meter" data-${i?'tension':'pull'} aria-label="${name}" aria-valuemin="0" aria-valuemax="100"><i></i></span></label>`).join('')

// A held reel must survive a change in the tension warning. Keep the
// same button and capture until the visitor actually lets go.
export class Line{
 private finger?:number
 private key?:string
 private gentle:HTMLButtonElement
 private time=0
 private urgent=false
 constructor(private fish:Glassfin,private root:HTMLElement,signal:AbortSignal){
  this.gentle=root.querySelector('[data-hollow=gentle]')!
  window.addEventListener('keyup',e=>{
   if(e.code===this.key){this.key=undefined;this.fish.game.release()}
  },{signal})
  root.addEventListener('contextmenu',e=>{if(fish.playing)e.preventDefault()},{signal})
 }
 get stamp(){
  const {game,state}=this.fish
  return [state,game.lane,game.gentle,game.outcome].join('-')
 }
 get panel():Panel{
  const {state,game:g}=this.fish
  switch(state){
   case 'calling':return ['','', 'Listen for the glassfins.']
   case 'cast':case 'missed':{
    const controls=`<button data-hollow="previous" aria-label="Previous pool">‹</button>
     <span data-pool>${pools[g.lane]}</span>${button('cast','Cast')}<button data-hollow="next" aria-label="Next pool">›</button>`
    const prompt=g.gentle?'Choose a spot. The bite will wait.':matchMedia('(pointer:coarse)').matches?'Tap the water to aim.':'Click the water to aim. Space casts the line.'
    return ['',controls,g.outcome?result[g.outcome]:prompt]
   }
   case 'wait':return ['',button('retrieve','Retrieve'),'Watch the float. Hook when it dips.']
   case 'bite':return ['',button('lift','Hook'),g.gentle?'A bite! Hook when you’re ready.':'A bite! Hook now.']
   case 'fight':return ['',`<div class="cave-gauges">${meters}</div>`+button('reel',g.action),g.instruction]
   case 'caught':return ['A glassfin',button('release','Let it swim free'),'An opal scale for your satchel.']
   default:return ['','']
  }
 }
 update(){
  const g=this.fish.game
  this.gentle.hidden=!this.fish.playing||['caught','release','lifting'].includes(this.fish.state)
  this.gentle.setAttribute('aria-pressed',String(g.gentle))
  if(this.fish.state!=='fight')this.reset()
 }
 frame(dt:number){
  if(this.fish.state!=='fight')return
  const g=this.fish.game
  const control=this.root.querySelector<HTMLElement>('[data-hollow=reel]')
  if(!control)return
  if(control.textContent!==g.action){
   control.textContent=g.action
   const hint=this.root.querySelector('.cave-stop p')
   if(hint&&hint.textContent!==g.instruction)hint.textContent=g.instruction
  }
  if(g.urgent!==this.urgent){
   this.urgent=g.urgent
   this.root.toggleAttribute('data-urgent',this.urgent)
  }
  this.time+=dt
  const fill=(sel:string,level:number)=>{
   const m=this.root.querySelector<HTMLElement>(sel)!
   ;(m.firstElementChild as HTMLElement).style.transform='scaleX('+level+')'
   if(this.time>.112||!m.hasAttribute('aria-valuenow'))m.setAttribute('aria-valuenow',String(Math.round(level*100)))
  }
  fill('[data-pull]',g.pull)
  fill('[data-tension]',g.tension)
  if(this.time>.112)this.time=0
 }
 reset(){
  this.finger=undefined;this.key=undefined;this.urgent=false
  if(this.root.hasAttribute('data-urgent'))this.root.removeAttribute('data-urgent')
  this.fish.game.resetInput()
 }
 down(e:PointerEvent){
  if(this.fish.state!=='fight')return false
  const target=(e.target as Element).closest<HTMLButtonElement>('button')
  if(target&&target.dataset.hollow!=='reel')return false
  e.preventDefault()
  if(this.key||this.finger!==undefined||!e.isPrimary)return true
  this.root.setPointerCapture(e.pointerId)
  this.finger=e.pointerId
  this.fish.reel()
  return true
 }
 up(id:number){
  if(id!==this.finger)return
  this.finger=undefined;this.fish.game.release()
 }
 press(e:KeyboardEvent){
  if(!this.fish.playing)return false
  if(['ArrowLeft','ArrowRight'].includes(e.key)&&this.fish.game.phase==='idle'&&this.fish.state!=='calling'){
   e.preventDefault()
   if(!e.repeat)this.fish.choose(e.key==='ArrowLeft'?-1:1)
   return true
  }
  if(this.fish.state!=='fight'||!(e.code==='Space'||e.key==='Enter'))return false
  const b=(e.target as Element)?.closest?.<HTMLButtonElement>('button')
  if(b&&b.dataset.hollow!=='reel')return false
  e.preventDefault()
  if(!e.repeat&&this.finger===undefined&&!this.key){this.key=e.code;this.fish.reel()}
  return true
 }
}
