// Eight sockets on the rim. A felt stop is a beat of silence.
export const pitches=[0,523.251,587.33,659.255,783.991,880,1046.502]
export const names=['Rest','C','D','E','G','A','High C']
export const songKey='willow.mill.bells.1'
const initial='10342040'
let memory:string|undefined
export function readSong(){
 let v
 try{v=localStorage.getItem(songKey)}catch{/* private visit */}
 return Array.from(typeof v==='string'&&/^[0-6]{8}$/.test(v)&&Number(v)?v:memory||initial,Number)
}
export function keepSong(notes:number[]){
 const score=notes.join('')
 if(!/^[0-6]{8}$/.test(score)||!Number(score))return
 memory=score
 try{localStorage.setItem(songKey,score)}catch{/* play it back from memory */}
}
export const beat=Math.PI*.25
// Contact happens at the fixed upper hammer, in either direction.
// Track the unwrapped angle so a drag across twelve o'clock stays local.
export function strikes(from:number,to:number,hit:(slot:number)=>void){
 const dir=to<from?-1:1
 const a=Math.floor(dir*from/beat+1e-7),b=Math.floor(dir*to/beat+1e-7)
 for(let i=a+1;i<=b;i++)hit((dir*i%8+8)%8)
}
