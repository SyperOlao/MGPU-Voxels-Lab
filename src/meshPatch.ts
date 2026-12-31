import type {OutputQuad} from './greedyTrace'
import type {Point} from './volume'
import {worldPatch} from './worldPatchModel'

// Both mesh lessons isolate the same patch, including its bottom face.
export const sampleArea={dx:-2,dz:-1,width:4,depth:2}
export const onTop=(q:OutputQuad)=>q.axis===1&&q.slice===1&&q.key>0
export function meshPatch(seed:number,blocks:number){
  const {base,towerX,towerZ,block,added,volume}=worldPatch(seed)
  const {dx,dz,width,depth}=sampleArea
  const ground=block(towerX,base,towerZ)
  const cells:{point:Point,id:number}[]=[]
  for(let z=0;z<depth;z++)for(let x=0;x<width;x++){
    const wx=towerX+dx+x,wz=towerZ+dz+z
    const id=block(wx,base,wz)
    if(id)cells.push({point:[x,0,z],id})
    for(let y=1;y<=blocks;y++)if(added(wx,base+y,wz,blocks))cells.push({point:[x,y,z],id:6})
  }
  return {ground,cells,layerSet:volume.layerSet}
}
