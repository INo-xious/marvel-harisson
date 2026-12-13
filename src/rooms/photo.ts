import {clamp,type Vec} from '../geo'
import type {HouseHost} from '../living/contracts'
import {glyph} from '../ui/glyphs'
import {tap} from './fittings'

/** Photographs stay in the browser. Keep only the current print and
 * release it when the visitor goes back to the viewfinder. */
export function photoView(host:HouseHost,eye:Vec){
 let fov=innerWidth<innerHeight?59:43
 const world=host.world
 host.focus({title:'The lookout camera',look:true,lookBounds:[-1.232,-.566,1.953,.686],
  pose:()=>({eye,target:[eye[0]+.5422,eye[1]-.155,eye[2]+.8402],fov}),
  setup(root,close){
   root.innerHTML='<button class="stand-up" data-do="close">'+glyph('return')+'Step away</button>'+
     '<div class="finder" aria-hidden="true"><i></i><i></i><i></i><i></i></div>'+
     '<div class="expose"><p>Drag or use the arrow keys to frame the view.</p><div>'+
     '<button aria-label="Zoom out" data-wider>'+glyph('wider')+'</button>'+
     '<button data-shutter>Take photo</button>'+
     '<button aria-label="Zoom in" data-nearer>'+glyph('nearer')+'</button></div></div>'+
     '<figure class="exposure" hidden><img alt="Your photograph from the willow lookout">'+
     '<figcaption><button>Retake</button><a download="Willow Brook.jpg">Save photo</a></figcaption></figure>'
   const finder=root.querySelector<HTMLElement>('.finder')!
   const controls=root.querySelector<HTMLElement>('.expose')!
   const print=root.querySelector<HTMLElement>('.exposure')!
   const shutter=root.querySelector<HTMLButtonElement>('[data-shutter]')!
   const wider=root.querySelector<HTMLButtonElement>('[data-wider]')!
   const nearer=root.querySelector<HTMLButtonElement>('[data-nearer]')!
   const img=print.querySelector('img')!,save=print.querySelector('a')!
   let src='',gone=false
   const revoke=()=>{
    if(src)URL.revokeObjectURL(src)
    src=''
   }
   const zoom=(d:number)=>{
    fov=clamp(fov+d,17,65)
    wider.disabled=fov>=65;nearer.disabled=fov<=17
    tap(host.audio(),221,.081,.02)
   }
   wider.onclick=()=>zoom(6)
   nearer.onclick=()=>zoom(-6)
   const reset=()=>{
    revoke()
    finder.hidden=controls.hidden=false
    print.hidden=true
    img.removeAttribute('src');save.removeAttribute('href')
    shutter.focus()
   }
   const bind=(file:Blob|null)=>{
    if(gone)return
    shutter.disabled=false
    if(!file){host.notify('Couldn’t develop this photo. Try again.');return}
    src=URL.createObjectURL(file)
    img.src=save.href=src
    controls.hidden=finder.hidden=true
    print.hidden=false
    save.focus()
   }
   shutter.onclick=()=>{
    if(shutter.disabled||!print.hidden)return
    shutter.disabled=true
    tap(host.audio(),326,.048,.06)
    world.expose=canvas=>{
     // WebKit may discard the WebGL back buffer before asynchronous
     // JPEG encoding. Copy this one frame while the drawing pass is live.
     try{
      const plate=document.createElement('canvas')
      plate.width=canvas.width;plate.height=canvas.height
      plate.getContext('2d',{alpha:false})!.drawImage(canvas,0,0)
      plate.toBlob(bind,'image/jpeg',.965)
     }catch{bind(null)}
    }
   }
   const key=(e:KeyboardEvent)=>{
    if(!print.hidden){
     if(e.key.startsWith('Arrow'))e.stopImmediatePropagation()
     return
    }
    if(e.ctrlKey||e.altKey||e.metaKey)return
    if(e.key==='-'||e.key==='_'||e.key==='+'||e.key==='='){
     e.preventDefault()
     zoom(e.key==='-'||e.key==='_'?6:-6)
    }
   }
   root.addEventListener('keydown',key,true)
   print.querySelector('button')!.onclick=reset
   root.querySelector<HTMLButtonElement>('.stand-up')!.onclick=e=>{e.stopPropagation();close()}
   shutter.focus()
   return ()=>{
    gone=true
    world.expose=undefined
    root.removeEventListener('keydown',key,true)
    revoke()
   }
  }
 })
}
