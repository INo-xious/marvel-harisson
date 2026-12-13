// A travelling sheet has one hinge, two independently bending edges and an
// unchanging material length. The browser keeps ownership of selection,
// focus, history and scrolling. Only the turning paper is non-interactive.
type Face = {canvas:HTMLCanvasElement, box:DOMRect}
type Pages = {spread:boolean, back:boolean, face:Face, under?:Face}
const {abs,cos,sin,min,max,PI}=Math
const clamp=(n:number)=>min(1,max(0,n))
const ease=(n:number)=>{const a=clamp(n);return a*a*(3-2*a)}
const active=new WeakMap<HTMLElement,()=>void>()
const plates=new WeakMap<SVGSVGElement,HTMLImageElement>()
// Only the journal's own inline linework is used. No links, downloads or
// remote images are involved. An unloaded plate never blocks a turn.
export function engraveJournal(root:HTMLElement){
 const writer=new XMLSerializer()
 for(const plate of root.querySelectorAll<SVGSVGElement>('svg')){
  const box=plate.viewBox.baseVal
  if(!box.width||!box.height)continue
  const copy=plate.cloneNode(true) as SVGSVGElement
  copy.setAttribute('width',String(box.width))
  copy.setAttribute('height',String(box.height))
  const image=new Image()
  plates.set(plate,image)
  image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(writer.serializeToString(copy))
 }
}
export function finishTurn(host:HTMLElement){active.get(host)?.()}

function surface(width:number,height:number){
 const canvas=document.createElement('canvas')
 canvas.width=max(1,Math.ceil(width))
 canvas.height=max(1,Math.ceil(height))
 return canvas
}

// Print the already laid-out lines onto the moving leaf. Binary search
// for line breaks respects both Japanese and Latin typesetting, even
// at a zoomed font size. Only ink inside the visible window is needed.
function impression(root:HTMLElement,box:DOMRect,left=false):Face|undefined{
 const {width:w,height:h}=box
 const scale=min(1.6,devicePixelRatio,Math.sqrt(1_050_000/(w*h)))
 const canvas=surface(w*scale,h*scale)
 const ctx=canvas.getContext('2d',{alpha:false})
 if(!ctx)return
 ctx.scale(canvas.width/w,canvas.height/h)
 ctx.translate(-box.x,-box.y)
 const x=left?box.right:box.left,d=left?-1:1
 const wash=ctx.createLinearGradient(x,0,x+d*w,0)
 wash.addColorStop(0,'#ae8459')
 wash.addColorStop(.024,'#ead1a9')
 wash.addColorStop(.13,'#f9eacc')
 wash.addColorStop(.65,'#fbf1d9')
 wash.addColorStop(.982,'#faeccd')
 wash.addColorStop(1,'#ebcb91')
 ctx.fillStyle=wash;ctx.fillRect(box.x,box.y,w,h)
 ctx.fillStyle='#b5874c55'
 ctx.fillRect(x+15*d,box.y,d,h)
 const inFrame=(a:DOMRect)=>a.height>.1&&a.bottom>box.top&&a.top<box.bottom&&a.left<box.right&&a.right>box.left
 for(const img of root.querySelectorAll('img')){
  const rect=img.getBoundingClientRect()
  if(img.complete&&img.naturalWidth&&inFrame(rect))ctx.drawImage(img,rect.left,rect.top,rect.width,rect.height)
 }
 for(const plate of root.querySelectorAll<SVGSVGElement>('svg')){
  const img=plates.get(plate),rect=plate.getBoundingClientRect()
  if(!img?.complete||!img.naturalWidth||!inFrame(rect))continue
  ctx.save()
  ctx.translate(rect.x+rect.width/2,rect.y+rect.height/2)
  const matrix=getComputedStyle(plate).transform
  if(matrix!=='none'){
   const transform=new DOMMatrix(matrix)
   ctx.rotate(Math.atan2(transform.b,transform.a))
  }
  const scale=min(rect.width/img.naturalWidth,rect.height/img.naturalHeight)
  const a=img.naturalWidth*scale,b=img.naturalHeight*scale
  ctx.drawImage(img,-a/2,-b/2,a,b)
  ctx.restore()
 }
 const it=document.createTreeWalker(root,NodeFilter.SHOW_TEXT)
 const range=document.createRange()
 for(let node=it.nextNode();node;node=it.nextNode()){
  const parent=node.parentElement,raw=node.textContent
  if(!parent||!raw?.trim()||parent.closest('svg,style,[hidden]'))continue
  range.selectNodeContents(node)
  const rects=Array.from(range.getClientRects())
  if(!rects.some(inFrame))continue
  const style=getComputedStyle(parent)
  if(style.visibility==='hidden')continue
  const size=parseFloat(style.fontSize)
  ctx.fillStyle=style.color
  ctx.font=[style.fontStyle,style.fontWeight,style.fontSize,style.fontFamily].join(' ')
  if('letterSpacing' in ctx)ctx.letterSpacing=style.letterSpacing==='normal'?'0px':style.letterSpacing
  const m=ctx.measureText('Hg')
  const rise=((m.fontBoundingBoxAscent||size*.84)-(m.fontBoundingBoxDescent||size*.21))/2
  let start=0
  for(let i=0;i<rects.length;i++){
   const r=rects[i]
   if(start>=raw.length||r.top>=box.bottom)break
   let end=raw.length
   if(i<rects.length-1){
    range.setStart(node,start)
    let a=start+1,b=raw.length
    while(a<b){
     const mid=(a+b+1)>>>1
     range.setEnd(node,mid)
     const last=range.getClientRects()
     if(last.length&&last[last.length-1].top>r.top+r.height*.45)b=mid-1
     else a=mid
    }
    end=a
   }
   if(inFrame(r)){
    const line=raw.slice(start,end).replace(/\s+/g,' ').trim()
    const y=r.y+r.height/2+rise
    if(line&&r.width>.2){
     ctx.fillText(line,r.x,y,r.width)
     if(style.textDecorationLine.includes('underline'))ctx.fillRect(r.x,y+2.7,r.width,1)
    }
   }
   start=end
  }
 }
 // Thin ink at the cut, visible when the free margin turns edge-on.
 ctx.fillStyle='#a87940'
 ctx.fillRect(x+d*(w-1.3),box.y,d*1.3,h)
 return {canvas,box}
}

export function takePage(host:HTMLElement,window:HTMLElement,back:boolean,spread=false):Pages|undefined{
 finishTurn(host)
 if(document.documentElement.dataset.motion==='reduced'||matchMedia('(forced-colors: active)').matches)return
 const rect=window.getBoundingClientRect()
 if(rect.width<48||rect.height<64)return
 const page=spread?rect.width*.5:rect.width
 const side=(left:boolean)=>new DOMRect(rect.left+(spread&&!left?page:0),rect.top,page,rect.height)
 const print=window.closest<HTMLElement>('.folio-open .folio-sheet')??window
 const face=impression(print,side(spread&&back),spread&&back)
 if(!face)return
 const under=spread?impression(window,side(!back),!back):undefined
 if(spread&&!under)return
 return {face,under,back,spread}
}

// Integrate the angle of a cylindrical sheet along the length of the
// paper. A little of the far edge lags behind the curved section. Vertical
// rulings stay straight all the way across the binding. Use the browser's
// own perspective divide, including when a strip is exactly edge-on.
function angle(u:number,progress:number,rise:number){
 return PI*progress+rise*(1.26*(.45-u)+.18*sin(1.7*PI*u))
}

export function turnPage(host:HTMLElement,old:Pages|undefined,next:HTMLElement){
 if(!old||!host.isConnected)return
 finishTurn(host)
 const {spread,back,face,under}=old,{width:w,height:h,top:y}=face.box
 const x=spread&&back?face.box.right:face.box.left
 const other=spread?impression(next,new DOMRect(x+(back?0:-w),y,w,h),!back):
  back?impression(next,new DOMRect(x,y,w,h)):undefined
 if((back||spread)&&!other)return
 const front=back?other!:face
 const reverse=back?face:other
 const held=under??(back?face:undefined)
 const root=document.createElement('div')
 root.setAttribute('aria-hidden','true')
 root.inert=true
 root.dataset.paperTurn=back?'back':'forward'
 root.dataset.sheets=spread?'two':'one'
 const at='position:absolute;top:0;left:0;pointer-events:none;'
 root.style.cssText=at+'z-index:20;position:fixed;inset:0;overflow:hidden;contain:strict;'
 const hinge=document.createElement('div')
 hinge.style.cssText=at+'left:'+x+'px;top:'+y+'px;width:'+w+'px;height:'+h+'px;'
 if(!spread)hinge.style.clipPath='inset(-12% -14% -12% -9%)'
 root.append(hinge)
 if(held){
  held.canvas.style.cssText=at+'width:100%;height:100%;left:'+(spread&&!back?'-100%':'0')+';'
  hinge.append(held.canvas)
 }
 const shadow=document.createElement('div')
 shadow.style.cssText=at+'width:100%;height:100%;background:linear-gradient(90deg,#30160093,#44230847 55%,#361c0400);transform-origin:0 50%;'
 hinge.append(shadow)
 const count=min(32,max(18,Math.round(w/21)))
 const leaf=document.createElement('div')
 const depth=max(h*3.8,w*4.76)
 leaf.style.cssText=at+'width:100%;height:100%;perspective:'+depth+'px;perspective-origin:0 50%;transform-style:preserve-3d;'
 hinge.append(leaf)
 const step=w/count
 const strip=(map:HTMLCanvasElement,i:number,flipped:boolean)=>{
  const cw=map.width/count
  const bleed=map.width/w*1.32
  const part=surface(cw+bleed,map.height)
  const ctx=part.getContext('2d',{alpha:false})
  if(!ctx)return null
  if(flipped){ctx.translate(part.width,0);ctx.scale(-1,1)}
  const start=cw*(flipped?count-1-i:i)-(flipped?bleed:0)
  ctx.fillStyle='#f6e8cc';ctx.fillRect(0,0,part.width,part.height)
  ctx.drawImage(map,start,0,cw+bleed,map.height,0,0,part.width,part.height)
  part.style.cssText=at+'height:100%;width:100%;'
  return part
 }
 const panels:{side:HTMLDivElement,recto:HTMLCanvasElement,verso:HTMLCanvasElement|null,shade:HTMLDivElement}[]=[]
 for(let i=0;i<count;i++){
  const side=document.createElement('div')
  side.style.cssText=at+'transform-origin:0 0;width:'+(step+1.32)+'px;height:100%;background:#f4e6c9;'
  const recto=strip(front.canvas,i,false),verso=reverse?strip(reverse.canvas,i,true):null
  if(!recto||(reverse&&!verso))return
  side.append(recto)
  if(verso)side.append(verso)
  const shade=document.createElement('div')
  shade.style.cssText=at+'width:100%;height:100%;background:#442105;'
  side.append(shade)
  leaf.append(side)
  panels.push({side,recto,verso,shade})
 }
 // The narrow facets have their own pixels. Release the full-sized
 // impressions before the next turn, even on a memory-limited browser.
 for(const print of [face,other])if(print&&print!==held)print.canvas.width=1
 host.append(root)
 let raf=0,started=0
 const remove=()=>{
  cancelAnimationFrame(raf)
  root.remove()
  for(const c of root.querySelectorAll('canvas'))c.width=1
  active.delete(host)
  window.removeEventListener('resize',remove)
  document.removeEventListener('visibilitychange',remove)
 }
 active.set(host,remove)
 window.addEventListener('resize',remove)
 document.addEventListener('visibilitychange',remove)
 const tick=(time:number)=>{
  if(!started)started=time
  const elapsed=clamp((time-started)/(spread?686:565))
  if(elapsed>=1||!root.isConnected||!next.isConnected||document.documentElement.dataset.motion==='reduced'){
   remove()
   return
  }
  const t=(back?1-elapsed:elapsed)*(spread?1:.718)
  let x=0,y=0,z=0
  const progress=ease(t),lift=sin(PI*progress)
  for(let i=0;i<count;i++){
   const u=(i+.5)/count
   const theta=angle(u,progress,lift)
   const {side,recto,verso,shade:veil}=panels[i]
   const dx=cos(theta),dz=sin(theta),dy=(u-.28)*lift*.096
   const length=Math.sqrt(1-dy*dy)
   const flipped=dx*(depth-z)+x*dz<0
   const shade=lift*(.021+(1-abs(dx))*.37+.084*(1-u))
   side.style.transform='matrix3d('+[dx*length,dy,dz*length,0, 0,1,0,0, -dz,0,dx,0, x,y,z,1].join(',')+')'
   side.style.zIndex=String(2+Math.round(z))
   veil.style.opacity=String(shade)
   recto.style.opacity=flipped&&verso?'0':'1'
   if(verso)verso.style.opacity=flipped?'1':'0'
   x+=step*dx*length
   y+=step*dy
   z+=step*dz*length
  }
  const reach=(x*depth/(depth-z))/w
  root.dataset.progress=elapsed.toFixed(3)
  shadow.style.transform='scaleX('+(reach+(reach>=0?1:-1)*(.1+lift*.4))+')'
  shadow.style.opacity=String(lift*.94)
  if(!spread)leaf.style.opacity=String(1-ease((t-.535)/.16))
  raf=requestAnimationFrame(tick)
 }
 tick(performance.now())
 return remove
}
