import {chromium,webkit} from '@playwright/test'
import {strict as assert} from 'node:assert'
import {mkdir,writeFile} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {join,basename,dirname} from 'node:path'

const url=process.env.WILLOW_URL||'http://127.0.0.1:4173'
const kit=process.env.WILLOW_BROWSER==='webkit'||process.argv.includes('--webkit')
const local=join('.cache/browser-engines',basename(dirname(webkit.executablePath())),basename(webkit.executablePath()))
const folder='.cache/living/returns-'+(kit?'webkit':'chrome')
await mkdir(folder,{recursive:true})
const browser=await (kit?webkit:chromium).launch(kit?{executablePath:existsSync(local)?local:webkit.executablePath()}:{channel:'chrome',args:['--mute-audio']})
const errors=[]
async function visit(width,height,place,reduced=false){
 const touch=width<=900
 const p=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:reduced?'reduce':'no-preference'})
 p.setDefaultTimeout(29500)
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,182))})
 await p.goto(url+'/?review&place='+place,{waitUntil:'domcontentloaded'})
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

const records=[]
async function check(width,height,still){
 const {p,tap,shot,enter}=await visit(width,height,'river',still)
 const stop=act=>tap('#stop [data-do='+act+']')
 const pause=ms=>p.waitForTimeout(ms)
 const back=async()=>{
  await p.keyboard.press('Space')
  await p.waitForFunction(()=>!brook.overlay.open)
 }
 const pose=()=>p.evaluate(()=>{
  const {world:w}=brook
  return [...w.camera.position.toArray(),...w.camera.quaternion.toArray(),w.camera.fov]
 })
 const find=async label=>{
  await p.keyboard.press('r')
  const row=p.locator('.near-list').getByText(label,{exact:true})
  await row.waitFor({state:'attached'})
  const heading=row.locator('xpath=ancestor::details[not(@open)]/summary')
  if(await heading.count())await heading.click()
  await row.click()
  await p.locator('.near-list').waitFor({state:'detached'})
 }
 const go=async place=>{
  await p.goto(url+'/?review&place='+place,{waitUntil:'domcontentloaded'})
  await p.waitForFunction(()=>window.brook&&!brook.travel.busy&&!brook.travel.motion)
 }
 const stillFrame=async()=>{
  await p.waitForFunction(()=>!brook.travel.body.move)
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
 }
 const watch=async(name,fn)=>{
  await p.evaluate(()=>{
   const samples=window.changes=[]
   function frame(){
    if(!window.changes)return
    const {world:w,travel:t}=brook
    if(t.body.move)samples.push([...w.camera.position.toArray(),...w.camera.quaternion.toArray()])
    requestAnimationFrame(frame)
   }
   requestAnimationFrame(frame)
  })
  await fn()
  if(!still){await pause(337);await shot(name+'-moving')}
  await stillFrame()
  const frames=await p.evaluate(()=>{const f=window.changes;window.changes=null;return f})
  const poses=new Set(frames.map(x=>x.map(v=>v.toFixed(4)).join())).size
  if(still)assert.equal(poses,0,name)
  else assert.ok(poses>=3,name+' needs more than '+poses+' poses')
  records.push({width,height,name,poses})
 }
 const act=async(name,fn)=>{
  const s=await pose()
  await watch(name,fn)
  await shot(name)
  assert.notDeepEqual(await pose(),s)
  await watch(name+'-return',back)
  await shot(name+'-back')
  const a=await pose()
  assert.ok(a.every((v,i)=>Math.abs(s[i]-v)<.002),name+' return '+s+' vs '+a)
  assert.ok(await p.evaluate(()=>!brook.travel.rest&&!brook.player.active))
  console.log('PASS',width,name)
 }
 try{
  await act('falls',()=>stop('rest-river'))
  await go('bridge')
  await act('fishing',()=>stop('fish'))
  await stop('fish');await pause(180);await back();await stillFrame()
  assert.ok(await p.evaluate(()=>!brook.player.active&&!brook.travel.rest))
  await go('cottage');await enter()
  await act('window',()=>find('Sit by the cottage window'))
  await find('Climb to the attic')
  await p.waitForFunction(()=>brook.travel.inside.level==='attic'&&!brook.travel.motion)
  await act('bed',()=>find('Rest in bed'))
  await act('piano',()=>stop('room-piano'))
  await go('library');await enter()
  await act('white',()=>find('Sit behind white'))
  await tap('#stop a[href="#projects"]')
  await p.waitForSelector('.folio[data-page=projects]')
  await back()
  await p.waitForFunction(()=>!location.hash)
  assert.equal(await p.evaluate(()=>brook.travel.room),'library')
  await go('mill');await enter()
  await stop('arm');await p.waitForSelector('[data-arm-play]')
  await p.keyboard.press('j')
  await p.waitForFunction(()=>brook.player.suspended)
  await p.keyboard.press('Space')
  await p.waitForFunction(()=>brook.player.active==='arm'&&!brook.player.suspended)
  await back()
  assert.equal(await p.evaluate(()=>brook.travel.room),'mill')
  await tap('#tools [data-do=satchel]')
  await back()
  assert.deepEqual(errors,[])
  console.log('PASS',width,'book, journal, arm, satchel')
 }catch(e){
  await shot('error')
  console.log(errors,await p.evaluate(()=>[brook.overlay.kind,brook.travel.id,brook.travel.room,document.querySelector('#stop')?.innerHTML.slice(0,232)]))
  throw e
 }finally{await p.close()}
}
try{
 for(const args of [[1250,760,false],[390,844,true]]){
  if(!process.argv.some(v=>/^\d+$/.test(v))||process.argv.includes(String(args[0])))await check(...args)
 }
 await writeFile(folder+'/visits.json',JSON.stringify(records,null,2)+'\n')
}finally{await browser.close()}
