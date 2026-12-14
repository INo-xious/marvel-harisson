// Carry the real workshop reward back to the lake. Check both banks
// through their visible controls, including a change of input mid-bite.
import {strict as assert} from 'node:assert'
import {tour} from './hollow-tour.mjs'

await tour('angling',async({p,url,still,touch,tap,stop,use,phase,shot,go,exit,reach,wait,pause,info})=>{
 const key=k=>p.keyboard.press(k)
 const when=stage=>p.waitForSelector('.wbp-live[data-phase='+stage+']')
 const ui=()=>p.evaluate(()=>{
  const stage=document.querySelector('.wbp-live')
  const read=s=>{
   const el=stage.querySelector(s),css=getComputedStyle(el)
   const r=el.getBoundingClientRect()
   return [el.textContent.trim(),el.getAttribute('aria-label'),css.fontFamily,css.fontSize,css.fontWeight,
    css.lineHeight,...[r.x,r.y,r.width,r.height].map(Math.round)]
  }
  return ['[data-action]','[data-previous]','[data-next]','.wbp-line','[data-pool]','[data-exit]','[data-gentle]',
   '[data-pull]','[data-tension]'].map(read)
 })
 const compare=(a,b)=>{
  for(let i=0;i<a.length;i++){
   // Relative position of a tool depends on the local journal and mute keys.
   if(i===6){a[i][6]=b[i][6]}
   assert.deepEqual(a[i].slice(0,6),b[i].slice(0,6))
   for(let j=6;j<a[i].length;j++)
    assert.ok(Math.abs(a[i][j]-b[i][j])<=1,JSON.stringify({a:a[i],b:b[i]}))
  }
 }
 const stopAtFight=async(name)=>{
  if(touch){
   // A listener on the surrounding cave also receives these taps. A native
   // highlight there used to wash out the whole screen during every pull.
   const flash=await p.locator('.wbp-live .wbp-water').evaluate(el=>{
    for(let n=el;n&&!n.matches('#overlay');n=n.parentElement){
     const tint=getComputedStyle(n).webkitTapHighlightColor
     if(n.matches('.wbp-water,.wbp,.hollow-play')&&tint&&tint!=='rgba(0, 0, 0, 0)'&&tint!=='transparent')return n.className+' '+tint
    }
    return null
   })
   assert.equal(flash,null,name+' water tap highlight')
  }
  await tap('[data-next]')
  await when('idle')
  assert.equal(await p.locator('.wbp-live [data-pool]').textContent(),'Right pool')
  await tap('[data-action]');await when('bite')
  await shot(name+'-hook')
  await tap('[data-action]');await when('fight')
  await shot(name+'-reel')
  const before=await ui()
  assert.equal(before[0][0],'Reel a little')
  // Record the brief label on the page. A touch driver can finish sending
  // the tap after the first few animation frames on a busy device.
  await p.locator('.wbp-live [data-action]').evaluate(button=>{
   const log=window.rodLabels=[]
   const watch=new MutationObserver(()=>{
    const busy=button.getAttribute('aria-busy')
    log.push([busy,button.textContent])
    if(busy==='false')watch.disconnect()
   })
   watch.observe(button,{attributes:true,attributeFilter:['aria-busy']})
  })
  if(touch)await tap('[data-action]')
  else await key('Enter')
  await p.waitForFunction(()=>Number(document.querySelector('.wbp-live [data-pull]').getAttribute('aria-valuenow'))>3)
  await p.waitForFunction(()=>window.rodLabels.length>=2)
  assert.deepEqual(await p.evaluate(()=>window.rodLabels),[['true','Reeling…'],['false','Reel a little']])
  await key('Space')
  return before
 }
 // First play. The glasses must be earned at the arm, never at the lake.
 await p.goto(url+'/?review#workbench')
 await p.waitForSelector('[data-arm=hunt]')
 // Use Slow flight for a predictable catch window across frame rates.
 // The arm tests separately exercise misses and timing at full speed.
 if(!still){
  await tap('[data-slow]')
  assert.equal(await p.getAttribute('[data-slow]','aria-pressed'),'true')
 }
 for(let i=0;i<3;i++){
  await p.waitForSelector('[data-arm=hunt][data-caught="'+i+'"]')
  await pause(still?91:368)
  const box=await p.locator('[data-arm-piece]').boundingBox()
  const x=box.x+box.width*.5,y=box.y+box.height*.5
  if(touch)await p.touchscreen.tap(x,y)
  else await p.mouse.click(x,y)
  await p.waitForSelector('[data-caught="'+(i+1)+'"]')
 }
 await p.waitForSelector('[data-arm=done]')
 await shot('earned')
 await key('Space')
 await p.waitForFunction(()=>!brook.player.active&&!brook.overlay.open)
 await p.goto(url+'/?review&place=bridge')
 await wait()
 await p.evaluate(()=>document.fonts.ready)
 await tap('#tools [data-do=satchel]')
 await tap('[data-item=glassfin-goggles]')
 await pause(still?153:1437)
 await shot('satchel')
 assert.equal(await p.locator('[data-gear=goggles]').innerText(),'Take off goggles')
 await tap('[data-gear=goggles]')
 assert.equal(await p.locator('[data-gear=goggles]').innerText(),'Wear goggles')
 await key('Space')
 await p.waitForFunction(()=>!brook.overlay.open)
 await stop('fish')
 await when('idle')
 await pause(still?100:1614)
 if(await p.getAttribute('.wbp-live [data-gentle]','aria-pressed')!=='true')await tap('.wbp-live [data-gentle]')
 await tap('[data-previous]');await tap('[data-next]')
 const bridge=await ui()
 await shot('bridge')
 const fight=await stopAtFight('bridge')
 await p.waitForFunction(()=>!brook.player.active)
 await go()
 await reach()
 await use('ring');await when('idle')
 const lenses='.hollow-play [data-hollow=goggles]'
 assert.equal(await p.getAttribute(lenses,'aria-pressed'),'false')
 await pause(still?60:633);await shot('bare')
 if(touch)await use('goggles')
 else await key('g')
 assert.equal(await p.getAttribute(lenses,'aria-pressed'),'true')
 await pause(still?110:755);await shot('clear')
 await tap('[data-previous]');await tap('[data-next]')
 assert.equal(await p.getAttribute('.wbp-live [data-gentle]','aria-pressed'),'true')
 compare(bridge,await ui())
 compare(fight,await stopAtFight('cave'))
 await phase('lake')
 assert.equal(await p.evaluate(()=>document.activeElement?.dataset.hollow),'ring')
 await use('ring');await when('idle')
 assert.equal(await p.getAttribute(lenses,'aria-pressed'),'true')
 await key('Space')
 await phase('lake')
 await use('mist');await phase('spring')
 await use('sit');await phase('seated')
 await pause(still?60:2122)
 await key('Space');await phase('spring')
 await exit()
 info.goggles=true
 info.sharedRod=true
})
