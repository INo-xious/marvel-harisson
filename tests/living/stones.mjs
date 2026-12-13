import {chromium,webkit} from '@playwright/test'
import {strict as assert} from 'node:assert'
import {existsSync} from 'node:fs'
import {mkdir,writeFile} from 'node:fs/promises'
import {join,basename,dirname} from 'node:path'

const url=process.env.WILLOW_URL||'http://127.0.0.1:4173'
const kit=process.env.WILLOW_BROWSER==='webkit'||process.argv.includes('--webkit')
const local=join('.cache/browser-engines',basename(dirname(webkit.executablePath())),basename(webkit.executablePath()))
const out='.cache/living/stones-'+(kit?'webkit':'chrome')
await mkdir(out,{recursive:true})
const browser=await (kit?webkit:chromium).launch(kit?{executablePath:existsSync(local)?local:webkit.executablePath()}:{channel:'chrome',args:['--mute-audio']})
const errors=[],report=[]
try{
 const {createServer}=await import('vite')
 const dev=await createServer({configFile:false,cacheDir:out+'/geo',optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom',logLevel:'error'})
 const {stepping}=await dev.ssrLoadModule('/src/geo.ts')
 await dev.close()
 for(const [width,height] of [[1280,800],[390,844],[320,568]]){
  const touch=width<600,still=width===320
  const p=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:still?'reduce':'no-preference'})
  p.setDefaultTimeout(11300)
  p.on('pageerror',e=>errors.push(e.message))
  const shot=label=>p.screenshot({path:out+'/'+width+'-'+label+'.jpg',quality:90})
  const snap=()=>p.evaluate(()=>brook.travel.current.eye)
  await p.goto(url+'/?review&place=outlook&weather=clear')
  await p.waitForFunction(()=>window.brook&&!brook.travel.motion&&!brook.travel.busy)
  await p.evaluate(()=>{
   const t=brook.travel
   t.walk(false)
   const y=t.paths.surface(19,7.352)+1.64
   t.current={eye:[19,y,7.352],target:[19,.135,3.22],day:t.light,mist:0,fov:63}
   t.world.pose(t.current)
   window.foot=[]
   const frame=()=>{
    const {stride}=t
    if(stride&&window.foot.at(-1)!==stride.index)window.foot.push(stride.index)
    requestAnimationFrame(frame)
   }
   frame()
  })
  await p.waitForTimeout(240)
  await shot('bank')
  const pad=p.locator('#walkpad')
  const box=touch?await pad.boundingBox():null
  const down=()=>touch?p.mouse.move(box.x+box.width/2,box.y+9).then(()=>p.mouse.down()):p.keyboard.down('w')
  const up=()=>touch?p.mouse.up():p.keyboard.up('w')
  const until=k=>p.waitForFunction(i=>brook.travel.stride?.index===i,k)
  const land=()=>p.waitForFunction(()=>!brook.travel.stride&&!brook.travel.route.length)
  await down();await until(6);await up();await land()
  const mid=await snap()
  assert(mid.every((v,i)=>Math.abs(v-stepping[6][i]-(i===1?1.64:0))<.025),JSON.stringify(mid))
  await shot('crossing')
  await p.keyboard.down('a');await p.waitForTimeout(210);await p.keyboard.up('a')
  assert.deepEqual(await snap(),mid,'No side step into water')
  await down();await until(-1);await up();await land()
  assert((await snap())[2]<-.92)
  const chain=await p.evaluate(()=>window.foot)
  assert.deepEqual(chain,[7,6,5,4,3,2,1,0,-1])
  await p.evaluate(()=>{
   const t=brook.travel
   t.current={...t.current,target:[19,.3,2.8]}
   t.world.pose(t.current)
   window.foot=[]
  })
  await p.waitForTimeout(190)
  await shot('north')
  const at=await p.evaluate(pos=>{
   const eye=brook.world.camera,v=eye.position.clone().fromArray(pos).project(eye)
   return [(1+v.x)*innerWidth/2,(1-v.y)*innerHeight/2]
  },stepping[4])
  if(touch)await p.touchscreen.tap(...at)
  else await p.mouse.click(...at)
  await land()
  const point=await snap()
  assert(point.every((v,i)=>Math.abs(v-stepping[4][i]-(i===1?1.64:0))<.035),JSON.stringify({point,at}))
  await p.evaluate(()=>brook.travel.click(19,7.821));await land()
  const south=await snap()
  assert(Math.abs(south[2]-7.821)<.02)
  const back=await p.evaluate(()=>window.foot)
  if(!still)assert.deepEqual(back,[0,1,2,3,4,5,6,7,8])
  report.push({width,height,mid,chain,point,back,south})
  console.log('PASS',width,'both banks, landing after release, tap on a single stone')
  await p.close()
 }
 assert.deepEqual(errors,[])
 await writeFile(out+'/report.json',JSON.stringify(report,null,2))
}finally{await browser.close()}
