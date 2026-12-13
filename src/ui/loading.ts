import {el} from './dom'

// Ten completed jobs, including the first actual frame. A slow download
// holds its share of the line. Optional rooms and deferred scenery never
// hold a visitor at the entrance.
export type Scenery='bridge'|'cottage'|'terrain'|'brook'|'trees'|'meadow'
type Stage=Scenery|'script'|'renderer'|'controls'|'frame'
const stages:Stage[]=['script','renderer','bridge','cottage','terrain','brook','trees','meadow','controls','frame']
const completed=new Set<Stage>()
const idle='Loading the village'
let closing=0

export function progress(stage:Stage){
 const root=el('loading')
 const bar=root.querySelector<HTMLElement>('.crossing')
 if(!bar||root.hidden||completed.has(stage))return
 completed.add(stage)
 const percent=Math.round(100*completed.size/stages.length)
 let message=idle
 if(completed.size>=6){
  if(!completed.has('bridge'))message='Loading Lantern Bridge'
  else if(!completed.has('cottage'))message='Loading the cottage'
  else if(!completed.has('terrain'))message='Loading the paths'
  else if(!completed.has('frame'))message='Opening the village'
  else message='Ready'
 }
 bar.setAttribute('aria-valuenow',String(percent))
 root.style.setProperty('--flight',percent+'%')
 bar.querySelector('.load-caption span')!.textContent=message
 bar.querySelector('.load-caption span:last-child')!.textContent=percent+'%'
}

export function reveal(immediate:boolean){
 const root=el('loading')
 if(root.hidden)return
 progress('frame')
 const finish=()=>{
  root.hidden=true
  root.className=''
  root.removeAttribute('aria-hidden')
 }
 if(immediate||root.classList.contains('unavailable')||el('world').inert){
  finish()
  return
 }
 // Controls are live as soon as the frame is ready. Only the outgoing
 // plate fades. It never consumes a click or a movement key.
 root.setAttribute('aria-hidden','true')
 root.className='leaving'
 closing=window.setTimeout(finish,331)
}
export function cancelReveal(){
 clearTimeout(closing)
 el('loading').removeAttribute('aria-hidden')
}
