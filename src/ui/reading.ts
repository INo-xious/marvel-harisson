import {takePage,turnPage,finishTurn} from './turn'
import {Overlay,focus} from './overlay'
import type {Place} from '../geo'
import type {ReadingSpot} from '../folio'
import {el} from './dom'

const titles:Record<string,string>={
 about:'About',projects:'Projects',contributions:'Open source',timeline:'Timeline',lab:'Robotics and research',
 resume:'Résumé',awards:'Awards',contact:'Contact',
 workbench:'Brass star',chess:'Library chess table'
}
const worldTitle=document.title
const pageFor=(input:string)=>{
 const page=input.replace(/^#/,'')
 if(Object.hasOwn(titles,page)||/^projects\/[a-z0-9_-]{1,118}$/i.test(page))return page
 if(page.startsWith('projects/'))return 'projects'
 return ''
}
type Bookmark={x:number,y:number,page:string,lang:string,anchor?:string,region?:string,index?:number,filter?:string,query?:string}
type Runtime={
 here:()=>ReadingSpot|undefined
 guide:(id:Place)=>void
 rustle:()=>void
 before:()=>void
 change:(turn?:'back'|'forward')=>void
 display:(page:string,view:HTMLElement,prop:boolean)=>void
 touch:(e?:MouseEvent)=>string|undefined
 point:()=>void
 prepare:(page:'chess'|'workbench')=>Promise<(leave:()=>void)=>(()=>void)>
}
type Entry={session:string;depth:number}
/**
 * Reading is available before a WebGL context exists. A new link has a new
 * history entry. The return button unwinds only entries created by this
 * visit, even for a link opened in its own tab.
 */
class Reading {
 readonly overlay=new Overlay()
 private page=''
 private folio?:typeof import('../folio')
 private id=0
 private session=String(performance.timeOrigin)
 private depth=0
 private direct=false
 private destination?:Place
 private anchor?:ReadingSpot
 get spot(){return this.anchor}
 private find=(id:Place)=>{
  if(!this.anchor||this.returning||this.leaving)return
  this.destination=id
  this.close()
 }
 private returning=false
 private scroll=new Map<number,Bookmark>()
 private cleanup?:()=>void
 private world:()=>Promise<void>=async()=>{}
 private leaving=false
 runtime?:Runtime
 get open(){return !!this.page}
 get chapter(){return this.page}
 get playing(){return this.open&&(this.overlay.kind==='play'||this.overlay.kind==='chess')}
 private remember(){
  if(!this.page)return
  const a=document.activeElement
  const container=this.overlay.root.querySelector<HTMLElement>('[data-reading-scroll]')
  const region=a?.closest('.folio-spine')?'.folio-spine':'[data-reading-scroll]'
  const anchor=a instanceof HTMLAnchorElement?a.getAttribute('href')??undefined:undefined
  const index=Array.from(this.overlay.root.querySelectorAll(region+' a')).filter(el=>el.getAttribute('href')===anchor).findIndex(el=>el===a)
  this.scroll.set(this.depth,{page:this.page,lang:this.overlay.root.lang,x:container?.scrollLeft??0,y:container?.scrollTop??0,region,anchor,index,
   filter:container?.querySelector<HTMLSelectElement>('[data-pr-tools] select')?.value,
   query:container?.querySelector<HTMLInputElement>('[data-pr-tools] input')?.value})
 }
 private restore(rev:number){
  const mark=this.scroll.get(this.depth)
  if(!mark)return
  const root=this.overlay.root
  if(mark.query!==undefined){
   const input=root.querySelector<HTMLInputElement>('[data-pr-tools] input')
   const filter=root.querySelector<HTMLSelectElement>('[data-pr-tools] select')
   if(input&&filter){
    input.value=mark.query
    filter.value=mark.filter??''
    input.dispatchEvent(new Event('input'))
   }
  }
  const saved=mark.anchor?Array.from(root.querySelectorAll<HTMLAnchorElement>(mark.region+' a'))
   .filter(a=>a.getAttribute('href')===mark.anchor)[mark.index??0]:undefined
  const link=saved?.getClientRects().length?saved:
   mark.region==='.folio-spine'?root.querySelector<HTMLElement>('.folio-toggle'):undefined
  if(link)focus(link)
  const scroll=()=>{
   if(this.id!==rev)return
   const container=root.querySelector<HTMLElement>('[data-reading-scroll]')
   if(!container)return
   container.scrollTop=mark.y;container.scrollLeft=mark.x
   if(link&&container.contains(link)){
    const r=link.getBoundingClientRect(),area=container.getBoundingClientRect()
    if(r.top<area.top||r.bottom>area.bottom)link.scrollIntoView({block:'nearest'})
   }
  }
  scroll()
  requestAnimationFrame(scroll)
 }
 private state(depth:number){return {willowVisit:{session:this.session,depth} satisfies Entry}}
 private history=()=>{
  if(this.returning){
   this.returning=false
   if(this.direct||location.hash){
    history.replaceState(this.state(0),'',location.pathname+location.search)
   }
   this.direct=false
  }
  const page=pageFor(location.hash)
  const state=history.state?.willowVisit as Entry|undefined
  if(this.page===page)return
  const prior=this.depth
  this.remember()
  if(!state||state.session!==this.session){
   // Manually editing the fragment starts a new, self-contained visit.
   this.session=String(performance.now());this.direct=!!page
   this.depth=0;this.scroll.clear()
   history.replaceState(this.state(0),'')
  }else this.depth=state.depth
  this.show(page,false,true,this.depth<prior)
 }
 start(startWorld:()=>Promise<void>){
  this.world=startWorld
  const page=pageFor(location.hash)
  this.direct=!!page
  history.replaceState(this.state(0),'')
  addEventListener('popstate',this.history)
  addEventListener('hashchange',this.history)
  // A fast second press on the book or stamp must not activate the link
  // that has just appeared under that same finger. Different targets
  // elsewhere and keyboard commands are always live.
  let released:PointerEvent|undefined
  el('world').addEventListener('pointerup',e=>{
   // Only absorb a repeated tap on a 3D prop. On phones the two links
   // from the bridge to the engine and then to chess are 8px apart.
   const prop=e.target instanceof Element&&e.target.closest('#landscape,#pins [data-do^=read-]')
   released=prop?e:undefined
  },{capture:true})
  this.overlay.root.addEventListener('click',e=>{
   const last=released
   released=undefined
   if(!last||!this.open||this.playing||!e.detail||e.timeStamp-last.timeStamp>350)return
   if(Math.hypot(e.clientX-last.clientX,e.clientY-last.clientY)>(last.pointerType==='touch'?21:9))return
   e.preventDefault()
   e.stopImmediatePropagation()
  },{capture:true})
  document.addEventListener('click',event=>{
   const target=event.target
   if(!(target instanceof Element)||event.defaultPrevented||event.button||event.altKey||event.metaKey||event.ctrlKey||event.shiftKey)return
   if(target===this.overlay.root&&this.open){
    event.preventDefault()
    // Backdrop presses during loading leave the chapter in place.
    if(!this.playing&&!target.hasAttribute('aria-busy'))this.close()
    return
   }
   const a=target.closest<HTMLAnchorElement>('a[href^="#"]')
   if(!a||a.target||a.hasAttribute('download')||a.dataset.do)return
   const page=pageFor(a.getAttribute('href')!)
   if(!page)return
   event.preventDefault()
   if(a.closest('#world')&&document.activeElement!==a)focus(a)
   this.navigate(page,!!a.closest('#stop'))
  })
  document.addEventListener('keydown',e=>{
   // Escape belongs to the input method while a candidate is being edited.
   if(!this.open||e.defaultPrevented||e.isComposing||e.keyCode===229||e.key!=='Escape'||e.altKey||e.ctrlKey||e.metaKey)return
   if(this.playing&&this.overlay.kind==='play')return
   e.preventDefault()
   if(!e.repeat)this.close()
  })
  if(page)this.show(page,false,false)
  else startWorld()
 }
 navigate=(path:string,prop=false)=>{
  const next=pageFor(path)
  if(!next||this.returning||this.leaving||next===this.page)return
  if(this.anchor&&(next==='workbench'||next==='chess')){
   const building=next==='workbench'?'mill':'library'
   if(this.anchor.room!==building||this.anchor.upstairs){
    this.find(building)
    return
   }
  }
  if(next==='projects'&&this.page.startsWith('projects/')&&this.scroll.get(this.depth-1)?.page==='projects'){
   this.leaving=true
   history.back()
   return
  }
  this.remember()
  this.depth++
  for(const depth of this.scroll.keys())if(depth>=this.depth)this.scroll.delete(depth)
  history.pushState(this.state(this.depth),'','#'+next)
  this.show(next,prop,false)
 }
 close=()=>{
  if(!this.open||this.returning||this.leaving)return
  if((this.page==='workbench'||this.page==='chess')&&this.depth>0){
   this.leaving=true
   history.back()
   return
  }
  if(this.depth>0&&history.state?.willowVisit?.session===this.session){
   this.returning=true
   history.go(-this.depth)
   return
  }
  this.direct=false
  this.depth=0
  history.replaceState(this.state(0),'',location.pathname+location.search)
  this.show('',false,false)
 }
 display(){
  const view=this.overlay.root.querySelector<HTMLElement>('.folio')
  if(this.page&&view)this.runtime?.display(view.dataset.page||this.page,view,false)
 }
 private async show(page:string,prop:boolean,back:boolean,reverse=false){
  const overlay=this.overlay,host=overlay.root,rev=++this.id
  const first=!this.page
  const previous=host.querySelector<HTMLElement>('.folio-reading')
  const changing=previous&&page&&page!=='chess'&&page!=='workbench'
  const chapters=Object.keys(titles)
  const backwards=back?reverse:chapters.indexOf(page.split('/')[0])<chapters.indexOf(this.page.split('/')[0])
  finishTurn(host)
  const turn=changing?takePage(host,previous,backwards):undefined
  this.leaving=false
  this.cleanup?.();this.cleanup=undefined
  delete host.dataset.reading
  this.page=page
  if(!page){
   document.title=worldTitle
   overlay.close()
   this.anchor=undefined
   this.runtime?.change()
   this.world()
   if(this.destination){
    const id=this.destination
    this.destination=undefined
    this.runtime?.guide(id)
   }
   return
  }
  if(first){
   this.runtime?.before()
   this.anchor=this.direct?undefined:this.runtime?.here()
  }
  const title=titles[page.split('/')[0]]
  document.title=title+' · Marvel Harisson'
  overlay.show('reading',title)
  host.className='turning'
  host.setAttribute('aria-busy','true')
  el('notice').hidden=true
  try{
   if(page==='chess'||page==='workbench'){
    this.runtime?.change()
    host.className='unavailable'
    overlay.replace('<section><p role="status">Opening the '+(page==='chess'?'chess table':'workbench')+'…</p><button>Go back</button></section>')
    host.querySelector('button')!.onclick=this.close
    focus(host.querySelector('button'))
    await this.world()
    if(this.id!==rev)return
    if(!this.runtime||el('world').dataset.status!=='ready')throw Error('3D unavailable')
    const mount=await this.runtime.prepare(page)
    if(this.id!==rev)return
    this.cleanup=mount(this.close)
    if(this.depth>0){
     const leave=host.querySelector<HTMLButtonElement>('button[data-exit],button[data-ch=close]')
     if(leave){
      leave.lang=this.scroll.get(this.depth-1)?.lang||'en'
      leave.textContent=leave.lang==='ja'?'記事に戻る':'Back to project'
      leave.removeAttribute('aria-label')
     }
    }
    host.dataset.reading=page
    return
   }
   this.runtime?.change(turn?(backwards?'back':'forward'):undefined)
   // A second dynamic import still yields to the browser. Once the book
   // is open, replace its text before an empty sheet can be painted.
   const mod=this.folio??=await import('../folio')
   const options={
    navigate:this.navigate, close:this.close, spot:this.anchor, find:this.find,
    touch:(e?:MouseEvent)=>this.runtime?.touch(e),
    point:()=>this.runtime?.point()
   }
   if(this.id!==rev)return
   host.className='reading'
   host.dataset.reading=page
   this.cleanup=mod.mountFolio(host,page,options)
   if(back)this.restore(rev)
   if(turn){
    const face=host.querySelector<HTMLElement>('.folio-reading')!
    turnPage(host,turn,face)
    this.runtime?.rustle()
   }
   // Reading, language and links work independently of scenery. A direct
   // visitor can start on a printed page while the village is being built.
   const view=host.querySelector<HTMLElement>('.folio')!
   if(changing)view.dataset.continued=''
   // Articles chosen from an open atlas stay on its desk. A fresh
   // standalone article link still has its own 3D opening scene.
   if(!this.anchor&&page.startsWith('projects/')&&this.scroll.get(this.depth-1)?.page==='projects')
    view.dataset.fromBook=''
   const place=()=>{
    if(this.id!==rev||!view.isConnected)return
    if(el('world').dataset.status==='unavailable')view.dataset.still=''
    else this.runtime?.display(view.dataset.page||page,view,prop&&first)
   }
   if(el('world').dataset.status==='ready')place()
   else void this.world().then(place)
  }catch(error){
   if(this.id!==rev)return
   host.className='unavailable'
   if(page==='chess'||page==='workbench'){
    overlay.replace('<section><p>This 3D model couldn’t open.</p><button>Go back</button> <a href="#projects">Read the projects</a></section>')
    host.querySelector('button')!.onclick=this.close
    focus(host.querySelector('button'))
    return
   }
   overlay.replace('<section><h1>Marvel Harisson</h1><p>This page couldn’t open.</p><p><a href="/folio/index.html">Text portfolio</a> · <a href="/folio/Marvel-Harisson-resume.pdf">Résumé PDF</a> · <a href="mailto:im.marvel.harisson@gmail.com">Email</a></p><button>Return to the village</button></section>')
   host.querySelector('button')!.onclick=this.close
   focus(host.querySelector('a'))
   console.warn('Reading view could not start.',error)
  }finally{
   if(this.id===rev)host.removeAttribute('aria-busy')
  }
 }
}
export const reading=new Reading()
