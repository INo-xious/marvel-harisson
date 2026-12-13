import {chromium,webkit} from '@playwright/test'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {join,basename,dirname} from 'node:path'
const local=join('.cache/browser-engines',basename(dirname(webkit.executablePath())),basename(webkit.executablePath()))
const url=process.env.WILLOW_URL||'http://127.0.0.1:4173'
const kit=process.env.WILLOW_BROWSER==='webkit'||process.argv.includes('--webkit')
const out='.cache/living/meadow'+(kit?'-webkit':'')
await mkdir(out,{recursive:true})
const b=await (kit?webkit:chromium).launch(kit?{executablePath:existsSync(local)?local:webkit.executablePath()}:{channel:'chrome',args:['--mute-audio']})
const errors=[]
try{
 for(const [width,height] of [[1440,900],[390,844],[320,568]]){
  const phone=width<870,s=String(width)
  const p=await b.newPage({viewport:{width,height},hasTouch:phone,isMobile:phone,reducedMotion:width===320?'reduce':'no-preference'})
  p.setDefaultTimeout(20400)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error'||m.text().includes('unavailable'))errors.push(m.text().slice(0,830))})
  const tap=async selector=>phone?p.tap(selector):p.click(selector)
  const shot=async label=>{await p.waitForTimeout(265);await p.screenshot({path:out+'/'+s+'-'+label+'.jpg',quality:92})}
  const wait=()=>p.waitForFunction(()=>window.brook&&!brook.travel.motion&&!brook.travel.busy&&!brook.travel.route.length&&brook.world.structures.outside.size>=7)
  await p.goto(url+'/?place=bridge&review',{waitUntil:'domcontentloaded'})
  await wait()
  await tap('#settings');await tap('[data-do=night]');await tap('#overlay [data-do=close]')
  // Try both the bridge view and a visitor already walking on the deck.
  if(width===390){
   await p.evaluate(()=>brook.travel.click(0,3.46))
   await wait()
  }
  const pose=()=>p.evaluate(()=>brook.travel.current)
  const before=await pose()
  const cat=await p.evaluate(()=>{
   brook.travel.life.directions.set('mill')
   return brook.world.moth.cat.position.toArray()
  })
  await tap('#stop [data-do=cat]');await tap('[data-pet]');await tap('[data-meadow]')
  await p.waitForFunction(()=>!brook.overlay.open&&brook.travel.mode==='walk'&&brook.world.moth.leading)
  await shot('bridge')
  assert.deepEqual(await pose(),before,'The cat guide changed the visitor’s view')
  assert.deepEqual(await p.evaluate(()=>[brook.travel.route.length,!!brook.travel.life.directions.target,
    !!brook.world.scene.getObjectByName('Golden willow leaves')?.visible]),[0,false,false])
  if(width!==320){
   await p.waitForFunction(()=>brook.world.scene.getObjectByName('Twenty-four pawprints')?.count>=9)
   const from=await p.evaluate(()=>Array.from(brook.world.scene.getObjectByName('Twenty-four pawprints').instanceMatrix.array.slice(12,15)))
   assert(Math.hypot(from[0]-cat[0],from[2]-cat[2])<.34,'The pawprints did not start at Moth')
   assert.deepEqual(await pose(),before,'The visitor moved without input')
   await shot('pawprints')
  }
  const points=[[-1.55,6.13],[-4.6,7.6],[-8,9.8]]
  for(const [i,point] of points.entries()){
   await p.evaluate(xz=>brook.travel.click(...xz),point)
   await wait()
   await p.waitForTimeout(width===320?90:662)
   const d=await p.evaluate(([x,z])=>{
    const {travel:t}=brook
    return Math.hypot(t.current.eye[0]-x,t.current.eye[2]-z)
   },point)
   assert(d<.38,'missed waypoint by '+d)
   await shot('arrive'+i)
  }
  await p.waitForFunction(()=>!brook.world.moth.leading)
  await p.waitForSelector('#stop [data-do=carry-light]')
  await tap('#stop [data-do=carry-light]')
  await shot('light')
  const visible=await p.locator('#pins [data-do^=meadow-]:visible').count()
  for(let i=0;i<3;i++){
   const sel='[data-do=meadow-'+i+']'
   const pin=p.locator('#pins '+sel)
   if(await pin.isVisible())await tap('#pins '+sel)
   else await tap('#stop '+sel)
   await p.waitForTimeout(300)
  }
  await p.waitForFunction(()=>brook.travel.life.has('moon-leaf')&&brook.travel.life.meadow.open.every(n=>n>.981))
  await shot('opened')
  const dark=await p.evaluate(async url=>{
   const img=new Image();img.src=url;await img.decode()
   const canvas=document.createElement('canvas')
   canvas.width=img.width;canvas.height=img.height
   const ctx=canvas.getContext('2d')
   ctx.drawImage(img,0,0)
   const pix=ctx.getImageData(0,0,img.width,img.height).data
   let longest=0
   for(let y=0;y<img.height;y++){
    let run=0
    for(let x=0;x<img.width;x++){
     const i=(y*img.width+x)*4
     run=(pix[i]+pix[i+1]+pix[i+2]===0)?run+1:0
     longest=Math.max(longest,run)
    }
   }
   return longest
  },'data:image/png;base64,'+(await p.screenshot()).toString('base64'))
  assert(dark<18,'black rectangle in the corolla glow, width '+dark)
  await tap('#stop [data-do=inspect-glass]')
  await p.waitForSelector('[data-item=moon-leaf][aria-pressed=true]')
  await shot('leaf')
  await tap('[data-gear=glass]')
  await tap('.satchel [data-do=close]')
  await shot('glow')
  const stats=await p.evaluate(()=>[brook.travel.life.pocket.mint,brook.world.art.uniforms.moonGlass.value,brook.world.render.getContext().getError()])
  assert.deepEqual(stats,[true,1,0])
  // A lake cast must leave a waiting cat in the clearing.
  const waiting=await p.evaluate(()=>{
   brook.world.moth.company(false)
   return brook.world.moth.cat.position.toArray()
  })
  await tap('#tools [data-do=map]');await tap('button[data-link=lake]')
  await p.waitForFunction(()=>!brook.overlay.open&&brook.travel.id==='lake'&&!brook.travel.motion)
  if(width===390)await tap('#stop [data-do=rest-lake]')
  await wait()
  await tap('#stop [data-do=fish]')
  await p.waitForFunction(()=>brook.travel.active==='fish')
  await shot('lake')
  assert.deepEqual(await p.evaluate(()=>brook.world.moth.cat.position.toArray()),waiting,'Lake fishing recalled Moth to the brook')
  console.log(kit?'WebKit':'Chrome',width,visible,'flower pins, new glass')
  await p.close()
 }
}finally{await b.close();if(errors.length)console.log(errors.slice(0,2))}
assert.deepEqual(errors,[])
