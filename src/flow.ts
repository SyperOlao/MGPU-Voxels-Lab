export const fullWater=32
export const basinSide=7
export const layouts=['Площадка','Канал','Два потока']

// TickWater reserves all candidate transfers before applying any of them.
// Only the starting water can leave. The updated level limits further inflow.
function volume(initial:number){
  return {available:initial,next:initial,outlets:0,incoming:0}
}
type Volume=ReturnType<typeof volume>
function transfer(from:Volume,to:Volume,difference:number,head=0){
  const share=Math.max(1,Math.floor((difference+head)/(1+Math.max(from.outlets,to.incoming))))
  const limit=Math.max(0,Math.floor((from.next+head-to.next)/2))
  const amount=Math.min(share,from.available,fullWater-to.next,limit)
  from.available-=amount
  from.next-=amount
  to.next+=amount
  return amount
}

// One outlet to an empty cell. Over a ledge the solver adds a small head
// even for the last unit. The lower cell receives it on a later tick.
export function oneOutlet(level:number,spill=false){
  const from=volume(level),to=volume(0)
  from.outlets=to.incoming=1
  const head=spill?Math.min(fullWater/4,level):0
  const amount=transfer(from,to,level,head)
  return {left:from.next,right:to.next,head,amount}
}

// Cross-section of TestWaterFlow at Z=8. The gate opens during a paused update.
export function basin(step:number,volume=fullWater){
  const right=step>=6?oneOutlet(volume).amount:0
  return {left:volume-right,right,y:Math.max(1,4-step),closed:step<5}
}

export type WaterFrame={
  levels:number[],moves:{from:number,to:number,amount:number}[]
}

// A closed, level floor. Negative entries are stone. Use x-major order to
// match Cell::operator< and rotate the four directions as waterTick_ advances.
export function flatTick(levels:number[],tick:number):WaterFrame{
  const n=basinSide,volumes=levels.map(volume)
  const candidates:{from:number,to:number,difference:number}[]=[]
  levels.forEach((level,from)=>{
    if(level<2)return
    const z=from%n
    const sides=[from-n,from+n,z>0?from-1:-1,z<n-1?from+1:-1]
    for(let i=0;i<4;i++){
      const to=sides[(i+tick)%4]
      if(to<0||to>=levels.length||levels[to]<0||level-levels[to]<2)continue
      candidates.push({from,to,difference:level-levels[to]})
      volumes[from].outlets++
      volumes[to].incoming++
    }
  })
  const moves:WaterFrame['moves']=[]
  for(const {from,to,difference} of candidates){
    const amount=transfer(volumes[from],volumes[to],difference)
    if(amount)moves.push({from,to,amount})
  }
  return {levels:volumes.map(v=>v.next),moves}
}

export function spread(layout:number,amount:number){
  const n=basinSide,mid=Math.floor(n/2)
  const levels=Array.from({length:n*n},(_,i)=>{
    const x=Math.floor(i/n),z=i%n
    if(layout===1&&z!==mid)return -1
    const distance=layout===2?1:0
    return z===mid&&Math.abs(x-mid)===distance?amount:0
  })
  const frames:WaterFrame[]=[{levels,moves:[]}]
  // Every non-zero move on a flat floor lowers the sum of squared levels.
  do {
    frames.push(flatTick(frames.at(-1)!.levels,frames.length))
  } while(frames.at(-1)!.moves.length)
  return frames
}
