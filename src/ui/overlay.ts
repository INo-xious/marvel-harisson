import './guide.css'
import type {Travel} from '../world/travel'
import {angles} from '../world/lenses'
import {el,actionSelector} from './dom'
import {glyph} from './glyphs'
import {placeIds,places,type Place} from '../geo'
const taps='a[href]:not([aria-disabled=true]),button:not(:disabled),input:not(:disabled),select,summary,[tabindex="0"]'
export const focus=(node:HTMLElement|null|undefined)=>{
 if(node&&node!==document.body&&node.isConnected&&node.getClientRects().length)node.focus({preventScroll:true})
 else el('landscape').focus({preventScroll:true})
}
export class Overlay{
 root=el('overlay')
 kind=''
 private origin?:HTMLElement
 private originalAction?:string
 private source?:Element|null
 private revision=0
 private dispose?:()=>void
 get open(){return !!this.kind}
 replace(markup=''){
  this.root.innerHTML=markup
 }
 constructor(){
  this.root.addEventListener('keydown',e=>{
   if(e.key!=='Tab'||e.defaultPrevented)return
   const available=Array.from(this.root.querySelectorAll<HTMLElement>(taps)).filter(x=>x.tabIndex>=0&&x.getClientRects().length&&!x.closest('[inert],[hidden]'))
   const first=available[0],last=available.at(-1)
   if(!first){e.preventDefault();return}
   // A keyboard wrap can land pages away in a scrollable book. The
   // no-scroll helper is for restoring a bookmark, not a fresh Tab step.
   if(document.activeElement===this.root||document.activeElement===(e.shiftKey?first:last)){
    e.preventDefault()
    const next=e.shiftKey?last!:first
    next.focus()
    next.scrollIntoView({block:'nearest',inline:'nearest'})
   }
  })
 }
 show(kind:string,label:string,paper=false){
  if(document.pointerLockElement)document.exitPointerLock?.()
  if(!this.kind){
   this.origin=document.activeElement as HTMLElement
   this.originalAction=actionSelector(this.origin)
   this.source=this.origin?.closest('#stop,#travelMode,#tools,#pins,.mast,#route,#welcome')
  }
  this.dispose?.();this.dispose=undefined
  this.revision++
  this.kind=kind
  this.replace()
  this.root.hidden=false
  this.root.className=paper?'paper':''
  this.root.setAttribute('aria-label',label)
  el('world').inert=true
  this.root.focus({preventScroll:true})
  return this.revision
 }
 paper(kind:string,label:string,markup:string){
  const rev=this.show(kind,label,true)
  this.root.innerHTML=`<section class="panel ${kind}"><button class="close" aria-label="Close ${label.toLowerCase()}" data-do="close">${glyph('close')}</button>${markup}</section>`
  focus(this.root.querySelector<HTMLElement>('.close'))
  return rev
 }
 close(restore=true){
  this.root.removeAttribute('aria-busy')
  this.dispose?.();this.dispose=undefined
  this.kind='';this.revision++
  el('world').inert=false;this.root.hidden=true;this.root.replaceChildren();this.root.className=''
  if(restore){
   const prev=this.origin?.isConnected?this.origin:this.originalAction?(this.source??el('world')).querySelector<HTMLElement>(this.originalAction):null
   focus(prev)
  }
 }
 async map(t:Travel){
  const current=t.id
  const rev=this.show('atlas','Village map')
  const map=t.world.map
  this.root.className='atlas'
  const buttons=placeIds.map(key=>{
   const {title,line}=places[key]
   return `<button data-do="goto-${key}" data-link="${key}" ${current===key?'aria-current="location"':''}>${title}<span class="visually-hidden">, ${line}</span></button>`
  }).join('')
  this.root.innerHTML=`<section class="atlas-layout">
    <div class="map-index">
     <header><h2>Village map</h2><button class="map-zoom" aria-pressed="false">Enlarge</button><button class="close" aria-label="Close map" data-do="close">${glyph('close')}</button></header>
     <div class="list">${buttons}</div>
     <p class="map-note"></p>
    </div>
    <div class="map-print"></div></section>`
  const root=this.root,print=root.querySelector<HTMLElement>('.map-print')!
  const list=root.querySelector<HTMLElement>('.map-index .list')!
  const recenter=()=>{
   const here=list.querySelector<HTMLElement>('[aria-current=location]')!
   if(list.scrollHeight>list.clientHeight){
    const center=here.getBoundingClientRect().top-list.getBoundingClientRect().top+here.offsetHeight/2
    list.scrollTop+=center-list.clientHeight/2
   }
  }
  const edges=()=>{
   list.classList.toggle('before',list.scrollTop>3)
   list.classList.toggle('after',list.scrollHeight-list.clientHeight-list.scrollTop>3)
  }
  list.addEventListener('scroll',edges,{passive:true})
  const layout=new ResizeObserver(()=>{recenter();edges()})
  layout.observe(list)
  this.dispose=()=>{layout.disconnect();map.stop()}
  recenter();edges()
  const zoom=root.querySelector<HTMLButtonElement>('.map-zoom')!
  zoom.onclick=()=>{
   map.stop()
   const larger=root.classList.toggle('expanded')
   zoom.textContent=larger?'Fit map':'Enlarge'
   zoom.setAttribute('aria-pressed',String(larger))
   if(larger){
    print.scrollLeft=print.scrollWidth*(536+13*t.current.eye[0])/1072-print.clientWidth/2
    print.scrollTop=print.scrollHeight*(585+13*t.current.eye[2])/910-print.clientHeight/2
    for(const a of print.querySelectorAll('a'))a.setAttribute('tabindex','0')
   }else{
    for(const a of print.querySelectorAll('a'))a.setAttribute('tabindex','-1')
   }
  }
  const note=root.querySelector<HTMLElement>('.map-note')!
  const highlight=(id:Place)=>{
   root.querySelectorAll('.selected').forEach(e=>e.classList.remove('selected'))
   root.querySelectorAll('[data-link="'+id+'"]').forEach(e=>e.classList.add('selected'))
   note.textContent=places[id].line
  }
  const targets=(group:Element)=>{
   for(const b of group.querySelectorAll<HTMLElement>('[data-link]')){
    const id=b.dataset.link as Place
    b.onpointerenter=()=>highlight(id)
    b.onfocus=()=>highlight(id)
   }
  }
  targets(root);highlight(current)
  focus(this.root.querySelector<HTMLElement>('.close'))
  try{
   const result=await fetch('/guide/atlas.svg')
   if(!result.ok)throw Error('Map unavailable')
   const svg=await result.text()
   if(!svg.startsWith('<svg'))throw Error('Map unavailable')
   if(rev!==this.revision)return
   const fold=!t.reduced&&await map.prepare(svg)
   if(rev!==this.revision)return
   print.innerHTML=svg
   for(const a of print.querySelectorAll<SVGAElement>('[data-place]')){
    const id=a.dataset.place as Place
    a.dataset.link=id
    a.dataset.do='goto-'+id
    a.classList.toggle('current',id===current)
    // One keyboard stop per landmark. The adjacent menu contains the same
    // destinations and focuses the matching drawing as it is traversed.
    a.setAttribute('tabindex',root.classList.contains('expanded')?'0':'-1')
   }
   const [x,,z]=t.current.eye
   const [heading]=angles(t.current)
   print.querySelector('svg')!.insertAdjacentHTML('beforeend',`<g transform="translate(${536+13*x} ${585+13*z}) rotate(${heading*180/Math.PI})" pointer-events="none" role="img" aria-label="Your position">
    <path d="M0-16 10 11 0 7-10 11Z" fill="#ad361c" stroke="#fff5dc" stroke-width="4" stroke-linejoin="round"/>
    <circle cx="0" cy="3" r="2.5" fill="#fff4cb"/></g>`)
   targets(print)
   if(fold&&!t.reduced&&!root.classList.contains('expanded'))map.open(print)
  }catch{
   if(rev===this.revision)print.innerHTML='<p>The drawing is unavailable. Choose a place from the list.</p>'
  }
 }
}
