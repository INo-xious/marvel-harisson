import { find, focus, type PlayContext, type Session } from './context'
import { hands } from './hud'
import { singleSteps } from './craft'
import { paintKey, parts, pigments, precision, titles, type Part } from './paintbox'
import type { Aim } from '../world/casement'
import { approach } from '../world/easel-frame'
import './paint.css'

type Sample = {pot:number} | Aim
type Press = {
  id:number
  x:number
  y:number
  start:Sample
  moved:boolean
  points:number[]
}
type Pen = { start:Aim; current:Aim; points:number[]; down:boolean }
const visible = (value:Sample|undefined): value is Aim => !!value&&'part' in value

export function paint(ctx:PlayContext):Session{
  const {stage,signal}=ctx
  const {top,line}=hands(ctx,'Paint the brook',`
    <button type="button" data-undo aria-keyshortcuts="Control+Z Meta+Z U">Undo</button>
    <button type="button" data-redo aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z">Redo</button>
  `)
  stage.classList.add('painting')
  singleSteps(ctx)
  const undo=find(top,'[data-undo]'),redo=find(top,'[data-redo]')
  const stand=ctx.casement?.(),view=ctx.views?.()?.open(ctx)
  if(!view||!stand){
    undo.hidden=redo.hidden=true
    line.textContent='The easel is in the cottage. Leave and try opening it again.'
    return {}
  }
  const easel=stand,live=view,book=easel.book
  book.refresh()
  let chosen=book.last?.colour??0
  const tray=easel.open(chosen)
  let entered=ctx.reduced()?1:0
  tray.present(entered)
  live.paintLens=lens=>approach(lens,entered)
  let press:Press|undefined,pen:Pen|undefined
  let before=chosen
  let wet=0
  let colourStop=chosen,pieceStop=0
  let aural=-1
  let held=0
  const hint=document.createElement('span')
  hint.className='wbp-silent'
  hint.id='painting-hint'
  hint.textContent='Choose a colour with 1 through 8. Use Left and Right to move. Tab reaches the picture. Enter fills a piece. D starts a drawing on that piece.'
  const message=document.createElement('span')
  message.className='wbp-silent'
  message.setAttribute('role','status')
  stage.append(hint,message)
  const keyboard=()=>document.documentElement.dataset.input==='keyboard'
  const short=()=>innerHeight<=420
  const location=(e:PointerEvent)=>live.sight(e.clientX/innerWidth,e.clientY/innerHeight)
  function tool(name:string){
    const t=document.createElement('div')
    t.setAttribute('role','toolbar')
    t.setAttribute('aria-label',name)
    t.setAttribute('aria-describedby',hint.id)
    stage.append(t)
    return t
  }
  const palette=tool('Paint colours'), relief=tool('The little brook')
  function make(parent:HTMLElement){
    const button=document.createElement('button')
    button.type='button'
    parent.append(button)
    return button
  }
  const pots=pigments.map(([name],i)=>{
    const b=make(palette)
    b.dataset.pigment=String(i)
    b.setAttribute('aria-label',name)
    b.setAttribute('aria-keyshortcuts',String(i+1))
    b.tabIndex=i===chosen?0:-1
    live.contact(b,p=>tray.group.localToWorld(p.copy(tray.points[i])),()=>.055*tray.group.scale.x)
    b.onfocus=()=>{
      colourStop=i
      for(const [j,pot] of pots.entries())pot.tabIndex=i===j?0:-1
      if(keyboard()&&!press&&!pen)status(short()?name+'. Enter to dip.':name+'. Enter to dip the brush. Tab moves to the brook.')
    }
    b.onclick=e=>{if(!e.detail&&!ctx.paused()&&!press&&!pen){dip(i);aimControl(i)}}
    return b
  })
  const pieces=parts.map((part,i)=>{
    const b=make(relief)
    b.dataset.paint=part
    b.tabIndex=i===0?0:-1
    b.setAttribute('aria-keyshortcuts','D')
    live.contact(b,p=>easel.position(part,p),.048)
    b.onfocus=()=>{
      pieceStop=i
      for(const [j,control] of pieces.entries())control.tabIndex=i===j?0:-1
      if(!keyboard()||press||pen)return
      easel.emphasize(part)
      status(titles[part]+'. Enter to fill, D to draw.')
    }
    b.onblur=()=>{if(!press&&!pen)easel.emphasize()}
    b.onclick=e=>{if(!e.detail&&!ctx.paused()&&!press&&!pen)wash(easel.target(part),false)}
    return b
  })
  function aimControl(index:number){focus(pots[index])}
  function status(text?:string) {
    const first=(short()?'':'Choose a colour. ')+(matchMedia('(pointer:coarse)').matches?'Tap':'Click')+' to fill or drag to draw.'
    const saved=book.saved?'':' Kept until you reload this tab.'
    const body=((text??first)+saved).trim()
    if(line.textContent!==body)line.textContent=body
  }
  function update(){
    const last=document.activeElement
    undo.hidden=!book.canUndo
    redo.hidden=!book.canRedo
    for(const [i,pot] of pots.entries())pot.setAttribute('aria-pressed',String(chosen===i))
    for(const [i,part] of parts.entries()){
      const current=book.read(part)
      const hue=current.colour<0?'original':pigments[current.colour][0]
      const label=titles[part]+', '+hue+(current.marks.length?', painted by hand':'')+'. Paint '+pigments[chosen][0].toLowerCase()
      pieces[i].setAttribute('aria-label',label)
    }
    if(last===undo&&undo.hidden||last===redo&&redo.hidden)
      focus(!undo.hidden?undo:!redo.hidden?redo:pieces[pieceStop])
  }
  function dip(index:number){
    chosen=index
    tray.select(index,ctx.reduced())
    ctx.sound('dip',index%7)
    update()
    status(pigments[chosen][0]+(keyboard()?'. Tab moves to the brook.':'. Pick a piece to fill.'))
  }
  function sound(){
    if(aural<0)return
    ctx.sound('dab',aural)
    aural=-1
  }
  function flush(){
    if(aural>=0)sound()
    easel.impact()
  }
  function wash(aim:Aim,carried:boolean){
    flush()
    const {part}=aim
    if(book.refresh())easel.restore()
    book.add({part,colour:chosen})
    const duration=ctx.reduced()?0:carried?.059:.261
    if(duration)tray.touch(aim.tip,duration)
    else tray.lift(true)
    aural=parts.indexOf(part)
    wet=duration
    if(!duration)sound()
    easel.wash(aim,duration)
    update()
    message.textContent=titles[part]+' in '+pigments[chosen][0].toLowerCase()+'.'
    status(part==='boat'?'Take the helm at Lantern Bridge.':keyboard()?titles[part]+'. D to draw on it.':short()?'Drag to draw a line.':'Drag on a piece to draw a line.')
  }
  function mark(aim:Aim,points:number[]){
    const start=points.length
    const x=Math.round(aim.local.x*precision),y=Math.round(aim.local.y*precision)
    if(start&&Math.hypot(points[start-2]-x,points[start-1]-y)<5)return
    points.push(x,y)
    easel.trace(aim.part,chosen,points,start)
    if(!start)ctx.sound('dab',parts.indexOf(aim.part))
  }
  function save(aim:Aim,points:number[]){
    if(!points.length)return
    const changed=book.refresh()
    book.add({part:aim.part,colour:chosen,line:points})
    if(changed)easel.restore()
    easel.wind()
    update()
    message.textContent=titles[aim.part]+' painted with '+pigments[chosen][0].toLowerCase()+'.'
  }
  function sync(){
    if(press||pen||ctx.paused())return
    if(book.refresh()){
      easel.restore()
      update()
      status('The painting changed in another window.')
    }
  }
  function rewind(dir:-1|1) {
    if(ctx.paused())return
    // A line still under the brush comes off first. Switching from the
    // keyboard to the Undo button must never erase the last finished line.
    if(press||pen){
      const draft=!!press||!!pen?.points.length
      cancel()
      if(draft)return
    }
    flush()
    const step=book.step(dir)
    if(!step){
      easel.restore()
      update()
      return
    }
    easel.restore(step.part)
    tray.lift(ctx.reduced())
    ctx.sound('turn')
    update()
    const where=titles[step.part]
    message.textContent=(dir<0?'Undid a mark on ':'Restored a mark on ')+where.toLowerCase()+'.'
    status()
  }
  undo.onclick=()=>rewind(-1)
  redo.onclick=()=>rewind(1)
  function sample(e:PointerEvent,near=true):Sample|undefined{
    const ray=location(e)
    if(near&&easel.takesBrush(ray))return {pot:chosen}
    const pot=easel.colour(ray)
    if(pot!==undefined)return {pot}
    const struck=easel.aim(ray)
    if(struck)return struck
    if(!near||!(e.target instanceof HTMLElement))return
    if(e.target.dataset.pigment!==undefined)return {pot:Number(e.target.dataset.pigment)}
    const part=e.target.dataset.paint as Part
    if(parts.includes(part))return easel.target(part)
  }
  function cancel(){
    const old=press
    const drawing=pen??old
    if(!drawing)return false
    pen=press=undefined
    if(visible(drawing.start)&&drawing.points.length)easel.restore(drawing.start.part)
    if(old&&'pot' in old.start)chosen=before
    if(old&&stage.hasPointerCapture(old.id))stage.releasePointerCapture(old.id)
    easel.emphasize()
    tray.select(chosen,true)
    stage.classList.remove('brush-held')
    update()
    status()
    return true
  }
  function start(e:PointerEvent){
    if(ctx.paused())return
    if(press){if(press.id!==e.pointerId)cancel();return}
    if(!e.isPrimary||e.button!==0||e.altKey||e.ctrlKey||e.metaKey)return
    if((e.target as Element).closest('.wbp-above,.wbp-below'))return
    if(pen)cancel()
    const value=sample(e)
    if(!value)return
    e.preventDefault()
    sync()
    flush()
    before=chosen
    press={id:e.pointerId,x:e.clientX,y:e.clientY,start:value,moved:false,points:[]}
    stage.setPointerCapture(e.pointerId)
    stage.classList.add('brush-held')
    if(visible(value)){
      focus(pieces[parts.indexOf(value.part)])
      easel.emphasize(value.part)
    }else{
      aimControl(value.pot)
      easel.emphasize()
      dip(value.pot)
    }
  }
  function move(e:PointerEvent){
    const active=press
    if(ctx.paused()||pen)return
    if(!active){
      if(e.pointerType==='touch'||e.buttons)return
      const hover=sample(e)
      easel.emphasize(visible(hover)?hover.part:undefined)
      stage.style.cursor=visible(hover)?'crosshair':hover?'grab':''
      if(visible(hover)&&hover.part==='boat')held=.26
      return
    }
    if(active.id!==e.pointerId)return
    if(!active.moved&&Math.hypot(active.x-e.clientX,active.y-e.clientY)<6)return
    if(!active.moved){
      active.moved=true
      if(visible(active.start))mark(active.start,active.points)
      status(visible(active.start)?'':'Drop the colour on the picture.')
    }
    const ray=location(e)
    if(visible(active.start)){
      const location=easel.aim(ray,active.start)
      if(location){
        mark(location,active.points)
        tray.carry(location.tip,true)
      }else tray.carry(easel.pointOnPlane(ray,.24),false)
      easel.emphasize()
    }else{
      const on=easel.aim(ray)
      easel.emphasize(on?.part)
      const point=on?.tip??easel.pointOnPlane(ray,.314)
      if(on)point.z+=.045
      tray.carry(point,false)
    }
  }
  function end(e:PointerEvent){
    if(!press||e.pointerId!==press.id)return
    if(ctx.paused()){cancel();return}
    move(e)
    const {start,moved,points}=press
    if(visible(start)){
      if(!moved)wash(start,false)
      else if(easel.aim(location(e),start)){
        save(start,points)
        tray.lift(ctx.reduced())
        status(start.part==='boat'?'Take the helm at Lantern Bridge.':book.saved?'Your painting stays on the easel.':'')
      }else{cancel();return}
    }else if(moved){
      const on=sample(e,false)
      if(!visible(on)){cancel();return}
      wash(on,true)
    }
    press=undefined
    if(stage.hasPointerCapture(e.pointerId))stage.releasePointerCapture(e.pointerId)
    stage.classList.remove('brush-held')
    held=0
    easel.emphasize()
  }
  stage.addEventListener('pointerdown',start,{signal})
  stage.addEventListener('pointermove',move,{signal})
  stage.addEventListener('pointerup',end,{signal})
  stage.addEventListener('pointerleave',()=>{
    if(!press&&!pen)easel.emphasize()
    stage.style.cursor=''
  },{signal})
  for(const key of ['lostpointercapture','pointercancel'] as const)
    stage.addEventListener(key,e=>{if(press?.id===e.pointerId)cancel()},{signal})
  window.addEventListener('resize',()=>{
    cancel()
    entered=1
    tray.rearrange(innerWidth,innerHeight,chosen)
  },{signal})
  window.addEventListener('storage',e=>{if(e.key===paintKey)sync()},{signal})
  window.addEventListener('pagehide',cancel,{signal})
  function hold(aim:Aim,lowered:boolean){
    const tip=aim.tip.clone()
    if(!lowered)tip.z+=.017
    tray.carry(tip,lowered)
  }
  function draw(start:Aim){
    flush()
    pen={start,current:start,points:[],down:false}
    hold(start,false)
    status('Arrows move. Space lowers the brush.')
  }
  function keyboardStroke(e:KeyboardEvent) {
    if(!pen)return
    const {current,start,points}=pen
    if(e.key==='Tab'){cancel();return}
    if(e.key==='Enter'){
      save(start,points)
      pen=undefined
      tray.lift(ctx.reduced())
      status(start.part==='boat'&&book.read('boat').marks.length?'Take the helm at Lantern Bridge.':undefined)
    }else if(e.code==='Space'){
      if(!e.repeat){
        if(!pen.down){
          pen.down=true
          mark(current,points)
          hold(current,true)
          status('Arrows draw. Enter finishes the line.')
        }else{
          save(start,points)
          pen.points=[]
          pen.down=false
          hold(current,false)
          status('Arrows move. Space lowers the brush.')
        }
      }
    }else if(e.key.startsWith('Arrow')){
      const x=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0,y=e.key==='ArrowUp'?1:e.key==='ArrowDown'?-1:0
      const point=current.tip.clone()
      point.x+=x*.011
      point.y+=y*.011
      const pos=easel.root.localToWorld(point)
      pos.project(live.camera)
      const aim=easel.aim(live.sight(.5+.5*pos.x,.5-.5*pos.y),start)
      if(aim){
        hold(aim,pen.down)
        if(pen.down)mark(aim,points)
        pen.current=aim
      }
    }else return
    e.preventDefault()
  }
  document.addEventListener('keydown',e=>{
    if(ctx.paused()||e.defaultPrevented||e.altKey||e.isComposing)return
    const chord=e.ctrlKey||e.metaKey
    if(chord?e.code==='KeyZ'||e.code==='KeyY':e.code==='KeyU'){
      e.preventDefault()
      if(!e.repeat)rewind(chord&&(e.shiftKey||e.code==='KeyY')?1:-1)
      return
    }
    if(press){if(e.key==='Tab')cancel();return}
    if(pen){keyboardStroke(e);return}
    if(chord)return
    const target=e.target as HTMLElement
    const atPots=palette.contains(target)
    const atPieces=relief.contains(target)
    if(e.code==='KeyD'&&atPieces){
      if(!e.repeat)draw(easel.target(parts[pieceStop]))
    }else if(/^[1-8]$/.test(e.key)){
      if(!e.repeat){
        dip(Number(e.key)-1)
        if(!atPieces)aimControl(chosen)
      }
    }else if((atPots||atPieces)&&['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Home','End'].includes(e.key)){
      const group=atPieces?pieces:pots
      let index=atPieces?pieceStop:colourStop
      if(e.key==='ArrowDown'||e.key==='ArrowUp')focus(atPieces?pots[colourStop]:pieces[pieceStop])
      else{
        index=e.key==='Home'?0:e.key==='End'?group.length-1:(index+group.length+(e.key==='ArrowLeft'?-1:1))%group.length
        focus(group[index])
      }
    }else return
    e.preventDefault()
  },{signal})
  live.tick=dt=>{
    if(entered<1&&!press&&!pen&&!tray.inUse){
      entered=ctx.reduced()?1:Math.min(1,entered+dt/.688)
      tray.present(entered)
    }
    if(aural>=0&&(ctx.reduced()||(wet-=dt)<=0))sound()
    held-=dt
    easel.step(dt,ctx.reduced(),!!press||!!pen||held>0)
  }
  live.onExit(()=>{
    cancel()
    live.paintLens=undefined
    easel.close()
  })
  update()
  status()
  if(keyboard())aimControl(chosen)
  return {
    pause(on){if(on)cancel();else sync()},
    escape:cancel,
  }
}
