import {strict as assert} from 'node:assert'
import {chromium,webkit} from '@playwright/test'
import {mkdir,writeFile} from 'node:fs/promises'
const wk=process.argv.includes('--webkit')||process.env.WILLOW_BROWSER==='webkit'
const folder='.cache/living/bells-'+(wk?'webkit':'chrome')
const base=process.env.WILLOW_URL||'http://127.0.0.1:4173'
const b=wk?await webkit.launch():await chromium.launch({channel:'chrome',args:['--mute-audio']})
await mkdir(folder,{recursive:true})
const results=[]
async function run(w,h,wet,still){
 const touch=w<930
 const p=await b.newPage({viewport:{width:w,height:h},deviceScaleFactor:1,hasTouch:touch,isMobile:touch,reducedMotion:still?'reduce':'no-preference'})
 const tap=s=>touch?p.tap(s):p.click(s)
 const wait=t=>p.waitForTimeout(t)
 const press=k=>tap('#stop [data-do='+k+']')
 const shot=name=>p.screenshot({path:folder+'/'+w+'-'+name+'.jpg',quality:92,scale:'css'})
 const ready=()=>p.waitForFunction(()=>window.brook?.world.structures.outside.size===8&&!brook.travel.busy&&!brook.travel.motion)
 const tune=()=>p.getAttribute('.wheel-song','data-tune')
 const angle=()=>p.evaluate(()=>brook.world.structures.outside.get('mill').getObjectByName('Wheel').rotation.z)
 const pose=()=>p.evaluate(()=>[brook.travel.current,brook.travel.id,brook.travel.room,brook.world.room,brook.player.state.pipes])
 const close=async()=>{await tap('[data-exit]');await p.waitForFunction(()=>!brook.player.active)}
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,213))})
 p.setDefaultTimeout(16000)
 const hits=async()=>await p.evaluate(()=>Array.from(document.querySelectorAll('.wheel-song button')).flatMap(el=>{
  const r=el.getBoundingClientRect(),h=document.elementFromPoint(r.x+r.width*.5,r.y+r.height*.5)
  return h?.closest('button')===el&&r.left>=-.1&&r.right<innerWidth+.1&&r.top>=0&&r.bottom<innerHeight+.1&&r.height>=40?[]:[el.outerHTML.slice(0,82),h?.outerHTML.slice(0,77)]
 }))
 try{
  if(wet)await p.addInitScript(()=>localStorage.setItem('willow.brook.play.2',JSON.stringify({mill:true})))
  await p.goto(base+'/?review&place=mill')
  await ready()
  const before=await pose()
  await press('wheel');await p.waitForSelector('.wheel-song')
  await wait(764)
  await shot('bells')
  // A valid projected target can still be behind a foreground tree.
  // Check the real rendered amber enamel at three of the eight sockets.
  const pixels=await p.evaluate(async()=>{
   const img=await new Promise(ok=>{brook.world.expose=c=>ok(c.toDataURL())})
   const image=new Image()
   image.src=img;await image.decode()
   const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
   canvas.width=innerWidth;canvas.height=innerHeight
   ctx.drawImage(image,0,0,innerWidth,innerHeight)
   return Array.from(document.querySelectorAll('[data-bell]')).map(el=>{
    const q=el.getBoundingClientRect()
    const d=ctx.getImageData(q.left,q.top,q.width,q.height).data
    let lit=0
    for(let i=0;i<d.length;i+=4)if(d[i]>157&&d[i+1]>91&&d[i+2]<d[i]*.93)lit++
    return +(lit*4/d.length).toFixed(3)
   })
  })
  console.log(w,'lit',...pixels)
  assert.ok(pixels.filter(k=>k>.014).length>=5)
  assert.deepEqual(await hits(),[])
  assert.equal(await p.locator('[data-tile]').count(),0)
  const notes=await tune()
  await tap('[data-hear]')
  await tap('[data-bell="0"]')
  assert.notEqual(await tune(),notes)
  await tap('[data-undo-song]')
  assert.equal(await tune(),notes)
  await p.keyboard.press('4')
  await tap('[data-bell="6"]')
  await tap('[data-bell="7"]')
  const song=await tune()
  const a=await angle()
  await p.keyboard.press('ArrowLeft')
  await wait(134);assert.notEqual(await angle(),a)
  const first=await p.locator('[data-bell="1"]').boundingBox()
  const second=await p.locator('[data-bell="4"]').boundingBox()
  const at=await angle()
  await p.mouse.move(first.x+first.width/2,first.y+first.height/2)
  await p.mouse.down()
  await p.mouse.move(second.x+second.width/2,second.y+second.height/2,{steps:12})
  await p.mouse.up()
  await wait(179);assert.ok(Math.abs(await angle()-at)>1.4)
  assert.equal(await tune(),song)
  await shot('crank')
  await tap('[data-spin]')
  await wait(991)
  await shot('play')
  await tap('[data-journal]')
  await p.waitForFunction(()=>brook.player.suspended)
  const hold=await angle()
  await wait(489)
  assert.equal(await angle(),hold)
  await p.keyboard.press('Escape')
  await p.waitForFunction(()=>!brook.player.suspended)
  await wait(5333)
  if(wet){
   assert.equal(await p.getAttribute('[data-spin]','aria-pressed'),'true')
   await tap('[data-crank]')
  }
  await p.waitForSelector('.wheel-song[data-spinning=false]')
  await tap('[data-save-song]')
  assert.equal(await p.evaluate(()=>localStorage.getItem('willow.mill.bells.1')),song)
  await close()
  assert.deepEqual(await pose(),before)
  await tap('#tools [data-do=satchel]')
  await tap('[data-item=mill-song]')
  await tap('[data-gear=melody]')
  await wait(779);await shot('box')
  await p.keyboard.press('Escape')
  await p.reload()
  await ready()
  await press('wheel');await p.waitForSelector('.wheel-song')
  assert.equal(await tune(),song)
  await close()
  await press('enter');await p.waitForFunction(()=>brook.travel.room==='mill'&&!brook.travel.motion)
  await press('mill');await p.waitForSelector('[data-tile]')
  assert.equal(await p.locator('.wheel-song').count(),0)
  assert.equal(await p.evaluate(()=>brook.player.state.mill),wet)
  assert.deepEqual(errors,[])
  console.log('PASS',w,wet,still,song)
  results.push({w,h,wet,still,song})
 }catch(e){console.log(w,errors,await p.evaluate(()=>document.querySelector('.wbp')?.innerText?.slice(0,176)));await shot('error');throw e}
 finally{await p.close()}
}
try{
 for(const r of [[1440,900,false,false],[390,844,true,false],[844,390,false,false],[320,568,true,true],[568,320,false,true]])
  if(!process.argv.some(a=>/^\d+$/.test(a))||process.argv.includes(String(r[0])))await run(...r)
 await writeFile(folder+'/visits.json',JSON.stringify(results,null,2)+'\n')
}finally{await b.close()}
