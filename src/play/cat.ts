import {find,type PlayContext,type Session} from './context'
import {hands} from './hud'

export function cat(ctx:PlayContext):Session{
 const {stage,records}=ctx
 const sleeping=ctx.place()==='cottage',moth=ctx.moth?.()
 const {line,actions}=hands(ctx,sleeping?'Moth by the fire':'Moth on the jetty')
 const view=ctx.views?.()?.open(ctx)
 const same=!sleeping&&ctx.switchActivity
 actions.innerHTML=`<button data-pet>${sleeping?'Pet gently':'Pet the cat'}</button>
  <button data-bridge>${same?'Go fishing':'To the bridge'}</button>`
 const target=document.createElement('button')
 target.className='wbp-stroke'
 target.tabIndex=-1
 target.style.touchAction='none'
 target.title='Stroke Moth'
 target.setAttribute('aria-label',target.title)
 stage.append(target)
 if(view&&moth){
  view.contact(target,p=>p.set(0,sleeping?.239:.548,.077).applyMatrix4((sleeping?moth.sleep:moth.cat).matrixWorld),sleeping?.402:.376)
 }
 const stroke=find(actions,'[data-pet]')
 find(actions,'[data-bridge]').onclick=()=>same?ctx.switchActivity!('fish'):ctx.go('bridge')
 const known=records.state.fed>0
 const hello=sleeping?'Moth is asleep by the fire.':known?'Moth recognizes you.':records.state.trust?'Moth leans closer.':'Moth is watching the fish.'
 line.textContent=hello
 let lock=0,taps=0,dragId:number|undefined
 const captions=sleeping?['A little purr.','One ear twitches.','Still fast asleep.']:known?
 ['Moth gives you a slow blink.','A white petal is caught in the collar.','The little brass bell rings.']:
 ['Moth likes copper dace and trout.','Try the pool beside the bridge.','Moth settles in for a long wait.']
 const pet=()=>{
  if(ctx.paused()||lock)return
  records.record({type:'pet'})
  if(!ctx.reduced())moth?.pet()
  ctx.sound('purr')
  line.textContent=captions[taps++%captions.length]
  lock=window.setTimeout(()=>lock=0,950)
 }
 target.onpointerdown=e=>{
  if(dragId!==undefined||e.button!==0)return
  dragId=e.pointerId;target.setPointerCapture(dragId)
  pet()
 }
 target.onpointermove=e=>{
  if(dragId!==e.pointerId||ctx.paused()||ctx.reduced())return
  const rect=target.getBoundingClientRect()
  moth?.stroke((e.clientX-rect.x)/rect.width-.5,(e.clientY-rect.y)/rect.height-.5)
 }
 const end=()=>{dragId=undefined;moth?.stroke(0,0)}
 target.onlostpointercapture=end;target.onpointercancel=end
 target.onclick=e=>{if(!e.detail)pet()}
 stroke.onclick=pet
 ctx.signal.addEventListener('abort',()=>{clearTimeout(lock);end()},{once:true})
 return {pause:on=>{if(on)end()}}
}
