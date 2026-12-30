import caves from './stage6.5.6.wasm?url&inline'
import features from './stage6.5.7.wasm?url&inline'
import water from './stage6.5.8.wasm?url&inline'

import tiles from './tiles.json'

export const tileSize=tiles.size
export const atlas=Uint8ClampedArray.from(atob(tiles.rgba),c=>c.charCodeAt(0))
const binaries={6:caves,7:features,8:water}
export type Stage=keyof typeof binaries
export type Position={x:number,y:number,z:number}
export type Removal=Position & {seed:number}
export type Options={
  seed:number,firstX:number,z:number,previous?:boolean,depth?:number,width?:number,entrances?:number,
  loaded?:number,reverse?:boolean,removals?:Removal[],sea?:number
}
type Exports={
  memory:WebAssembly.Memory
  layer:(id:number,normalY:number)=>number
  visible:(id:number,neighbor:number)=>number
  slab:()=>number
  probe?:(x:number,z:number)=>number
  watch?:(mode:number,x:number,z:number)=>void
  events?:()=>number
  eventData?:()=>number
  sortWater?:(ptr:number,count:number,dx:number,dy:number,dz:number)=>void
  generate:(seed:number,version:number,firstX:number,z:number,sea:number,depth:number,
            width:number,entrances:number,loaded:number,reverse:number)=>number
  removeCell:(x:number,y:number,z:number)=>void
  trace?:(x:number,z:number,through:number)=>number
  waterOrder?:(z:number)=>number
}
export const columns=64, minY=-64, maxY=79
const planeSize=columns*(maxY-minY+1)

function instantiate(stage:Stage) {
  const bytes=Uint8Array.from(atob(binaries[stage].split(',')[1]), c=>c.charCodeAt(0))
  const api=new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports as Exports
  const layerSet=[-1,0,1].map(sign=>Array.from({length:10},(_,i)=>api.layer(i,sign)))
  const visible=Array.from({length:10},(_,i)=>Array.from({length:10},(_,j)=>!!api.visible(i,j)))
  // The modules have no heap. Reserve extra pages beyond their static buffers
  // for the original WaterDraw comparator, reusing them across camera moves.
  const scratch=api.memory.buffer.byteLength
  function waterOrder3D(faces:Int32Array,direction:number[]){
    if(!faces.length||!api.sortWater)return new Int32Array(0)
    const count=faces.length/4
    const extra=scratch+faces.byteLength+24*count-api.memory.buffer.byteLength
    if(extra>0)api.memory.grow(Math.ceil(extra/65536))
    const data=new Int32Array(api.memory.buffer,scratch,faces.length)
    data.set(faces)
    api.sortWater(scratch,count,direction[0],direction[1],direction[2])
    return data.slice(0,count)
  }
  return {api,atlas,layers:layerSet[1],layerSet,visible,waterOrder3D}
}
const modules:Partial<Record<Stage,ReturnType<typeof instantiate>>>={}

// firstX is a chunk coordinate. All UI coordinates and saved edits are in blocks.
function loadSlab(stage:Stage,options:Options) {
  const {seed,firstX,z,previous=false,sea=7,depth=7,width=4,entrances=20,
         loaded=4,reverse=false,removals=[]}=options
  const engine=modules[stage]??=instantiate(stage)
  const {api}=engine
  const version=stage-3-Number(previous), left=firstX*16
  const ptr=api.generate(seed,version,firstX,z,sea,depth,width,entrances,loaded,+reverse)
  if(stage===7&&!previous) for(const edit of removals) {
    if(edit.seed===seed)api.removeCell(edit.x,edit.y,edit.z)
  }
  function present(x:number) {
    const col=Math.floor((x-left)/16)
    return col>=0&&col<4&&(reverse?3-col:col)<loaded
  }
  return {...engine,ptr,version,left,z,present}
}

// Keep all 33 selectable Z planes resident in the browser. At most three
// native calls are required, even when the interval crosses Z = 0.
export function generateVolume(stage:Stage,options:Options) {
  const back=options.z-16,front=options.z+16,first=Math.floor(back/16)*16
  const cells=new Uint8Array(33*planeSize)
  const initial=loadSlab(stage,{...options,z:first})
  const {api,atlas,layerSet,visible,waterOrder3D,left,present}=initial
  for(let z=first;z<=front;z+=16){
    if(z!==first)loadSlab(stage,{...options,z})
    const start=Math.max(back,z),end=Math.min(front+1,z+16)
    const data=new Uint8Array(api.memory.buffer,api.slab()+(start-z)*planeSize,(end-start)*planeSize)
    cells.set(data,(start-back)*planeSize)
  }
  const right=left+columns-1
  function block(x:number,y:number,z:number){
    if(x<left||x>right||y<minY||y>maxY||z<back||z>front)return 0
    return cells[(z-back)*planeSize+(y-minY)*columns+x-left]
  }
  return {back,front,left,right,present,block,atlas,layerSet,visible,waterOrder3D}
}
export type StageVolume=ReturnType<typeof generateVolume>

export function generateSection(stage:Stage,options:Options) {
  const {api,atlas,layers,ptr,version,left,z,present}=loadSlab(stage,options)
  // Each module reuses its native buffers. Keep an independent snapshot per render.
  const cells=new Uint8Array(api.memory.buffer,ptr,planeSize).slice()
  function block(x:number,y:number) {
    if(y>=minY&&y<=maxY&&present(x))return cells[(y-minY)*columns+x-left]
  }
  const trace=api.trace
  function rays(through:boolean) {
    if(!trace)return []
    return Array.from({length:columns},(_,i)=>{
      const x=left+i
      const [y,placement]=new Int32Array(api.memory.buffer,trace(x,z,+through),2)
      if(y>=minY)return {y,id:block(x,y),placement:placement>=minY?placement:undefined}
    })
  }
  const surface=rays(false),bottom=rays(true)
  const hit=(x:number,through:boolean)=>(through?bottom:surface)[x-left]
  let order=new Int32Array(0)
  if(api.waterOrder){
    const start=api.waterOrder(z)
    const count=new Int32Array(api.memory.buffer,start,1)[0]
    order=new Int32Array(api.memory.buffer,start+4,count).slice()
  }
  return {version,left,z,block,present,cells,hit,order,atlas,layers}
}

export type Section=ReturnType<typeof generateSection>

// Only the step player enables instrumentation. Copy all events before a
// subsequent call reuses the C++ buffers (including the next camera render).
export function observeStage(stage:Stage,options:Options,target:Position){
  const {api}=modules[stage]??=instantiate(stage)
  const {x,z}=target
  const read=()=>{
    if(!api.events||!api.eventData)return []
    const data=new Int32Array(api.memory.buffer,api.eventData(),api.events()*13)
    return Array.from({length:data.length/13},(_,i)=>data.slice(i*13,i*13+13))
  }
  try{
    api.watch?.(1,x,z)
    const pristine=generateVolume(stage,{...options,removals:[]})
    const writes=read().filter(e=>e[3]>=pristine.back&&e[3]<=pristine.front)
    api.watch?.(0,x,z)
    const world=stage===7&&options.removals?.length?generateVolume(stage,options):pristine
    const section=generateSection(stage,{...options,z})
    function ray(through:number){
      if(!api.trace)return []
      api.watch?.(2,x,z)
      api.trace(x,z,through)
      return read()
    }
    const surface=ray(0),bottom=ray(1)
    const columns=new Map<number,Int32Array>()
    if(api.probe&&!options.previous)
      for(let k=Math.max(world.back,z-12);k<=z;k++)
        for(let i=Math.max(world.left,x-12);i<=Math.min(world.right,x+12);i++){
          const ptr=api.probe(i,k)
          columns.set((k-world.back)*64+i-world.left,new Int32Array(api.memory.buffer,ptr,144*10).slice())
        }
    function sample(i:number,y:number,k:number){
      const data=columns.get((k-world.back)*64+i-world.left)!
      const start=(y-minY)*10
      return data.subarray(start,start+10)
    }
    return {world,pristine,section,writes,surface,bottom,sample,target,options}
  }finally{api.watch?.(0,x,z)}
}
