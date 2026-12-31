import {basis,clip,corners,dot,faces,normals,project,sampleCrate,uv,type Camera} from './frameScene'
import {createSurface,rasterize,type Sampler} from './frameRaster'

export const side=8,across=3
export const voxelDefaults={grid:4,gap:true,layers:4,hideInside:true,seed:42,checkBorders:true,spread:false}
export type VoxelSettings=typeof voxelDefaults
export function startCamera(stage:number):Camera{
  if(stage>=9)return {x:4,y:11,z:4,yaw:0,pitch:-35}
  const k=stage===6?1:stage===7?1.6:4
  return {x:5*k,y:6*k,z:-8*k,yaw:-32,pitch:-36}
}

export function instancePosition(id:number,grid:number,gap:boolean){
  const column=id%grid,row=Math.floor(id/grid),center=(grid-1)/2,step=gap?1.35:1
  return {column,row,x:(column-center)*step,z:(row-center)*step}
}

export const cellIndex=(x:number,y:number,z:number)=>x+side*(z+side*y)
function anchor(x:number,z:number,seed:number){
  // Match unsigned 32-bit multiplication and logical shifts in FirstWorld.cpp.
  const n=Math.imul(x,73856093)^Math.imul(z,19349663)^Math.imul(seed,83492791)
  return 1+(Math.imul(n^(n>>>13),2654435761)>>>16)%side
}
export function terrainHeight(wx:number,wz:number,seed:number){
  const period=5,x=Math.floor(wx/period),z=Math.floor(wz/period),u=wx-x*period,v=wz-z*period
  const a=anchor(x,z,seed)*(period-u)+anchor(x+1,z,seed)*u
  const b=anchor(x,z+1,seed)*(period-u)+anchor(x+1,z+1,seed)*u
  return Math.round((a*(period-v)+b*v)/(period*period))
}

export function generate(world:boolean,{seed,layers}:VoxelSettings){
  const width=world?across:1
  const chunks=Array.from({length:width*width},(_,id)=>{
    const cx=id%width,cz=Math.floor(id/width)
    const blocks=new Uint8Array(side**3)
    const heights=new Uint8Array(side**2)
    for(let z=0;z<side;z++)for(let x=0;x<side;x++){
      const height=world?terrainHeight(cx*side+x,cz*side+z,seed):layers
      heights[x+z*side]=height
      for(let y=0;y<height;y++){
        const depth=height-1-y
        blocks[cellIndex(x,y,z)]=depth===0?(world&&height<=3?4:3):depth<=2?2:1
      }
    }
    return {cx,cz,blocks,heights}
  })
  function get(x:number,y:number,z:number){
    if(x<0||y<0||z<0||x>=width*side||y>=side||z>=width*side)return 0
    const id=Math.floor(z/side)*width+Math.floor(x/side)
    return chunks[id].blocks[cellIndex(x%side,y,z%side)]
  }
  return {width,chunks,get}
}

export type Quad={x:number,y:number,z:number,face:number,material:number,id:number,
  extent?:number[],width?:number,height?:number}
type Mesh={cx:number,cz:number,first:number,count:number,heights:Uint8Array}
export function buildVoxels(stage:number,settings:VoxelSettings){
  const quads:Quad[]=[],meshes:Mesh[]=[]
  if(stage===6){
    const blocks=settings.grid**2
    for(let id=0;id<blocks;id++){
      const {x,z}=instancePosition(id,settings.grid,settings.gap)
      for(let face=0;face<6;face++)quads.push({x,y:0,z,face,material:0,id})
    }
    return {quads,meshes,blocks,draws:1,seams:0,internal:0}
  }
  const world=stage===8,{width,chunks,get}=generate(world,settings)
  const center=side*width/2,vertical=(world?side:settings.layers)/2
  // Separating blocks or chunks is a display transform, applied after testing neighbors.
  const gap=settings.spread?(world?1.5:.14):0
  let blocks=0,seams=0,internal=0
  chunks.forEach(({cx,cz,heights,blocks:cells},id)=>{
    const first=quads.length*6
    for(let y=0;y<side;y++)for(let z=0;z<side;z++)for(let x=0;x<side;x++){
      const material=cells[cellIndex(x,y,z)]
      if(!material)continue
      blocks++
      const wx=cx*side+x,wz=cz*side+z
      for(let face=0;face<6;face++){
        const [dx,dy,dz]=normals[face]
        const neighbor=get(wx+dx,y+dy,wz+dz)
        const outside=x+dx<0||x+dx>=side||z+dz<0||z+dz>=side
        if(neighbor){
          if(outside)seams++
          else internal++
        }
        if(neighbor&&(world?(!outside||settings.checkBorders):settings.hideInside))continue
        quads.push({
          x:wx+.5-center+gap*(world?cx-1:x+.5-center),
          y:y+.5-vertical+gap*(world?0:y+.5-vertical),
          z:wz+.5-center+gap*(world?cz-1:z+.5-center),
          face,material,id
        })
      }
    }
    meshes.push({cx,cz,heights,first,count:quads.length*6-first})
  })
  return {quads,meshes,blocks,draws:meshes.filter(m=>m.count).length,seams,internal}
}

export type VoxelModel=ReturnType<typeof buildVoxels>
const colors=[[0,0,0],[.58,.61,.68],[.77,.49,.30],[.52,.90,.31],[1,.84,.53]]
const samplers:Sampler[]=colors.map((color,id)=>{
  if(id===0)return sampleCrate
  const pixels=Array.from({length:256},(_,i)=>{
    const x=i%16,y=Math.floor(i/16)
    const grain=x===0||y===0?175:207+(x*17+y*31+x*y*7)%49
    return color.map(c=>c*grain/255)
  })
  return (u,v)=>pixels[Math.floor((v-Math.floor(v))*16)*16+Math.floor((u-Math.floor(u))*16)]
})
const rim=[1,.94,.18]
const highlighted:Sampler[]=samplers.map(sample=>(u,v)=>Math.min(u,v,1-u,1-v)<.075?rim:sample(u,v))
const faceOffsets=faces.map(face=>face.map((index,k)=>{
  const [x,y,z]=corners[index]
  return {x:x*.5,y:y*.5,z:z*.5,u:uv[k][0],v:uv[k][1]}
}))

export function previewVoxels(model:{quads:Quad[],meshes:readonly unknown[]},camera:Camera,selected=-1,outline=false,focus?:Quad){
  const surface=createSurface(false,[.52,.79,.98])
  const {forward,up,right}=basis(camera)
  const crates=!model.meshes.length
  const a=25*Math.PI/180,light=[Math.sin(a),crates?.8:1.25,-Math.cos(a)]
  const ambient=crates?.28:.45
  const shades=normals.map(n=>ambient+(1-ambient)*Math.max(0,dot(n,light)/Math.hypot(...light)))
  for(const q of model.quads){
    // Chunk and world use D3D12_CULL_MODE_BACK. The face plane is half a block
    // from its center. This view-dependent test does not change the mesh counts.
    if(!crates){
      const [nx,ny,nz]=normals[q.face]
      if((camera.x-q.x)*nx+(camera.y-q.y)*ny+(camera.z-q.z)*nz<=.5)continue
    }
    const w=q.width??1,h=q.height??1,scale=q.extent
    const vertices=faceOffsets[q.face].map(p=>{
      const x=q.x-camera.x+p.x*(scale?.[0]??1),y=q.y-camera.y+p.y*(scale?.[1]??1),z=q.z-camera.z+p.z*(scale?.[2]??1)
      return {x:x*right[0]+y*right[1]+z*right[2],y:x*up[0]+y*up[1]+z*up[2],
        z:x*forward[0]+y*forward[1]+z*forward[2],u:p.u*w,v:p.v*h}
    })
    let poly=vertices
    if(poly.some(p=>p.z<.1))poly=clip(poly,.1,true)
    if(poly.some(p=>p.z>100))poly=clip(poly,100,false)
    if(poly.length<3)continue
    const points=poly.map(project)
    const shade=shades[q.face]*(selected<0||selected===q.id?1:.52)
    const texel=(q.id===selected&&selected>=0?highlighted:samplers)[q.material]
    const sample:Sampler=outline?(u,v)=>q===focus?rim:Math.min(u,v,w-u,h-v)<.043?border:texel(u,v):texel
    for(let k=1;k+1<points.length;k++){
      rasterize(surface,points[0],points[k],points[k+1],shade,true,false,sample)
    }
  }
  return surface.rgba
}
const border=[.06,.14,.21]
