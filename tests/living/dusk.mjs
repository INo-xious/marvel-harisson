import {chromium,webkit} from '@playwright/test'
import {strict as assert} from 'node:assert'
import {mkdir,writeFile} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {join,basename,dirname} from 'node:path'

const url=process.env.WILLOW_URL||'http://127.0.0.1:4173'
const kit=process.env.WILLOW_BROWSER==='webkit'||process.argv.includes('--webkit')
const local=join('.cache/browser-engines',basename(dirname(webkit.executablePath())),basename(webkit.executablePath()))
const folder='.cache/living/dusk-'+(kit?'webkit':'chrome')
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

const notes=[]
async function telescope(width,height,light,label,reduced=false,early=false){
 const {p,enter,shot,tap}=await visit(width,height,'observatory',reduced)
 try{
  if(light!==null)await p.evaluate(n=>{brook.travel.day=n},light)
  await enter()
  const floor=await p.evaluate(()=>brook.travel.light)
  await tap('#stop [data-do=sky]')
  await p.waitForSelector('[data-scope]')
  await p.waitForTimeout(reduced?100:510)
  await shot(label+'-before')
  const initial=await p.evaluate(()=>{
   const {travel:t,world:w}=brook,scope=w.structures.inside.get('observatory').getObjectByName('Telescope')
   const root=document.querySelector('[data-sky]')
   const sample=()=>[t.light,w.art.uniforms.dusk.value,w.art.uniforms.night.value,w.views.skyTilt,scope.rotation.z,performance.now()]
   window.framesAtNight=[]
   document.querySelector('[data-scope]').addEventListener('click',()=>{
    const each=()=>{
     window.framesAtNight.push(sample())
     if(root.isConnected&&root.dataset.sky==='opening')requestAnimationFrame(each)
    }
    each()
   },{once:true})
   return sample()
  })
  assert(Math.abs(initial[0]-floor)<1e-4,'The sky changed before touching the glass')
  await tap('[data-scope]')
  if(early){
   await p.waitForFunction(()=>brook.travel.light>.14)
   await p.keyboard.press('Escape')
   await p.waitForFunction(()=>!brook.overlay.open)
   const at=await p.evaluate(()=>brook.travel.light)
   assert(at>.14&&at<.9,'Closing the telescope should not reset or finish the fade immediately')
   await p.waitForFunction(()=>brook.travel.light===1)
   assert.equal(await p.evaluate(()=>brook.travel.room),'observatory')
   console.log('PASS closing the eyepiece early keeps fading from',at.toFixed(3))
   return
  }
  if(!reduced&&floor<.3){
   await p.waitForFunction(()=>brook.travel.light>.416)
   await shot(label+'-amber')
  }
  if(!reduced&&floor<.72){
   await p.waitForFunction(()=>brook.travel.light>.782)
   await shot(label+'-blue')
  }
  await p.waitForSelector('[data-sky=aim],[data-sky=trace]')
  await shot(label+'-stars')
  const frames=await p.evaluate(()=>window.framesAtNight)
  const end=frames.at(-1)
  const span=(end[5]-initial[5])/1000
  assert.equal(end[0],1)
  assert.equal(end[3],1)
  if(reduced){
   assert(frames.length<=4,'Still mode must not force a wait')
  }else{
   if(floor<.995){
    assert(Math.abs(frames[0][0]-initial[0])<.0001,'The first animation frame jumped')
    const step=frames.slice(1).map((r,i)=>r[0]-frames[i][0])
    assert(Math.min(...step)>-1e-6&&Math.max(...step)<.043,'A jump at dusk: '+Math.max(...step))
    assert(frames.filter(r=>r[0]>floor+.015&&r[0]<.98&&r[3]===0).length>=10)
    assert(frames.some(r=>r[2]>.6&&r[2]<.999))
    if(floor<.38)assert(frames.some(r=>r[1]>.96),'The sky never reached sunset')
    assert(frames.find(r=>r[3]>.05)[0]>.929,'The camera left before the sky grew dark')
   }else assert(frames.every(r=>r[0]===1),'Already night should never brighten')
   assert(Math.abs(end[4]-initial[4])>.11,'Telescope did not lift')
   assert(span>=1.52)
  }
  notes.push({label,initial:floor,steps:frames.length,seconds:+span.toFixed(2),maxStep:Math.max(0,...frames.slice(1).map((r,i)=>r[0]-frames[i][0]))})
  await p.keyboard.press('Escape')
  await p.waitForFunction(()=>!brook.overlay.open)
  assert.deepEqual(await p.evaluate(()=>[brook.travel.room,brook.world.room,brook.travel.light,brook.travel.life.directions.target||null]),['observatory','observatory',1,null])
  console.log('PASS',label,notes.at(-1))
 }catch(e){await shot(label+'-failed');throw e}finally{await p.close()}
}
try{
 await telescope(1280,800,0,'morning')
 await telescope(390,844,null,'valley')
 await telescope(844,390,.5,'sunset')
 await telescope(1280,800,1,'night')
 await telescope(390,844,0,'still',true)
 await telescope(1280,800,0,'early',false,true)
 assert.deepEqual(errors,[])
 await writeFile(folder+'/light.json',JSON.stringify(notes,null,2)+'\n')
}finally{await browser.close()}
