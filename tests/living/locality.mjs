import {chromium,webkit} from '@playwright/test'
import {strict as assert} from 'node:assert'
import {mkdir,writeFile} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {join,basename,dirname} from 'node:path'

const url=process.env.WILLOW_URL||'http://127.0.0.1:4173'
const kit=process.env.WILLOW_BROWSER==='webkit'||process.argv.includes('--webkit')
const local=join('.cache/browser-engines',basename(dirname(webkit.executablePath())),basename(webkit.executablePath()))
const folder='.cache/living/locality-'+(kit?'webkit':'chrome')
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

// An open page cannot change the set, the camera, daylight, the walking
// position or the visitor's floor. The one intentional jump is via the map.
const pose=p=>p.evaluate(()=>{
 const {travel:t,world:w}=brook
 return {room:w.room||null,inside:w.indoors,eye:w.camera.position.toArray(),facing:w.camera.quaternion.toArray(),field:w.camera.fov,day:t.light,
   id:t.id,feet:t.current,layer:t.upper??null,place:t.pos,player:t.room??null,boat:t.boat??null,rest:t.rest??null}
})
const stable=p=>p.waitForFunction(()=>{
 const s=brook.binding.shot
 return s&&s.f>=s.until&&document.querySelector('.folio[data-live][data-paper]')
})
const handles=[]
async function reader(width,height,locale,place='cottage'){
 const {p,enter,tap,shot}=await visit(width,height,place,width<500)
 const room=place==='cottage'
 const bar='.mast [href="#projects"]'
 const pages=[]
 const nav=async key=>{
  const a='.folio-spine [href="#'+key+'"]'
  if(await p.locator('.folio-toggle').isVisible()&&await p.getAttribute('.folio-toggle','aria-expanded')!=='true')await tap('.folio-toggle')
  await tap(a)
  await p.waitForSelector('.folio[data-page="'+key+'"]')
  await stable(p)
 }
 try{
  if(room)await enter()
  const baseline=await pose(p)
  const borrowed=[]
  p.on('request',r=>{if(/(mill|library|observatory|post)-inside\.glb/.test(r.url()))borrowed.push(r.url())})
  await tap(bar)
  await stable(p)
  const check=async id=>{
   const current=await pose(p)
   assert.deepEqual(current,baseline,id+' left '+place+': '+JSON.stringify(current))
   assert.equal(await p.getAttribute('.folio','data-live'),place)
   assert(!await p.locator('.folio[data-arrival]').count())
   pages.push(id)
  }
  await check('projects')
  await shot(place+'-projects')
  if(locale==='ja'){
   await tap('.folio-language')
   await p.waitForSelector('.folio[lang=ja]')
   await check('ja')
  }
  // Select the second paper model without opening its link.
  await p.locator('[data-project=marveious-style-engine]').focus()
  await stable(p)
  await tap('.folio-object')
  await p.waitForSelector('.folio[data-page="projects/marveious-style-engine"]')
  await stable(p)
  await check('chess project')
  await shot(place+'-chess')
  assert.equal(await p.locator('article [data-find=library]').count(),1)
  assert.equal(await p.locator('[href="#chess"]').count(),0)
  await p.goBack()
  await p.waitForSelector('.folio[data-page=projects]')
  await stable(p)
  await check('back')
  await nav('awards')
  await check('awards')
  assert(await p.locator('.folio-medals dt').count()>0)
  assert(await p.locator('[data-find=observatory]').isVisible())
  await nav('contributions')
  await check('contributions')
  await tap('.folio-object')
  await p.waitForTimeout(260)
  await shot(place+'-pulls')
  await check('filter')
  await nav('contact')
  await check('contact')
  await nav('resume')
  await check('resume')
  await nav('projects')
  await tap('[data-project=robotic-palletizing]')
  await p.waitForSelector('article [data-find=mill]')
  await stable(p)
  await check('robotics')
  await shot(place+'-arm')
  await tap('article [data-find=mill]')
  await p.waitForFunction(()=>!brook.overlay.open&&brook.travel.life.directions.target==='mill')
  await p.waitForTimeout(150)
  await checkFooting()
  async function checkFooting(){
   const current=await pose(p)
   assert.deepEqual(current,baseline,'Following directions changed the original view: '+JSON.stringify(current))
  }
  await shot(place+'-guide')
  assert.deepEqual(borrowed,[],'A different building loaded during an in-place chapter')
  assert.equal(new URL(p.url()).hash,'')
  await tap('#tools [data-do=map]')
  await tap('button[data-link=library]')
  await p.waitForFunction(()=>!brook.overlay.open&&brook.travel.id==='library'&&!brook.travel.motion)
  assert.deepEqual(await p.evaluate(()=>[brook.travel.room??null,brook.travel.life.directions.target??null]),[null,null])
  handles.push({width,place,locale,pages})
  console.log('PASS',width,place,locale,pages.join(', '),'→ directions on foot → explicit map trip')
 }catch(e){await shot(place+'-failed');throw e}finally{await p.close()}
}
try{
 await reader(1366,768,'en')
 await reader(390,844,'ja')
 await reader(844,390,'en','bridge')
 assert.deepEqual(errors,[])
 await writeFile(folder+'/locality.json',JSON.stringify(handles,null,2)+'\n')
}finally{await browser.close()}
