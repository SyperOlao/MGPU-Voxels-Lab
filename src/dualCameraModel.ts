import {strips} from './dualBalanceModel'

// Six adjacent strips contain the forest. As the view turns right,
// they move from the right edge to the left edge of the screen.
export const forestWidth=strips/2
export const skyMs=0.5,forestMs=1.5,toleranceMs=1
export const sweep=[0,0,0,1,2,3,4,5,6,6,6,6,6,5,4,3,2,1,0,0]

// The controller only receives the last split and the two completed timers.
export function rebalance(first:number,ms1:number,ms2:number){
  if(Math.abs(ms1-ms2)<=toleranceMs)return first
  return Math.max(1,Math.min(strips-1,first+Math.sign(ms2-ms1)))
}

function measure(turn:number,first:number){
  const forestStart=forestWidth-turn
  const leftForest=Math.min(forestWidth,Math.max(0,first-forestStart))
  const rightForest=forestWidth-leftForest
  const ms1=leftForest*forestMs+(first-leftForest)*skyMs
  const ms2=rightForest*forestMs+(strips-first-rightForest)*skyMs
  return {forestStart,leftForest,rightForest,ms1,ms2,ready:Math.max(ms1,ms2)}
}

export function cameraFrame(turn:number,previous?:{index:number,next:number}){
  // The commands for this view have already been submitted with the previous
  // recommendation. The new measurements can only affect the following view.
  const first=previous?.next??strips/2
  const sample=measure(turn,first)
  const next=rebalance(first,sample.ms1,sample.ms2)
  const fixed=measure(turn,strips/2).ready
  return {...sample,index:(previous?.index??0)+1,turn,first,next,fixed}
}
export type CameraFrame=ReturnType<typeof cameraFrame>
