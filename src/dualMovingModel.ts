import {strips} from './dualBalanceModel'

export type FastGpu=1|2
export const methods=['area','previous','motion'] as const
export type Method=typeof methods[number]
export const denseWidth=4
export const travel=strips-denseWidth
export const movingSweep=[0,0,1,2,3,4,5,6,7,8,8,8,7,6,5,4,3,2,1,0]

// One sky strip costs one unit. Throughput is calibrated for this workload
// in units per millisecond, not inferred from the GPU model or VRAM.
const rate=(gpu:FastGpu,fast:FastGpu)=>gpu===fast?4:2
const areaSplit=(fast:FastGpu)=>strips*rate(1,fast)/(rate(1,fast)+rate(2,fast))

export function timing(work:number[],first:number,fast:FastGpu){
  const left=work.slice(0,first).reduce((a,b)=>a+b,0)
  const right=work.slice(first).reduce((a,b)=>a+b,0)
  const ms1=left/rate(1,fast),ms2=right/rate(2,fast)
  return {first,left,right,ms1,ms2,ready:Math.max(ms1,ms2)}
}

export function measureStrips(work:number[],first:number,fast:FastGpu){
  const times=work.map((cost,i)=>cost/rate(i<first?1:2,fast))
  return {...timing(work,first,fast),fast,times}
}

export function readWork({times,first,fast}:ReturnType<typeof measureStrips>){
  return times.map((ms,i)=>ms*rate(i<first?1:2,fast))
}

// The simulator alone knows the cost of the new view.
export function renderView(turn:number,first:number,fast:FastGpu){
  const forestStart=travel-turn
  const leftForest=Math.min(denseWidth,Math.max(0,first-forestStart))
  const work=Array.from({length:strips},(_,i)=>i>=forestStart&&i<forestStart+denseWidth?4:1)
  return {...measureStrips(work,first,fast),turn,forestStart,leftForest}
}
export type ViewSample=ReturnType<typeof renderView>

// Normalise the completed per-strip timers before moving them to their
// estimated screen positions. Newly exposed strips default to sky.
export function estimateWork(previous:ViewSample,shift:number){
  const work=readWork(previous)
  return work.map((_,i)=>work[i+shift]??1)
}

export function bestBoundary(work:number[],fast:FastGpu){
  let best=timing(work,1,fast)
  for(let n=2;n<strips;n++){
    const candidate=timing(work,n,fast)
    if(candidate.ready<best.ready)best=candidate
  }
  return best.first
}

export function compareViews(turn:number,fast:FastGpu,previous:ViewSample){
  const shift=turn-previous.turn
  const last=bestBoundary(estimateWork(previous,0),fast)
  const projected=bestBoundary(estimateWork(previous,shift),fast)
  return {
    area:renderView(turn,areaSplit(fast),fast),
    previous:renderView(turn,last,fast),
    motion:renderView(turn,projected,fast)
  }
}

export function initialView(fast:FastGpu){
  const trial=renderView(0,areaSplit(fast),fast)
  return {index:1,previous:trial,views:compareViews(0,fast,trial)}
}
