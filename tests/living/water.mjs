import {chromium,webkit} from '@playwright/test'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {join,basename,dirname} from 'node:path'
const local=join('.cache/browser-engines',basename(dirname(webkit.executablePath())),basename(webkit.executablePath()))
const url=process.env.WILLOW_URL||'http://127.0.0.1:4173'
const kit=process.env.WILLOW_BROWSER==='webkit'||process.argv.includes('--webkit')
const out='.cache/living/water'
await mkdir(out,{recursive:true})
const browser=await (kit?webkit:chromium).launch(kit?{executablePath:existsSync(local)?local:webkit.executablePath()}:{channel:'chrome',args:['--mute-audio']})
const errors=[]
try{
 for(const [width,height] of [[1440,900],[390,844],[320,568]]){
  const phone=width<600
  const p=await browser.newPage({viewport:{width,height},hasTouch:phone,isMobile:phone,reducedMotion:width===320?'reduce':'no-preference'})
  p.setDefaultTimeout(8000)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,135))})
  const tap=async selector=>phone?p.tap(selector):p.click(selector)
  const wait=()=>p.waitForFunction(()=>window.brook&&!brook.travel.motion&&!brook.travel.busy&&brook.world.structures.outside.size>=7)
  const state=()=>p.evaluate(()=>{
    const t=brook.travel,b=t.life.boats
    return {boat:t.boat||'',x:b.boat?.position.x,z:b.boat?.position.z,heading:b.heading,id:t.id,mode:t.mode,crane:t.life.has('paper-crane'),eye:t.current.eye,gl:t.world.render.getContext().getError()}
  })
  const shot=async label=>{await p.waitForTimeout(164);await p.screenshot({path:out+'/'+width+'-'+label+'.jpg',quality:92})}
  await p.addInitScript(()=>localStorage.setItem('willow.brook.easel.1',JSON.stringify({marks:[{part:'boat',colour:2}],index:1,floor:0})))
  await p.goto(url+'/?place=lake&review',{waitUntil:'domcontentloaded'})
  await wait()
  await shot('shore')
  const first=await state()
  await tap('#stop [data-do=row-boat]')
  await p.waitForFunction(()=>brook.travel.boat==='skiff')
  await shot('row')
  if(width===390){
   const m=await p.locator('#walkpad').boundingBox()
   const touch=await p.context().newCDPSession(p).catch(()=>null)
   if(touch){
    await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:m.x+m.width*.5,y:m.y+10}]})
    await p.waitForTimeout(780)
    await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
   }else await tap('#stop [data-do=paddle]')
  }else await p.keyboard.down('w')
  if(width===390)await tap('#stop [data-do=paddle]')
  await p.waitForFunction(()=>brook.travel.life.boats.boat.position.z<-12.19)
  await shot('across')
  if(width===390){await tap('#stop [data-do=paddle]');await p.waitForTimeout(730);await tap('#stop [data-do=paddle]')}
  await p.waitForFunction(()=>brook.travel.life.has('paper-crane'))
  await p.keyboard.up('w')
  await shot('crane')
  await tap('#stop [data-do=boat-turn]')
  await p.waitForTimeout(width===320?90:2710)
  await shot('back')
  const away=await state()
  assert(away.crane)
  assert(Math.abs(Math.sin(away.heading+.462))<.28,'turn did not finish')
  await tap('#travelMode [data-do=exit]')
  await wait()
  const shore=await state()
  assert.equal(shore.id,'lake');assert.deepEqual(shore.eye,first.eye);assert.equal(shore.mode,first.mode)
  await p.evaluate(()=>brook.travel.warp('bridge'))
  await wait()
  await shot('bridge')
  await tap('#stop [data-do=sail-boat]')
  await p.waitForFunction(()=>brook.world.sail.helm&&brook.travel.boat==='sail')
  await shot('sail')
  const a=await state()
  if(phone)await p.touchscreen.tap(width*.5,height*.41)
  else await p.mouse.click(width*.5,height*.41)
  await p.waitForFunction(x=>brook.world.sail.boat.position.x>x+.25,a.x)
  await p.keyboard.down('w')
  await p.waitForFunction(()=>brook.world.sail.boat.position.x>17.35,null,{timeout:11600})
  await p.keyboard.up('w')
  await shot('stones')
  const east=await state()
  assert(east.x<=17.47)
  await p.keyboard.down('d')
  await p.waitForTimeout(430)
  await p.keyboard.up('d')
  const turn=await state()
  assert(turn.heading>east.heading+.18,'D should turn right')
  await p.keyboard.press('Escape')
  await p.waitForFunction(()=>!brook.travel.boat&&!brook.world.sail.helm)
  await p.waitForTimeout(180)
  const home=await state()
  assert.equal(home.gl,0)
  assert.equal(home.id,'bridge')
  await p.reload({waitUntil:'domcontentloaded'})
  await wait()
  assert.equal((await state()).crane,true)
  console.log(kit?'WebKit':'Chrome',width,'skiff, crane, return, painted sail, banks, restore')
  await p.close()
 }
}finally{await browser.close();if(errors.length)console.log(errors.slice(0,4))}
assert.deepEqual(errors,[])
