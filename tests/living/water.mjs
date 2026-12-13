import {chromium,webkit} from '@playwright/test'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {join,basename,dirname} from 'node:path'
const local=join('.cache/browser-engines',basename(dirname(webkit.executablePath())),basename(webkit.executablePath()))
const url=process.env.WILLOW_URL||'http://127.0.0.1:4173'
const kit=process.env.WILLOW_BROWSER==='webkit'||process.argv.includes('--webkit')
const out='.cache/living/water-'+(kit?'webkit':'chrome')
await mkdir(out,{recursive:true})
const browser=await (kit?webkit:chromium).launch(kit?{executablePath:existsSync(local)?local:webkit.executablePath()}:{channel:'chrome',args:['--mute-audio']})
const errors=[],trips=[]
const rates=[15,30,60]
const samples=128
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
  const route=()=>tap('#stop [data-do=sail-route]')
  const reached=stage=>p.waitForFunction(s=>brook.travel.life.boats.post.stage===s,stage,{timeout:23900})
  const art=()=>p.evaluate(()=>localStorage.getItem('willow.brook.easel.1'))
  const painted=await art()
  const aboard=await state()
  assert.equal(aboard.boat,'sail')
  await route();await reached('arch')
  await p.waitForTimeout(925)
  await shot('letter')
  // The pilot may be interrupted at any moment.
  await route()
  await p.keyboard.down('d');await p.waitForTimeout(139);await p.keyboard.up('d')
  assert.equal(await p.evaluate(()=>!!brook.travel.life.boats.pilot),false)
  await route()
  await p.waitForFunction(()=>brook.world.sail.boat.position.x<5.86,null,{timeout:11700})
  await shot('approach')
  await p.waitForFunction(()=>Math.abs(brook.world.sail.boat.position.x)<.91)
  const under=await p.evaluate(()=>{
   const w=brook.world,s=w.sail
   return {mast:s.ship.hinge.rotation.z,eye:w.camera.position.y,z:s.boat.position.z}
  })
  assert(under.mast>.4&&under.eye<.836&&Math.abs(under.z)<.625,JSON.stringify(under))
  await shot('under')
  await reached('deliver')
  await reached('delivered')
  await p.waitForTimeout(1030)
  await shot('delivered')
  assert(await p.evaluate(()=>brook.travel.life.has('river-post')))
  await route()
  await p.waitForFunction(()=>brook.world.sail.boat.position.x>-.86,null,{timeout:17100})
  await shot('upstream')
  await p.waitForFunction(()=>!brook.travel.life.boats.pilot)
  const homeX=(await state()).x
  assert(homeX>5&&homeX<6.33)
  // Use the real controls to steer across the current into the bank.
  await p.keyboard.down('d')
  await p.waitForFunction(()=>{const b=brook.travel.life.boats;return -Math.cos(b.heading)>.96})
  await p.keyboard.up('d')
  await p.keyboard.down('w')
  if(width!==320){
   await p.waitForFunction(()=>brook.travel.life.boats.wreck>.249)
   await p.keyboard.up('w')
   await shot('wreck')
   const splits=await p.evaluate(()=>{
    const b=brook.world.sail.boat
    return ['Stern boards','Keel','Bow'].map(name=>b.getObjectByName(name)?.position.toArray())
   })
   assert(splits.every(Boolean)&&Math.abs(splits[0][0]-splits[2][0])>.022)
   await p.waitForFunction(()=>brook.travel.life.boats.wreck>.819)
   await shot('sinking')
  }
  await p.waitForFunction(()=>!brook.travel.boat)
  await p.keyboard.up('w')
  await p.waitForTimeout(540);await shot('sunk')
  assert(await p.evaluate(()=>{const s=brook.world.sail;return !s.helm&&s.sunk&&s.painted&&!s.active}))
  assert.equal(await art(),painted)
  assert.match(await p.locator('#stop [data-do=sail-boat]').innerText(),/Relaunch/i)
  await tap('#stop [data-do=sail-boat]')
  await p.waitForFunction(()=>brook.world.sail.active&&!brook.world.sail.sunk&&brook.world.sail.helm)
  await shot('again')
  assert(await p.evaluate(()=>brook.world.sail.ship.hull.visible))
  assert.equal(await art(),painted)
  const beforeTap=await state()
  if(phone)await p.touchscreen.tap(width*.5,height*.422)
  else await p.mouse.click(width*.5,height*.422)
  await p.waitForFunction(x=>brook.world.sail.boat.position.x>x+.23,beforeTap.x)
  await p.keyboard.press('Escape')
  await p.waitForFunction(()=>!brook.travel.boat&&!brook.world.sail.helm)
  await p.waitForTimeout(180)
  const home=await state()
  assert.equal(home.gl,0)
  assert.equal(home.id,'bridge')
  await p.reload({waitUntil:'domcontentloaded'})
  await wait()
  assert.equal((await state()).crane,true)
  assert(await p.evaluate(()=>brook.travel.life.has('river-post')))
  console.log(kit?'WebKit':'Chrome',width,'skiff, crane, return, river post, bridge both ways, break-up, sinking, painted relaunch')
  trips.push({width,height,under,homeX,restored:home.id,crane:true,postmark:true,paintPreserved:true})
  if(width===1440){
   // A visitor can take the helm at any point on the idle loop. Sample
   // both banks and both sides of the posts, including slow devices.
   await p.evaluate(()=>brook.travel.warp('bridge'))
   await wait()
   await tap('#stop [data-do=sail-boat]')
   await p.waitForFunction(()=>brook.world.sail.helm)
   const failures=await p.evaluate(({rates,samples})=>{
    const s=brook.world.sail,b=brook.travel.life.boats,pos=s.boat.position
    const failures=[]
    for(const fps of rates){
     for(let i=0;i<samples;i++){
      s.path(Math.PI*2*i/samples,pos)
      b.course=b.steering=b.pilot=undefined
      b.post.begin()
      const next=b.post.route(pos.x,pos.z)[0]
      b.heading=b.sight=Math.atan2(next[0]-pos.x,pos.z-next[1])
      b.spin=b.wreck=b.boost=b.speed=0
      for(const [leg,stage] of ['arch','delivered','delivered'].entries()){
       b.sailRoute()
       let frames=0
       while(b.pilot&&!b.wreck&&frames++<fps*30)b.steer(1/fps)
       if(b.wreck||frames>=fps*30||b.post.stage!==stage||
          (leg===2&&Math.hypot(pos.x-5.974,pos.z-.078)>.55)){
        failures.push({fps,i,stage,x:pos.x,z:pos.z})
        break
       }
      }
     }
    }
    return failures
   },{rates,samples})
   assert.deepEqual(failures,[],'Repeat voyages failed at '+JSON.stringify(failures.slice(0,3)))
   console.log('PASS full mail route at 128 embarkation points for 15, 30 and 60 Hz')
  }
  await p.close()
 }
}finally{await browser.close();if(errors.length)console.log(errors.slice(0,4))}
assert.deepEqual(errors,[])
await writeFile(out+'/voyages.json',JSON.stringify({trips,rates,samples,errors},null,2)+'\n')
