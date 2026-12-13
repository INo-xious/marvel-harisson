import {chromium,webkit} from '@playwright/test'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {join,basename,dirname} from 'node:path'
const local=join('.cache/browser-engines',basename(dirname(webkit.executablePath())),basename(webkit.executablePath()))
const url=process.env.WILLOW_URL||'http://127.0.0.1:4173'
const kit=process.env.WILLOW_BROWSER==='webkit'||process.argv.includes('--webkit')
const out='.cache/living/cave-'+(kit?'webkit':'chrome')
await mkdir(out,{recursive:true})
const b=await (kit?webkit:chromium).launch(kit?{executablePath:existsSync(local)?local:webkit.executablePath()}:{channel:'chrome',args:['--mute-audio']})
const errors=[],records=[]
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
   assert.equal(await p.locator('[data-do=behind-falls],[data-do=enter-grotto]').count(),0)
   await p.evaluate(()=>brook.travel.click(-23.79,-4.871))
   await wait()
   await shot('closed')
   const info=()=>p.evaluate(()=>{
    const t=brook.travel,s=t.life.sluice,m=s.model
    return {path:t.paths.fallsOpen,opening:s.opening,vault:m.vault.chimes[0].g.parent.visible,
     split:m.split.value,angle:m.handle.rotation.z,room:t.room||null,area:t.id,eyes:t.current.eye,
     blocked:!t.paths.open(-28.3,-1.78),exposed:m.group.getObjectByName('Rising footway').visible}
   })
   const shut=await info()
   assert.ok(!shut.path&&shut.blocked&&!shut.vault&&!shut.exposed&&shut.split===0,JSON.stringify(shut))
   assert.equal(await p.locator('#pins [data-do=sluice]').count(),0)
   const touchObject=async name=>{
    const pt=await p.evaluate(id=>{
     const t=brook.travel,w=t.world
     const o=t.life.props.get(id),v=w.camera.position.clone().fromArray(o.p.center).project(w.camera)
     return [(1+v.x)*innerWidth*.5,(1-v.y)*innerHeight*.5]
    },name)
    if(phone)await p.touchscreen.tap(...pt)
    else await p.mouse.click(...pt)
   }
   if(width===1440)await touchObject('sluice')
   else await stop('sluice')
   if(width!==320){
    await p.waitForFunction(()=>brook.travel.life.sluice.fraction>.35)
    const partial=await info()
    assert.ok(!partial.path&&partial.split>0&&partial.split<1)
    await shot('opening')
   }
   await p.waitForFunction(()=>brook.travel.paths.fallsOpen)
   const open=await info()
   assert.ok(open.vault&&open.exposed&&!open.blocked&&open.angle< -6)
   assert.deepEqual(open.eyes,shut.eyes)
   await shot('open')
   await stop('enter-grotto')
   if(width!==320){
    await p.waitForFunction(()=>brook.travel.life.sluice.crossing)
    await shot('inside')
   }
   await wait()
   await p.waitForFunction(()=>brook.travel.life.sluice.listening)
   await shot('cave')
   const reached=await info()
   assert(!reached.room&&reached.area==='river'&&reached.eyes[0]< -27)
   await p.waitForFunction(()=>brook.travel.life.sluice.calling===-1)
   await stop('echo-2')
   assert(!await p.evaluate(()=>brook.travel.life.has('rain-chime')))
   await stop('echo-call')
   await p.waitForFunction(()=>brook.travel.life.sluice.calling===-1)
   for(const i of [1,2,0]){
    if(width===1440)await touchObject('echo-'+i)
    else await stop('echo-'+i)
   }
   await p.waitForFunction(()=>brook.travel.life.has('rain-chime'))
   await shot('ringing')
   await tap('#tools [data-do=satchel]')
   await tap('[data-item=rain-chime]')
   await shot('drop')
   await tap('[data-gear=ring]')
   await p.waitForFunction(()=>!brook.overlay.open&&brook.world.weather.mode==='rain')
   await stop('out-grotto')
   await wait()
   await stop('sluice')
   await p.waitForFunction(()=>!brook.travel.life.sluice.busy)
   const back=await info()
   assert(!back.room&&back.blocked&&!back.exposed&&!back.vault&&back.area==='river')
   records.push({width,shut,open,reached,back})
   await p.goto(url+'/?place=mill&review')
   await wait()
   await stop('enter');await wait()
   const start=await view()
   await prop('mill-hatch')
   await p.waitForFunction(()=>brook.travel.upper==='cellar')
   await wait()
   assert.equal(await p.locator('#stop [data-do=walk-out],#pins [data-do=out-falls]').count(),0)
   await shot('workshop')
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
   assert.deepEqual(await view(),start)
   await prop('mill-hatch')
   await p.waitForFunction(()=>brook.travel.upper==='cellar')
   await wait()
   await tap('#travelMode [data-do=exit]');await wait()
   assert.deepEqual(await view(),start)
   const gl=await p.evaluate(()=>brook.world.render.getContext().getError())
   assert.equal(gl,0)
   console.log(kit?'WebKit':'Chrome',s,'sluice, footway, crystal song and return, mill workshop and ladder')
  }catch(e){
   await shot('failed')
   console.log(width,await p.evaluate(()=>[document.querySelector('#stop')?.innerText,window.brook?.travel.current,document.querySelector('#overlay')?.innerText?.slice(0,250)]))
   throw e
  }finally{await p.close()}
 }
}finally{await b.close();if(errors.length)console.log(errors.slice(0,2))}
assert.deepEqual(errors,[])
await writeFile(out+'/journeys.json',JSON.stringify(records,null,2)+'\n')
