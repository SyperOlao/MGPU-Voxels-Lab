import texture from '../examples/FirstTexture.cpp?raw'
import light from '../examples/FirstLight.cpp?raw'
import {createSurface,rasterize,surfaceHeight,surfaceWidth} from './frameRaster'

// Keep the illustrated artwork, face winding and normals tied to the downloaded C++.
function rows(source:string,name:string){
  const block=source.split(name+'[')[1].split('= {')[1].split('};')[0]
  return [...block.matchAll(/\{([^{}]+)\}/g)].map(m=>m[1].split(',').map(Number))
}
const palette=rows(texture,'palette').map(color=>color.map(c=>c/255))
const crate=[...texture.matchAll(/"([0-5]{16})"/g)].map(match=>[...match[1]].map(n=>palette[+n]))
export const crateStart=texture.split(/\r?\n/).findIndex(line=>/"[0-5]{16}"/.test(line))+1
export const corners=rows(texture,'corners'),faces=rows(texture,'faces'),uv=rows(texture,'const float uv')
export const normals=rows(light,'normals')
const frac=(x:number)=>x-Math.floor(x)
export const sampleCrate=(u:number,v:number)=>crate[Math.floor(frac(v)*16)][Math.floor(frac(u)*16)]
const sampleUv=(u:number,v:number)=>[frac(u),frac(v),.16]
export function crateImage(){
  const data=new Uint8ClampedArray(16*16*4)
  crate.forEach((row,y)=>row.forEach((color,x)=>data.set(color.map(v=>255*v),4*(16*y+x))))
  return new ImageData(data,16,16)
}

export const home={x:0,y:0,z:-5,yaw:0,pitch:0}
export type Camera=typeof home
export const initialScene={camera:home,angle:35,sun:-25,ambient:.28,tiles:1,uv:false,warm:false}
export type Scene=typeof initialScene
const rad=Math.PI/180
export function turn(camera:Camera,dx:number,dy:number){
  return {...camera,yaw:camera.yaw+.2*dx,pitch:Math.max(-85,Math.min(85,camera.pitch-.2*dy))}
}
export function basis(camera:Camera){
  const y=camera.yaw*rad,p=camera.pitch*rad
  const sy=Math.sin(y),cy=Math.cos(y),sp=Math.sin(p),cp=Math.cos(p)
  return {forward:[sy*cp,sp,cy*cp],right:[cy,0,-sy],up:[-sy*sp,cp,-cy*sp]}
}
export function fly(camera:Camera,keys:ReadonlySet<string>,seconds:number,walk=false):Camera{
  const longitudinal=+keys.has('W')-Number(keys.has('S'))
  const lateral=+keys.has('D')-Number(keys.has('A'))
  if(!longitudinal&&!lateral)return camera
  const {forward,right}=basis(walk?{...camera,pitch:0}:camera)
  const step=(walk?8:3)*Math.min(.05,Math.max(0,seconds))/Math.hypot(longitudinal,lateral)
  const delta=(i:number)=>step*(forward[i]*longitudinal+right[i]*lateral)
  return {...camera,x:camera.x+delta(0),y:camera.y+delta(1),z:camera.z+delta(2)}
}

export const dot=(a:number[],b:number[])=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
function model([x,y,z]:number[],angle:number){
  const yaw=angle*rad,tilt=-24*rad
  const z1=z*Math.cos(yaw)-x*Math.sin(yaw)
  return [x*Math.cos(yaw)+z*Math.sin(yaw),y*Math.cos(tilt)-z1*Math.sin(tilt),y*Math.sin(tilt)+z1*Math.cos(tilt)]
}
export function lighting({angle,sun,ambient}:Scene){
  const toLight=[Math.sin(sun*rad),.8,-Math.cos(sun*rad)]
  return normals.map(normal=>{
    const diffuse=Math.max(0,dot(model(normal,angle),toLight)/Math.hypot(...toLight))
    return {diffuse,shade:ambient+(1-ambient)*diffuse}
  })
}

// Clip in view space before dividing by Z. The camera can fly through a face.
type Point={x:number,y:number,z:number,u:number,v:number}
export function clip(poly:Point[],z:number,near:boolean){
  const out:Point[]=[]
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length]
    const inside=(p:Point)=>near?p.z>=z:p.z<=z
    if(inside(a))out.push(a)
    if(inside(a)!==inside(b)){
      const t=(z-a.z)/(b.z-a.z),mix=(a:number,b:number)=>a+t*(b-a)
      out.push({x:mix(a.x,b.x),y:mix(a.y,b.y),z,u:mix(a.u,b.u),v:mix(a.v,b.v)})
    }
  }
  return out
}
const focal=surfaceHeight/(2*Math.tan(25*rad))
export function project({x,y,z,u,v}:Point){
  return {x:surfaceWidth/2+x*focal/z,y:surfaceHeight/2-y*focal/z,w:z,attr:[u,v]}
}

export function previewScene(scene:Scene,lit=true){
  const {angle,tiles,camera}=scene
  const {forward,up,right}=basis(camera)
  const surface=createSurface(scene.warm)
  const view=corners.map(corner=>{
    const [x,y,z]=model(corner,angle)
    const p=[x-camera.x,y-camera.y,z-camera.z]
    return {x:dot(p,right),y:dot(p,up),z:dot(p,forward)}
  })
  const brightness=lighting(scene)
  faces.forEach((face,i)=>{
    const shade=scene.uv?1:lit?brightness[i].shade:[.9,.9,1,1,.62,.62][i]
    const vertices=face.map((index,k)=>({...view[index],u:tiles*uv[k][0],v:tiles*uv[k][1]}))
    const polygon=clip(clip(vertices,.1,true),100,false).map(project)
    for(let n=1;n<polygon.length-1;n++){
      rasterize(surface,polygon[0],polygon[n],polygon[n+1],shade,true,false,scene.uv?sampleUv:sampleCrate)
    }
  })
  return surface.rgba
}
