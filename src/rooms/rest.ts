import type { Group } from 'three'
import type { Vec, House } from '../geo'
import type { HouseHost, Floor } from '../living/contracts'
import { P } from '../world/mesh'
import { tap } from './fittings'
import { glyph } from '../ui/glyphs'
import { cedar, gilt, teal, Timber, walnut, cream, maple, quarter, dark } from './timber'

export function seat(host:HouseHost,floor:Floor,name:string,title:string,center:Vec,eye:Vec,target:Vec,size:Vec,reach=2.52){
  host.prop({
    floor,id:'room-seat-'+name,label:title,center,size,reach,
    // Moth watches the black pieces from the walnut chair. A live
    // predicate also handles a game that ended since this room opened.
    enabled:name==='walnut'?()=>host.world.moth.at!=='chair':undefined,
    act:()=>{
      tap(host.audio(),132,.247,.038)
      host.focus({title,posture:'seat',look:true,pose:{eye,target}})
    }
  })
}

export function furniture(host:HouseHost,id:House,room:Group) {
  if(id==='cottage'){
    seat(host,id,'bench','Sit by the cottage window',[-2.829,.477,-1.272],[-2.743,1.156,-1.18],[-1.9,1.404,.225],[.62,.41,1.329])
    seat(host,id,'easel','Sit at the easel',[2.091,.681,-3.911],[2.009,1.224,-3.912],[1.809,1.128,-4.692],[.612,.638,.448])
  }
  if(id==='library'){
    const b=new Timber()
    b.at(-4.54,0,-2.38,quarter,()=>{
      b.box(cedar,0,.832,.026,1.64,.09,.58)
      for(const s of [-1,1]){
        b.bar(walnut,P(s*.58,.52,-.14),P(s*.58,.788,.241),.081)
        b.box(maple,s*.656,.861,.27,.181,.055,.101)
      }
      b.box(teal,0,.907,0,1.35,.072,.488)
      b.box(gilt,0,.901,0,1.362,.009,.494)
      for(const s of [-1,1]){
        for(let i=0;i<2;i++)b.box(cream,s*(.512+i*.081),.926,0,.027,.04,.493)
      }
    })
    b.done(host,room,'Moth’s window seat')
    host.block(id,[-4.79,-3.193,-4.2,-1.56])
    seat(host,id,'reader','Take the reading chair',[-.807,.68,-3.949],[-.774,1.273,-3.937],[-.439,.983,-4.618],[.544,.68,.523])
    // Look down the ranks, leaving the actual board itself available for play.
    for(const s of [1,-1]){
      const x=-2.616+.342*s,z=-2.115+s*1.003
      seat(host,id,s===1?'ivory':'walnut',s===1?'Sit behind white':'Sit behind black',[x,.608,z],[x,1.313,z],[-2.616,.929,-2.115],[.536,.611,.464],1.93)
    }
  }
}

export function restUntil(host:HouseHost) {
  const pose={eye:[1.029,.914,-2.822] as Vec,target:[-1.193,1.174,-1.281] as Vec}
  host.focus({
    title:'Under the eaves', posture:'bed', pose,
    setup(root,close) {
      const ui=document.createElement('section')
      ui.className='sleep-beneath'
      ui.innerHTML='<button data-close>'+glyph('return')+'Get up</button>'+
        '<h2>Sleep until…</h2>'+
        '<div role="group" aria-label="Weather when you wake" class="wake-weather">'+
        '<span>Weather</span><button data-sky="auto">Changing</button><button data-sky="clear">Clear</button>'+
        '<button data-sky="rain">Rain</button></div>'+
        '<div><button data-phase="morning">'+glyph('sun')+'Morning</button>'+
        '<button data-phase="evening">'+glyph('moon')+'Evening</button></div>'
      root.appendChild(ui)
      const back=ui.querySelector<HTMLButtonElement>('[data-close]')!
      back.onclick=close
      back.focus({preventScroll:true})
      let waiting=false,fade=0,wake=0
      let sky=host.world.weather.mode
      const choices=ui.querySelectorAll<HTMLButtonElement>('[data-sky]')
      const mark=()=>{
        for(const b of choices)b.setAttribute('aria-pressed',String(b.dataset.sky===sky))
      }
      for(const b of choices)b.onclick=()=>{
        if(waiting)return
        sky=b.dataset.sky==='rain'?'rain':b.dataset.sky==='clear'?'clear':'auto'
        mark()
      }
      mark()
      for(const b of ui.querySelectorAll<HTMLButtonElement>('[data-phase]')){
        b.onclick=()=>{
          if(waiting)return
          waiting=true
          const phase=b.dataset.phase==='morning'?'morning':'evening'
          const light=()=>{
            if(sky!==host.world.weather.mode)host.world.weather.set(sky)
            host.time(phase)
          }
          if(host.still){light();close();return}
          ui.dataset.rest='yes'
          fade=window.setTimeout(light,461)
          wake=window.setTimeout(close,850)
        }
      }
      return ()=>{clearTimeout(fade);clearTimeout(wake);ui.remove()}
    }
  })
}

export function bench(b:Timber,w:number,d:number){
  for(const side of [-1,1]){
    for(const j of [-1,1]){
      b.box(walnut,side*(w/2-.084),.231,j*(d/2-.073),.079,.452,.078)
      b.box(maple,side*(w/2-.084),.061,j*(d/2-.073),.092,.08,.091)
    }
    b.box(cedar,0,.373,side*(d/2-.061),w-.174,.106,.061)
  }
  b.box(dark,0,.448,0,w,.054,d)
  b.box(teal,0,.506,0,w-.012,.093,d-.018)
  for(const s of [-1,1])b.box(gilt,s*(w/2-.117),.516,0,.021,.082,d-.012)
}
