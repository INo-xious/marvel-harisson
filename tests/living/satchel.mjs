import {chromium,webkit} from '@playwright/test'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {join,basename,dirname} from 'node:path'
const local=join('.cache/browser-engines',basename(dirname(webkit.executablePath())),basename(webkit.executablePath()))
const url=process.env.WILLOW_URL||'http://127.0.0.1:4173'
const kit=process.env.WILLOW_BROWSER==='webkit'||process.argv.includes('--webkit')
const out='.cache/living/satchel'
await mkdir(out,{recursive:true})
const browser=await (kit?webkit:chromium).launch(kit?{executablePath:existsSync(local)?local:webkit.executablePath()}:{channel:'chrome',args:['--mute-audio']})
const errors=[]
const tokens=[
 ['paper-crane','Folded crane','Inside one wing a pencilled arrow points upstream. Look behind the falling water, past the bench on Riverside Walk.'],
 ['piano-page','The lark’s song','Play C, E, G, A, G on the attic piano. On a keyboard, use A, D, G, H, G.'],
 ['lark','Brass lark','At night, follow the lights west of the forest end of Lantern Bridge.'],
 ['brass-knight','Brass knight','From the chess column of The Brook Gazette. Your first checkmate in the daily column.'],
 ['pressed-maple','Maple key','A little wing folded in the library desk. The ladder by the books leads to the roof garden.'],
 ['blue-bell','Bluebell charm','A wind bell from the roof garden. Touch the bell above the library to hear it again.'],
 ['glider','Brass glider','A tiny mechanical glider from the workshop.'],
 ['moon-leaf','Moon glass','A little glow from beneath the willows. Fit it into the lantern to turn the light green.']
]
try{
 for(const [width,height] of [[1440,900],[390,844],[320,568],[844,390],[1140,710]]){
  const phone=width<870,s=String(width)
  const p=await browser.newPage({viewport:{width,height},hasTouch:phone,isMobile:phone,reducedMotion:width===320?'reduce':'no-preference'})
  p.setDefaultTimeout(7000)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,720))})
  const tap=async selector=>phone?p.tap(selector):p.click(selector)
  const shot=async label=>{await p.waitForTimeout(463);await p.screenshot({path:out+'/'+s+'-'+label+'.jpg',quality:92})}
  const wait=()=>p.waitForFunction(()=>window.brook&&!brook.travel.motion&&!brook.travel.busy&&brook.world.structures.outside.size>=7)
  const pack=()=>tap('#tools [data-do=satchel]')
  await p.goto(url+'/?place=bridge&review',{waitUntil:'domcontentloaded'})
  await wait()
  await p.evaluate(()=>{brook.travel.day=1;brook.world.dirty=true})
  await pack()
  await p.waitForTimeout(177)
  await shot('empty')
  await tap('[data-gear=light]')
  await shot('light')
  assert(await p.evaluate(()=>brook.travel.life.pocket.light&&brook.world.art.lamps.some(l=>l.power>0&&l.p.distanceTo(brook.world.camera.position)<1.1)))
  const swing=await p.evaluate(async()=>{
   const {travel:t,world:w}=brook,g=t.life.gear
   let peak=0,gap=0
   if(!g.handle?.visible)throw Error('Missing lamp handle')
   for(let i=0;i<9;i++){
    t.orbit(i<5?.064:-.08,0)
    await new Promise(requestAnimationFrame)
    const eye=w.camera.position.clone().set(0,.49,0)
    gap=Math.max(gap,g.hand.children[0].localToWorld(eye.clone()).distanceTo(g.handle.localToWorld(eye)))
    peak=Math.max(peak,Math.abs(g.angle))
   }
   return {peak,gap,still:t.reduced}
  })
  assert(swing.gap<.0001,JSON.stringify(swing))
  assert(swing.still?swing.peak===0:swing.peak>.002,JSON.stringify(swing))
  await p.keyboard.press('m')
  await p.waitForFunction(()=>!brook.world.finish.foreground)
  await p.keyboard.press('Escape')
  await p.waitForFunction(()=>!!brook.world.finish.foreground)
  await p.evaluate(items=>{for(const it of items)brook.travel.life.collect(...it)},tokens)
  await p.reload({waitUntil:'domcontentloaded'});await wait()
  await p.keyboard.press('i')
  await p.waitForSelector('[data-item=moon-leaf]')
  await shot('all')
  const ok=await p.evaluate(()=>{
   const area=document.querySelector('.satchel')
   const model=area.querySelector('.bag-model').getBoundingClientRect()
   const list=area.querySelector('.bag-objects').getBoundingClientRect()
   return [Math.round(model.width),Math.round(model.height),Math.round(list.height),area.scrollWidth,area.scrollHeight]
  })
  console.log(kit?'WebKit':'Chrome',s,ok.join('/'))
  assert(ok[0]>156&&ok[1]>109&&ok[2]>41&&ok[3]<=width+2)
  for(const [id] of tokens){
   await tap('[data-item='+id+']')
   await p.waitForFunction(id=>brook.travel.life.gear.selected===id,id)
   if(id==='paper-crane'||id==='brass-knight'||width===1440)await shot(id)
  }
  await tap('[data-gear=glass]')
  await tap('[data-gear=light]')
  await shot('mint')
  await p.keyboard.press('b')
  await p.waitForFunction(()=>!brook.world.finish.foreground)
  assert.equal(await p.evaluate(()=>brook.world.render.getContext().getError()),0)
  if(width===390){
   await p.reload();await wait()
   await p.keyboard.press('b')
   await p.waitForFunction(()=>brook.travel.life.pocket.mint&&brook.world.art.uniforms.moonGlass.value===1)
  }
  await p.close()
 }
}finally{await browser.close();if(errors.length)console.log(errors.slice(0,2))}
assert.deepEqual(errors,[])
