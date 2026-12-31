import {cellIndex,cellCoords,type XYZ} from './blockGeneration'

// ChunkLod::Select uses the largest axis offset in chunk coordinates.
export function selectLod(offset:XYZ,previous:number,maxLevel=2){
  const d=Math.max(...offset.map(Math.abs))
  if(d<=2||(d===3&&previous===0))return 0
  if(d>=7||(d===6&&previous===2))return maxLevel
  return Math.min(maxLevel,1)
}
const region=(x:number,y:number,z:number)=>(x>>2)*16+(y>>2)*4+(z>>2)
const sides=[-256,256,-16,16,-1,1]
export function reduceChunk(source:Uint8Array,level:number,edits:number[]=[],firstY=0,endY=16){
  const cells=source.slice()
  if(!level||source.every(id=>id===source[0])||source.every(id=>id!==0&&id!==7&&id!==9))return cells
  const step=1<<level
  const detail=new Set(edits.map(i=>region(...cellCoords(i))))
  for(let x=0;x<16;x+=step)for(let y=0;y<16;y+=step)for(let z=0;z<16;z+=step){
    if(y<firstY||y+step>endY||detail.has(region(x,y,z)))continue
    let occupied=0,preserve=false
    const tops=new Uint8Array(10)
    for(let i=x;i<x+step;i++)for(let k=z;k<z+step;k++){
      let top=0
      for(let j=y;j<y+step;j++){
        const id=source[cellIndex(i,j,k)]
        if(id===6||id===9)preserve=true
        if(id){top=id;occupied++}
      }
      if(y+step<16&&source[cellIndex(i,y+step,k)]===6)preserve=true
      tops[top]++
    }
    if(preserve||!occupied)continue
    let winner=1
    for(let id=2;id<tops.length;id++)if(tops[id]>tops[winner])winner=id
    const coarse=2*occupied<step**3?0:winner
    for(let i=Math.max(x,1);i<Math.min(15,x+step);i++)
      for(let j=Math.max(y,1);j<Math.min(15,y+step);j++)
        for(let k=Math.max(z,1);k<Math.min(15,z+step);k++){
          const index=cellIndex(i,j,k)
          if(!sides.some(d=>source[index+d]===9))cells[index]=coarse
        }
  }
  return cells
}

// FilterReady on a strip of chunks. Outside this strip all neighbors are LOD 1.
export function filterReady(visible:number[],target:number[],loaded:boolean[]){
  const ready=new Set(loaded.flatMap((done,i)=>done?[i]:[]))
  let previous
  do{
    previous=ready.size
    for(const i of ready){
      for(const j of [i-1,i+1]){
        if(!ready.has(j)&&Math.abs(target[i]-(visible[j]??1))>1)ready.delete(i)
      }
    }
  }while(ready.size!==previous)
  return visible.map((v,i)=>ready.has(i)?target[i]:v)
}

// StreamBudget::Fit on an empty window centered in the nine-layer world.
// Sizes are bytes for the x64 build. SurfaceTile holds two ints,
// 44 bytes of WorldSettings and 256 SurfaceColumns of 18 bytes.
const KiB=1024,MiB=KiB**2,page=64*KiB,tileBytes=8+44+256*18
export type Budget={xz:number,y:number,ram:number,vram:number,gpuMesh:boolean,gpuGeneration:boolean}
export function fitWindow({xz,y,ram,vram,gpuMesh,gpuGeneration}:Budget){
  const layers=2*y+1,outerLayers=Math.min(9,layers+2)
  let radius=xz,ring=true
  function estimate(){
    const side=2*radius+1,outer=side+(ring?2:0)
    const entries=outer**2*(ring?outerLayers:layers),count=side**2*layers
    const overlap=(side+2)**2*(layers+2)
    const cpu=512*KiB+80*MiB+outer**2*(tileBytes+128)+entries*4*KiB+overlap*16*KiB+
      (gpuGeneration?32*page:0)+(gpuMesh?0:count*page)
    const video=2*MiB+(gpuGeneration?(49+entries)*page:0)+count*(gpuMesh?1:2)*page
    return {radius,ring,count,ram:cpu/MiB,vram:video/MiB,fits:cpu<=ram*MiB&&video<=vram*MiB}
  }
  const requested=estimate()
  let plan=requested
  while(!plan.fits&&(radius||ring)){
    if(ring)ring=false
    else radius--
    plan=estimate()
  }
  return {requested,plan}
}
