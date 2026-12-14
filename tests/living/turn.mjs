import {chromium,webkit} from '@playwright/test'
import {strict as assert} from 'node:assert'
import {mkdir,writeFile} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {join,basename,dirname} from 'node:path'

const url=process.env.WILLOW_URL||'http://127.0.0.1:4173'
const kit=process.env.WILLOW_BROWSER==='webkit'||process.argv.includes('--webkit')
const local=join('.cache/browser-engines',basename(dirname(webkit.executablePath())),basename(webkit.executablePath()))
const folder='.cache/living/turn-'+(kit?'webkit':'chrome')
await mkdir(folder,{recursive:true})
const browser=await (kit?webkit:chromium).launch(kit?{executablePath:existsSync(local)?local:webkit.executablePath()}:{channel:'chrome',args:['--mute-audio']})
const errors=[]
async function visit(width,height,place,reduced=false){
 const touch=width<=900
 const p=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:reduced?'reduce':'no-preference'})
 p.setDefaultTimeout(18000)
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,182))})
 await p.goto(url+'/?review&place='+place)
 await p.waitForFunction(()=>!!window.brook&&!brook.travel.motion&&!brook.travel.busy)
 await p.evaluate(()=>document.fonts.ready)
 const tap=async s=>touch?p.tap(s):p.click(s)
 const shot=name=>p.screenshot({path:folder+'/'+width+'-'+name+'.jpg',quality:92})
 const enter=async()=>{
  await tap('#stop [data-do=enter]')
  await p.waitForFunction(()=>brook.travel.room&&!brook.travel.motion&&!brook.travel.busy)
 }
 return {p,tap,shot,enter}
}

const timings=[]
// Observe the real WebGL mesh. The binding, desk and camera stay where
// they were even as the free edge crosses from one side to the other.
async function atlas(where,width,height){
 const {p,tap,shot,enter}=await visit(width,height,where==='reader'?'forest':where)
 const settle=()=>p.waitForFunction(()=>{
  const s=window.brook?.binding?.shot
  return s?.leaf&&s.f>=s.until&&!s.leaf.moving&&!document.querySelector('[data-paper-turn]')
 })
 try{
  if(where==='reader')await p.goto(url+'/?review#projects')
  else{
   await enter()
   await tap('.mast a[href="#projects"]')
  }
  await settle()
  const pose=await p.evaluate(()=>brook.travel.current)
  await p.evaluate(()=>{
   const b=brook.binding
   window.folds=[]
   const start=Array.from(b.shot.leaf.mesh.parent.matrixWorld.elements)
   const step=()=>{
    const sheet=b.shot?.leaf?.mesh
    if(!sheet){if(brook.overlay.open)requestAnimationFrame(step);return}
    const {leafTurn,pageInk,oldInk}=sheet.material.uniforms
    const t=leafTurn.value
    if(t.x){
     const pos=sheet.geometry.attributes.position
     let length=0
     for(let i=32*23;i<32*23+22;i++)
      length+=Math.hypot(...['getX','getY','getZ'].map(k=>pos[k](i+1)-pos[k](i)))
     const jitter=Math.max(...start.map((v,i)=>Math.abs(sheet.parent.matrixWorld.elements[i]-v)))
     window.folds.push({sign:t.x,x:pos.getX(32*23+22),height:pos.getY(32*23+22),jitter,
      length,separate:oldInk.value!==pageInk.value})
    }
    requestAnimationFrame(step)
   }
   step()
  })
  const inspect=async (sign,source)=>{
   await p.waitForFunction(sign=>{
    const u=brook.binding.shot?.leaf?.mesh.material.uniforms.leafTurn?.value
    return u?.x===sign&&(sign===1?u.y>.26:u.y<.75)
   },sign)
   await shot(where+'-'+source+(sign===1?'-right-to-left':'-left-to-right'))
   await settle()
   const {frames,inkFreed,under,gl}=await p.evaluate(()=>{
    const m=brook.binding.shot.leaf.mesh,u=m.material.uniforms
    return {frames:window.folds.splice(0),inkFreed:u.oldInk.value===u.pageInk.value,
     under:!!m.parent.getObjectByName('Page under the fold'),gl:brook.world.render.getContext().getError()}
   })
   assert.deepEqual(errors,[])
   assert(inkFreed&&!under&&!gl)
   assert(frames.length>2&&frames.every(f=>f.separate&&f.jitter<1e-6&&f.sign===sign&&Math.abs(f.length-.359)<.00001),JSON.stringify(frames))
   assert(sign*frames[0].x>.27&&sign*frames.at(-1).x<-.27,'Sheet did not cross the spine')
   assert(Math.max(...frames.map(f=>f.height))>.38,'Sheet remained flat')
   assert.deepEqual(await p.evaluate(()=>brook.travel.current),pose)
   timings.push({where,source,width,height,sign,samples:frames.length,travel:frames.at(-1).x-frames[0].x,
    lift:Math.max(...frames.map(f=>f.height)),drift:Math.max(...frames.map(f=>f.jitter))})
  }
  const second=p.locator('[data-project=marveious-style-engine]')
  if(width>900){
   await second.hover()
   await inspect(1,'preview')
   await second.focus()
   await p.keyboard.press('ArrowLeft')
   await inspect(-1,'arrow')
  }else{
   const {x,y,width:w,height:h}=await p.locator('.folio-object').boundingBox()
   for(const sign of [1,-1]){
    const a=x+w*.5,b=y+h*.5
    await p.mouse.move(a+sign*40,b)
    await p.mouse.down()
    await p.mouse.move(a-sign*40,b,{steps:6})
    await p.mouse.up()
    await inspect(sign,'swipe')
    assert.equal(new URL(p.url()).hash,'#projects')
   }
  }
  await tap('[data-project=marveious-style-engine]')
  await inspect(1,'open')
  await p.goBack()
  await inspect(-1,'back')
  // Leave mid-fold. No old paper or controls can survive it.
  await tap('[data-project=robotic-palletizing]')
  await p.waitForFunction(()=>brook.binding.shot?.leaf?.mesh.material.uniforms.leafTurn.value.x===1)
  await p.keyboard.press('Escape')
  await p.waitForFunction(()=>!brook.overlay.open)
  assert(await p.evaluate(()=>!brook.binding.shot&&!brook.binding.previous&&!document.querySelector('[data-paper-turn]')&&!brook.world.scene.getObjectByName('Page under the fold')))
  console.log('PASS',where,'physical leaf, fixed pose, reverse and interrupt')
 }catch(e){await shot('failed-'+where);throw e}finally{await p.close()}
}
async function exercise(width,height,still=false){
 const {p,tap,shot,enter}=await visit(width,height,'cottage',still)
 const single=width<=780
 const turning=async(direction,label,pages=1)=>{
  if(still){assert.equal(await p.locator('[data-paper-turn]').count(),0);return}
  await p.waitForFunction(()=>document.querySelector('[data-paper-turn]')?.dataset.progress>.17)
  const info=await p.evaluate(()=>{
   const leaf=document.querySelector('[data-paper-turn]')
   if(!leaf)return
   const strips=[...leaf.querySelectorAll('div[style*="matrix3d"]')]
   const bend=new Set(strips.map(x=>new DOMMatrix(x.style.transform).m11.toFixed(3))).size
   return {direction:leaf.dataset.paperTurn,spread:leaf.dataset.sheets,decorative:leaf.inert&&leaf.getAttribute('aria-hidden')==='true',count:strips.length,bend,
    live:document.querySelectorAll('[data-paper-turn]').length,interactive:leaf.querySelectorAll('button,a,select,input,[tabindex]').length}
  })
  await shot(label)
  assert(info,label)
  assert.deepEqual([info.direction,info.spread,info.decorative,info.live,info.interactive],[direction,pages===2?'two':'one',true,1,0])
  assert(info.count>=18&&info.bend>=5,JSON.stringify(info))
  if(pages===2)await shot(label+'-reverse')
  await p.waitForFunction(()=>!document.querySelector('[data-paper-turn]'))
  assert.equal(await p.locator('canvas:not(#landscape)').count(),0,'released paper textures')
 }
 try{
  await enter()
  await tap('.mast a[href="#projects"]')
  await p.waitForFunction(()=>brook.binding.shot&&brook.binding.shot.f>=brook.binding.shot.until)
  const initial=await p.evaluate(()=>brook.travel.current)
  await p.evaluate(()=>{
   window.times=[]
   const step=()=>{
    if(document.querySelector('[data-paper-turn]'))window.times.push(performance.now())
    requestAnimationFrame(step)
   }
   requestAnimationFrame(step)
  })
  const first='[data-project=marveious-style-engine]'
  await tap(first)
  await p.waitForSelector('article[data-story="projects/marveious-style-engine"]')
  const stillText=async()=>{
   await p.waitForFunction(()=>brook.binding.shot&&brook.binding.shot.f>=brook.binding.shot.until)
   assert.equal(await p.evaluate(()=>window.times.length),0,'Only the physical book can turn')
   assert.equal(await p.locator('[data-paper-turn],canvas:not(#landscape)').count(),0)
  }
  await stillText()
  await shot('article')
  await p.goBack()
  await p.waitForSelector('.folio[data-page=projects]')
  await stillText()
  if(!single&&!kit)assert.equal(await p.evaluate(()=>document.activeElement.dataset.project),'marveious-style-engine')
  await tap('.folio-toggle')
  await tap('.folio-spine a[href="#contact"]')
  await stillText()
  await p.waitForSelector('.folio[data-page=contact] [href^="mailto:"]')
  assert.deepEqual(await p.evaluate(()=>brook.travel.current),initial)
  await p.keyboard.press('Escape')
  await p.waitForFunction(()=>!brook.overlay.open)
  await tap('#tools [data-do=journal]')
  await p.waitForSelector('.wbp-binding')
  await tap('[data-page=stars]')
  await turning('forward','stars',single?1:2)
  await shot('stars-settled')
  await p.keyboard.press('ArrowLeft')
  await turning('back','fish',single?1:2)
  const newTab=single?'path':'fish'
  assert.equal(await p.getAttribute('[data-page='+newTab+']','aria-pressed'),'true')
  await p.evaluate(()=>{
   for(const k of ['stars','fish','stars','fish','stars'])
    document.querySelector('[data-page='+k+']').click()
  })
  assert.equal(await p.getAttribute('[data-page=stars]','aria-pressed'),'true')
  assert(await p.locator('[data-paper-turn]').count()<=1)
  await p.setViewportSize({width:height,height:width})
  await p.waitForFunction(()=>!document.querySelector('[data-paper-turn]'))
  await p.waitForSelector('[data-folio=stars]:visible')
  await p.keyboard.press('Escape')
  await p.waitForFunction(()=>!brook.overlay.open)
  const result=await p.evaluate(()=>{
   const delta=window.times.slice(1).map((v,i)=>v-window.times[i]).filter(ms=>ms<200).sort((a,b)=>a-b)
   return {frames:delta.length,p50:delta[Math.floor(delta.length*.5)],p95:delta[Math.floor(delta.length*.95)],layer:!!document.querySelector('[data-paper-turn]')}
  })
  assert.equal(result.layer,false)
  if(still)assert.equal(result.frames,0)
  timings.push({width,height,still,...result})
  console.log('PASS',width,height,still?'reduced':'full','project, history, contents, journal, rapid navigation, rotation',result)
 }catch(e){await shot('failed');throw e}finally{await p.close()}
}
try{
 await atlas('cottage',1366,768)
 await atlas('library',1180,780)
 await atlas('reader',390,844)
 await exercise(1366,768)
 await exercise(390,844)
 await exercise(844,390)
 await exercise(320,568,true)
 assert.deepEqual(errors,[])
 await writeFile(folder+'/pages.json',JSON.stringify(timings,null,2)+'\n')
}finally{await browser.close()}
