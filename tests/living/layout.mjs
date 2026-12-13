// Validate the real touch zones and text bounds after turning the screen.
import {chromium,webkit} from '@playwright/test'
import {strict as assert} from 'node:assert'
import {mkdir} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {join,basename,dirname} from 'node:path'

const url=process.env.WILLOW_URL||'http://127.0.0.1:4173'
const kit=process.env.WILLOW_BROWSER==='webkit'||process.argv.includes('--webkit')
const local=join('.cache/browser-engines',basename(dirname(webkit.executablePath())),basename(webkit.executablePath()))
const folder='.cache/living/layout-'+(kit?'webkit':'chrome')
await mkdir(folder,{recursive:true})
const browser=await (kit?webkit:chromium).launch(kit?{executablePath:existsSync(local)?local:webkit.executablePath()}:{channel:'chrome',args:['--mute-audio']})
const errors=[],issues=new Set()
const rooms=['library','mill','post','cottage','observatory','tree']
const places=['forest','bridge','signpost',...rooms,'tea','lake','river','shrine','outlook']
async function test(touch){
 const p=await browser.newPage({viewport:{width:1024,height:740},hasTouch:touch,isMobile:touch,reducedMotion:'reduce'})
 p.setDefaultTimeout(16000)
 p.on('pageerror',e=>errors.push(e.message))
 await p.addInitScript(()=>localStorage.setItem('willow.brook.play.2',JSON.stringify({flowers:2,mill:true,shrine:true})))
 await p.goto(url+'/?review&place=signpost')
 await p.waitForFunction(()=>window.brook?.world.structures.outside.size===8&&!brook.travel.motion)
 await p.evaluate(()=>document.fonts.ready)
 const sizes=touch?[[390,844],[844,390],[320,568],[568,320],[375,667],[667,375],[412,915],[768,1024],[1024,768],[1194,834]]:[[1280,800],[1121,710],[1024,720],[900,600],[768,548],[737,488],[640,410],[390,844]]
 for(const [width,height] of sizes){
  const title=(touch?'touch-':'mouse-')+width
  await p.setViewportSize({width,height})
  await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))))
  const rows=await p.evaluate(async({places,rooms,touch})=>{
   const {travel:t,hud}=brook
   const problems=[],xs=new Set(),ys=new Set()
   let n=0
   function check(label){
    hud.update();t.aimUpdate?.()
    const pad=document.getElementById('walkpad').getBoundingClientRect()
    if(touch){
     xs.add(pad.x);ys.add(pad.y)
     if(pad.width<78||pad.x<8||pad.right>innerWidth*.42||pad.bottom>innerHeight-48)problems.push(label+' thumb pad '+Math.round(pad.x)+' / '+Math.round(pad.y))
    }else if(pad.width)problems.push('desktop has thumb pad')
    const shown=[]
    const nodes=document.querySelectorAll('#walkpad,#travelMode button,#tools button,#lookLock,#stop h1,#stop :is(button,a),.mast a')
    for(const node of nodes){
     const b=node.getBoundingClientRect()
     if(!b.width||!b.height||getComputedStyle(node).visibility!=='visible')continue
     const id=node.dataset.do||node.id||node.innerText.trim().slice(0,23)
     if(b.left<-.51||b.top<-.51||b.right>innerWidth+.51||b.bottom>innerHeight+.51)problems.push(label+' overflow '+id)
     if(node.tagName!=='H1'){
      const hit=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)
      if(!node.contains(hit))problems.push(label+' hidden '+id+' by '+(hit?.id||hit?.dataset?.do||hit?.tagName))
     }
     for(const [other,r] of shown){
      const w=Math.min(b.right,r.right)-Math.max(b.left,r.left)
      const h=Math.min(b.bottom,r.bottom)-Math.max(b.top,r.top)
      if(w>.75&&h>.75)problems.push(label+' '+id+' overlaps '+other+' by '+Math.round(w)+'x'+Math.round(h))
     }
     shown.push([id,b]);n++
    }
   }
   for(const id of places){
    t.warp(id)
    check(id)
    if(rooms.includes(id)){
     if(!await t.enter(id))throw Error('Could not enter '+id)
     check(id+'-room')
     t.lookAt('exit');check(id+'-door')
     t.leave()
    }
    if(id==='lake'){
     t.life.act('row-boat')
     check('skiff');t.life.disembark()
    }
   }
   if(xs.size>1||ys.size>1)problems.push('Stick moved between views')
   return {n,problems}
  },{places,rooms,touch})
  console.log(title,rows.n,'targets',rows.problems.length,'issues',rows.problems.slice(0,4))
  for(const r of rows.problems)issues.add(title+' '+r)
  if([320,390,568,844,1280,737].includes(width)){
   for(const [id,inside] of [['signpost',false],['cottage',true],['lake',false]]){
    await p.evaluate(async({id,inside})=>{
     const t=brook.travel;t.warp(id)
     if(inside)await t.enter(id)
     brook.hud.update()
    },{id,inside})
    await p.waitForTimeout(95)
    await p.screenshot({path:folder+'/'+title+'-'+id+'.jpg',quality:88})
   }
  }
 }
 await p.close()
}
try{
 await test(true)
 await test(false)
 console.log('Issues',issues.size,errors)
 assert.deepEqual([...issues].slice(0,20),[])
 assert.deepEqual(errors,[])
}finally{await browser.close()}
