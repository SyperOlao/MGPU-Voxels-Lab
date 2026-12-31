import {fullWater} from './flow'

// One exposed column with a new surface halfway through the snowfall.
// A change of weather mode resets the climate interpolation in Configure.
export function snowCover(seconds:number,intensity:number,rain:number,cleared:boolean){
  let depth=0,local=0
  const clamp=(n:number)=>Math.fround(Math.max(0,Math.min(.25,n)))
  function tick(fraction:number){
    const amount=Math.fround((intensity/100)/60*(fraction*.025-(1-fraction)*.055))
    depth=clamp(depth+amount)
    local=clamp(local+amount)
  }
  for(let i=0;i<seconds*60;i++){
    if(cleared&&i===seconds*30)local=0
    tick(1)
  }
  const before=depth
  for(let i=0;i<rain*60;i++)tick(0)
  return {before,depth,local,columns:Number(local<depth)}
}

// Weather::BuildWaterfalls in a one-cell-wide channel with closed sides.
// Rows are stored bottom first. -1 is rock and 0 is air.
export function waterfall(width:number,wall:boolean){
  const step=fullWater/8
  const rows=Array.from({length:8},(_,y)=>Array.from({length:10},(_,x):number=>
    y===0||x===0&&y<7||x<=width&&y<=3||wall&&x===width+1&&y<=4?-1:0))
  rows[7][0]=fullWater
  const pending=[[1,7,fullWater-step]]
  const falls:number[]=[]
  for(let i=0;i<pending.length;i++){
    let [x,y,level]=pending[i]
    if(rows[y][x]>=level)continue
    rows[y][x]=level
    const start=y
    while(rows[y-1][x]===0){
      rows[--y][x]=level=fullWater
    }
    if(y<start)falls.push(start-y)
    if(rows[y-1][x]>0||level<=step)continue
    const sides=[x-1,x+1].filter(j=>rows[y][j]===0)
    const spills=sides.filter(j=>rows[y-1][j]===0)
    for(const j of spills.length?spills:sides)pending.push([j,y,level-step])
  }
  return {rows,falls}
}

export function waterDrop(levels:number[],connected=false){
  const wet=levels.filter(n=>n>0)
  if(connected||!wet.length)return 0
  return Math.floor(128*wet.reduce((s,n)=>s+fullWater-n,0)/(fullWater*wet.length))
}
// Corners in winding order (0,0), (0,1), (1,1), (1,0).
export function waterHeight(drops:number[],u:number,v:number){
  const lo=Math.min(u,v),hi=Math.max(u,v)
  return 1-(drops[0]*(1-hi)+drops[u>v?3:1]*(hi-lo)+drops[2]*lo)/128
}
// Clip a horizontal ray moving from u=0 to u=1 at fixed v and Y.
// The diagonal u=v splits the interval into two linear segments.
export function waterContact(drops:number[],v:number,y:number){
  let from=0,a=y-waterHeight(drops,0,v)
  if(a<=0)return 0
  for(const end of [v,1]){
    if(end<=from)continue
    const b=y-waterHeight(drops,end,v)
    if(b<=0)return from+(end-from)*a/(a-b)
    a=b
    from=end
  }
  return undefined
}
