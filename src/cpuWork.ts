// TerrainStream::Pump. Time is checked before starting each result, so the
// last one can finish beyond the deadline. The input is already in pop order.
export function pump(results:('active'|'cache'|'stale'|'prepared')[],costUs:number){
  let active=0,cache=0,stale=0,prepared=0,elapsed=0
  for(const item of results){
    if(active+cache+stale>=12||elapsed>=1000)break
    elapsed+=costUs
    if(item==='stale')stale++
    else if(item==='prepared')prepared++
    else if(item==='cache')cache++
    else active++
  }
  return {active,cache,stale,prepared,elapsed,left:results.length-active-cache-stale-prepared}
}

// Busy includes outstanding CPU jobs and pending GPU generation. The byte
// reservation depends on sizeof in the C++ build and is an explicit input.
export function generation(busy:number,jobKiB:number,active:number,uploadsFull:boolean){
  const limit=Math.min(16,Math.floor(512/jobKiB))
  const slots=uploadsFull?0:Math.min(12,Math.max(0,limit-busy))
  const main=Math.min(slots,active),background=Math.min(4,slots-main)
  return {main,background,limit,started:main+background}
}

export function collectMeshes(ready:{kib:number,stale:boolean}[]){
  let kib=0,finished=0,stale=0
  for(const job of ready){
    if(finished>=4||kib+job.kib>5120)break
    finished++
    if(job.stale)stale++
    else kib+=job.kib
  }
  return {kib,finished,stale,accepted:finished-stale,left:ready.length-finished}
}

// A fixed FIFO workload. WorkerMeter samples the intersection of each
// execution interval with the current measurement window.
export function workerLoad(threads:number,start:number){
  const count=Math.max(1,Math.min(4,Math.floor(threads/2)))
  const end=Array<number>(count).fill(0),ms=end.slice()
  const jobs=[9,4,8,2,6,5,4,3].map(duration=>{
    const from=Math.min(...end),worker=end.indexOf(from),to=from+duration
    end[worker]=to
    ms[worker]+=Math.max(0,Math.min(start+10,to)-Math.max(start,from))
    return {from,to,worker}
  })
  const total=ms.reduce((a,b)=>a+b,0)
  return {jobs,ms,count,total,load:total/(count*10)}
}

export function history(frames:number[]){
  const valid=frames.slice(-240).filter(n=>n>0).sort((a,b)=>a-b)
  const rank=Math.ceil(valid.length*.99)
  return {rank,valid,p99:valid[rank-1]??0,mean:valid.reduce((a,b)=>a+b,0)/(valid.length||1)}
}

// One motion axis and unchanged sea level. The camera starts at rest.
export function travel(ms:number,fast:boolean,initial=0,pressed=true){
  if(!pressed)return {speed:0,distance:0}
  const dt=Math.max(0,Math.min(.05,ms/1000)),target=fast?60:15
  const change=(target-initial)*(1-Math.exp(-dt/.055))
  return {speed:initial+change,distance:target*dt-change*.055}
}

export function rebase(local:number,origin=0){
  const absolute=origin+local,cell=Math.floor(local+.5)+origin
  const next=Math.abs(local)>=128?Math.floor(cell/16)*16:origin
  return {absolute,cell,next,local:absolute-next}
}

// VoxelModule::RetireChunks and SyncObjects for a loaded terrain entity.
export function chunkVisibility(stepsMs:number[],inside:boolean,offset:number,prefetch=true){
  if(!inside&&(!prefetch||offset>1))return {visibility:0,packed:0,removed:true}
  let visibility=inside?0:1
  for(const ms of stepsMs){
    const step=Math.fround(Math.min(.05,Math.max(0,ms/1000))/.22)
    visibility=Math.max(0,Math.min(1,Math.fround(visibility+(inside?step:-step))))
  }
  return {visibility,packed:Math.round(Math.fround(visibility*255)),removed:!inside&&!visibility}
}

// Positive direction in an X/Z slice of TraceGrid, starting at a cell centre.
export function raySteps(dx:number,dz:number,count:number){
  const stepX=dx?1/dx:Infinity,stepZ=dz?1/dz:Infinity
  let tx=stepX/2,tz=stepZ/2,x=0,z=0
  const path=[]
  for(let i=0;i<count&&Number.isFinite(Math.min(tx,tz));i++){
    const t=Math.min(tx,tz),eps=1e-12*Math.max(1,Math.abs(t))
    const acrossX=tx<=t+eps,acrossZ=tz<=t+eps
    const previous=acrossX&&acrossZ?null:{x,z}
    if(acrossX){x++;tx+=stepX}
    if(acrossZ){z++;tz+=stepZ}
    path.push({x,z,previous,t})
  }
  return path
}

// BlockTiles::Join, given the squared RGB error between the two edges.
// When costs tie, std::min_element keeps the leftmost option.
export function seam(errors:number[][]){
  const width=errors[0].length
  const cost:number[][]=[],previous:number[][]=[]
  const minimum=(row:number[],lo:number,hi:number)=>{
    let at=lo
    for(let i=lo+1;i<=hi;i++)if(row[i]<row[at])at=i
    return at
  }
  errors.forEach((row,y)=>{
    const last=cost[y-1]??Array(width).fill(0)
    previous.push(row.map((_,x)=>minimum(last,Math.max(0,x-1),Math.min(x+1,width-1))))
    cost.push(row.map((v,x)=>v+last[previous[y][x]]))
  })
  const last=cost[cost.length-1],path:number[]=[]
  let x=minimum(last,0,width-1)
  const total=last[x]
  for(let y=errors.length-1;y>=0;y--){
    path[y]=x
    x=previous[y][x]
  }
  return {total,path,cost}
}

export function boxGeometry(level:number){
  const n=Math.min(6,level),triangles=12*4**n
  return {triangles,indices:3*triangles,vertices:n===0?24:6*triangles/4}
}

// Single-axis slerp: two unit quaternions on the same great circle.
// A two-bone chain with translation at the root and a unit child segment.
export function bonePose(percent:number,angle:number){
  const t=percent/100,turn=(angle+540)%360-180
  const radians=turn*t*Math.PI/180
  return {root:2*t,angle:turn*t,x:2*t+Math.cos(radians),y:Math.sin(radians)}
}
