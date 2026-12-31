import {basis,dot,normals,type Camera} from './frameScene'
import {surfaceHeight,surfaceWidth} from './frameRaster'
import {cellIndex,side,terrainHeight,type Quad} from './frameVoxels'

export const chunkAt=(position:number)=>Math.floor(position/side)
export const chunkKey=(x:number,z:number)=>x+','+z
export const streamDefaults={seed:42,radius:2,greedy:true,culling:true,outline:true}
export type StreamSettings=typeof streamDefaults
export type Rectangle=Quad & {width:number,height:number,extent:number[]}

// mask is scratch storage for one face and one slice. Zero means no exposed face.
export function consumeMask(mask:Uint8Array,greedy:boolean,emit:(i:number,j:number,w:number,h:number,id:number)=>void){
  for(let j=0;j<side;j++)for(let i=0;i<side;i++){
    const start=j*side+i,id=mask[start]
    if(!id)continue
    let w=1,h=1
    while(greedy&&i+w<side&&mask[start+w]===id)w++
    while(greedy&&j+h<side){
      let k=0
      while(k<w&&mask[start+h*side+k]===id)k++
      if(k!==w)break
      h++
    }
    for(let row=0;row<h;row++)mask.fill(0,start+row*side,start+row*side+w)
    emit(i,j,w,h,id)
  }
}

export function buildStreamMesh(cx:number,cz:number,seed:number,greedy:boolean){
  const ox=cx*side,oz=cz*side,cells=new Uint8Array(side**3)
  for(let z=0;z<side;z++)for(let x=0;x<side;x++){
    const top=terrainHeight(ox+x,oz+z,seed)
    for(let y=0;y<top;y++){
      const depth=top-1-y
      cells[cellIndex(x,y,z)]=depth===0?(top<=3?4:3):depth<=2?2:1
    }
  }
  function solid(x:number,y:number,z:number){
    if(y<0||y>=side)return false
    return x>=0&&x<side&&z>=0&&z<side?!!cells[cellIndex(x,y,z)]:y<terrainHeight(ox+x,oz+z,seed)
  }
  const quads:Rectangle[]=[],mask=new Uint8Array(side*side),p=[0,0,0]
  let area=0
  normals.forEach(([dx,dy,dz],face)=>{
    const axis=face<2?2:face<4?1:0,u=axis===0?2:0,v=axis===1?2:1
    for(let slice=0;slice<side;slice++){
      p[axis]=slice
      for(let j=0;j<side;j++)for(let i=0;i<side;i++){
        p[u]=i
        p[v]=j
        const id=cells[cellIndex(p[0],p[1],p[2])]
        if(id&&!solid(p[0]+dx,p[1]+dy,p[2]+dz))mask[j*side+i]=id
      }
      consumeMask(mask,greedy,(i,j,width,height,material)=>{
        p[u]=i
        p[v]=j
        const extent=[1,1,1]
        extent[u]=width
        extent[v]=height
        area+=width*height
        quads.push({x:ox+p[0]+extent[0]/2,y:p[1]+extent[1]/2,z:oz+p[2]+extent[2]/2,
          face,id:-1,material,extent,width,height})
      })
    }
  })
  return {cx,cz,quads,area}
}

type Mesh=ReturnType<typeof buildStreamMesh>
export type ChunkWindow={cx:number,cz:number,radius:number,seed:number,greedy:boolean,
  meshes:Map<string,Mesh>,added:Set<string>,removed:string[],area:number,count:number}

export function streamWindow(previous:ChunkWindow|undefined,cx:number,cz:number,radius:number,seed:number,greedy:boolean):ChunkWindow{
  const reuse=previous&&previous.seed===seed&&previous.greedy===greedy
  if(reuse&&previous.cx===cx&&previous.cz===cz&&previous.radius===radius)return previous
  const meshes=new Map<string,Mesh>(),added=new Set<string>()
  let count=0,area=0
  for(let z=cz-radius;z<=cz+radius;z++)for(let x=cx-radius;x<=cx+radius;x++){
    const key=chunkKey(x,z),kept=reuse&&previous.meshes.get(key)
    const mesh=kept||buildStreamMesh(x,z,seed,greedy)
    if(!kept)added.add(key)
    meshes.set(key,mesh)
    area+=mesh.area
    count+=mesh.quads.length
  }
  // Retain only coordinates of evicted chunks for the last update's counters.
  const removed=previous?[...previous.meshes.keys()].filter(k=>!reuse||!meshes.has(k)):[]
  return {cx,cz,radius,seed,greedy,meshes,added,removed,area,count}
}

export const planeNames=['левая','правая','нижняя','верхняя','дальняя','ближняя']
const sy=1/Math.tan(25*Math.PI/180),sx=sy*surfaceHeight/surfaceWidth,eps=.00001
export function boxTest(camera:Camera,cx:number,cz:number,axes=basis(camera)){
  const outside=[0,0,0,0,0,0]
  for(let i=0;i<8;i++){
    const p=[(cx+(i&1))*side-camera.x,((i&2)?side:0)-camera.y,(cz+((i&4)?1:0))*side-camera.z]
    // Same view * reverse-Z projection as in FirstFrustum.cpp. Do not divide by w.
    const w=dot(p,axes.forward),x=dot(p,axes.right)*sx,y=dot(p,axes.up)*sy,z=.1*(100-w)/99.9
    if(x < -w-eps)outside[0]++
    if(x >  w+eps)outside[1]++
    if(y < -w-eps)outside[2]++
    if(y >  w+eps)outside[3]++
    if(z < -eps)outside[4]++
    if(z > w+eps)outside[5]++
  }
  return outside
}

export function drawWindow(cache:ChunkWindow,camera:Camera,culling:boolean,inspect:boolean){
  const axes=basis(camera),quads:Rectangle[]=[]
  const meshes=Array.from(cache.meshes,([key,mesh])=>{
    const outside=inspect?boxTest(camera,mesh.cx,mesh.cz,axes):[]
    const draw=!culling||!outside.includes(8)
    if(draw)quads.push(...mesh.quads)
    return {key,mesh,outside,draw}
  })
  return {meshes,quads,draws:meshes.filter(m=>m.draw).length}
}
