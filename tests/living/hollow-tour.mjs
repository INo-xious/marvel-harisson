import {strict as assert} from 'node:assert'
import {chromium,webkit} from '@playwright/test'
import {mkdir,writeFile} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {basename,dirname,join} from 'node:path'

const url=process.env.WILLOW_URL||'http://127.0.0.1:4173'
const kit=process.argv.includes('--webkit')||process.env.WILLOW_BROWSER==='webkit'
const engine=kit?'webkit':'chrome'
const bin=webkit.executablePath(),wk=join('.cache/browser-engines',basename(dirname(bin)),basename(bin))
const b=kit?await webkit.launch({executablePath:existsSync(wk)?wk:bin}):await chromium.launch({channel:'chrome',args:['--mute-audio']})
export async function tour(activity,check){
const out='.cache/living/'+activity+'-'+engine
await mkdir(out,{recursive:true})
const results=[]
async function run(width,height,still){
 const touch=width<900
 const p=await b.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,deviceScaleFactor:1,reducedMotion:still?'reduce':'no-preference'})
 const log=[],errors=[]
 p.setDefaultTimeout(23700)
 p.on('pageerror',e=>errors.push(e.stack??e.message))
 p.on('console',m=>{if(m.type()==='error'||m.text().includes('could not open'))errors.push(m.text().slice(0,478))})
 const wait=()=>p.waitForFunction(()=>window.brook&&!brook.travel.motion&&!brook.travel.busy&&!brook.travel.route.length&&brook.world.structures.outside.size>=7)
 const tap=sel=>touch?p.tap(sel):p.click(sel)
 const stop=k=>tap('#stop [data-do='+k+']')
 const use=k=>tap('.hollow-play [data-hollow='+k+']')
 const see=k=>p.waitForSelector('.hollow-play [data-hollow='+k+']')
 const phase=k=>p.waitForSelector('.hollow-play[data-view='+k+']')
 const shot=async name=>{
  const controls=await p.evaluate(()=>[...document.querySelectorAll('.hollow-play button,.indoor-nursery .nursery-tools button')].flatMap(el=>{
   const r=el.getBoundingClientRect()
   if(!r.width||!r.height||getComputedStyle(el).visibility==='hidden')return []
   return r.left<-.6||r.right>innerWidth+.7||r.top<0||r.bottom>innerHeight+.7||r.height<39?[el.outerHTML.slice(0,91)]:[]
  }))
  await p.screenshot({path:out+'/'+width+'-'+name+'.jpg',quality:94,scale:'css'})
  assert.deepEqual(controls,[],name+' contains an inaccessible target')
  log.push(name)
 }
 const progress=()=>p.evaluate(()=>Number(localStorage.getItem('willow.mooncap.keeper.1')||0))
 const memory=()=>p.evaluate(()=>{const {programs,memory,render}=brook.world.render.info;return {...memory,programs:programs.length,calls:render.calls,triangles:render.triangles}})
 const go=async()=>{
  await p.goto(url+'/?review&place=river',{waitUntil:'domcontentloaded'})
  await wait()
  await p.evaluate(()=>brook.travel.click(-23.79,-4.871))
  await wait()
  await stop('sluice');await stop('enter-grotto')
  await wait()
  await stop('into-hollow')
  await p.waitForSelector('[data-passage=inside]')
 }
 const pause=t=>p.waitForTimeout(t)
 const info={width,height,still,log}
 const exit=async()=>{
  await use('back')
  await p.waitForFunction(()=>!brook.travel.life.sluice.visit&&brook.overlay.kind==='',null,{timeout:32500})
  await p.waitForSelector('#stop [data-do=into-hollow]')
  await pause(260)
 }
 const reach=async()=>{
  await use('lake');await phase('lake')
 }
 try{
  await p.addInitScript(()=>{
   localStorage.setItem('willow.brook.satchel.1.rain-chime',JSON.stringify({id:'rain-chime',label:'Rain chime',detail:'A drop.'}))
   localStorage.setItem('willow.mooncap.entry.1','open')
  })
  await check({p,url,width,height,still,touch,kit,engine,wait,tap,stop,use,see,phase,shot,progress,memory,go,pause,info,exit,reach})
  assert.deepEqual(errors,[])
  results.push(info)
  console.log('PASS',engine,width,log.length,'views')
 }catch(e){
  console.log(width,log.at(-1),errors.slice(0,3),await p.evaluate(()=>[document.querySelector('.hollow-play')?.dataset.view,document.querySelector('#overlay')?.innerText?.slice(0,319)]))
  await p.screenshot({path:out+'/'+width+'-error.jpg',quality:91})
  throw e
 }finally{await p.close()}
}
try{
 for(const row of [[320,568,true],[1440,900,false],[390,844,false],[844,390,true]]){
  if(!process.argv.some(arg=>/^\d+$/.test(arg))||process.argv.includes(String(row[0])))await run(...row)
 }
 await writeFile(out+'/journeys.json',JSON.stringify(results,null,2)+'\n')
}finally{await b.close()}
}
