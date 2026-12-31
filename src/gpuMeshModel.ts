import {buildVolume,pack,uvAxes,type Point} from './volume'
import {meshPatch,onTop,sampleArea} from './meshPatch'
import type {OutputQuad} from './greedyTrace'

// The isolated patch touches the last +Z slice. Its optional neighbour
// at z=16 participates in visibility, but belongs to a different chunk.
const originZ=16-sampleArea.depth
export const directions=['Слева','Справа','Снизу','Сверху','Сзади','Спереди']
const corners=new Uint32Array([0,1,2,0,2,3])
type Rect={face:number,slice:number,u:number,v:number,w:number,h:number,mat:number}

// VoxelQuad.hlsli · PackQuad. A word describes a rectangle, not its vertices.
function packQuad({face,slice,u,v,w,h}:Rect,layer:number){
  return (u|v<<4|slice<<8|(w-1)<<12|(h-1)<<16|face<<20|layer<<23)>>>0
}

// Expand only for the illustration, using the shader's winding and corner IDs.
// The common viewer expects the positive boundary of a cell at slice + 1.
function expandQuad(word:number,mat:number,zOffset=originZ):OutputQuad{
  const face=word>>20&7,axis=face>>1,sign=face&1?1:-1
  const u=word&15,v=word>>4&15,w=(word>>12&15)+1,h=(word>>16&15)+1
  const slice=(word>>8&15)+(face&1)
  const [U,V]=uvAxes[axis],vertices=new Float32Array(32)
  for(let corner=0;corner<4;corner++){
    let du=Number(corner>=2),dv=Number(corner===1||corner===2)
    if(face===0)du=1-du
    if(face===2||face===5)[du,dv]=[dv,du]
    const p:Point=[0,0,0]
    p[axis]=slice
    p[U]=u+du*w
    p[V]=v+dv*h
    vertices.set([p[0]-.5,p[1]-.5,p[2]-zOffset-.5],corner*8)
  }
  return {axis,slice,u,v,w,h,key:sign*mat,vertices,indices:corners}
}

export function gpuSample(seed:number,blocks:number,cover:boolean,merge:boolean){
  const {ground,cells:patch,layerSet}=meshPatch(seed,blocks)
  const cells=new Uint8Array(32*16*32)
  // Reuse the lab's shader model for these opaque materials. The three
  // local palette entries stand for terrain, the tower, and the neighbour.
  for(const {point:[x,y,z],id} of patch)cells[pack(x,y,z+originZ)]=id===ground?1:2
  if(cover)cells[pack(1,0,16)]=3
  const volume=buildVolume(cells,false)
  const counts=Array<number>(6).fill(0)
  const units=volume.faces.map(({axis,sign,p,mat})=>{
    const [U,V]=uvAxes[axis],face=axis*2+Number(sign>0)
    counts[face]++
    return {face,slice:p[axis],u:p[U],v:p[V],w:1,h:1,mat}
  })
  const merged=volume.quads.map(({axis,sign,layer,u,v,w,h,mat})=>({
    face:axis*2+Number(sign>0),slice:layer,u,v,w,h,mat
  }))
  // Culling numbers single faces in row order within each partition.
  units.sort((a,b)=>a.face-b.face||a.slice-b.slice||a.mat-b.mat||a.v-b.v||a.u-b.u)
  const rects=merge?merged:units
  function encode(q:Rect){
    const tiles=layerSet[q.face===2?0:q.face===3?2:1]
    return packQuad(q,tiles[q.mat===1?ground:6])
  }
  const words=rects.map(encode)
  const quads=words.map((word,i)=>expandQuad(word,rects[i].mat))
  const squares=merge?units.map(q=>expandQuad(encode(q),q.mat)):quads
  const top=quads.filter(onTop)
  const inFront=(q:Rect)=>q.face===5&&q.slice===15&&q.mat===1
  const front=rects.filter(inFront),frontSquares=units.filter(inFront)
  // Blue context block outside the chunk. It never enters the draw command.
  const neighbor=cover?[0,1,2,3,5].map(face=>{
    const axis=face>>1,[U,V]=uvAxes[axis],p=[1,0,sampleArea.depth]
    const q={face,slice:p[axis],u:p[U],v:p[V],w:1,h:1,mat:3}
    return expandQuad(packQuad(q,0),3,0)
  }):[]
  const draw=[6,words.length,0,0]
  return {ground,blocks:patch,counts,squares,quads,stages:[squares,quads],top,front,frontSquares,
    neighbor,words,draw,triangles:draw[0]*draw[1]/3,solid:patch.length,hidden:patch.length*6-units.length}
}
export type GpuSample=ReturnType<typeof gpuSample>
