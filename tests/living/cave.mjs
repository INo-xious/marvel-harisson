import {chromium,webkit} from '@playwright/test'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {join,basename,dirname} from 'node:path'
const local=join('.cache/browser-engines',basename(dirname(webkit.executablePath())),basename(webkit.executablePath()))
const url=process.env.WILLOW_URL||'http://127.0.0.1:4173'
const kit=process.env.WILLOW_BROWSER==='webkit'||process.argv.includes('--webkit')
const out='.cache/living/cave'
await mkdir(out,{recursive:true})
const b=await (kit?webkit:chromium).launch(kit?{executablePath:existsSync(local)?local:webkit.executablePath()}:{channel:'chrome',args:['--mute-audio']})
const errors=[]
try{
 for(const [width,height] of [[1440,900],[390,844],[320,568],[844,390]]){
  const phone=width<870,s=String(width)
  const p=await b.newPage({viewport:{width,height},hasTouch:phone,isMobile:phone,reducedMotion:width===320?'reduce':'no-preference'})
  p.setDefaultTimeout(11400)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error'||m.text().includes('unavailable'))errors.push(m.text().slice(0,840))})
  const tap=async selector=>phone?p.tap(selector):p.click(selector)
  const shot=async label=>{await p.waitForTimeout(213);await p.screenshot({path:out+'/'+s+'-'+label+'.jpg',quality:92})}
  const wait=()=>p.waitForFunction(()=>window.brook&&!brook.travel.motion&&!brook.travel.busy&&!brook.travel.route.length&&brook.world.structures.outside.size>=7)
  const stop=async key=>tap('#stop [data-do='+key+']')
  const prop=async key=>{
   const pin='#pins [data-do='+key+']'
   if(await p.locator(pin).isVisible())await tap(pin)
   else{await tap('[data-do=nearby]');await tap('[data-near='+key+']')}
  }
  const view=()=>p.evaluate(()=>[brook.travel.current.eye,brook.travel.current.target])
  try{
   await p.goto(url+'/?place=river&review',{waitUntil:'domcontentloaded'})
   await wait()
   await shot('river')
   const pin='#pins [data-do=behind-falls]'
   if(!await p.locator(pin).isVisible()){
    await p.evaluate(()=>{const t=brook.travel; t.orbit(.398,.17)})
    await shot('approach')
   }
   if(!await p.locator(pin).isVisible()){
    await p.evaluate(()=>brook.travel.click(-23.8,-5.01));await wait()
    await shot('edge')
    await stop('behind-falls')
   }else await tap(pin)
   await p.waitForFunction(()=>brook.travel.upper==='cellar')
   await wait()
   await shot('cave')
   const initial=await view()
   await p.keyboard.down('w')
   await p.waitForTimeout(338)
   await p.keyboard.up('w')
   const next=await view()
   assert(Math.abs(next[0][2]-initial[0][2])>.21,'did not walk inside cavern')
   await stop('walk-in')
   await wait()
   await shot('workshop')
   assert.equal(await p.evaluate(()=>brook.travel.life.underground.cave),false)
   await stop('flying-machine')
   await shot('aircraft')
   await tap('[data-machine=wings]');await tap('[data-machine=wind]')
   await p.waitForTimeout(476);await shot('unfolded')
   await tap('[data-machine=release]')
   if(width!==320){await p.waitForTimeout(1952);await shot('flight')}
   await p.waitForFunction(()=>brook.travel.life.has('glider'))
   await tap('.basement [data-do=close]')
   await stop('clockwork')
   await tap('[data-machine=orbit]')
   await shot('planets')
   await tap('.basement [data-do=close]')
   await prop('up-mill')
   await p.waitForFunction(()=>!brook.travel.upper&&brook.travel.room==='mill')
   await wait()
   await shot('mill')
   const start=await view()
   await prop('mill-hatch')
   await p.waitForFunction(()=>brook.travel.upper==='cellar')
   await wait()
   await shot('hatch')
   await tap('#travelMode [data-do=exit]');await wait()
   assert.deepEqual(await view(),start)
   await prop('mill-hatch')
   await p.waitForFunction(()=>brook.travel.upper==='cellar')
   await wait()
   await stop('walk-out');await wait()
   await shot('curtain')
   if(width===1440){
    await p.keyboard.down('w')
    await p.waitForFunction(()=>!brook.travel.room)
    await p.keyboard.up('w')
   }else await stop('out-falls')
   await wait()
   await shot('outside')
   const bank=await view()
   assert.equal(await p.evaluate(()=>brook.travel.id),'river')
   await stop('behind-falls');await wait()
   await p.waitForFunction(()=>brook.travel.upper==='cellar')
   await tap('#travelMode [data-do=exit]')
   await wait()
   assert.deepEqual((await view())[0],bank[0])
   const gl=await p.evaluate(()=>brook.world.render.getContext().getError())
   assert.equal(gl,0)
   console.log(kit?'WebKit':'Chrome',s,'cave, two directions, crank, flight, hatch and return')
  }catch(e){
   await shot('failed')
   console.log(width,await p.evaluate(()=>[document.querySelector('#stop')?.innerText,window.brook?.travel.current,document.querySelector('#overlay')?.innerText?.slice(0,250)]))
   throw e
  }finally{await p.close()}
 }
}finally{await b.close();if(errors.length)console.log(errors.slice(0,2))}
assert.deepEqual(errors,[])
