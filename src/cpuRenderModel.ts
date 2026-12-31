import {range} from './model'

export const views=[
  {label:'К лесу',angle:-31},
  {label:'К реке',angle:0},
  {label:'К скалам',angle:31}
]
export const columns=5,rows=3,near=.55

// Horizontal section in chunk units. The camera looks along +Z at angle 0.
// Test the whole tile, including corners that just enter the field of view.
export type Culling='bounds'|'center'|'all'
export function cameraView(angle:number,mode:Culling='bounds'){
  const slope=(degrees:number)=>Math.tan(degrees*Math.PI/180)
  const left=slope(angle-17),right=slope(angle+17)
  const chunks=range(columns*rows).map(i=>{
    const col=i%columns,row=Math.floor(i/columns)
    const x=col-columns/2,z=near+rows-row-1
    const intersects=x+1>=Math.min(left*z,left*(z+1)) && x<=Math.max(right*z,right*(z+1))
    const center=x+.5>=left*(z+.5)&&x+.5<=right*(z+.5)
    const inView=mode==='all'||(mode==='center'?center:intersects)
    return {id:i+1,col,row,inView,missed:intersects&&!inView,extra:inView&&!intersects}
  })
  return {left,right,chunks,mode,visible:chunks.filter(c=>c.inView).map(c=>c.id),
    missed:chunks.filter(c=>c.missed).map(c=>c.id),extra:chunks.filter(c=>c.extra).map(c=>c.id)}
}

// Two translucent surfaces seen along the same ray from opposite points on a bank.
export function transparentOrder(reverse:boolean,sort:boolean){
  const surfaces=[
    {name:'Вода',color:'#006ee6',depth:reverse?6:2},
    {name:'Брызги',color:'#ffffff',depth:reverse?2:6}
  ]
  const order=sort?[...surfaces].sort((a,b)=>b.depth-a.depth):surfaces
  return {surfaces,order,correct:order[0].depth>order[1].depth}
}

// One submission per frame. Fence values here start at 1 and match frame numbers.
export const resourceCount=3
export function frameRing(submitted=0,completed=0){
  const next=submitted%resourceCount
  const slots=range(resourceCount).map(i=>{
    const fence=Math.max(0,submitted-(submitted-1-i+resourceCount)%resourceCount)
    return {name:'ABC'[i],fence,busy:fence>completed}
  })
  return {submitted,completed,next,slots,blocked:slots[next].busy}
}

export function advanceRing(state:ReturnType<typeof frameRing>,action:'submit'|'finish'|'reset'){
  const {submitted,completed,blocked}=state
  if(action==='reset')return frameRing()
  if(action==='submit')return blocked?state:frameRing(submitted+1,completed)
  return completed<submitted?frameRing(submitted,completed+1):state
}

// Update runs before FrameRing::Acquire. Only then do we need the slot used
// three frames ago. Assume one graphics queue and no presentation throttling.
export function frameSchedule(updateMs:number,recordMs:number,gpuMs:number){
  const frames:{id:number,start:number,acquire:number,record:number,submit:number,gpuStart:number,finish:number,cpuWait:number,gpuWait:number}[]=[]
  let submitted=0,finished=0
  for(let i=0;i<4;i++){
    const acquire=submitted+updateMs
    const record=Math.max(acquire,frames[i-resourceCount]?.finish??0)
    const submit=record+recordMs
    const gpuStart=Math.max(submit,finished)
    const finish=gpuStart+gpuMs
    frames.push({id:i+1,start:submitted,acquire,record,submit,gpuStart,finish,cpuWait:record-acquire,gpuWait:gpuStart-finished})
    submitted=submit
    finished=finish
  }
  return {frames,duration:finished}
}
