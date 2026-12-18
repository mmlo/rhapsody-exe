import type { NoteEvent,Score } from '../types'
export const hz=(m:number)=>440*2**((m-69)/12)
export const pitchName=(m:number)=>'C C♯ D D♯ E F F♯ G G♯ A A♯ B'.split(' ')[m%12]+(Math.floor(m/12)-1)
export const instruments=['vocals','piano','guitar','bass','drums','other']
export function instrument(k:string,pt:boolean){
 const i=instruments.indexOf(k)
 return (pt?['Vozes','Piano','Guitarra','Baixo','Bateria','Outros']:['Vocals','Piano','Guitar','Bass','Drums','Other'])[i]??k
}
export function sectionName(s:Score,t:number,pt:boolean){
 const i=s.sections?.findLastIndex(v=>v[0]<=t)??-1
 return (pt?s.sections?.[i]?.[1]:['A cappella','Piano','Ballad','Drums','Guitar','Solo','Opera','Choir','Rock','Coda','Gong'][i])??'—'
}
export function lowerBound(notes:NoteEvent[],t:number){
 let i=0,j=notes.length
 while(i<j){const m=(i+j)>>>1;if(notes[m].time<t)i=m+1;else j=m}
 return i
}
const longest=new WeakMap<NoteEvent[],number>()
export function query(s:Score,t:number,filter='all'){
 const notes=s.notes??[]
 if(!longest.has(notes))longest.set(notes,notes.reduce((m,n)=>Math.max(m,n.duration),0))
 const at=lowerBound(notes,t),from=lowerBound(notes,t-longest.get(notes)!)
 const match=(n:NoteEvent)=>filter==='all'||filter===n.instrument
 const active=notes.slice(from,lowerBound(notes,t+1e-8)).filter(n=>n.time<=t&&n.time+n.duration>t&&match(n))
 const near=notes.slice(lowerBound(notes,t-1),lowerBound(notes,t+1)).filter(match)
 const candidates=[...active,...near.filter(n=>!active.includes(n)).sort((a,b)=>Math.abs(a.time-t)-Math.abs(b.time-t))]
 if(!candidates.length){
 const prev=notes.slice(0,at).findLast(match),next=notes.slice(at).find(match)
 const nearest=next&&(!prev||next.time-t<t-prev.time)?next:prev
 if(nearest)candidates.push(nearest)
 }
 return {active,candidates,density:near.length/2,attacks:s.onsets.filter(x=>x<=t&&x>t-1)}
}
// Standard MIDI File 0, 500 ticks/quarter at 120 BPM = 1 ms/tick. Drums on GM channel 10.
export function midi(notes:NoteEvent[]){
 const bytes=(n:number)=>[n>>>24,(n>>>16)&255,(n>>>8)&255,n&255]
 const stream:number[]=[0,255,81,3,7,161,32]
 const events:{t:number;msg:number[]}[]=[]
 instruments.forEach((name,i)=>{
 const c=i===4?9:i
 stream.push(0,192+c,[52,0,29,33,0,48][i])
 for(const n of notes)if(n.instrument===name){
 const t=Math.round(n.time*1000)
 events.push({t,msg:[144+c,n.midi,n.velocity]},{t:t+Math.max(1,Math.round(n.duration*1000)),msg:[128+c,n.midi,0]})
 }
 })
 let last=0
 for(const e of events.sort((a,b)=>a.t-b.t||a.msg[0]-b.msg[0])){
 let d=e.t-last;const vlq=[d&127];while(d>>=7)vlq.unshift(128|(d&127))
 stream.push(...vlq,...e.msg);last=e.t
 }
 stream.push(0,255,47,0)
 return new Uint8Array([77,84,104,100,0,0,0,6,0,0,0,1,1,244,77,84,114,107,...bytes(stream.length),...stream])
}
