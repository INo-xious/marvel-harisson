import {glyph,type Icon} from './glyphs'
import {places,plans,fork,height,toWorld,houses,isHouse,distance,localXZ,houseEdge,smooth,type House,type Vec} from '../geo'
import {stops} from '../world/lenses'
import type {Travel} from '../world/travel'
import {Vector3} from 'three'
import {btn,destination} from './destinations'
import {Sight} from './sight'
import {el,actionSelector} from './dom'
export {el} from './dom'
// The leaf clears the lettering just before the words fade away.
const departure=.116
type Pin={custom?:boolean,enabled?:()=>boolean,dynamic?:()=>Vec|undefined,label?:()=>string,pos:Vec,btn:HTMLButtonElement,r:number,room?:House,house?:House,reach:number,x?:number,y?:number,pixels?:number}

export class HUD{
 private pins:Pin[]=[]
 private away=false
 private shown=''
 private stopMarkup=''
 private cameraKey=''
 private blocks:DOMRect[]=[]
 private layoutKey=''
 private titlePhase=0
 private titleSize=''
 private opening=''
 title(still:boolean){
  const t=this.t,leaf=t.world.openingLeaf
  const opening=!still&&t.mode==='tour'&&!t.room&&!t.rest&&(!t.active||t.active==='journal')
  const p=opening?t.leafPhase:0
  leaf.pos=p
  if(!p&&!this.titlePhase)return
  const root=el('welcome')
  const size=innerWidth+':'+innerHeight
  if(p&&this.titleSize!==size){
   // A reverse walk can begin at a direct link to the bridge.
   const wasHidden=root.hidden
   if(wasHidden)root.hidden=false
   leaf.pickUp(root.querySelector('img')!.getBoundingClientRect())
   if(wasHidden)root.hidden=true
   this.titleSize=size
  }
  if(this.titlePhase===p)return
  const before=this.titlePhase
  this.titlePhase=p
  if(p>=departure&&before>=departure)return
  const opacity=1-smooth(.014,departure,p)
  const choices=1-smooth(leaf.handoff,departure,p)
  root.querySelector('h1')!.style.opacity=opacity===1?'':String(opacity)
  root.querySelector<HTMLElement>('.title-list')!.style.opacity=choices===1?'':String(choices)
  el('hint').style.opacity=choices===1?'':String(choices)
  const lifting=p>0&&p<departure
  el('vignette').style.setProperty('--opening',lifting?String(choices):'')
  root.classList.toggle('lifting',lifting)
  if(!p)this.titleSize=''
 }
 private sight:Sight
 dirty=true
 constructor(public t:Travel){
  this.sight=new Sight(t)
  const cat=this.addPin('cat','Moth','cat',[2.807,2.88,.498],10,.42)
  cat.dynamic=()=>this.t.world.moth.pin
  cat.custom=true
  cat.enabled=()=>!t.upper
  const sail=this.addPin('sail-boat','Take the helm','compass',[0,0,0],9,.32)
  sail.dynamic=()=>t.room?undefined:this.t.world.sail.pin
  this.addPin('chime-0','Wait for nightfall','moon',[1.205,4.066,5],9.46,.39)
  this.addPin('fish','Go fishing','fish',[3.56,1.72,-.96],9,.51)
  this.addPin('map','Map','map',[fork.x,height(fork.x,fork.z)+2.575,fork.z],7,.51)
  this.addPin('rest-river','Sit by the falls','leaf',[-19.20,2.015,-5.32],8,.45)
  this.addPin('read-timeline','Timeline','journal',[-18.9,1.8,-5.02],3.53,.39)
  this.addPin('fish','Fish at the lake','fish',[24.68,.68,-10.32],8,.47)
  for(const id of houses){
   const plan=plans[id]
   if(plan.inside)this.addPin('door-'+id,places[id].title,'door',toWorld(id,[0,1.17,.33]),id==='cottage'||id==='mill'||id==='observatory'?13:10,.59,undefined,id)
  }
  const outside=(house:House,key:string,title:string,icon:Icon,location:number[],r=9,extent=.39)=>{
   this.addPin(key,title,icon,toWorld(house,location),r,extent,undefined,house)
  }
  const inside=(house:House,key:string,title:string,icon:Icon,node:string|Vec,r=.39)=>{
   const pos=typeof node==='string'?plans[house].inside?.anchors[node]:node
   if(pos)this.addPin(key,title,icon,toWorld(house,pos),9,r,house)
  }
  outside('library','garden','Tend the garden','leaf',[3.01,.91,.51],9,.62)
  outside('mill','mill','Waterworks','gear',plans.mill.pivots!.Wheel,12,.93)
  outside('post','read-contact','Get in touch','letter',plans.post.anchors!.Mailbox)
  outside('tea','tea','Brew tea','cup',plans.tea.anchors!.Tea,10,.67)
  outside('shrine','shrine','Visit the guardian','star',[0,3.41,-.85],9,.42)
  inside('cottage','paint','Paint the brook','leaf','Desk')
  inside('cottage','music','Gramophone','on','Music')
  inside('cottage','bellows','Tend the fire','leaf',[-2.43,.717,-4.47],.42)
  inside('library','read-contributions','Open source','out','Books')
  inside('library','read-projects','Projects','journal','ReadingDesk')
  inside('library','chess','Play chess','chess',[-2.616,1.275,-2.115],.41)
  inside('mill','mill','Waterworks','gear','Pipes',.6)
  inside('mill','arm','Try the arm','gear','Arm',.72)
  inside('observatory','sky','Telescope','star','Telescope',.8)
  inside('observatory','read-awards','Awards','journal','Honours',.57)
  inside('post','read-contact','Get in touch','letter','Letters',.76)
  inside('tree','tree','Keepsake','journal','Keepsake',.58)
  for(const id of houses)if(plans[id].inside)inside(id,'through','Walk through','door',[0,1.19,.38],.3)
 }
 addPin(action:string,label:string,icon:Icon,pos:Vec,r:number,reach:number,room?:House,house?:House){
  const b=document.createElement('button')
  b.className='pin';b.dataset.do=action;b.setAttribute('aria-label',label);b.hidden=true
  b.innerHTML=glyph(icon)+'<span>'+label+'</span>'
  const pin:Pin={btn:b,pos,r,room,house,reach}
  el('pins').append(b);this.pins.push(pin)
  return pin
 }
 // Also accept a tap on the actual projected prop where the small label is hidden.
 pick(x:number,y:number,precise=false){
  const t=this.t
  if(t.boat||t.busy||t.motion?.kind==='enter'||t.crossing||t.motion?.stop||t.active)return
  if(!t.room&&!t.rest&&(t.mode==='walk'||t.pos<.78)){
   const opening=t.mode==='tour'&&t.pos<.31
   const {camera,magic:{guide}}=t.world
   const wheel=t.world.wheels
   const wing=opening&&t.goal<.31&&guide.near(camera,x,y,wheel?.wheels[0]?.parent?.position)
   if(wing&&!guide.light.near)return 'forward'
   const lamp=wheel?.pick(camera,t.mode==='tour'||t.id==='forest',t.world.trees,x,y,wing)
   if(wing&&(lamp!=='chime-5'||guide.onWing(camera,x,y)))return 'forward'
   if(t.mode==='walk'&&guide.light.near>.8&&guide.near(camera,x,y)&&guide.onWing(camera,x,y))return 'chime-5'
   if(lamp||opening)return lamp
  }
  if(t.rest==='river'){
   const hidden=this.sight.at(x,y,precise)
   if(hidden==='behind-falls')return hidden
  }
  if(t.rest&&t.rest!=='bridge'&&t.rest!=='lake')return
  const object=this.sight.at(x,y,precise)
  if(t.rest){
   if(object==='fish-reflection')return object
   if(t.rest==='lake'&&t.world.stones.pick(t.world.camera,x,y,precise))return 'skip-here'
   return
  }
  if(object&&object!=='blocked')return object
  let found:string|undefined,cost=1
  for(const pin of this.pins){
   if(!pin.pixels)continue
   const d=distance(x,y,pin.x!,pin.y!)/pin.pixels
   if(d<cost){found=pin.btn.dataset.do;cost=d}
  }
  return found||object
 }
 private paintPins(cover:boolean){
  const t=this.t,point=new Vector3(),cam=t.world.camera
  const hits:number[][]=[],width=innerWidth,h=innerHeight
  const x0=cam.position.x,z0=cam.position.z
  const layout=this.shown+' '+width+' '+h+' '+(t.life?.directions.target??'')+' '+cover
  if(this.layoutKey!==layout){
   this.layoutKey=layout
   this.blocks=Array.from(document.querySelectorAll('#stop h1,#stop p,.stop-actions,#walkpad,.room-pan,.willow-bearing')).map(node=>node.getBoundingClientRect()).filter(rect=>rect.width>0)
  }
  for(const pin of this.pins){
   const {btn:b,house}=pin
   pin.pixels=0
   if(t.boat||(pin.custom?!pin.enabled?.():t.upper||pin.room!==t.room)||cover||t.rest||t.motion?.kind==='enter'||t.crossing||house&&!t.world.structures.outside.has(house)){b.hidden=true;continue}
   const pos=pin.dynamic?pin.dynamic():pin.pos
   if(!pos){b.hidden=true;continue}
   if(pin.label){
    const label=pin.label()
    if(label!==b.getAttribute('aria-label')){
     b.setAttribute('aria-label',label)
     b.querySelector('span')!.textContent=label
    }
   }
   point.set(...pos)
   const d=point.distanceTo(cam.position)
   if(d>pin.r||d<.48||house&&localXZ(house,x0,z0)[1]<.12){b.hidden=true;continue}
   point.project(cam)
   if(point.z>1||point.z< -1||Math.abs(point.x)>1.04||Math.abs(point.y)>1.06){b.hidden=true;continue}
   const x=(point.x+1)*.5*width,y=(1-point.y)*.5*h
   if(!t.room){
    let blocked=false
    for(let r=.56;r<d-.32&&!blocked;r+=.58){
     const a=x0+(pos[0]-x0)*r/d,v=z0+(pos[2]-z0)*r/d
     for(const id of houses)if(house!==id&&houseEdge(id,a,v)<.04){blocked=true;break}
    }
    if(blocked){b.hidden=true;continue}
   }
   if(house&&b.dataset.do?.endsWith('-'+house)&&plans[house].inside){
    b.dataset.do=(t.id===house||d<5.5?'door-':'goto-')+house
   }
   pin.x=x;pin.y=y
   const radius=Math.max(22,h*.5*pin.reach/(d*Math.tan(cam.fov*Math.PI/360)))
   if(b.dataset.do==='cat')pin.y=y+.39*radius
   if(b.dataset.do==='rest-river')pin.y=y+.49*radius
   pin.pixels=Math.min(radius,h*.14)
   const low=h<536?103:width<641?(t.room?170:t.mode==='walk'?200:242):164
   const top=h<536?71:width<641?(h<=610?92:107):85
   b.hidden=x<24||x>width-24||y<top||y>h-low||hits.some(([a,c])=>distance(a,c,x,y)<52)
    ||this.blocks.some(r=>x+25>r.left&&x-25<r.right&&y+25>r.top&&y-25<r.bottom)
   if(b.hidden)continue
   hits.push([x,y])
   b.dataset.anchor=x>width-115?'right':x<115?'left':'middle'
   b.style.left=Math.round(x)+'px';b.style.top=Math.round(y)+'px'
  }
 }
 update(){
  const t=this.t
  const blade=t.world.openingLeaf
  const cut=blade.mesh.visible?blade.opening(t.world.camera):''
  if(cut!==this.opening){
   el('vignette').style.clipPath=cut
   el('welcome').querySelector('h1')!.style.clipPath=cut&&blade.pos<departure?blade.opening(t.world.camera,true):''
   this.opening=cut
  }
  const cover=t.mode==='tour'&&t.pos===0&&blade.pos<departure&&!t.room&&!t.rest
  const passing=t.mode==='tour'&&!t.room&&!t.rest&&!cover&&t.pos===0
  const opacity=String(t.caption)
  for(const id of ['stop','pins']){
   const node=el(id)
   const visible=id==='pins'&&(t.tableProgress!==undefined||passing)?'0':opacity
   if(node.style.opacity!==visible)node.style.opacity=visible
  }
  // Once the doorway is behind you, keep the bank free of the house menu.
  // Allow a little room to turn at the edge without flickering in and out.
  let away=false
  if(t.mode==='walk'&&!t.room&&!t.rest&&isHouse(t.id)&&plans[t.id].inside&&!t.world.missing.has(t.id)){
   const {eye:[x,,z],target:[u,,v]}=t.current
   const [a,b]=places[t.id].house
   const facing=(a-x)*(u-x)+(b-z)*(v-z)
   away=facing<(this.away?.16:-.08)*Math.hypot(a-x,b-z)*Math.hypot(u-x,v-z)
  }
  this.away=away
  // Loading a room must not detach the button that requested it.
  const S=[cover,passing,away,t.upper,t.boat,t.life?.state,t.world.sail.painted,t.id,t.mode,t.room,t.rest,t.crossing,t.facingDoor,t.light>.64,t.evening,t.world.restored,t.world.repaired,t.world.flowers,t.world.stars,t.world.moth.here,t.world.moth.trust,t.world.missing.has(t.id as House)].join('/')
  if(el('stop').getAttribute('aria-busy')!==String(t.busy))el('stop').setAttribute('aria-busy',String(t.busy))
  if(this.dirty||S!==this.shown){
   const origin=document.activeElement as HTMLElement
   const owner=origin?.closest('#stop,#travelMode,#route,#welcome,#tools,#pins')
   const previous=actionSelector(origin)
   this.shown=S;this.dirty=false;this.cameraKey=''
   el('world').dataset.mode=t.mode
   el('world').dataset.cover=cover?'yes':'no'
   el('world').dataset.room=t.room?'yes':'no'
   el('world').dataset.floor=t.upper??t.room??''
   el('world').dataset.boat=t.boat??''
   el('world').dataset.rest=t.rest?'yes':'no'
   el('welcome').hidden=!cover;el('hint').hidden=!cover
   el('travelMode').hidden=cover||t.crossing
   el('route').hidden=!!t.room||!!t.rest||cover||t.mode==='walk'
   el('walkpad').hidden=!!t.rest||(!t.room&&t.mode!=='walk')
   el('stop').hidden=cover||passing||t.crossing||t.facingDoor||away&&!t.boat
   if(!cover){
    const [heading,actions,blurb]=destination(t)
    const markup=`${heading?'<h1>'+heading+'</h1>':''}${blurb?'<p>'+blurb+'</p>':''}<div class="stop-actions">${actions}</div>`
    if(markup!==this.stopMarkup){
     this.stopMarkup=markup
     el('stop').innerHTML=markup
    }
    const mode=t.boat?btn('exit','Back to shore','return'):t.rest?btn('exit','Return','return'):t.room?btn('exit',t.upper?'Go back':'Go outside','return')+'<div class="room-pan">'+btn('left','','prev')+btn('look-exit','','door')+btn('right','','next')+'<button aria-label="Look around the room" title="Room contents · R" data-do="nearby">'+glyph('nearer')+'</button></div>':t.mode==='walk'?btn('resume','Resume tour','return'):btn('free','Free roam','compass')
    const balcony=t.rest==='observatory'
    const state=t.boat?'boat':balcony?'balcony':t.rest?'rest':t.upper??(t.room?'room':t.mode)
    if(el('travelMode').dataset.state!==state){
     el('travelMode').dataset.state=state
     el('travelMode').innerHTML=mode+(balcony?'<div class="room-pan">'+btn('east','','prev')+btn('center','','compass')+btn('west','','next')+'</div>':'')
     if(balcony)for(const [key,label] of [['east','Look toward the post office'],['center','Look toward Lantern Bridge'],['west','Look toward the Garden Library']]){
      const b=el('travelMode').querySelector<HTMLButtonElement>('[data-do="'+key+'"]')!
      b.setAttribute('aria-label',label);b.title=label
     }
    }
    if(t.room)for(const [key,label] of [['left','Look left'],['right','Look right'],['look-exit','Look outside']]){
     const b=el('travelMode').querySelector<HTMLButtonElement>('[data-do="'+key+'"]')!
     b.setAttribute('aria-label',label);b.title=label
    }
    const next=stops[t.targetStop(1)]
    const names:Record<string,string>={bridge:'Bridge',signpost:'Fork',library:'Library',river:'Riverside',mill:'Watermill',observatory:'Observatory',post:'Post office',outlook:'Across the brook'}
    el('next-label').textContent=next?names[next]:'Walk again'
    el('route').querySelector<HTMLButtonElement>('[data-do=back]')!.disabled=t.pos<.01
    const forward=el('route').querySelector<HTMLButtonElement>('[data-do=forward]')!
    forward.title=next?'Next stop':'Restart walk'
    forward.setAttribute('aria-label',next?'Continue to '+(next==='outlook'?names[next]:places[next].title):forward.title)
   }
   el('settings').innerHTML=glyph(t.light>.64?'moon':'sun')
   const chime=el('pins').querySelector<HTMLButtonElement>('[data-do=chime-0]')!
   const title=t.evening?'Wait for morning':'Wait for nightfall'
   chime.querySelector('span')!.textContent=title
   chime.setAttribute('aria-label',title)
   if(!origin.isConnected&&previous){
    const active=Array.from((owner||el('world')).querySelectorAll<HTMLElement>(previous)).find(b=>b.getClientRects().length)
    ;(active||el('landscape')).focus({preventScroll:true})
   }
  }
  if(!t.active){
   const travellers=(t.room||t.id==='bridge'||t.mode==='walk'||t.world.moth.trust||t.world.sail.active)?Math.floor(t.world.time*18):0
   const s=[t.upper,t.boat,t.life?.revision,travellers,...t.current.eye,...t.current.target,t.current.fov,innerWidth,innerHeight,t.roomView,t.motion?.kind,t.tableProgress,t.world.structures.outside.size].join(';')
   if(this.cameraKey!==s){
    this.cameraKey=s
    this.paintPins(cover||passing)
    if(t.rest==='observatory')el('travelMode').querySelectorAll<HTMLElement>('.room-pan button').forEach(b=>{
     b.setAttribute('aria-pressed',String(b.dataset.do===(t.arc<-.5?'east':t.arc>.5?'west':'center')))
    })
    if(t.room)el('travelMode').querySelectorAll<HTMLElement>('.room-pan button').forEach(b=>{
     b.setAttribute('aria-pressed',String(b.dataset.do===(t.roomView==='exit'?'look-exit':t.roomView)))
    })
   }
  }
  el('veil').style.opacity=String(t.shade)
 }
}
