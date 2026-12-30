import {range} from './model'

// Model the useful output rectangles, without MGPU-SFR's debug strip at the seam.
export const shares=range(13).map(i=>20+i*5)
export function splitFrame(share:number){
  const width=1920,height=1080
  const left=Math.round(width*share/100)
  return {share,width,height,left,right:width-left,bytes:left*height*4}
}
export type Split=ReturnType<typeof splitFrame>

export const phases=['Рисование','Передача','Сигнал','Сборка','Показ']
export function composition(step:number){
  // GPU 2's own region is ready in this walkthrough. Its queue must still
  // wait for the other GPU's copy and signal before reading shared colour.
  const copied=step>=1
  const signalled=copied&&step>=2
  const assembled=signalled&&step>=3
  return {copied,signalled,assembled,monitor:assembled&&step>=4?2:1}
}

// Illustrative times in tenths of a millisecond. Both cards start together.
// The copy out can overlap GPU 2's drawing. The final copy in waits for both.
export function splitTiming(share:number,slowSecond:boolean){
  const draw1=20+Math.round(120*share/100)
  const draw2=20+Math.round((slowSecond?240:120)*(100-share)/100)
  const send=Math.round(20*share/100)
  const join=5
  const ready=Math.max(draw1+send,draw2)
  return {draw1,draw2,send,join,ready,total:ready+join,wait:ready-draw2}
}

export function fastestShare(slowSecond:boolean){
  return shares.reduce((best,n)=>splitTiming(n,slowSecond).total<splitTiming(best,slowSecond).total?n:best)
}
