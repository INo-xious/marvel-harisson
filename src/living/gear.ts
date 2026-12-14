import * as T from 'three'
import {clamp,smooth} from '../geo'
import {P} from '../world/mesh'
import type {Painter} from '../world/shade'
import {glyph} from '../ui/glyphs'
import type {Living} from './village'
import {pack,keepsake,lampHandle} from './keepsakes'
import type {Token} from './pocket'
import {pitches,readSong} from '../play/bell-song'
import {tap} from '../rooms/fittings'
import './gear.css'

const {PI,sin,cos,min,max,abs}=Math
/** A short, separately projected foreground pass through the same film and
 * lights. This prevents the lamp disappearing into a wall in close quarters.
 * Only the hand model uses these depths. The light itself lives in the room. */
function leather(){
 return new T.ShaderMaterial({
  name:'Leather, gilt and paper',side:T.DoubleSide,transparent:true,forceSinglePass:true,
  uniforms:{low:{value:0},wick:{value:0}},
  vertexShader:`
   attribute vec3 color;
   varying vec3 varnish;
   varying vec3 grain;
   varying vec3 normalEye;
   void main(){
    grain=position;
    normalEye=normalize(normalMatrix*normal);
    varnish=color;
    vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);
    p.z=.003*p.z-.996*p.w;
    gl_Position=p;
   }`,
  fragmentShader:`
   varying vec3 varnish,normalEye,grain;
   uniform float low,wick;
   void main(){
    vec3 n=normalize(normalEye);
    if(n.z<0.)n=-n;
    float day=max(0.,dot(n,vec3(-.6,.71,.394)));
    float edge=pow(1.-abs(n.z),2.);
    float gloss=pow(max(0.,dot(n,normalize(vec3(-.4,.36,.82)))),24.);
    float fibre=.032*sin(214.*grain.y+3.7*sin(47.*grain.z))+.019*sin(82.*grain.x+grain.y*36.);
    vec3 c=varnish*(vec3(.55,.50,.54)+vec3(.97,.83,.68)*day+fibre);
    c+=vec3(.117,.207,.193)*edge+vec3(.96,.81,.49)*gloss*.33;
    c*=1.-low*.38;
    if(max(varnish.r,varnish.g)>1.01){
     float flame=.44+.65*exp(-dot(grain.xy,grain.xy)*43.);
     c=varnish*(flame+wick)+vec3(.31,.13,.012);
    }
    gl_FragColor=vec4(c,1.);
   }`
 })
}
function dusk(){
 const mat=new T.ShaderMaterial({
  transparent:true,depthTest:false,depthWrite:false,
  vertexShader:'varying vec2 xy; void main(){xy=position.xy;gl_Position=vec4(xy,0.,1.);}',
  fragmentShader:`
   varying vec2 xy;
   void main(){
    float window=1.-smoothstep(.0,.63,dot(xy-vec2(.35,.32),xy-vec2(.35,.32)));
    gl_FragColor=vec4(.004,.014,.014,.943-.368*window);
   }`
 })
 const m=new T.Mesh(new T.PlaneGeometry(2,2),mat)
 m.name='Open satchel • shade';m.renderOrder=-3;m.frustumCulled=false
 return m
}
type Lamp=ReturnType<Painter['lamp']>
export class Gear {
 private scene=new T.Scene()
 private camera=new T.OrthographicCamera(-1,1,1,-1,.01,3000)
 private hide=dusk()
 private mat=leather()
 private bag?:ReturnType<typeof pack>
 private hand?:T.Group
 private handle?:T.Group
 private heading?:number
 private angle=0
 private swingRate=0
 private active?:T.Group
 private cache=new Map<string,T.Group>()
 private fire?:Lamp
 private loc=P()
 private group=new T.Group()
 private anchor?:HTMLElement
 private selected='lantern'
 private yaw=-.13
 private pitch=.217
 private clock=0
 private hinge=0
 private rise=0
 private drawing=0
 private get t(){return this.host.t}
 private get pack(){return this.host.pocket}
 private get still(){return this.host.still}
 get moving(){return !!this.anchor&&!this.still&&(this.hinge<1||this.rise<1)}
 constructor(private host:Living){
  this.camera.position.z=1300
  this.scene.add(this.group,this.hide)
 }
 private item(id:string){
  const key=id==='lantern'&&this.pack.mint?'jade-lamp':id
  if(!this.cache.has(key))this.cache.set(key,keepsake(id,this.mat,this.pack.mint))
  return this.cache.get(key)!
 }
 open(root:HTMLElement,selected=this.selected){
  const host=this.host,b=this.bag??=pack(this.mat)
  root.className='satchel'
  this.group.add(b.root)
  b.root.visible=true
  this.hinge=0
  root.innerHTML='<header><h2>Satchel</h2><button aria-label="Close satchel" data-do="close">'+glyph('close')+'</button></header>'+
   '<div class="bag-objects" role="group" aria-label="Keepsakes"></div>'+
   '<div class="bag-model" role="group" aria-label="Inspect the selected object">'+
    '<button class="spin-left" aria-label="Turn left">'+glyph('prev')+'</button><button class="spin-right" aria-label="Turn right">'+glyph('next')+'</button></div>'+
   '<section class="bag-detail" aria-live="polite"><h3></h3><p></p><div class="bag-use"></div></section>'
  const list=root.querySelector<HTMLElement>('.bag-objects')!
  const model=this.anchor=root.querySelector<HTMLElement>('.bag-model')!
  const buttons=new Map<string,HTMLButtonElement>()
  const options=root.querySelector<HTMLElement>('.bag-use')!
  const afford=(label:string,fn:()=>void,key:string)=>{
   const button=document.createElement('button')
   button.textContent=label;button.dataset.gear=key;button.onclick=fn
   options.appendChild(button)
  }
  let boxTimer=0
  const show=(item:Token)=>{
   clearTimeout(boxTimer)
   const {id,label,detail}=item
   this.selected=id
   this.active?.removeFromParent()
   this.active=this.item(id);this.group.add(this.active)
   this.yaw=id==='paper-crane'?-.48:id==='glider'?.52:-.19
   this.pitch=id==='glider'?.55:.15
   this.rise=0
   for(const [name,a] of buttons)a.setAttribute('aria-pressed',String(name===id))
   root.querySelector('h3')!.textContent=label
   root.querySelector('.bag-detail p')!.textContent=detail
   options.replaceChildren()
   if(id==='lantern'){
    const carry=this.t.boat?'Light on shore':this.t.rest?'Light when standing':'Carry lantern'
    afford(this.pack.light?'Stow lantern':carry,()=>{host.close();host.act('carry-light')},'light')
   }
   if((id==='lantern'||id==='moon-leaf')&&host.has('moon-leaf')){
    afford(this.pack.mint?'Use amber glass':'Use moon glass',()=>{
     this.pack.mint=!this.pack.mint
     this.hand?.removeFromParent();this.hand=undefined
     show(this.pack.items.get('lantern')!)
     options.querySelector<HTMLElement>('[data-gear="glass"]')?.focus()
    },'glass')
   }
   if(id==='river-post')afford('Find Riverside Walk',()=>host.io.guide('river'),'guide')
   if(id==='crystal-cutting'){
    if(this.t.room==='library'&&!this.t.upper&&!this.t.rest)
     afford('Window pots',()=>{host.close();host.act('nursery-lily')},'greenhouse')
    else afford('Find the Garden Library',()=>host.io.guide('library'),'guide')
   }
   if(id==='rain-chime'){
    if(host.sluice.listening&&host.sluice.sealed)afford('Ring by the roots',()=>{
     host.close();host.act('rain-answer')
    },'echo')
    const rain=host.world.weather.mode!=='rain'
    afford(rain?'Call the rain':'Clear the sky',()=>{
     host.close()
     host.world.weather.set(rain?'rain':'clear')
     host.io.cue('star',rain?2:3)
     host.redraw()
    },'ring')
   }
   if(id==='creel'){
    const here=!this.t.upper&&!this.t.boat&&!this.t.rest
    if(here&&(this.t.room==='cottage'||!this.t.room&&this.t.id==='bridge'||host.world.moth.here))
     afford('Visit Moth',()=>{host.close();host.io.greet()},'greet')
    else afford('Find the bridge',()=>host.io.guide('bridge'),'guide')
   }
   if(id==='moon-seeds'){
    if(this.t.room==='library'&&!this.t.upper)
     afford('Use in the nursery',()=>{host.close();host.act('nursery-moon')},'nursery')
    else if(!this.t.room&&this.t.id==='library'&&!this.t.rest&&!this.t.boat)
     afford('Tend these pots',()=>{host.close();host.io.plant()},'plant')
    else afford('Find the library',()=>host.io.guide('library'),'guide')
   }
   if(id==='glassfin-goggles')afford(this.pack.goggles?'Take off goggles':'Wear goggles',()=>{
    this.pack.goggles=!this.pack.goggles
    host.io.cue('click')
    show(this.pack.items.get(id)!)
    options.querySelector<HTMLElement>('[data-gear="goggles"]')?.focus()
   },'goggles')
   if(id==='jelly-bell')afford('Play the chorus',()=>{
    host.sound(true)
    const audio=host.audio()
    if(audio)for(const [i,hz] of [392,493.88,587.33,784,987.77,784,587.33,392].entries())tap(audio,hz,1.673,.025,.166*i)
   },'chorus')
   if(id==='blue-bell')afford('Ring the bell',()=>{host.sound(true);host.io.cue('chime',4)},'ring')
   if(id==='mill-song')afford('Play my tune',()=>{
    host.sound(true)
    clearTimeout(boxTimer)
    const tune=readSong()
    let step=0
    const play=()=>{
     if(document.hidden)return
     const note=tune[step++]
     if(note)host.io.cue('star',pitches[note])
     if(step<tune.length)boxTimer=window.setTimeout(play,418)
    }
    boxTimer=window.setTimeout(play,164)
   },'melody')
   if(id==='piano-page'||id==='lark')afford('Hear the tune',()=>{
    host.sound(true)
    const audio=host.audio()
    if(!audio)return
    for(const [i,midi] of [60,64,67,69,67].entries()){
     const start=audio.currentTime+i*.34,osc=audio.createOscillator(),gain=audio.createGain()
     osc.frequency.value=440*2**((midi-69)/12)
     gain.gain.setValueAtTime(0,start);gain.gain.linearRampToValueAtTime(.062,start+.014)
     gain.gain.exponentialRampToValueAtTime(.0001,start+.84)
     osc.connect(gain).connect(audio.destination)
     osc.start(start);osc.stop(start+.85)
    }
   },'lark')
   host.io.redraw()
  }
  for(const it of this.pack.items.values()){
   const a=document.createElement('button')
   a.dataset.item=it.id;a.textContent=it.label
   a.onclick=()=>show(it)
   list.appendChild(a)
   buttons.set(it.id,a)
  }
  if(this.pack.items.size===1){
   const hint=document.createElement('p')
   hint.textContent='Try the drawers by the cottage easel.'
   list.appendChild(hint)
  }
  show(this.pack.items.get(selected)??this.pack.items.get('lantern')!)
  const spin=(d:number)=>{this.yaw+=d;host.io.redraw()}
  model.querySelector<HTMLButtonElement>('.spin-left')!.onclick=()=>spin(-PI/4)
  model.querySelector<HTMLButtonElement>('.spin-right')!.onclick=()=>spin(PI/4)
  let drag:{x:number;y:number;id:number}|undefined
  model.onpointerdown=e=>{
   if(e.target!==model||e.button||drag)return
   drag={x:e.clientX,y:e.clientY,id:e.pointerId}
   model.setPointerCapture(e.pointerId)
  }
  model.onpointermove=e=>{
   if(!drag||drag.id!==e.pointerId)return
   this.pitch=clamp(this.pitch+(e.clientY-drag.y)*.011,-.99,1.19)
   spin((e.clientX-drag.x)*.014)
   drag.x=e.clientX;drag.y=e.clientY
  }
  model.onlostpointercapture=()=>drag=undefined
  root.onkeydown=e=>{
   if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
    e.preventDefault()
    spin(e.key==='ArrowRight'?.25:-.25)
   }
   if(e.key==='ArrowUp'||e.key==='ArrowDown'){
    const a=Array.from(buttons.values()),f=a.indexOf(document.activeElement as HTMLButtonElement)
    if(f<0)return
    e.preventDefault()
    const next=a[(f+a.length+(e.key==='ArrowUp'?-1:1))%a.length]
    next.focus();next.click()
   }
  }
  const chosen=buttons.get(this.selected)
  chosen?.focus({preventScroll:true})
  chosen?.scrollIntoView({block:'nearest',inline:'nearest'})
  this.anchor.addEventListener('wheel',e=>{if(!e.ctrlKey&&abs(e.deltaY)>1){e.preventDefault();spin(.008*e.deltaY)}},{passive:false})
  return ()=>{
   clearTimeout(boxTimer)
   root.onkeydown=null
   this.anchor=undefined
   this.active?.removeFromParent()
   this.active=undefined
   this.bag!.root.visible=false
   this.hide.visible=false
   this.lower()
  }
 }
 lower(){
  this.heading=undefined;this.angle=0;this.swingRate=0
  this.host.world.finish.foreground=undefined
  if(this.fire)this.fire.power=0
  this.host.world.art.uniforms.moonGlass.value=0
 }
 frame(dt:number,clear:boolean){
  const t=this.t,w=t.world
  const held=clear&&this.pack.light&&!t.boat&&!t.rest&&!t.crossing&&(!!t.room||t.mode==='walk'||t.pos>.25)
  if(!this.anchor&&!held){this.lower();return}
  if(!this.fire)this.fire=w.art.lamp([0,0,0],0)
  const {camera,mat,group,anchor}=this
  camera.left=-innerWidth*.5;camera.right=-camera.left
  camera.top=innerHeight*.5;camera.bottom=-camera.top;camera.updateProjectionMatrix()
  this.hide.visible=!!anchor
  w.finish.foreground=this
  this.clock+=this.still?0:dt
  mat.uniforms.low.value=anchor?0:t.light
  mat.uniforms.wick.value=sin(this.clock*8.1)*.055+sin(this.clock*5.4)*.02
  if(anchor&&this.active&&this.bag){
   if(this.hand&&this.hand!==this.active)this.hand.removeFromParent()
   if(this.handle)this.handle.visible=false
   this.fire.power=0
   const r=anchor.getBoundingClientRect()
   const size=min(r.width/2.47,r.height/2.19)
   const h=this.hinge=clamp(this.hinge+dt*2.09)
   const rise=this.rise=clamp(this.rise+dt*3.35)
   group.position.set(r.left+r.width*.5-innerWidth*.5,innerHeight*.5-(r.top+r.height*.5),0)
   group.scale.setScalar(size)
   group.rotation.set(0,0,0)
   this.bag.root.position.set(0,-.927,-.1)
   this.bag.root.rotation.set(.151,-.164,0)
   this.bag.flap.rotation.x=this.still?-.994:1.58-2.574*smooth(0,1,h)
   const y=this.still?1:smooth(0,1,rise)
   this.active.rotation.set(this.pitch,this.yaw+(1-y)*.35,0,'YXZ')
   this.active.position.set(0,.407-(1-y)*.59,.091)
   this.active.scale.setScalar(.44+y*.56)
  }else if(held){
   this.hand=this.item('lantern')
   if(this.hand.parent!==group)group.add(this.hand)
   if(!this.handle){this.handle=lampHandle(mat);group.add(this.handle)}
   this.handle.visible=true
   const touch=matchMedia('(pointer:coarse)').matches
   const h=min(212,max(94,innerHeight*(touch?.158:.213)),innerWidth*.284)
   const handX=innerWidth*.5-h*.576-min(44,innerWidth*.06)
   const handY=touch?(innerHeight>462?innerHeight*.123:innerHeight*.054):innerHeight*.5-max(96,innerHeight*.131)-.43*h
   this.drawing+=(clamp(t.speed*.32)-this.drawing)*(1-Math.exp(-dt*6))
   const swing=this.still?0:sin(this.clock*5.5)*this.drawing
   group.scale.setScalar(h)
   group.position.set(handX+swing*h*.042,-handY+cos(this.clock*3.4)*.011*h,0)
   group.rotation.set(.18,0,0)
   const {eye,target}=t.current
   const v=this.loc.set(target[0]-eye[0],target[1]-eye[1],target[2]-eye[2]).normalize()
   const heading=Math.atan2(v.x,-v.z)
   // Suspend the eye on the brass hook. The shade trails a quick turn and
   // comes to rest without swinging through the grip, even on a slow frame.
   const rate=dt>0?clamp(sin(heading-(this.heading??heading))/dt,-3,3):0
   this.heading=heading
   if(this.still||t.motion){this.angle=0;this.swingRate=0}
   else for(let left=min(dt,.075);left>0;left-=1/100){
    const step=min(.01,left)
    this.swingRate+=(-48*this.angle-7.4*this.swingRate-3.2*rate-4.9*swing)*step
    this.angle=clamp(this.angle+this.swingRate*step,-.24,.235)
   }
   this.hand.scale.setScalar(1)
   this.hand.rotation.set(.013,-.31+.109*swing,this.angle)
   this.hand.position.copy(this.hand.userData.loop).negate().applyQuaternion(this.hand.quaternion)
   this.hand.position.y+=.49
   this.fire.p.set(eye[0]+v.x*.447-v.z*(.239+.08*this.angle),eye[1]-.346+.23*v.y,eye[2]+v.z*.447+v.x*(.239+.08*this.angle))
   this.fire.indoor=w.indoors
   this.fire.power=(t.room?1.36:2.46)+(this.still?0:sin(this.clock*4)*.048)
   w.art.uniforms.moonGlass.value=this.pack.mint?1:0
  }
 }
 draw(renderer:T.WebGLRenderer){
  const was=renderer.autoClear
  renderer.autoClear=false
  renderer.render(this.scene,this.camera)
  renderer.autoClear=was
 }
}
