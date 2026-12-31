import {generateVolume} from './stageRunner'
import {buildStageMesh} from './stageMesh'

// Both lessons look at the same small cutout of the v5 generator. Its local
// coordinates are for the illustration, independent of the actual spawn point.
export const side=11
export function worldPatch(seed:number){
  const volume=generateVolume(8,{seed,firstX:-2,z:-215})
  const left=-31,back=-220
  const block=(x:number,y:number,z:number)=>volume.block(x+left,y,z+back)
  const towerX=7,towerZ=9
  let base=21
  while(base>5&&!block(towerX,base,towerZ))base--
  const added=(x:number,y:number,z:number,count:number)=>
    x===towerX&&z===towerZ&&y>base&&y<=base+count
  function mesh(count:number){
    const world={...volume,left:0,right:side-1,back:0,front:side-1,
      block(x:number,y:number,z:number){
        if(x<0||z<0||x>=side||z>=side)return 0
        return added(x,y,z,count)?6:block(x,y,z)
      }}
    const result=buildStageMesh(world,5,21,world.front,2)
    for(const face of result.faces)face.highlight=added(...face.p,count)
    return result
  }
  return {block,added,mesh,towerX,towerZ,base,volume,left,back}
}
