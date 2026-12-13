import type { Group } from 'three'
import { P } from '../world/mesh'
import type { HouseHost } from '../living/contracts'
import { group, brass, cedar, dark, gilt, green, maple, Timber, walnut } from './timber'

// The shelves end just below the joists. The library model already has a
// ladder, so only the head, guide rail and ceiling hatch are fitted there.
export function ladder(host:HouseHost,room:Group,library=false){
  const floor=library?'library':'cottage'
  const dest=library?'gallery':'attic'
  const b=new Timber(),x=library?-3.414:-.025
  const z=library?-4.157:-4.555,h=library?3.712:2.68
  b.at(x,0,z,0,()=>{
    const back=(y:number)=>-y*(library?.247:.213)
    for(const s of [-1,1]){
      const a=s*.254
      b.bar(walnut,P(a,library?2.913:.021,library?back(2.913):0),P(a,h,back(h)),.066,.088)
      if(!library){
        b.bar(maple,P(a,.045,.046),P(a,h,back(h)+.044),.038,.012)
        for(const v of [.101,1.217,2.366]){
          b.box(v===.101?dark:brass,a,v,back(v),.088,.095,.104,[-.209,0,0])
          b.stud(gilt,a,v,back(v)+.051,.017)
        }
      }
      // A pair of carved ends for the little green trapdoor.
      b.box(cedar,s*.392,h-.021,back(h)+.209,.086,.119,.789)
    }
    for(let j=library?10:0;j<(library?13:10);j++){
      const y=.199+j*.264
      b.box(cedar,0,y,back(y),.507,.051,.105)
      b.box(maple,0,y+.024,back(y)+.036,.457,.015,.038)
    }
    b.box(dark,0,h+.012,back(h)+.227,.738,.019,.776)
    for(const s of [-1,1])b.box(cedar,0,h-.027,back(h)+.217+s*.383,.871,.104,.069)
    // The star marks the climb, including when labels are suppressed.
    const y=library?1.253:1.255
    b.box(green,0,y,back(y)+.043,.156,.156,.059,[0,0,.785])
    b.star(gilt,0,y,back(y)+.074,.066,.083)
  })
  b.done(host,room,'A ladder in the stacks')
  const lid=group('Ladder hatch',room,[x,h,z-h*(library?.247:.213)-.156])
  b.box(green,0,0,.383,.728,.073,.771)
  b.box(brass,0,-.055,.697,.143,.031,.067)
  b.ring(gilt,0,-.112,.698,.059)
  for(const k of [-1,1]){
    b.box(maple,k*.221,-.043,.381,.044,.016,.72)
    b.stud(brass,k*.221,-.053,.648,.023)
  }
  b.done(host,lid,'Trapdoor, hinges and brass pull','HOUSE INSIDE',false)
  host.block(floor,[x-.296,z-(library?.91:.675),x+.296,z+.059])
  host.prop({
    floor,id:'room-'+dest,label:library?'Climb to the roof garden':'Climb to the attic',
    center:[x,1.406,z-.28],size:[.63,2.65,.674],
    pin:[x,1.627,z-.265],reach:5.62,act:()=>host.go(dest)
  })
}

export function hatch(host:HouseHost,b:Timber,floor:'gallery'|'attic',x:number,z:number){
  // The lip and two raised brass rails mark the (non-walkable) opening.
  b.at(x,0,z,0,()=>{
    b.box('#261b24',0,.028,0,.811,.022,.813)
    for(const s of [-1,1]){
      b.box(cedar,s*.406,.043,0,.068,.086,.882)
      b.box(cedar,0,.043,s*.409,.763,.086,.067)
      const a=s*.274
      b.limb(brass,[P(a,.044,.009),P(a,.617,.009),P(a,.712,-.047),P(a,.742,-.228),P(a,.676,-.286),P(a,.046,-.286)],[.029,.029,.033,.034,.029,.029],7)
      for(const q of [.009,-.286])b.pole(gilt,a,.108,q,.039,.104)
    }
    b.box(maple,0,.268,-.281,.558,.064,.117)
    b.box(walnut,0,.106,-.128,.536,.046,.13)
    b.box(green,0,.55,-.284,.528,.23,.055)
    b.star(gilt,0,.55,-.253,.097,.087)
  })
  host.block(floor,[x-.447,z-.446,x+.447,z+.444])
  host.prop({
    floor,id:'room-down-'+floor,label:'Go back down the ladder',
    center:[x,.306,z],size:[.915,.879,.897],pin:[x,.524,z-.194],reach:5.7,act:()=>host.go('down')
  })
}
