import {cellIndex,packHalo} from './blockGeneration'
import {reduceChunk} from './chunkLod'

export function lodSample(fill:number,mode:number){
  const source=new Uint8Array(4096),mask=new Uint32Array(2)
  const base=8,bit=(base>>2)*16+(base>>2)*4+(base>>2)
  const index=(i:number)=>cellIndex(base+i%4,base+(i>>4),base+((i>>2)&3))
  for(let i=0;i<fill;i++)source[index(i)]=i%4===0?2:3
  const edits=mode===1?[index(0)]:[]
  if(edits.length)mask[bit>>5]|=1<<(bit&31)
  if(mode===2)source[cellIndex(8,12,8)]=6
  if(mode===3)source[cellIndex(7,11,8)]=9
  const preserve=!!(mask[bit>>5]&(1<<(bit&31)))||source[cellIndex(8,12,8)]===6
  const coarse=preserve?256:fill<32?0:3
  const cells=reduceChunk(source,2,edits)
  const view=(data:Uint8Array)=>Array.from({length:64},(_,i)=>data[index(i)])
  return {bit,mask,coarse,before:view(source),after:view(cells)}
}

export function haloSample(z:number,neighbor:number){
  const cells=new Uint8Array(4096)
  for(let k=0;k<16;k++)cells[cellIndex(0,0,k)]=1+k%3
  const halo=packHalo(cells,()=>neighbor)
  const at=324+18+z+1,wordIndex=at>>2,bytes=Array.from(halo.slice(wordIndex*4,wordIndex*4+4))
  const word=bytes.reduce((v,b,i)=>v|(b<<(8*i)),0)>>>0
  return {at,wordIndex,bytes,word,halo}
}

const pop=(n:number)=>{
  let count=0
  for(;n;n&=n-1)count++
  return count
}
export function faceRows(owner:number,other:number,merge:boolean){
  // The six-by-four window is the only non-empty part of this 16x16 slice.
  const rows=new Uint16Array(16),slots=Array<number>(24).fill(-1)
  for(let i=0;i<24;i++){
    const u=i%6,v=Math.floor(i/6),neighbour=u>=2&&u<=3&&v<2?other:0
    if(owner>neighbour)rows[v]|=1<<u
  }
  const left=rows.slice()
  let count=0
  for(let v=0;v<4;v++)while(left[v]){
    const u=31-Math.clz32(left[v]&-left[v])
    const lower=rows[v]&((1<<u)-1)
    const rank=rows.slice(0,v).reduce((s,r)=>s+pop(r),pop(lower))
    let width=1,height=1
    if(merge)while(left[v]&(1<<(u+width)))width++
    const run=((1<<width)-1)<<u
    if(merge)while((left[v+height]&run)===run)height++
    for(let y=v;y<v+height;y++){
      left[y]&=~run
      for(let x=u;x<u+width;x++)slots[6*y+x]=merge?count:rank
    }
    count++
  }
  return {rows,slots,count,visible:rows.reduce((s,n)=>s+pop(n),0)}
}

// Finish processes a uint3 per oriented slice. Every lane reads the old step.
export function finishMesh(capacity:number,counts:number[][]){
  let ends=counts.map(row=>row.slice())
  const rounds=[ends]
  for(let d=1;d<counts.length;d*=2){
    ends=ends.map((row,i)=>row.map((v,k)=>v+(i>=d?ends[i-d][k]:0)))
    rounds.push(ends)
  }
  const totals=ends[ends.length-1],bases=[0,totals[0],totals[0]+totals[1]]
  const total=totals.reduce((a,b)=>a+b),overflow=total>capacity
  const first=ends.map((row,i)=>row.map((v,k)=>bases[k]+v-counts[i][k]))
  return {rounds,first,total,totals,overflow,header:overflow?[0,0,0]:totals}
}
