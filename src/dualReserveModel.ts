import {profiles,strips} from './dualBalanceModel'

// Two batches of independent work. The initial budget depends only on
// previous timings and the estimated time of arrival of the second batch.
const {firstMs,secondMs}=profiles[0]
export const reportMs=3
export type Delayed=0|1|2

export function reserveLimit(arrival:number){
  const first=Math.ceil(arrival/firstMs)
  const second=Math.ceil(arrival/secondMs)
  return {first,second,limit:Math.max(0,strips-first-second)}
}

function lane(initial:number,cost:number,extra:number,arrival:number,assigned:number){
  const end=extra+initial*cost
  const gap=assigned?Math.max(0,arrival-end):0
  const finish=end+gap+assigned*cost
  return {initial,cost,extra,assigned,end,gap,finish}
}

export function reservePlan(arrival:number,delayed:Delayed,reserve=reserveLimit(arrival).limit){
  // Manual changes keep the initial split close to the observed 2:1 rate.
  const issued=strips-reserve
  const first=Math.round(issued*secondMs/(firstMs+secondMs))
  const second=issued-first

  // Only after the report can the CPU see the extra pass. Submitted
  // tasks stay with their owner, even if they have not started yet.
  function distribute(toFirst:number){
    const a=lane(first,firstMs,delayed===1?reportMs:0,arrival,toFirst)
    const b=lane(second,secondMs,delayed===2?reportMs:0,arrival,reserve-toFirst)
    const finish=Math.max(a.finish,b.finish)
    const idle=a.gap+b.gap+Math.abs(a.finish-b.finish)
    return {a,b,finish,idle}
  }
  let best=distribute(0)
  for(let n=1;n<=reserve;n++){
    const plan=distribute(n)
    if(plan.finish<best.finish||plan.finish===best.finish&&plan.idle<best.idle)best=plan
  }
  return {arrival,delayed,reserve,...best}
}

export type ReservePlan=ReturnType<typeof reservePlan>
export type Lane=ReservePlan['a']

// Replay known kinds of prediction error before choosing a reserve.
// Each trial starts with the same queues and uses only its own report.
export function reserveTrials(arrival:number){
  return Array.from({length:strips-1},(_,reserve)=>{
    const trials=([0,1,2] as const).map(delay=>reservePlan(arrival,delay,reserve))
    return {reserve,balanced:trials.filter(p=>p.idle===0).length}
  })
}

// GPU 1 starts at the left edge, GPU 2 at the right. Unassigned strips
// between them change colour when their commands reach the queues.
export function stripAt(plan:ReservePlan,i:number,time:number){
  const {a,b,arrival}=plan
  const pending=i>=a.initial&&i<strips-b.initial
  const left=i<a.initial+a.assigned
  const row=left?a:b
  const index=left?i:strips-1-i
  const start=row.extra+index*row.cost+(pending?row.gap:0)
  const gpu=pending&&time<arrival?0:left?1:2
  const state=time<start?'waiting':time<start+row.cost?'drawing':'done'
  return {gpu,state}
}
