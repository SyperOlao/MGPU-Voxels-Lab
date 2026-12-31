import {useEffect,useLayoutEffect,useRef,useMemo,useState} from 'react'
import {Box,Boxes,Grid3x3,Maximize2,Minimize2,Plus,Minus,RotateCcw,Triangle,Shuffle,Mountain,CloudRain,Save} from 'lucide-react'
import {generate,paint} from './terrain'
import {landscape,landscapes,drawWeather,type Sky} from './landscape'
import {landscapeGL} from './landscapeGL'
import {renderStage,weatherFrame,type Orbit} from './stageRender'
import {revealPass} from './motionScene'
export function Seed({seed,setSeed}:{seed:number,setSeed:(n:number)=>void}){
 return <label className="seed"><span>Seed</span><input aria-label="Seed" key={seed} inputMode="numeric" defaultValue={seed} style={{width:Math.max(31,String(seed).length*9+8)}} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}} onBlur={e=>{let n=Number(e.target.value);if(!/^\d+$/.test(e.target.value)||n>4294967295)e.target.value=String(seed);else setSeed(n)}}/><button aria-label="Случайный seed" title="Случайный seed" onClick={()=>setSeed(Math.floor(Math.random()*99999))}><Shuffle size={16}/></button></label>
}
export const sceneModes=['3D-вид','Сетка','Чанки']
export const scenePresets=[...landscapes.map(({name})=>name+' · v5'),'Демо-сцена','Рельеф · v1']
export type SceneView={preset:number,mode:number}
type SceneProps={seed:number,setSeed:(n:number)=>void,overview?:SceneView&{change:(next:SceneView)=>void},pass?:number,
  weather?:{sky:Sky,index:number,choose:(index:number)=>void}}
const initial:Orbit={a:.71,b:.455,z:1,panX:0,panY:0}
const pitch=(n:number)=>Math.max(.12,Math.min(1.48,n))
export function Scene({seed,setSeed,overview,pass,weather}:SceneProps){
 const ref=useRef<HTMLCanvasElement>(null)
 const drag=useRef<{id:number,x:number,y:number,cam:Orbit,moved:boolean}|null>(null)
 const view=useRef(initial),redraw=useRef<()=>void>(()=>{})
 const renderer=useRef<ReturnType<typeof landscapeGL>>(undefined)
 const [software,setSoftware]=useState(false)
 const effects=useRef<HTMLCanvasElement>(null),weatherTime=useRef({value:0})
 const [localMode,setMode]=useState(0),[full,expand]=useState(false)
 const index=weather?.index??overview?.preset??4,sky=weather?.sky,mode=overview?.mode??localMode
 const modeSet=(next:number)=>overview?overview.change({preset:index,mode:next}):setMode(next)
 const model=useMemo(()=>index<3?landscape(seed,index):{...generate(seed,index===3),chunks:4},[seed,index])
 const gpu=!software&&'mesh' in model
 useEffect(()=>{
  if(!gpu||!('mesh' in model))return
  const canvas=ref.current!
  const fallback=()=>setSoftware(true)
  const gl=landscapeGL(canvas,model.mesh)
  if(!gl){fallback();return}
  renderer.current=gl
  redraw.current()
  canvas.addEventListener('webglcontextlost',fallback)
  return ()=>{
    canvas.removeEventListener('webglcontextlost',fallback)
    renderer.current=undefined
    gl.dispose()
  }
 },[gpu,model])
 useLayoutEffect(()=>{
  const canvas=ref.current!
  let frame=0
  let weatherDepth:Float32Array|undefined
  let buffers:{image:ImageData,depth:Float32Array<ArrayBuffer>,owner:Int32Array<ArrayBuffer>}|undefined
  let release:(()=>void)|undefined
  const render=()=>{
   frame=0
   const cam=view.current
   release?.()
   if('mesh' in model){
     const width=canvas.clientWidth,height=canvas.clientHeight
     if(!width||!height)return
     // Bound software rasterization while dragging. Restore full detail on release.
     const ratio=!gpu&&drag.current?.moved
       ?Math.min(1,Math.sqrt(480000/(width*height*Math.max(1,cam.z))))
       :Math.max(1.5,Math.min(2,window.devicePixelRatio))
     const w=Math.round(width*ratio),h=Math.round(height*ratio)
     if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
     let result:Parameters<typeof drawWeather>[1]
     if(gpu){
       const view=renderer.current?.draw(cam,mode,w,h)
       if(!view||!sky)return
       const weather=weatherFrame(model.mesh,view,w,h,weatherDepth)
       weatherDepth=weather.depth
       result=weather
     }else{
       const ctx=canvas.getContext('2d')!
       if(!buffers||buffers.image.width!==w||buffers.image.height!==h)
         buffers={image:ctx.createImageData(w,h),depth:new Float32Array(w*h),owner:new Int32Array(w*h)}
       const {image,depth,owner}=buffers
       result=renderStage(model.mesh,cam,mode,w,h,image.data,depth,owner,true)
       ctx.putImageData(image,0,0)
     }
     if(sky&&effects.current){
       if(effects.current.width!==w||effects.current.height!==h){effects.current.width=w;effects.current.height=h}
       release=drawWeather(effects.current,result,model,sky,seed,weatherTime.current)
     }
     return
   }
   if(pass===undefined)paint(canvas,model,cam.a,cam.b,cam.z,mode)
   else if(canvas.clientWidth&&canvas.clientHeight){
     release=revealPass(canvas,pass,(surface,stage)=>paint(surface,model,cam.a,cam.b,cam.z,mode,stage,canvas))
   }
  }
  // Use the latest pose once per frame, even when input is faster than refresh.
  const draw=()=>{if(!frame)frame=requestAnimationFrame(render)}
  redraw.current=draw
  const observer=new ResizeObserver(draw);observer.observe(canvas);draw()
  return ()=>{observer.disconnect();cancelAnimationFrame(frame);release?.();drag.current=null}
 },[gpu,mode,model,pass,sky,seed])
 useEffect(()=>{if(!full)return
 const exit=(e:KeyboardEvent)=>{if(e.key==='Escape')expand(false)}
 document.body.style.overflow='hidden';window.addEventListener('keydown',exit)
 return ()=>{document.body.style.overflow='';window.removeEventListener('keydown',exit)}},[full])
 const change=(pose:Partial<Orbit>)=>{view.current={...view.current,...pose};redraw.current()}
 const zoom=(d:number)=>change({z:Math.min(3,Math.max(.5,view.current.z+d))})
 return <section className={'card scene '+(full?'full ':'')+(overview||weather?'':'compact')}>
 <div className={'viewport'+(index<3?' nativeWorld':'')}>
 <canvas key={gpu?'gl':'2d'} ref={ref} aria-label="Воксельный мир. Перетащи для поворота или используй клавиши со стрелками." tabIndex={0}
   onPointerDown={e=>{
     if(!e.isPrimary||e.button!==0)return
     e.currentTarget.setPointerCapture(e.pointerId)
     drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,cam:view.current,moved:false}
   }}
   onPointerMove={e=>{
     const d=drag.current
     if(!d||d.id!==e.pointerId)return
     d.moved=true
     change({a:d.cam.a+(e.clientX-d.x)*.009,b:pitch(d.cam.b+(e.clientY-d.y)*.007)})
   }}
   onLostPointerCapture={e=>{
     if(drag.current?.id!==e.pointerId)return
     if(drag.current.moved&&!gpu&&'mesh' in model)redraw.current()
     drag.current=null
   }}
   onKeyDown={e=>{
     if(!e.key.startsWith('Arrow'))return
     e.preventDefault()
     const {a,b}=view.current
     change({a:a+(e.key==='ArrowRight'?.1:e.key==='ArrowLeft'?-.1:0),
       b:pitch(b+(e.key==='ArrowUp'?.09:e.key==='ArrowDown'?-.09:0))})
   }}/>
 <div className="segment">{sceneModes.map((l,i)=>{const Icon=[Box,Grid3x3,Boxes][i];return <button key={i} aria-pressed={i===mode} onClick={()=>modeSet(i)}><Icon size={16}/>{l}</button>})}</div>
 <button className="floater expand" aria-label={full?'Свернуть':'На весь экран'} title={full?'Свернуть':'На весь экран'} onClick={()=>expand(!full)}>{full?<Minimize2/>:<Maximize2/>}</button>
 <div className="tools"><div className="floater"><button aria-label="Приблизить" onClick={()=>zoom(.2)}><Plus/></button><button aria-label="Отдалить" onClick={()=>zoom(-.2)}><Minus/></button></div><button title="Сбросить камеру" aria-label="Сбросить камеру" className="floater" onClick={()=>change(initial)}><RotateCcw/></button></div>
 {sky&&<canvas aria-hidden ref={effects} className="weatherLayer"/>}
 {overview&&!full&&<div className="worldLinks">
   <a href="#roadmap/world-8/weather"><CloudRain size={16}/>Погода</a>
   <a href="#roadmap/world-9"><Save size={16}/>Сохранения</a>
 </div>}
 {(overview||weather)&&<label className="landscape worldPreset"><Mountain size={16}/>
   <select aria-label="Ландшафт" value={index} onChange={e=>weather?weather.choose(+e.target.value):overview?.change({preset:+e.target.value,mode})}>
     {scenePresets.slice(0,weather?landscapes.length:undefined).map((name,i)=><option value={i} key={i}>{name}</option>)}
   </select></label>}
 </div>
 <div className="stats"><span><Boxes/>Чанки <b>{model.chunks}</b></span><span><Box/>Воксели <b>{model.blocks.toLocaleString('ru-RU')}</b></span><span><Triangle/>Треугольники <b>{(model.count*2).toLocaleString('ru-RU')}</b></span><Seed seed={seed} setSeed={setSeed}/></div>
 </section>
}
