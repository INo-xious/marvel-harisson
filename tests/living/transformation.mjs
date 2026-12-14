// Verify the actual lens used for every submitted frame. The reflection
// and the kicker are visible only during the two short transformation
// shots. An ordinary leap never switches out of the swimmer's eyes.
import assert from 'node:assert/strict'
import {tour} from './hollow-tour.mjs'

await tour('transformation',async({p,go,use,phase,reach,still,info,pause,exit})=>{
 await p.addInitScript(()=>{
  localStorage.setItem('willow.mooncap.keeper.1','4')
  localStorage.setItem('willow.motion','still')
 })
 await go()
 await reach()
 await use('cross');await phase('pool')
 await p.evaluate(still=>{
  const w=brook.world
  brook.travel.reduced=still
  const draw=w.finish.draw.bind(w.finish)
  const root=document.querySelector('.hollow-play')
  let time=performance.now()
  const frames=window.turns=[]
  w.finish.draw=(renderer,scene,cam,...rest)=>{
   const now=performance.now()
   const deep=scene.getObjectByName('Your new gills')
   const air=w.finish.foreground
   const rising=scene.getObjectByName('Reflection in the tide pool')
   frames.push({view:root.dataset.view,deep:!!deep,external:!!deep?.visible,mirror:!!rising?.visible,
    eye:cam.position.y,height:deep?.position.y,air:air?.seconds?.value,veil:air?.opacity?.value,dt:now-time})
   time=now
   draw(renderer,scene,cam,...rest)
  }
 },still)
 for(let take=0;take<(still?1:2);take++){
  await p.evaluate(()=>{window.turns.length=0})
  await use('dive')
  await phase('swim')
  await pause(343)
  if(!still){
   await p.keyboard.down('Space')
   await p.waitForSelector('.hollow-play[data-above]')
   await pause(211)
   await p.keyboard.up('Space')
   await p.waitForSelector('.hollow-play:not([data-above])')
   await p.keyboard.down('Shift');await pause(551);await p.keyboard.up('Shift')
   await pause(273)
  }
  await use('back')
  await phase('pool')
  await pause(130)
  const frames=await p.evaluate(()=>window.turns)
  const part=view=>frames.filter(s=>s.view===view)
  const swim=part('swim')
  assert(swim.length&&swim.every(s=>s.deep&&!s.external),'An outside camera appeared during the swim')
  if(still){
   assert(!frames.some(s=>s.external||s.air!==undefined),'Unexpected transformation in reduced motion')
   continue
  }
  const down=part('dive'),up=part('return')
  assert(down.some(s=>s.mirror)&&down.some(s=>s.external))
  assert(swim.some(s=>s.eye>7.4),'Did not get above the lake')
  const ascent=up.filter(s=>s.external),rise=up.filter(s=>!s.deep)
  assert(ascent.at(-1).height-ascent[0].height>2.97,'Swimmer did not rise')
  assert(rise[0].eye<.175&&rise.at(-1).eye>1.59,'Did not stand at the edge')
  const changes=[]
  for(const arc of [down,up]){
   const i=arc.findIndex((s,i)=>i>0&&arc[i-1].deep!==s.deep)
   assert(i>0)
   const a=arc[i-1],b=arc[i]
   assert(a.air!==undefined&&b.air!==undefined&&a.air<b.air)
   assert(a.veil>.93&&b.veil>.93,'The two lakes switched while the bottom was visible')
   changes.push([a.air,b.air])
  }
  const valid=frames.filter(s=>s.view!=='pool')
  const ms=valid.map(s=>s.dt).sort((a,b)=>a-b)
  const summary={frames:ms.length,changes,ascent:ascent.length,rise:rise.length,
    start:rise[0].eye,end:rise.at(-1).eye,peak:Math.max(...swim.map(s=>s.eye)),
    p95:ms[Math.floor(ms.length*.95)],slowest:ms.at(-1)}
  console.log('Camera',summary)
  ;(info.takes??=[]).push(summary)
 }
 await use('back')
 await phase('lake')
 await exit()
})
