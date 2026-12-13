import './ui/frame.css'
import './ui/loading.css'
import {cancelReveal} from './ui/loading'
import './ui/print.css'
import {artwork} from './ui/glyphs'
import {reading} from './ui/reading'
import {el} from './ui/dom'

// A reader link always wins, even if its fragment disappears before the
// main world is imported when the visitor finishes reading.
const invitation=location.hash?null:new URLSearchParams(location.search)
export const firstActivity=invitation?.get('play')
export const firstDoor=!firstActivity&&invitation?.get('view')==='door'

export function motionChoice(){
 try{
  const choice=localStorage.getItem('willow.motion')
  if(choice)return choice==='still'
 }catch{/* Local settings are optional. */}
 return matchMedia('(prefers-reduced-motion: reduce)').matches
}
function loadWorld(){
 return loading??=import('./main').then(module=>module.started).catch(error=>{
  console.warn('The village did not start.',error)
  fallback()
 })
}
export function fallback(){
 cancelReveal()
 const root=el('loading')
 el('world').dataset.status='unavailable'
 root.className='unavailable'
 root.innerHTML=`<section><img src="/lettering/wordmark.svg" width="236" alt="Willow Brook">
 <p>The 3D village couldn’t open here. You can still read all of my work.</p>
 <div><a href="#about">View portfolio</a><button>Retry village</button></div>
 <p><a href="/folio/index.html">Text version</a></p></section>`
 root.querySelector('button')!.onclick=()=>location.reload()
 root.hidden=false
}

let loading:Promise<void>|undefined
artwork()
document.documentElement.dataset.motion=motionChoice()?'reduced':'full'
reading.start(loadWorld)
// A direct chapter can claim the screen before the browser fetches the river.
el('loading').dataset.routed=''
