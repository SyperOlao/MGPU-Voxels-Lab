export function partition(tiles:string[]){
  const ranges:{opaque:number[],leaves:number[],water:number[]}={opaque:[],leaves:[],water:[]}
  tiles.forEach((v,i)=>ranges[v==='В'?'water':v==='Л'?'leaves':'opaque'].push(i+1))
  const indices=ranges.opaque.concat(ranges.leaves)
  return {...ranges,indices}
}

// MeshCost for an opaque CPU mesh, including the vector capacity and blob.
// Each vertex has 11 floats, each index is a DWORD.
export function meshCost(quads:number,capacity=quads){
  const align=(n:number)=>Math.ceil(n/65536)*65536
  const vb=quads*4*44,ib=quads*6*4
  return {vb,ib,ram:quads?(quads+capacity)*200:0,vram:align(vb)+align(ib)}
}

export function shadowView(radius:number,degrees:number){
  const angle=degrees*Math.PI/180
  const x=Math.cos(angle),y=-Math.sin(angle)
  return {x:-2*radius*x,y:-2*radius*y,up:Math.abs(y)>.999?'X':'Y',near:radius,far:3*radius}
}

export function kernel(sigma:number){
  const radius=Math.ceil(2*sigma)
  const weights=Array.from({length:radius*2+1},(_,i)=>Math.exp(-((i-radius)**2)/(2*sigma*sigma)))
  const sum=weights.reduce((a,b)=>a+b,0)
  return {radius,packed:Array.from({length:12},(_,i)=>(weights[i]??0)/sum)}
}

type Adapter={id:string,uma:boolean,mib:number,supported:boolean}
export function adapters(all:Adapter[],dof:boolean,single:boolean){
  // id stands for the entire compared DXGI descriptor in this small example.
  const sorted:Adapter[]=[]
  for(const a of all)if(a.supported&&!sorted.some(b=>a.id===b.id))sorted.push(a)
  sorted.sort((a,b)=>Number(a.uma)-Number(b.uma))
  const rank=(a:Adapter)=>a.mib+(a.mib>=256?2**20:0)
  if(dof)sorted.sort((a,b)=>rank(b)-rank(a))
  return {sorted,first:sorted[0]?.id,second:sorted[single||sorted.length===1?0:1]?.id}
}

// GDescriptorHeap::ReleaseStaleDescriptors + Allocate, with a pending
// range between two holes. 0 free, 1 in use, 2 pending, 3 new allocation.
export function allocate(size:number,frame:number){
  const before=[0,0,2,2,0,0,0,1,1,0,0,0,0,1,1,1]
  const slots=before.map(v=>v===2&&frame>=8?0:v)
  const holes:{offset:number,length:number}[]=[]
  for(let i=0;i<slots.length;){
    if(slots[i]){i++;continue}
    const offset=i
    while(slots[i]===0)i++
    holes.push({offset,length:i-offset})
  }
  const block=holes.filter(h=>h.length>=size).sort((a,b)=>a.length-b.length)[0]
  if(block)slots.fill(3,block.offset,block.offset+size)
  return {before,holes,slots,offset:block?.offset}
}

// Whole-resource transitions for one registered resource. The first
// request needs the global state, later requests use the list's last state.
export function barriers(global:string,requests:string[]){
  let current=global
  return requests.map((after,i)=>{
    const before=current
    current=after
    return {before,after,barrier:before!==after,global:i===0}
  })
}
