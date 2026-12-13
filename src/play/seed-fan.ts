import * as T from 'three'
import { Brush, P } from '../world/mesh'
import { seedPacket } from '../world/tools'
import { smooth } from '../geo'
import type { SceneView } from './views'
import './seed-fan.css'

// These packets are in the same world as the clay and the gardener's tools.
// The name underneath each one is its keyboard and screen-reader handle.
export class SeedFan {
  private readonly cards: T.Group[] = []
  private readonly angles = [0,0,0]
  private readonly rectangles: DOMRect[] = []
  private readonly rises = [0,0,0]
  private readonly retreat = [0,0,0]
  private readonly frame = new T.Group()
  private readonly rotation = new T.Quaternion()
  private readonly tilt = new T.Euler()
  private readonly slots: HTMLElement[]
  private get locked(){return !this.view.ctx.records.state.fed}
  private knot?: T.Mesh
  private readonly tension=new T.Vector2()
  private readonly seal=new T.Vector2()
  private width=0
  private height=0
  private readonly hover=matchMedia('(hover:hover)')
  private readonly holder: HTMLElement
  constructor(private view: SceneView, private buttons: HTMLButtonElement[]) {
    const { ctx,art } = view
    this.holder=buttons[0].closest<HTMLElement>('.wbp-choices')!
    ctx.stage.classList.add('picking-seeds')
    this.frame.name='A handful of seeds'
    view.group.add(this.frame)
    const watch=new ResizeObserver(()=>{this.width=0})
    watch.observe(ctx.stage)
    view.onExit(()=>watch.disconnect())
    this.slots=buttons.map((button,i)=>{
      const g = seedPacket(art,i)
      const b=new Brush()
      const back=i===2&&this.locked
      if(back){
        // A length of string and Moth's paw on a drop of sealing wax.
        b.box('#764328',0,.144,-.03,.22,.009,.01)
        b.box('#fdc760',0,.153,-.032,.22,.009,.008)
        b.box('#80532b',-.008,.14,-.032,.013,.273,.007)
        b.pole('#86352a',0,.147,-.04,.061,.012,17,[-Math.PI/2,0,0])
        b.pole('#b54128',0,.147,-.047,.054,.011,17,[-Math.PI/2,0,0])
        b.rock('#ffdd8a',0,.133,-.055,.025,.016,.004,undefined,1)
        for(const x of [-1,0,1])b.rock('#ffdd8a',x*.024,.17-.008*x*x,-.055,.009,.012,.003,undefined,1)
        this.knot=b.end(art.ink('HOUSE KRAFT'),g,'A seal stamped with a paw',false)
      }
      g.name=['Marigold','Aster','Moonflower'][i]+' seeds'
      this.frame.add(g)
      this.cards.push(g)
      const span=document.createElement('span')
      span.setAttribute('aria-hidden','true')
      button.prepend(span)
      watch.observe(button)
      return span
    })
  }
  // Tug on the string. The closed envelope yields just a little in the
  // direction of the hand, then settles back without leaving the stack.
  pull(x:number,y:number){
    if(!this.locked||this.view.ctx.reduced())return
    this.tension.set(x,y).multiplyScalar(1/Math.hypot(42,x,y))
  }
  take(seed:number){
    const model=this.cards[seed]
    if(!this.frame.visible||!model.visible||!this.rectangles[seed]?.height)return
    return {seed,eye:this.view.camera,point:model.getWorldPosition(P()),size:model.scale.x,rotation:model.getWorldQuaternion(new T.Quaternion())}
  }
  step(dt:number,held?:number,used?:number){
    const {camera,ctx}=this.view
    if(this.holder.hidden){
      this.width=0
      this.frame.visible=false
      return
    }
    if(this.width!==innerWidth||this.height!==innerHeight){
      this.width=innerWidth
      this.height=innerHeight
      for(let i=0;i<3;i++)this.rectangles[i]=this.slots[i].getBoundingClientRect()
    }
    this.frame.visible=!!this.rectangles[0].height
    if(!this.frame.visible)return
    const fluid=ctx.reduced()?1:1-Math.exp(-dt*18)
    if(this.knot)this.knot.visible=this.locked
    this.seal.lerp(this.tension,fluid)
    for(const [i,button] of this.buttons.entries()){
      const g=this.cards[i],rect=this.rectangles[i]
      const disabled=button.hasAttribute('aria-disabled')
      const active=button.getAttribute('aria-pressed')==='true'
      const focus=!disabled&&(button.matches(':focus-visible')||this.hover.matches&&button.matches(':hover'))
      const show=active||focus
      const value=(show?1:0)-(disabled?.42:0)
      const turn=(focus?1:0)
      this.rises[i]+=fluid*(value-this.rises[i])
      this.angles[i]+=fluid*(turn-this.angles[i])
      this.retreat[i]+=fluid*((i===used||i===held?1:0)-this.retreat[i])
      const up=this.rises[i],lean=this.angles[i],sink=this.retreat[i]
      const H=Math.min(rect.height,rect.width*1.035)
      const tied=i===2&&this.locked
      const dx=tied?this.seal.x:0,dy=tied?this.seal.y:0
      const y=rect.bottom-H*.093-H*up*.055+H*.61*sink+H*.208*dy
      const x=rect.x+rect.width*.5+(i-1)*1.3+H*.177*dx
      // Keep the paper in front of the nearest flowers, even when
      // kneeling at the sill. The slot still sets the apparent size.
      const distance=.205-.0125*up-.02*Math.hypot(dx,dy)
      const px=2*distance*Math.tan(camera.fov*Math.PI/360)/innerHeight
      g.visible=i!==held&&sink<.9&&i!==used
      if(!g.visible)continue
      g.position.set((x-innerWidth*.5)*px,(innerHeight*.5-y)*px,-distance).applyQuaternion(camera.quaternion).add(camera.position)
      const scale=H*(.704+.083*up)*px/.27*(1-smooth(.1,.97,sink))
      g.scale.setScalar(Math.max(.00001,scale))
      const side=i-1
      const yaw=tied?Math.PI:0
      this.tilt.set(-.116-.117*(1-up)-.25*dy,yaw-side*.25+.18*lean+.31*dx,-.142*side-.093*lean+.21*dx,'YXZ')
      g.quaternion.copy(camera.quaternion).multiply(this.rotation.setFromEuler(this.tilt))
    }
  }
}
