import {range} from './model'
import {island,type Point} from './island'

export type View='camera'|'mesh'|'raster'|'light'
export const initialView={
  mode:'camera' as View,angle:24,distance:12,ortho:false,sun:-35,lit:true,resolution:112,edges:true
}
const radians=(n:number)=>Math.PI*n/180

// The whole island is in front of the camera for the available distances.
// In perspective, 1 / distance varies linearly over a projected triangle.
export function camera({angle,distance,ortho}:typeof initialView,width:number,height:number){
  const c=Math.cos(radians(angle)),s=Math.sin(radians(angle))
  const h=Math.sin(radians(22)),v=Math.cos(radians(22))
  const towards:Point=[s*v,h,c*v]
  function project([x,y,z]:Point):Point{
    const forward=x*s+z*c,dy=y-.88
    const depth=distance-forward*v-dy*h
    const scale=height*(ortho?1.65/12:1.54/depth)
    return [width*.5+(x*c-z*s)*scale,height*.43-(dy*v-forward*h)*scale,ortho?-depth:1/depth]
  }
  function facing([nx,ny,nz]:Point,[x,y,z]:Point){
    const dot=nx*towards[0]+ny*towards[1]+nz*towards[2]
    return ortho?dot>0:distance*dot>nx*x+ny*(y-.88)+nz*z
  }
  return {project,facing}
}

// Small, deterministic software renderer. Sample once at each pixel centre.
export function renderIsland(settings:typeof initialView){
  const {mode,resolution,edges,lit,sun}=settings
  const width=mode==='raster'?resolution:960,height=width*5/8
  const rgba=new Uint8ClampedArray(width*height*4)
  const depth=new Float64Array(width*height).fill(-Infinity)
  const {project,facing}=camera(settings,width,height)
  const lightX=Math.sin(radians(sun))*.8,lightZ=Math.cos(radians(sun))*.8
  let pixels=0,fragments=0,triangles=0
  for(const face of island){
    if(!facing(face.normal,face.a))continue
    triangles++
    const [ax,ay,az]=project(face.a),[bx,by,bz]=project(face.b),[cx,cy,cz]=project(face.c)
    const area=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax)
    if(Math.abs(area)<1e-8)continue
    const left=Math.max(0,Math.ceil(Math.min(ax,bx,cx)-.5)),right=Math.min(width-1,Math.floor(Math.max(ax,bx,cx)-.5))
    const top=Math.max(0,Math.ceil(Math.min(ay,by,cy)-.5)),bottom=Math.min(height-1,Math.floor(Math.max(ay,by,cy)-.5))
    const [nx,ny,nz]=face.normal
    const light=Math.max(0,nx*lightX+ny*.6+nz*lightZ)
    const wire=mode==='mesh'&&edges
    const r=(face.color>>16)*(lit?.52+.65*light:1)
    const g=(face.color>>8&255)*(lit?.61+.51*light:1)
    const b=(face.color&255)*(lit?.76+.36*light:1)
    const line=1.1/Math.abs(area)
    const e1=line*Math.hypot(cx-bx,cy-by),e2=line*Math.hypot(ax-cx,ay-cy),e3=line*Math.hypot(bx-ax,by-ay)
    for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
      const u=((bx-x-.5)*(cy-y-.5)-(by-y-.5)*(cx-x-.5))/area
      const v=((cx-x-.5)*(ay-y-.5)-(cy-y-.5)*(ax-x-.5))/area
      const w=1-u-v
      if(u<0||v<0||w<0)continue
      fragments++
      const i=y*width+x,z=u*az+v*bz+w*cz
      if(z<=depth[i])continue
      if(depth[i]===-Infinity)pixels++
      depth[i]=z
      const edge=wire&&(u<e1||v<e2||w<e3)
      rgba[i*4]=edge?19:wire?.4*r+125:r
      rgba[i*4+1]=edge?62:wire?.36*g+150:g
      rgba[i*4+2]=edge?119:wire?.32*b+165:b
      rgba[i*4+3]=255
    }
  }
  return {width,height,rgba,pixels,fragments,triangles,total:island.length}
}

// A 4 × 4 mosaic mapped onto a parallel, screen-aligned square.
export const mosaic=[
  0x184b9e,0x236ee0,0x389ced,0x1f6ecd,
  0x37b3df,0xffcb49,0xffe786,0x52d3e4,
  0x29c3cf,0xfa7945,0xffad43,0x32b5d1,
  0x1265ab,0x108ba8,0x17a098,0x106d97
]
export const textureSize=4,screenSize=20
const clamp=(i:number)=>Math.min(textureSize-1,Math.max(0,i))
export const channels=(n:number)=>[n>>16,n>>8&255,n&255]
export function sampleColor(index:number,linear:boolean){
  const u=(index%screenSize+.5)/screenSize,v=(Math.floor(index/screenSize)+.5)/screenSize
  // Texel centres sit half a cell in from the edge. Clamp at the borders.
  const x=u*textureSize-.5,y=v*textureSize-.5
  const weights=new Map<number,number>()
  for(const dy of [0,1])for(const dx of [0,1]){
    const i=Math.floor(x)+dx,j=Math.floor(y)+dy
    const weight=linear?(1-Math.abs(x-i))*(1-Math.abs(y-j)):Number(Math.round(x)===i&&Math.round(y)===j)
    const k=clamp(j)*textureSize+clamp(i)
    if(weight>1e-10)weights.set(k,(weights.get(k)??0)+weight)
  }
  const samples=Array.from(weights,([id,weight])=>({id,weight,rgb:channels(mosaic[id])}))
  const rgb=range(3).map(i=>Math.round(samples.reduce((sum,s)=>sum+s.weight*s.rgb[i],0)))
  return {u,v,rgb,samples}
}

// Each pane covers a fraction of the colour already in the buffer.
export function glassLayers(blue:number,orange:number,nearFirst:boolean){
  const near={name:'Синее',color:'#165ceb',opacity:blue,x:62,y:22}
  const far={name:'Оранжевое',color:'#ff7914',opacity:orange,x:21,y:9}
  const [first,last]=nearFirst?[near,far]:[far,near]
  const layers=[{...first,share:first.opacity*(100-last.opacity)/100},{...last,share:last.opacity}]
  return {layers,background:(100-blue)*(100-orange)/100}
}

// Two sets of resources allow the CPU to start the next frame while the GPU
// works on this one. Reusing the older set requires that frame to be finished.
export function schedule(cpu:number,gpu:number,overlap:boolean){
  const frames:{start:number,submit:number,draw:number,end:number}[]=[]
  for(const i of range(4)){
    const previous=frames[i-1]
    const start=!previous?0:overlap?Math.max(previous.submit,frames[i-2]?.end??0):previous.end
    const submit=start+cpu,draw=Math.max(submit,previous?.end??0)
    frames.push({start,submit,draw,end:draw+gpu})
  }
  const interval=frames[3].end-frames[2].end
  return {frames,interval,fps:1000/interval,total:frames[3].end}
}
