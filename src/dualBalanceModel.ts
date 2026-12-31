export const strips=12
export const profiles=[
  {label:'GPU 1 вдвое быстрее',firstMs:1,secondMs:2},
  {label:'Одинаковая скорость',firstMs:1,secondMs:1},
  {label:'GPU 2 вдвое быстрее',firstMs:2,secondMs:1}
] as const
type Profile=typeof profiles[number]

// Only the simulated GPU timings depend on the selected hardware.
function measure(first:number,profile:Profile,transfer:boolean){
  const second=strips-first
  const draw=first*profile.firstMs
  const copy=transfer?first*0.5:0
  const firstMs=draw+copy,secondMs=second*profile.secondMs
  return {first,second,draw,copy,firstMs,secondMs,ready:Math.max(firstMs,secondMs)}
}

// The CPU sees completed work and elapsed times, even for an uneven split.
export function planStrips(first:number,firstMs:number,secondMs:number){
  const rate1=first/firstMs,rate2=(strips-first)/secondMs
  const ideal=strips*rate1/(rate1+rate2)
  const predict=(n:number)=>{
    const count=Math.max(1,Math.min(strips-1,n))
    return {count,ms:Math.max(count/rate1,(strips-count)/rate2)}
  }
  const lower=predict(Math.floor(ideal)),upper=predict(Math.ceil(ideal))
  const target=lower.ms<=upper.ms?lower.count:upper.count
  return {rate1,rate2,ideal,lower,upper,target,next:first+Math.sign(target-first)}
}

export function balanceRun(profile:Profile,transfer:boolean,start=strips/2){
  const frames=[]
  let first=start
  for(let i=0;i<strips;i++){
    const sample=measure(first,profile,transfer)
    const plan=planStrips(first,sample.firstMs,sample.secondMs)
    frames.push({...sample,...plan})
    if(plan.next===first)break
    first=plan.next
  }
  return frames
}
export type BalanceFrame=ReturnType<typeof balanceRun>[number]
