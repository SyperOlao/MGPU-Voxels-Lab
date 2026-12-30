import type {StageMesh} from './stageMesh'
import {renderStage} from './stageRender'

export const viewWidth=800,viewHeight=480
export const viewCamera={a:.71,b:.455,z:1,panX:0,panY:0}

export function referenceFrame(mesh:StageMesh){
  const pixels=new Uint8ClampedArray(viewWidth*viewHeight*4)
  renderStage(mesh,viewCamera,0,viewWidth,viewHeight,pixels,undefined,undefined,true)
  return new Uint32Array(pixels.buffer)
}

export function differentPixels(reference:Uint32Array,complete:Uint8ClampedArray){
  const frame=new Uint32Array(complete.buffer,complete.byteOffset,complete.length/4)
  let different=0
  for(let i=0;i<reference.length;i++)if(reference[i]!==frame[i])different++
  return different
}

export function chunkGroups(mesh:StageMesh){
  const groups=new Map<number,{id:number,x:number,y:number,z:number,faces:number}>()
  for(const {chunk:id,p, id:material} of mesh.faces){
    if(material===9)continue // water belongs to the final, global pass
    const group=groups.get(id)??{id,x:p[0]>>4,y:p[1]>>4,z:p[2]>>4,faces:0}
    group.faces++
    groups.set(id,group)
  }
  return [...groups.values()].sort((a,b)=>a.id-b.id)
}
export type Group=ReturnType<typeof chunkGroups>[number]
export type Plan=Map<number,1|2>

export function distribute(groups:Group[],weighted:boolean){
  const plan:Plan=new Map()
  const load={1:0,2:0}
  const order=weighted?[...groups].sort((a,b)=>b.faces-a.faces):groups
  for(const g of order){
    const gpu=load[1]<=load[2]?1:2
    plan.set(g.id,gpu)
    load[gpu]+=weighted?g.faces:1
  }
  return plan
}

export function payload(width:number,height:number){
  const plane=width*height*4
  return {plane,frame:2*plane,second:2*plane*60}
}

// The lab rasterizer stores the projection along the view axis. Larger is
// nearer. Map it to the lesson's conventional Z (smaller wins, 1 = empty).
export const displayZ=(d:number)=>Number.isFinite(d) ? .5-d/192 : 1

function drawDevice(mesh:StageMesh,plan:Plan,gpu:1|2){
  const count=viewWidth*viewHeight
  const pixels=new Uint8ClampedArray(4*count)
  const depth=new Float32Array(count),owner=new Int32Array(count)
  const {drawWater}=renderStage(mesh,viewCamera,0,viewWidth,viewHeight,pixels,depth,owner,true,
    {accept:f=>plan.get(f.chunk)===gpu,deferWater:true})
  return {pixels,depth,owner,drawWater}
}

export function renderPair(mesh:StageMesh,plan:Plan){
  const a=drawDevice(mesh,plan,1),b=drawDevice(mesh,plan,2)
  const size=viewWidth*viewHeight
  // Preserve the local results. Use the second rasterizer's scratch space
  // for the composed depth and colour before its single sorted water pass.
  const second={pixels:b.pixels.slice(),depth:b.depth.slice(),owner:b.owner.slice()}
  const firstColor=new Uint32Array(a.pixels.buffer),combined=new Uint32Array(b.pixels.buffer)
  const ownership=new Uint8ClampedArray(size*4)
  const flat=b.pixels.slice(),flatColor=new Uint32Array(flat.buffer)
  let overlap=0,wrong=0,best=-1,example=-1
  for(let i=0;i<size;i++){
    const left=a.owner[i]>=0,right=b.owner[i]>=0
    if(!left&&!right)continue
    const first=a.depth[i]>b.depth[i]
    if(left&&right){
      overlap++
      if(first)wrong++
      const x=i%viewWidth,y=Math.floor(i/viewWidth)
      // Prefer a clearly different pair of colours near the middle of the scene.
      const contrast=Math.abs(a.pixels[4*i]-b.pixels[4*i])+Math.abs(a.pixels[4*i+1]-b.pixels[4*i+1])
      const score=(first?1000:0)+contrast+200-Math.hypot(x-viewWidth/2,y-viewHeight/2)*.4
      if(score>best){best=score;example=i}
    }
    if(!right)flatColor[i]=firstColor[i]
    if(first){
      combined[i]=firstColor[i]
      b.depth[i]=a.depth[i]
      b.owner[i]=a.owner[i]
    }
    const j=i*4,light=.36+(b.pixels[j]+2*b.pixels[j+1]+b.pixels[j+2])/780
    ownership[j]=(first?60:26)*light
    ownership[j+1]=(first?134:194)*light
    ownership[j+2]=(first?255:163)*light
    ownership[j+3]=255
  }
  const opaque={pixels:b.pixels.slice(),depth:b.depth.slice(),owner:b.owner.slice()}
  b.drawWater()
  if(example<0)example=opaque.owner.findIndex(id=>id>=0)
  return {first:{pixels:a.pixels,depth:a.depth,owner:a.owner},second,opaque,flat,ownership,complete:b.pixels,example,overlap,wrong}
}
export type Pair=ReturnType<typeof renderPair>

export function depthImage(depth:Float32Array){
  const pixels=new Uint8ClampedArray(4*depth.length)
  for(let i=0;i<depth.length;i++)if(Number.isFinite(depth[i])){
    const shade=255*(displayZ(depth[i])-.26)*2
    pixels[i*4]=shade*.86
    pixels[i*4+1]=shade
    pixels[i*4+2]=shade+26
    pixels[i*4+3]=255
  }
  return pixels
}
