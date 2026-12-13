import type {Group} from 'three'
import { type House } from '../geo'
import type { HouseHost } from '../living/contracts'
import { Fittings, type Tick } from './fittings'
import { sashes } from './sashes'
import { drawers } from './drawers'
import { furniture } from './rest'
import {gallery,rooftop,beneathGallery} from './gallery'
import {willowDeck,lookout} from './lookout'
import {attic} from './attic'
import {nursery} from './nursery'
import './rooms.css'

export class Furnishings {
  private rooms=new Map<House,Tick[]>()
  private upstairs:Tick[]=[]
  private cabin?:()=>void
  private loft?:Group
  constructor(private host: HouseHost) {}
  ensure(id: House) {
    if(this.rooms.has(id))return
    const host=this.host,room=host.world.structures.inside.get(id)
    if(!room)return
    const ticks:Tick[]=[]
    this.rooms.set(id,ticks)
    if(id==='tree'){
      lookout(host)
      return
    }
    const shell=new Fittings(room)
    sashes(host,id,room,shell,ticks)
    drawers(host,id,room,shell)
    shell.finish()
    furniture(host,id,room)
    if(id==='cottage')this.cabin=attic(host,room)
    if(id==='library'){
      this.loft=gallery(host,room,this.upstairs)
      nursery(host,room,ticks)
    }
  }
  exterior(id: House) {
    if(id==='tree')willowDeck(this.host)
    if(id!=='library')return
    const room=this.host.world.structures.outside.get(id)
    if(!room||room.getObjectByName('The library roof · outside'))return
    rooftop(this.host,room)
    if(this.loft)beneathGallery(this.host,this.loft)
  }
  tick(dt: number) {
    this.cabin?.()
    const level=this.host.level
    if(level==='gallery'){for(const tick of this.upstairs)tick(dt);return}
    if(!level||level==='attic'||level==='cellar'||level==='crown')return
    for(const tick of this.rooms.get(level)??[])tick(dt)
  }
}
