import { type Group, Vector3 } from 'three'
import type { HouseHost } from '../../living/contracts'
import { glyph } from '../../ui/glyphs'
import { rows, areas, vase, type Row, type Site } from './sites'
import './nursery.css'

export type Option = {name:string,label:string,run:()=>void}
type Menu = {heading:string,detail:string,options:Option[]}
type Handlers = {
  select:(site:Site)=>void
  change:(area:Row)=>void
  can:()=>void
  vase:()=>void
  close:()=>void
}

const titles:Record<Row,string>={tray:'Trays',pot:'Pots',basket:'Baskets',citrus:'Citrus'}

export class NurseryPanel {
  private ui=document.createElement('section')
  private abort=new AbortController()
  private options:Option[]=[]
  private current:Site
  private surfaces=new Map<Site,HTMLButtonElement>()
  private nav=new Map<Row,HTMLButtonElement>()
  private can:HTMLButtonElement
  private jar:HTMLButtonElement
  private vaseView=false
  private actions:HTMLElement
  private label:HTMLElement
  private line:HTMLElement
  private width=-1
  private height=0
  private busy=false

  constructor(private host:HouseHost,private room:Group,root:HTMLElement,site:Site,handlers:Handlers){
    this.current=site
    const ui=this.ui
    ui.className='indoor-nursery'
    ui.dataset.working='false'
    ui.innerHTML=
      '<header><button data-stand>'+glyph('return')+'Stand up</button><nav aria-label="Greenhouse"></nav></header>'+
      '<div class="nursery-objects" role="group" aria-label="Plants"><button data-can aria-label="Use the watering can"></button><button data-vase aria-label="View the cut flower vase"></button></div>'+
      '<footer><div class="nursery-line">'+
        '<button data-prev aria-label="Previous planter">'+glyph('prev')+'</button>'+
        '<div role="status"><h2></h2><p></p></div>'+
        '<button data-next aria-label="Next planter">'+glyph('next')+'</button>'+
      '</div><div class="nursery-tools"></div></footer>'
    root.appendChild(ui)
    const button=(attr:string)=>ui.querySelector<HTMLButtonElement>('[data-'+attr+']')!
    this.label=ui.querySelector('h2')!
    this.line=ui.querySelector('p')!
    this.actions=ui.querySelector('.nursery-tools')!
    const nav=ui.querySelector('nav')!
    for(const row of Object.keys(rows) as Row[]){
      const b=document.createElement('button')
      b.dataset.nursery=row
      b.textContent=titles[row]
      b.setAttribute('aria-label',areas[row])
      b.onclick=()=>{if(!this.busy)handlers.change(row)}
      nav.appendChild(b)
      this.nav.set(row,b)
    }
    const move=(step:number)=>{
      if(this.busy||this.vaseView)return
      const order=rows[this.current.row]
      const dir=this.current.row==='pot'||this.current.row==='citrus'?-step:step
      handlers.select(order[(this.current.slot+dir+order.length)%order.length])
    }
    button('stand').onclick=handlers.close
    button('prev').onclick=()=>move(-1)
    button('next').onclick=()=>move(1)
    this.jar=button('vase')
    this.jar.onclick=()=>{if(!this.busy)handlers.vase()}
    this.can=button('can')
    this.can.onclick=()=>{if(!this.busy)handlers.can()}
    root.addEventListener('keydown',e=>{
      if(e.metaKey||e.altKey||e.ctrlKey||e.isComposing||e.repeat)return
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
        e.preventDefault()
        move(e.key==='ArrowLeft'?-1:1)
      }
    },{signal:this.abort.signal})
    const objects=ui.querySelector('.nursery-objects')!
    for(const group of Object.values(rows))for(const item of group){
      const b=document.createElement('button')
      b.dataset.planter=item.row+'-'+(item.slot+1)
      b.hidden=true
      b.setAttribute('aria-label',item.name)
      b.onclick=()=>{
        if(this.busy)return
        if(item===this.current)this.options[0]?.run()
        else handlers.select(item)
      }
      objects.appendChild(b)
      this.surfaces.set(item,b)
    }
    button('stand').focus({preventScroll:true})
  }

  display(site:Site,menu:Menu,vaseView=false){
    this.vaseView=vaseView
    this.ui.dataset.showVase=String(vaseView)
    const active=document.activeElement
    const onPlanter=active?.hasAttribute('data-planter')
    const focusTool=this.actions.contains(active)||active===this.jar||(onPlanter&&vaseView)
    this.current=site
    this.width=-1
    this.options=menu.options
    this.label.textContent=menu.heading
    this.line.textContent=menu.detail
    this.actions.replaceChildren()
    for(const {label,run,name} of menu.options){
      const button=document.createElement('button')
      button.dataset.grow=name
      button.textContent=label
      button.onclick=()=>{if(!this.busy)run()}
      this.actions.appendChild(button)
    }
    for(const [row,b] of this.nav)b.setAttribute('aria-current',String(!vaseView&&row===site.row))
    for(const [item,b] of this.surfaces){
      const selected=item===site
      b.setAttribute('aria-label',item.name+(selected?' · '+menu.options[0].label:''))
      b.tabIndex=selected?0:-1
    }
    if(focusTool)this.actions.querySelector('button')?.focus({preventScroll:true})
    else if(onPlanter){
      // The next pot may still be outside the previous mobile camera view.
      // Move keyboard focus immediately so Enter uses the newly chosen pot.
      const selected=this.surfaces.get(site)!
      selected.hidden=false
      selected.focus({preventScroll:true})
    }
  }

  working(value:boolean){
    this.busy=value
    this.ui.dataset.working=String(value)
    for(const button of this.ui.querySelectorAll('button:not([data-stand])'))button.setAttribute('aria-disabled',String(value))
  }

  // The transparent button bounds follow the greenhouse objects. Nothing
  // is rendered in the buttons, including on narrow phone views.
  project(){
    const width=innerWidth,height=innerHeight
    if(width===this.width&&height===this.height)return
    this.width=width
    this.height=height
    const root=this.room
    root.updateWorldMatrix(true,false)
    const vector=new Vector3()
    const position=(button:HTMLButtonElement,x:number,y:number,z:number,a:number,h:number,row:Row)=>{
      const extents=[]
      for(const i of [-1,1])for(const j of [-1,1]){
        const q=row==='citrus'?vector.set(x,y+h*j,z+a*i):vector.set(x+a*i,y+h*j,z)
        q.applyMatrix4(root.matrixWorld).project(this.host.world.camera)
        extents.push({x:width*(q.x+1)/2,y:height*(1-q.y)/2})
      }
      const left=Math.max(0,Math.min(...extents.map(v=>v.x)))
      const right=Math.min(width,Math.max(...extents.map(v=>v.x)))
      const top=Math.max(0,Math.min(...extents.map(v=>v.y)))
      const bottom=Math.min(height,Math.max(...extents.map(v=>v.y)))
      button.hidden=right-left<24||bottom-top<24
      if(button.hidden)return
      button.style.cssText='left:'+left+'px;top:'+top+'px;width:'+(right-left)+'px;height:'+(bottom-top)+'px'
    }
    const {row}=this.current
    for(const [site,button] of this.surfaces){
      button.hidden=this.vaseView||site.row!==row||(row==='basket'&&site!==this.current)
      if(button.hidden)continue
      const [x,y,z]=site.center
      const horizontal=row==='citrus'?site.size[2]:site.size[0]
      position(button,x,y,z,horizontal*.473,row==='tray'?.345:site.size[1]*.48,row)
    }
    this.jar.hidden=this.can.hidden=this.vaseView||row!=='tray'
    if(!this.jar.hidden)position(this.jar,vase[0],vase[1]+.215,vase[2],.105,.238,row)
    if(!this.can.hidden)position(this.can,3.963,1.09,-4.268,.267,.276,row)
  }

  dispose(){
    this.abort.abort()
    this.ui.remove()
  }
}
