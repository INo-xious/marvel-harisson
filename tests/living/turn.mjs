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
  await turning('forward','open')
  await shot('article')
  await p.goBack()
  await p.waitForSelector('.folio[data-page=projects]')
  await turning('back','history')
  if(!single&&!kit)assert.equal(await p.evaluate(()=>document.activeElement.dataset.project),'marveious-style-engine')
  await tap('.folio-toggle')
  await tap('.folio-spine a[href="#contact"]')
  await turning('forward','contact')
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
 await exercise(1366,768)
 await exercise(390,844)
 await exercise(844,390)
 await exercise(320,568,true)
 assert.deepEqual(errors,[])
 await writeFile(folder+'/pages.json',JSON.stringify(timings,null,2)+'\n')
}finally{await browser.close()}
