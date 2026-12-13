import {chromium,webkit} from '@playwright/test'
import {strict as assert} from 'node:assert'
import {existsSync} from 'node:fs'
import {mkdir,writeFile} from 'node:fs/promises'
import {join,basename,dirname} from 'node:path'

const url=process.env.WILLOW_URL||'http://127.0.0.1:4173'
const kit=process.env.WILLOW_BROWSER==='webkit'||process.argv.includes('--webkit')
const local=join('.cache/browser-engines',basename(dirname(webkit.executablePath())),basename(webkit.executablePath()))
const out='.cache/living/lookout-'+(kit?'webkit':'chrome')
await mkdir(out,{recursive:true})
const browser=await (kit?webkit:chromium).launch(kit?{executablePath:existsSync(local)?local:webkit.executablePath()}:{channel:'chrome',args:['--mute-audio']})
const errors=[],results=[]
try{
 for(const [width,height] of [[1280,800],[390,844],[320,568]]){
  const touch=width<600
  const p=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:touch?'reduce':'no-preference'})
  p.setDefaultTimeout(14500)
  p.on('pageerror',e=>errors.push(e.message))
  const wait=()=>p.waitForFunction(()=>window.brook&&!brook.travel.busy&&!brook.travel.motion)
  const shot=async name=>{
   await p.waitForTimeout(110)
   await p.screenshot({path:out+'/'+width+'-'+name+'.jpg',quality:90})
  }
  const local=()=>p.evaluate(()=>{
   const t=brook.travel
   return t.world.structures.inside.get('tree').worldToLocal(t.world.camera.position.clone()).toArray()
  })
  const tap=selector=>touch?p.tap(selector):p.click(selector)
  const touchProp=async name=>{
   const result=await p.evaluate(name=>{
    const w=brook.world,loc=brook.travel.life.props.get(name).where
    const a=w.camera.position.clone().fromArray(loc).project(w.camera)
    const x=(a.x+1)*innerWidth/2,y=(1-a.y)*innerHeight/2
    return {x,y,hit:brook.hud.pick(x,y,true),on:document.elementFromPoint(x,y)?.id}
   },name)
   assert.equal(result.hit,name)
   assert(result.on!==undefined,JSON.stringify(result))
   if(touch)await p.touchscreen.tap(result.x,result.y)
   else await p.mouse.click(result.x,result.y)
  }
  await p.addInitScript(()=>localStorage.setItem('willow.brook.play.2',JSON.stringify({flowers:2,mill:true,shrine:true})))
  await p.goto(url+'/?review&place=tree&quality=high&weather=clear')
  await wait();await tap('#stop [data-do=enter]');await wait()
  const start=await local()
  await shot('inside')
  if(!touch){
   await touchProp('room-crown')
   for(const q of [.21,.51,.79]){
    await p.waitForFunction(f=>{const m=brook.travel.motion;return m?.kind==='climb'&&m.age/m.duration>=f},q)
    const y=(await local())[1]
    assert(Math.abs(y-(1.38+4.71*q))<.59)
    await shot('step-'+q)
   }
  }else await tap('#stop [data-do=room-crown]')
  await wait()
  const high=await local()
  assert(high[1]>6&&high[2]>.59)
  await shot('lookout')
  if(touch)await tap('#stop [data-do=plate-camera]')
  else await touchProp('plate-camera')
  await p.waitForSelector('[data-shutter]')
  await shot('finder')
  const fov=await p.evaluate(()=>brook.world.camera.fov)
  await tap('[data-nearer]')
  await p.waitForFunction(fov=>brook.world.camera.fov<fov,fov)
  const a=await p.evaluate(()=>brook.world.camera.quaternion.toArray())
  await p.keyboard.press('ArrowLeft')
  await p.waitForFunction(a=>JSON.stringify(brook.world.camera.quaternion.toArray())!==JSON.stringify(a),a)
  await tap('[data-shutter]')
  await p.waitForFunction(()=>document.querySelector('.exposure img')?.naturalWidth>0)
  await p.waitForTimeout(410);await shot('exposed')
  const check=await p.evaluate(async()=>{
   const pic=document.querySelector('.exposure img'),c=document.createElement('canvas')
   await pic.decode()
   c.width=60;c.height=48
   const ctx=c.getContext('2d')
   ctx.drawImage(pic,0,0,c.width,c.height)
   const rgb=new Set(ctx.getImageData(0,0,60,48).data.filter((_,i)=>i%4===1))
   return {width:pic.naturalWidth,height:pic.naturalHeight,tones:rgb.size}
  })
  if(check.tones<=32)await shot('issue')
  assert(check.tones>32&&check.width>250,JSON.stringify(check))
  if(!touch){
   const pending=p.waitForEvent('download')
   await tap('.exposure a')
   const file=await pending
   assert.equal(file.suggestedFilename(),'Willow Brook.jpg')
   await file.saveAs(out+'/print.jpg')
  }
  await tap('.exposure button')
  await tap('.stand-up')
  await p.waitForFunction(()=>!brook.overlay.open)
  await p.keyboard.down('w');await p.waitForTimeout(320);await p.keyboard.up('w')
  const moved=await local()
  assert(moved[2]>high[2]+.105)
  await tap('[data-do=look-exit]');await wait();await shot('door')
  if(touch)await touchProp('room-down-crown')
  else{
   await p.keyboard.down('w')
   await p.waitForFunction(()=>brook.travel.crossing)
   await p.keyboard.up('w')
  }
  await wait()
  const home=await local()
  assert(home.every((v,i)=>Math.abs(v-start[i])<.01),'return to the keepsake')
  // Enter the bottom tread directly with keyboard walking as well.
  if(width===390){
   await p.keyboard.down('d')
   await p.waitForFunction(()=>brook.travel.upper==='crown')
   await p.keyboard.up('d')
   await tap('[data-do=exit]');await wait()
   assert.equal(await p.evaluate(()=>brook.travel.upper),undefined)
  }
  results.push({width,height,high,check})
  await p.close()
  console.log('PASS',width,'stair, working camera, free movement on the deck, return')
 }
 assert.deepEqual(errors,[])
 await writeFile(out+'/report.json',JSON.stringify(results,null,2))
}finally{await browser.close()}
