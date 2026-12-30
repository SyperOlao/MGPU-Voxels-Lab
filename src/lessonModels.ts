import {runBinary,runCulling} from './greedyTrace'
import {height,range,trace} from './model'
import {chunkInfo} from './traceSteps'
import {pack} from './volume'

// A repeating strip of up to four materials fills a 16³ chunk.
// Sparse IDs make the difference between a material and its palette slot visible.
export function paletteExample(size:number,cell:number) {
  const palette=[[3],[0,3],[0,1,3],[0,1,2,3]][size-1]
  const bits=size===1?0:size===2?1:2
  const indices=new Uint8Array(4096*bits/8)
  const slots=range(16).map(i=>i%size)
  if(bits) for(let i=0;i<4096;i++){
    const bit=i*bits
    indices[bit>>3]|=slots[i%16]<<(bit%8)
  }
  const bit=cell*bits, byte=bit>>3, shift=bit%8
  const value=bits?indices[byte]:0
  const slot=(value>>shift)&((1<<bits)-1)
  return {palette,bits,slots,bytes:indices.length,bit,byte,shift,value,slot,type:palette[slot]}
}

export function schedule(dirty:number,busy:number){
  const count=Math.min(4,8-busy,dirty)
  return {count,waiting:dirty-count,outstanding:busy+count}
}

// Observe the +Z side of a 3 × 2 wall. The optional block sits one cell in front.
export function cpuWall(covered:boolean,merge:boolean){
  const cells=new Uint8Array(32*16*32)
  for(const x of range(3))for(const y of range(2))cells[pack(x,y,3)]=3
  if(covered)cells[pack(1,0,4)]=3
  const mesh=merge?runBinary(cells,0):runCulling(cells)
  const front=mesh.quads.filter(q=>q.axis===2&&q.slice===4&&q.key>0)
  const first=mesh.quads.indexOf(front[0])
  const rows=merge?runBinary(cells,first).rows:null
  return {front,total:mesh.total,vertices:mesh.total*4,indices:mesh.total*6,
    material:rows?.[266][0]??7,blocked:rows?.[277][0]??(covered?2:0),
    visible:rows?.[89][0]??0,after:rows?.[95][0]??0}
}

export function windowExample(x:number,z:number){
  const kept=(7-Math.abs(x))*(7-Math.abs(z))
  const from=[x-3,z-3],to=[x+3,z+3]
  // Pick a column of a newly arrived chunk when the window moved.
  const cx=x+Math.sign(x)*3,cz=z+Math.sign(z)*3
  const startX=cx*16,startZ=cz*16
  const heights=range(16).map(dx=>height(startX+dx,startZ,17))
  return {kept,changed:49-kept,from,to,cx,cz,startX,startZ,heights}
}

// Horizontal section at camera height. Camera at (7.5, 7.5, -0.5), 90° field of view.
// The boxes at Z = 1 are 16…32 units ahead. At distance d the cone extends ±d.
export function viewExample(cx:number,shadows:boolean) {
  const center=7.5+16*cx, left=center-8, right=center+8
  const visible=left<=7.5+32 && right>=7.5-32
  const inside=left>=7.5-16 && right<=7.5+16
  return {center,left,right,visible,inside,keep:visible||shadows}
}

export const benchmarkPhases=['Startup','Fill','Warmup','Motion','Edit']
export const suites=['Palette','World','Meshing','Binary','Visibility','Streaming','Scheduler','GpuMeshing']
export function testTarget(i:number){
  const suite=suites[i],gpu=suite==='GpuMeshing'
  return {gpu,name:'Voxel'+suite,command:gpu?'VoxelGpuTests':'VoxelTests '+suite}
}

export function launchExample(gpu:boolean,culling:boolean,benchmark:number,windowState:number){
  const flag=['','--benchmark','--benchmark-large'][benchmark]
  const args=[flag,gpu?'--gpu':'',culling?'--culling':''].filter(Boolean)
  const radius=benchmark===2?3:1
  const mode=culling?'Culling':'Greedy'
  const mesher=(gpu?'GPU ':'CPU ')+(gpu&&!culling?'Merge':mode)
  const canRender=windowState!==1, prepared=canRender&&windowState!==2
  return {args,radius,count:(2*radius)**2,mode,mesher,canRender,prepared}
}

// Camera in the center of cell (−4, 5, −2), looking along +X. Screen right points along −Z.
// The five middle-row pixel centers span slopes +1 … −1. The near plane
// lies inside the camera cell, so starting there visits the same cells.
export type SliceCell={x:number,y:number}
export const worldXZ=({x,y}:SliceCell)=>[x-4,y-6] as const
export function clickExample(pixel:number,place:boolean,material:number){
  const grid=range(9).map(()=>range(9).map(()=>0))
  for(const [x,z] of [[0,2],[0,0],[0,-2],[-2,-3]])grid[z+6][x+4]=3
  const slope=(2-pixel)/2
  const path=trace(grid,slope)
  const last=path[path.length-1]
  const hit=last.hit?last:null
  const previous=hit&&hit.prev>=0?path[path.length-2]:null
  const target=place?previous:hit
  const type=place?material:0
  const address=target?chunkInfo(...worldXZ(target)):null
  const edited=grid.map(row=>row.slice())
  if(target)edited[target.y][target.x]=type
  return {grid,slope,path,hit,previous,target,type,address,edited}
}
export type ClickExample=ReturnType<typeof clickExample>
