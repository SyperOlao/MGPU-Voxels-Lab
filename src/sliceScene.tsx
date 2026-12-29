import {useEffect,useRef,useState} from 'react'
import {Minus,Plus,RotateCcw} from 'lucide-react'
import {axes,Camera,Face,paintVolume,pick,Point,ScreenFace,SliceDrawing,uvAxes,Volume} from './volume'
import type {Frame,Region,Slice} from './greedyTrace'

type Props = {
  model:Volume, extent:Point, target:Slice, frame:Frame, completed:Region[],
  u:number, v:number, selectFace:(f:Face)=>void, manual?:boolean
}
const home:Camera={a:Math.PI/4,b:Math.PI/6,z:1}
const clamp=(x:number,min:number,max:number)=>Math.min(max,Math.max(min,x))

export function overlay({extent,target,frame,completed,u,v}:Props):SliceDrawing {
  const {axis,slice}=target
  const [U,V]=uvAxes[axis]
  const bounds:Point=[...extent]
  bounds[axis]=Math.max(bounds[axis],slice)
  bounds[U]=Math.max(bounds[U],u+1)
  bounds[V]=Math.max(bounds[V],v+1)
  return {bounds,draw(ctx,project){
    const at=(i:number,j:number)=>{
      const p:Point=[0,0,0]
      p[axis]=slice-.5
      p[U]=i-.5
      p[V]=j-.5
      return project(p)
    }
    function rect(x:number,y:number,w:number,h:number,fill:string,stroke:string,line:number) {
      ctx.beginPath()
      ctx.moveTo(...at(x,y))
      ctx.lineTo(...at(x+w,y))
      ctx.lineTo(...at(x+w,y+h))
      ctx.lineTo(...at(x,y+h))
      ctx.closePath()
      ctx.fillStyle=fill
      ctx.fill()
      ctx.lineWidth=line
      ctx.strokeStyle=stroke
      ctx.stroke()
    }
    ctx.save()
    ctx.setLineDash([5,4])
    rect(0,0,bounds[U],bounds[V],'#8a6bf32b','#8264de',1.6)
    ctx.setLineDash([])
    for (const q of completed) rect(q.u,q.v,q.w,q.h,'#3555e226','#3154dc',2)
    if (frame.key&&frame.line<219) rect(frame.u,frame.v,frame.w,frame.h,'#20caba66','#057b78',2.4)
    const [x,y]=at(u+.5,v+.5)
    ctx.beginPath()
    ctx.arc(x,y,3.8,0,Math.PI*2)
    ctx.fillStyle='#182e5d';ctx.fill()
    ctx.lineWidth=1.5;ctx.strokeStyle='white';ctx.stroke()

    // Project the basis with the very same camera as the chunk.
    const [ox,oy]=project([0,0,0])
    const vectors=axes.map((_,i)=>{
      const e:Point=[0,0,0];e[i]=1
      const [x,y]=project(e)
      return [x-ox,y-oy]
    })
    const scale=22/Math.max(...vectors.map(([x,y])=>Math.hypot(x,y)))
    ctx.translate(43,ctx.canvas.clientHeight-42)
    ctx.strokeStyle='#6379a8';ctx.fillStyle='#465f91'
    ctx.font='12px Consolas, monospace';ctx.textAlign='center';ctx.textBaseline='middle'
    vectors.forEach(([dx,dy],i)=>{
      ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(dx*scale,dy*scale);ctx.stroke()
      ctx.fillText(axes[i],dx*scale*1.48,dy*scale*1.48)
    })
    ctx.restore()
  }}
}

export function SliceScene(props:Props){
  const {target,model,selectFace}=props
  return <section className="card slicePane">
    <div className="sliceHeading"><h2>Чанк в 3D</h2><code>{model.solid} / 4096 вокселей</code></div>
    <SceneCanvas model={model} cut={overlay(props)} selectFace={selectFace}/>
    <div className="sliceLegend"><span><i className="voxelSwatch"/>Блок</span><span><i className="planeSwatch"/>Срез</span><span><i className="quadSwatch"/>Собранный квад</span></div>
    <div className="sliceReadout">
      <code>Плоскость {axes[target.axis]} = {target.slice-.5}</code>
      <span>Слои {target.slice-1} и {target.slice} · нажми на грань для выбора {props.manual?'ячейки':'среза'}</span>
    </div>
  </section>
}

export function SceneCanvas({model,selectFace,cut,done=0,focus=-1,initial=home}:{
  model:Volume,selectFace:(f:Face)=>void,cut?:SliceDrawing,done?:number,focus?:number,initial?:Camera
}){
  const [camera,setCamera]=useState(initial)
  const canvas=useRef<HTMLCanvasElement>(null)
  const hits=useRef<ScreenFace[]>([])
  const drag=useRef<{x:number,y:number,start:Camera,moved:boolean}|null>(null)
  const zoom=(d:number)=>setCamera(c=>({...c,z:clamp(c.z+d,.5,3)}))
  useEffect(()=>{
    const c=canvas.current!
    const draw=()=>{hits.current=paintVolume(c,model,camera,{cut,done,focus})}
    const observer=new ResizeObserver(draw)
    observer.observe(c)
    draw()
    return ()=>observer.disconnect()
  },[cut,camera,model,done,focus])
  return     <div className="sliceCanvas">
      <canvas ref={canvas} tabIndex={0} aria-label="Чанк в 3D. Потяни для поворота или выбери грань для разбора."
        onPointerDown={e=>{
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current={x:e.clientX,y:e.clientY,start:camera,moved:false}
        }}
        onPointerMove={e=>{
          const d=drag.current
          if(!d||!e.currentTarget.hasPointerCapture(e.pointerId))return
          const x=e.clientX-d.x,y=e.clientY-d.y
          if(Math.hypot(x,y)>4)d.moved=true
          if(d.moved)setCamera({...d.start,a:d.start.a+x*.009,b:clamp(d.start.b+y*.009,-1.55,1.55)})
        }}
        onPointerUp={e=>{
          if(drag.current&&!drag.current.moved){
            const r=e.currentTarget.getBoundingClientRect()
            const face=pick(hits.current,e.clientX-r.left,e.clientY-r.top)
            if(face)selectFace(face)
          }
          drag.current=null
        }}
        onPointerCancel={()=>drag.current=null}
        onKeyDown={e=>{
          if(!e.key.startsWith('Arrow'))return
          e.preventDefault()
          const {a,b,z}=camera
          setCamera({a:a+(e.key==='ArrowRight'?.2:e.key==='ArrowLeft'?-.2:0),
            b:clamp(b+(e.key==='ArrowUp'?.2:e.key==='ArrowDown'?-.2:0),-1.55,1.55),z})
        }}/>
      <div className="volZoom">
        <button title="Приблизить" onClick={()=>zoom(.2)}><Plus/></button>
        <button title="Отдалить" onClick={()=>zoom(-.2)}><Minus/></button>
        <button title="Сбросить камеру" onClick={()=>setCamera(initial)}><RotateCcw/></button>
      </div>
    </div>
}
