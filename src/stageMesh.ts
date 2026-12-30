import {minY,StageVolume} from './stageRunner'
import type {Point} from './volume'

export type StageFace={
  p:Point,axis:number,sign:number,id:number,layer:number,light:number,chunk:number,highlight:boolean
}

// Coordinates stay in world space, including on the negative side of an axis.
// Clipping opens new faces without changing the block data used by Raycast.
export function buildStageMesh(world:StageVolume,low:number,high:number,front:number,pass:number,oreOnly=false,
                               active?:(x:number,y:number,z:number)=>boolean) {
  const {left,right,back,block,visible,layerSet}=world
  const faces:StageFace[]=[],water:number[]=[],chunks=new Set<number>()
  const counts=Array<number>(10).fill(0)
  let top=low,solid=0
  function get(x:number,y:number,z:number){
    if(y<low||y>high||z>front)return 0
    const id=block(x,y,z)
    if((oreOnly&&id!==8)||(id===9&&pass<2)||(id===7&&pass<1))return 0
    return id
  }
  // Light from the upper left. Short shadow rays give the tunnels, tree
  // crowns and ledges relief even when the camera is facing the cut directly.
  function lighting(p:Point,axis:number,sign:number,id:number){
    const a=p[0]+(axis===0?sign:0),b=p[1]+(axis===1?sign:0),c=p[2]+(axis===2?sign:0)
    let light=axis===1?(sign===1?1.13:.56):axis===0?(sign===1?.75:.93):sign===1?.96:.81
    if(id===5)light=Math.min(.99,light)
    if(id===9)return light
    for(let i=1;i<=16;i++){
      const m=get(a-Math.floor(i*.48),b+i,c+Math.floor(i*.32))
      if(m&&m!==9){
        light*=m===7?.81:.59+Math.min(.2,i*.016)
        break
      }
    }
    if(get(a,b,c)===9)light*=.77
    // Keep the grid of voxels legible even at a distance.
    return light*(.97+((p[0]*73^p[1]*39^p[2]*57)&7)*.009)
  }
  function emit(p:Point,axis:number,sign:number,id:number,chunk:number) {
    const layer=layerSet[axis===1?1+sign:1][id]
    // When a block disappears, outline the newly exposed wall of the void.
    const highlight=!!active&&(active(...p)||active(p[0]+(axis===0?sign:0),p[1]+(axis===1?sign:0),p[2]+(axis===2?sign:0)))
    faces.push({p,axis,sign,id,layer,chunk,highlight,light:lighting(p,axis,sign,id)})
    if(id===9)water.push(...p,axis*2+Number(sign>0))
  }
  for(let z=back;z<=front;z++)for(let y=low;y<=high;y++)for(let x=left;x<=right;x++){
    const id=get(x,y,z)
    if(!id)continue
    solid++
    counts[id]++
    top=Math.max(top,y)
    const chunk=((x>>4)-(left>>4))+4*((z>>4)-(back>>4))+12*((y>>4)-(minY>>4))
    chunks.add(chunk)
    const rule=visible[id]
    let p:Point|undefined
    if(rule[get(x-1,y,z)])emit(p??=[x,y,z],0,-1,id,chunk)
    if(rule[get(x+1,y,z)])emit(p??=[x,y,z],0,1,id,chunk)
    if(rule[get(x,y-1,z)])emit(p??=[x,y,z],1,-1,id,chunk)
    if(rule[get(x,y+1,z)])emit(p??=[x,y,z],1,1,id,chunk)
    if(rule[get(x,y,z-1)])emit(p??=[x,y,z],2,-1,id,chunk)
    if(rule[get(x,y,z+1)])emit(p??=[x,y,z],2,1,id,chunk)
  }
  const liquid=faces.filter(f=>f.id===9)
  const packed=new Int32Array(water)
  const order=(direction:Point)=>world.waterOrder3D(packed,direction)
  return {faces,liquid,order,counts,solid,chunks:chunks.size,world,low,top,front}
}
export type StageMesh=ReturnType<typeof buildStageMesh>
