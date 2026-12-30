import {useLayoutEffect,useRef} from 'react'
import {animateVolume} from './motionScene'
import {volumeGL} from './volumeGL'
import {paintVolume,type Camera,type DrawOptions,type ScreenFace,type Volume} from './volume'

// Camera events, the playhead and ResizeObserver can all request the same
// frame. Keep one subscription per model and pick from the last painted pose.
export function useVolumeCanvas(model:Volume,camera:Camera,options:DrawOptions,animated=true){
  const canvas=useRef<HTMLCanvasElement>(null),hits=useRef<ScreenFace[]>([])
  const redraw=useRef<()=>void>(()=>{})
  const current=useRef({camera,options})
  const renderer=useRef<ReturnType<typeof volumeGL>>(undefined)
  useLayoutEffect(()=>{
    if(!canvas.current)return
    // Small teaching examples draw faster directly on their 2D canvas.
    const gpu=model.faces.length>1000?volumeGL(model.faces.length):undefined
    renderer.current=gpu
    return ()=>{gpu?.dispose();renderer.current=undefined}
  },[model])
  useLayoutEffect(()=>{
    const el=canvas.current
    if(!el)return
    let task=0,progress=1
    const draw=()=>{
      if(task)return
      task=requestAnimationFrame(()=>{
        task=0
        const {camera,options}=current.current
        hits.current=paintVolume(el,model,camera,{...options,progress},renderer.current)
      })
    }
    redraw.current=draw
    // The "before" view follows the shared camera, never the step animation.
    const watch=animated?null:new ResizeObserver(draw)
    watch?.observe(el)
    const release=animated?animateVolume(el,model.faces.length,t=>{progress=t;draw()}):()=>watch?.disconnect()
    return ()=>{cancelAnimationFrame(task);release()}
  },[model,animated])
  useLayoutEffect(()=>{
    current.current={camera,options}
    redraw.current()
  })
  return {canvas,hits}
}
