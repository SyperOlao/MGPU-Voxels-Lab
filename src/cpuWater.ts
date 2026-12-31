import {fullWater} from './flow'
import {waterDrop} from './weatherSurface'

// Two cached routes end on opposite sides of a seven-cell shelf. Each
// route has a separate upstream chunk and a shared downstream chunk.
export const routeEvents=['Без правок','Перекрыть А','Закрыть оба','Изменить полку','Убрать А']
export function waterfallPatch(event:number){
  const before=[true,true],after=[![1,2,4].includes(event),event!==2]
  const dirty=[event===1||event===2||event===3,event===2||event===3]
  const route=(i:number,open:boolean,narrow:boolean)=>Array.from({length:7},(_,x)=>{
    const distance=i?6-x:x
    return open&&(!narrow||distance<3)?fullWater-distance*4:0
  })
  const old=before.map((open,i)=>route(i,open,false))
  const next=old.map((saved,i)=>dirty[i]?route(i,after[i],event===3):event===4&&i===0?[]:saved)
  const compose=(parts:number[][])=>Array.from({length:7},(_,x)=>Math.max(...parts.map(p=>p[x]??0)))
  const previous=compose(old),levels=compose(next)
  const changed=levels.filter((v,i)=>previous[i]!==v).length
  const occupancy=levels.some((v,i)=>!!previous[i]!==!!v)
  return {previous,levels,changed,occupancy,traced:dirty.filter(Boolean).length}
}

// Only the bottom face of the chunk directly above depends on this edit.
// Assume the full neighbourhood is loaded.
export function touchedChunks(x:number,y:number,z:number){
  const index=(v:number)=>Math.floor(v/16)
  const chunks=[]
  for(let i=index(x-1);i<=index(x+1);i++)
    for(let k=index(z-1);k<=index(z+1);k++)
      for(let j=index(y-1);j<=index(y);j++)chunks.push([i,j,k])
  if(index(y+1)!==index(y))chunks.push([index(x),index(y)+1,index(z)])
  return chunks
}

// A vertical stream through air, optionally touching one base water block.
// The result counts unit faces before MergeRows.
export function streamFaces(length:number,base:boolean){
  const wet=new Set<number>()
  for(let i=0;i<length;i++)wet.add(8*256+i*16+8)
  const sparse=[...wet]
  if(base)wet.add(9*256+8)
  let visited=0,faces=0
  function visit(index:number){
    visited++
    if(!wet.has(index))return
    // At y=0 and y=15 the vertical neighbour is in another (dry) chunk.
    // Adding ±16 to the packed index there would wrap into another column.
    const y=(index>>4)&15
    for(const delta of [-256,256,-1,1])if(!wet.has(index+delta))faces++
    if(y===0||!wet.has(index-16))faces++
    if(y===15||!wet.has(index+16))faces++
  }
  if(base)for(let i=0;i<4096;i++)visit(i)
  else for(const i of sparse)visit(i)
  return {visited,faces}
}

// On an otherwise full 6 × 6 water surface the cell at (2, row) is
// partially filled. Adjacent wet cells share the four affected corners.
export function shapeRows(row:number,level:number){
  const drop=waterDrop([level,fullWater,fullWater,fullWater])
  const shaped=Array.from({length:6},(_,y)=>drop!==0&&Math.abs(y-row)<=1)
  const faces=shaped.reduce((n,split,y)=>n+(split?6:Number(!y||shaped[y-1])),0)
  return {drop,shaped,faces}
}

export function visibleEffect(distance:number,rain:boolean){
  // Distance to the one plane near this particle. All others are inside.
  const radius=2+(rain?2:1)*5
  return {radius,visible:distance<=radius}
}

export function waterBatches(count:number){
  const sizes=[]
  for(let i=0;i<count;i+=256)sizes.push(Math.min(256,count-i))
  return {sizes,capacity:sizes.length*256,bytes:count*24}
}

export function transparentKeys(depth:number){
  const records=[{name:'Вода А',depth:6,x:2,word:3},{name:'Вода Б',depth:6,x:1,word:8},
    {name:'Дождь',depth,x:1,word:0x80000000}]
  // y,z equal in this scene. The tagged word is an unsigned 32-bit value.
  return records.sort((a,b)=>b.depth-a.depth||a.x-b.x||a.word-b.word)
}
