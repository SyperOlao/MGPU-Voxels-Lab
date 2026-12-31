import {useState} from 'react'
import {MapWalk,type WalkPlayer} from './mapWalk'
import {startMoments} from './startModel'
import {StartVisual} from './startVisual'

export function StartWalk({gpu,setGpu,...player}:WalkPlayer & {gpu:boolean,setGpu:(gpu:boolean)=>void}){
  const [failed,setFailed]=useState(false)
  const moments=startMoments(gpu,failed).map(moment=>{
    const {id}=moment
    const value=id==='file'?'cmdLine = "'+(gpu?'--gpu':'')+'"':
      id==='options'?'options.gpu = '+gpu:id==='app'?'theApp.options_.gpu = '+gpu:'Initialize() → '+!failed
    return {...moment,value,file:'Source.cpp' as const,from:id==='file'?7:17,to:id==='file'?8:22,
      error:failed&&(id==='init'||id==='outcome')}
  })
  return <MapWalk {...player} kind="start" number="01" title="Что происходит при запуске MGPU-Voxels?" moments={moments}>
    {({id},pick)=><StartVisual scene={id} gpu={gpu} failed={failed} setGpu={setGpu}
      setFailed={value=>{player.play(false);setFailed(value)}} pick={pick}/>}
  </MapWalk>
}
