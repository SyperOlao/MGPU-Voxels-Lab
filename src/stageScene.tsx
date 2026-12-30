import {useLayoutEffect,useMemo,useRef} from 'react'
import {revealBuffer} from './motionScene'
import {between,ease} from './stepTiming'
import {Focus,Minus,Plus,RotateCcw} from 'lucide-react'
import {blocks} from './world'
import {Stage,StageVolume,Section} from './stageRunner'
import {BlockReadout} from './stageSlice'
import {buildStageMesh} from './stageMesh'
import {Orbit,pickStagePixel,renderStage} from './stageRender'
import {landscapeGL} from './landscapeGL'
import type {Point} from './volume'
import type {StageStep} from './stageTrace'

type Props={
  stage:Stage,world:StageVolume,section:Section,low:number,high:number,front:number,
  mode:number,pass:number,oreOnly:boolean,x:number,y:number,pick:(p:Point,ctrl:boolean)=>void
  step?:StageStep,pause?:()=>void
}
const clamp=(n:number,min:number,max:number)=>Math.min(max,Math.max(min,n))
const format=(n:number)=>n.toLocaleString('ru-RU')
const pitch=(n:number)=>clamp(n,-1.54,1.54)
type Frame=Pick<ReturnType<typeof renderStage>,'project'|'scale'|'pick'>

function marker(ctx:CanvasRenderingContext2D,frame:Frame,point:Point,ray:boolean,r:number,time=1) {
  const [x,target]=frame.project(point)
  const y=ray?target*ease(between(time,.1,.76)):target
  ctx.save()
  ctx.lineWidth=1.8*r
  if(ray){
    ctx.beginPath()
    ctx.moveTo(x,0);ctx.lineTo(x,y)
    ctx.strokeStyle='#ffffffaa';ctx.lineWidth=3.2*r;ctx.stroke()
    ctx.lineWidth=1.8*r;ctx.strokeStyle='#c13a2e'
    ctx.setLineDash([6*r,4*r]);ctx.stroke();ctx.setLineDash([])
  }
  ctx.beginPath()
  ctx.arc(x,y,clamp(frame.scale*.44,4*r,10*r)+Math.sin(Math.PI*time)*3*r,0,Math.PI*2)
  ctx.strokeStyle='white';ctx.fillStyle='#ed4351';ctx.shadowColor='#172443cc';ctx.shadowBlur=4*r
  ctx.fill();ctx.stroke()
  ctx.restore()
}

export function StageScene({stage,world,section:s,low,high,front,mode,pass,oreOnly,x,y,pick,step,pause}:Props){
  const mesh=useMemo(()=>{
    const result=buildStageMesh(world,low,high,front,pass,oreOnly,step?.highlight)
    if(step)result.top=high
    return result
  },[world,low,high,front,pass,oreOnly,step])
  const home:Orbit={a:stage===7?.64:.42,b:stage===7?.55:.35,z:1,panX:0,panY:0}
  const camera=useRef(home),redraw=useRef<()=>void>(()=>{})
  const layer=useRef<HTMLCanvasElement|null>(null)
  const renderer=useRef<ReturnType<typeof landscapeGL>>(undefined)
  const move=(next:Orbit)=>{
    camera.current=next
    redraw.current()
  }
  const canvas=useRef<HTMLCanvasElement>(null),frame=useRef<Frame|null>(null)
  const buffers=useRef<{bitmap:ImageData,depth:Float32Array<ArrayBuffer>,owner:Int32Array<ArrayBuffer>}|null>(null)
  const drag=useRef<{x:number,y:number,id:number,pan:boolean,cam:Orbit,moved:boolean}|null>(null)
  const z=s.z,selected:Point=[x,y,z]
  const location=useRef({step,point:selected,from:selected})
  const loaded=s.present(x),id=s.block(x,y)
  const showMarker=loaded&&(!oreOnly||id===8)
  const zoom=(factor:number)=>{
    const c=camera.current
    const z=clamp(c.z*factor,.48,5),k=z/c.z
    move({...c,z,panX:c.panX*k,panY:c.panY*k})
  }
  function focus(){
    const el=canvas.current,image=frame.current
    if(!el||!image)return
    const [u,v]=image.project(selected)
    const cam=camera.current
    const z=Math.max(2.4,cam.z),k=z/cam.z
    move({...cam,z,panX:(cam.panX+.5-u/el.width)*k,panY:(cam.panY+.5-v/el.height)*k})
  }
  // Keep the 2D canvas for the marker and step wipe. The texture layer is
  // composited directly, without copying a full colour/depth map back to JS.
  useLayoutEffect(()=>{
    const surface=layer.current??=document.createElement('canvas')
    const gl=landscapeGL(surface,mesh,false)
    renderer.current=gl
    const lost=()=>{renderer.current=undefined;redraw.current()}
    surface.addEventListener('webglcontextlost',lost)
    return ()=>{
      surface.removeEventListener('webglcontextlost',lost)
      renderer.current=undefined
      gl?.dispose()
    }
  },[mesh])
  useLayoutEffect(()=>{
    const el=canvas.current!
    const ctx=el.getContext('2d')!
    let task=0
    let unregister:(()=>void)|undefined
    const from=step===location.current.step?location.current.from:location.current.point
    location.current={step,point:[x,y,z],from}
    const render=()=>{
      task=0
      const cam=camera.current,surface=layer.current!,gl=renderer.current
      const width=el.clientWidth,height=el.clientHeight
      if(!width||!height)return
      const r=!gl&&drag.current?.moved
        ?Math.min(1,Math.sqrt(480000/(width*height*Math.max(1,cam.z))))
        :Math.min(2,Math.sqrt(2200000/(width*height)))
      const w=Math.round(width*r),h=Math.round(height*r)
      if(el.width!==w||el.height!==h){el.width=w;el.height=h}
      if(gl&&(surface.width!==w||surface.height!==h)){surface.width=w;surface.height=h}
      const projection=gl?.draw(cam,mode,w,h)
      let view:Frame
      if(projection){
        ctx.clearRect(0,0,w,h)
        ctx.drawImage(surface,0,0)
        view={...projection,pick:(u,v)=>u<0||u>=w||v<0||v>=h?undefined:pickStagePixel(mesh,projection,u,v)}
      }else{
        if(!buffers.current||buffers.current.bitmap.width!==w||buffers.current.bitmap.height!==h)
          buffers.current={bitmap:ctx.createImageData(w,h),depth:new Float32Array(w*h),owner:new Int32Array(w*h)}
        const {bitmap,depth,owner}=buffers.current
        view=renderStage(mesh,cam,mode,w,h,bitmap.data,depth,owner)
        ctx.putImageData(bitmap,0,0)
      }
      frame.current=view
      const onRay=step?step.ray&&step.point[0]===x&&step.point[1]===y&&step.point[2]===z:stage===8
      unregister?.()
      if(step){
        unregister=revealBuffer(el,step,time=>{
          const k=ease(between(time,.1,.75))
          const point:Point=onRay?[x,y,z]:[from[0]+k*(x-from[0]),from[1]+k*(y-from[1]),from[2]+k*(z-from[2])]
          if(showMarker&&mesh.solid)marker(ctx,view,point,onRay,r,time)
        })
      }else if(showMarker&&mesh.solid)marker(ctx,view,[x,y,z],onRay,r)
    }
    const draw=()=>{if(!task)task=requestAnimationFrame(render)}
    redraw.current=draw
    const resize=new ResizeObserver(draw)
    resize.observe(el)
    draw()
    return ()=>{resize.disconnect();cancelAnimationFrame(task);unregister?.()}
  },[mesh,mode,x,y,z,stage,showMarker,step])
  function endDrag(){
    if(drag.current?.moved&&!renderer.current)redraw.current()
    drag.current=null
  }
  const special=stage===6?3:stage===7?8:9
  return <div className="stageModel">
    <div className="labCanvas">
      <canvas ref={canvas} tabIndex={0} aria-label={'3D-модель. '+(id===undefined?'Чанк не загружен':blocks[id])+
        ' · ('+selected.join(', ')+'). Стрелки поворачивают камеру, плюс и минус меняют масштаб.'}
        onPointerDown={e=>{
          if(e.button!==0||!e.isPrimary)return
          pause?.()
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,cam:camera.current,pan:e.shiftKey,moved:false}
        }}
        onPointerMove={e=>{
          const d=drag.current
          if(!d||d.id!==e.pointerId)return
          const dx=e.clientX-d.x,dy=e.clientY-d.y
          if(Math.hypot(dx,dy)>4)d.moved=true
          if(!d.moved)return
          move(d.pan?{...d.cam,panX:d.cam.panX+dx/e.currentTarget.clientWidth,panY:d.cam.panY+dy/e.currentTarget.clientHeight}:
            {...d.cam,a:d.cam.a+dx*.009,b:pitch(d.cam.b+dy*.008)})
        }}
        onLostPointerCapture={endDrag}
        onPointerUp={e=>{
          const d=drag.current,el=e.currentTarget
          if(!d||d.id!==e.pointerId)return
          endDrag()
          if(d.moved)return
          const rect=el.getBoundingClientRect()
          const face=frame.current?.pick((e.clientX-rect.left)*el.width/rect.width,(e.clientY-rect.top)*el.height/rect.height)
          if(face)pick(face.p,e.ctrlKey)
        }}
        onKeyDown={e=>{
          if(e.ctrlKey||e.metaKey||e.altKey)return
          if(e.key.startsWith('Arrow')){
            e.preventDefault()
            const cam=camera.current
            const dx=Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft')
            const dy=Number(e.key==='ArrowUp')-Number(e.key==='ArrowDown')
            move(e.shiftKey?{...cam,panX:cam.panX+dx*.08,panY:cam.panY-dy*.08}:
              {...cam,a:cam.a+dx*.16,b:pitch(cam.b+dy*.16)})
          }else if(e.key==='+'||e.key==='=')zoom(1.25)
          else if(e.key==='-')zoom(.8)
          else if(e.key==='0')move(home)
        }}/>
      <span className="volFloat">C++ · v{s.version} · Z {world.back}…{front}</span>
      <div className="volZoom">
        <button aria-label="Приблизить" title="Приблизить" onClick={()=>zoom(1.25)}><Plus/></button>
        <button aria-label="Отдалить" title="Отдалить" onClick={()=>zoom(.8)}><Minus/></button>
        <button aria-label="К выбранному блоку" title="К выбранному блоку" disabled={!showMarker} onClick={focus}><Focus/></button>
        <button aria-label="Сбросить камеру" title="Сбросить камеру" onClick={()=>move(home)}><RotateCcw/></button>
      </div>
      {!mesh.solid&&<span className="stageEmpty">{oreOnly?'На этом участке нет видимой руды.':loaded?'Здесь нет блоков. Измени границы среза.':'Загрузи столбцы чанков.'}</span>}
      <span className="volBottom">{step?'Потяни для поворота':'Потяни для поворота · Shift для сдвига'}</span>
    </div>
    {!step&&<div className="volStats">{[['Чанков',mesh.chunks],['Блоков',mesh.solid],['Граней',mesh.faces.length],
      [blocks[special],mesh.counts[special]]].map(([label,n])=>
      <div key={label}><small>{label}</small><b>{format(+n)}</b></div>)}</div>}
    <div className="stageReadout">
      <BlockReadout s={s} x={x} y={y}/>
      <small>{step?'Блоков в кадре · '+format(mesh.solid):mode===2?'Чанк ('+selected.map(n=>n>>4).join(', ')+') · Локально ('+selected.map(n=>n&15).join(', ')+')':
        stage===8?'Нажми на блок, чтобы направить луч сверху.':'Нажми на грань, чтобы выбрать блок.'}</small>
    </div>
  </div>
}
