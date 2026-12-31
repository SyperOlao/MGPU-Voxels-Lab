import {useEffect,useLayoutEffect,useMemo,useRef,useState,type KeyboardEvent,type PointerEvent as ReactPointerEvent} from 'react'
import {Pause,Play,RotateCcw} from 'lucide-react'
import {motionDelta} from './motionSpeed'
import {examples,frameFiles,surfaceWidth,surfaceHeight} from './frameLessonModel'
import {buildVoxels,previewVoxels,startCamera,voxelDefaults} from './frameVoxels'
import {VoxelControls} from './frameVoxelControls'
import {StreamControls} from './frameStreamControls'
import {streamDefaults} from './frameStream'
import {crateImage,crateStart,initialScene,lighting,previewScene,turn,fly,type Scene} from './frameScene'

type Props={stage:number,line:number,jump:(n:number)=>void}
const keys=['W','A','S','D']
const directions=['Вперёд','Влево','Назад','Вправо']

function Crate({line,jump}:Pick<Props,'line'|'jump'>){
  const canvas=useRef<HTMLCanvasElement>(null)
  useLayoutEffect(()=>{canvas.current!.getContext('2d')!.putImageData(crateImage(),0,0)},[])
  const row=line-crateStart
  return <button className="ff-crate" aria-label="Выбрать ряд рисунка в коде" onClick={e=>{
    const rect=e.currentTarget.getBoundingClientRect()
    const y=e.detail===0?(row>=0&&row<16?(row+1)%16:0):Math.floor((e.clientY-rect.top)*16/rect.height)
    jump(crateStart+Math.min(15,Math.max(0,y)))
  }}>
    <canvas width="16" height="16" ref={canvas}/>
    {row>=0&&row<16&&<span style={{top:row*100/16+'%'}}/>}
  </button>
}

export function ScenePreview({stage,line,jump}:Props){
  const canvas=useRef<HTMLCanvasElement>(null)
  const drag=useRef<{id:number,x:number,y:number}|null>(null)
  const pending=useRef(new Set<string>())
  const free=stage>=5,lit=stage>=4,voxels=stage>=6,streaming=stage>=9
  const [scene,set]=useState(()=>voxels?{...initialScene,camera:startCamera(stage)}:initialScene)
  const [settings,configure]=useState(voxelDefaults)
  const [selected,select]=useState(-1)
  const [stream,setStream]=useState(streamDefaults)
  const model=useMemo(()=>voxels&&!streaming?buildVoxels(stage,settings):null,[voxels,streaming,stage,settings])
  const [spin,play]=useState(false)
  const [held,hold]=useState(new Set<string>())
  const [focused,focus]=useState(false)
  const {camera,angle,tiles,uv,sun,ambient}=scene
  const update=(patch:Partial<Scene>)=>set(prev=>({...prev,...patch}))
  function cameraLine(n:number){
    // The later examples retain Camera and WndProc but insert generator code above them.
    jump(voxels?frameFiles[stage].find(l=>l.code===frameFiles[5][n-1].code)!.n:n)
  }

  useLayoutEffect(()=>{
    if(streaming)return
    const pixels=model?previewVoxels(model,scene.camera,selected):previewScene(scene,lit)
    canvas.current!.getContext('2d')!.putImageData(new ImageData(pixels,surfaceWidth,surfaceHeight),0,0)
  },[scene,lit,model,selected,streaming])
  useEffect(()=>{
    if(!spin&&!held.size)return
    let frame=0,last=performance.now()
    const tick=(now:number)=>{
      const seconds=(now-last)/1000,delta=motionDelta(now,last)
      last=now
      pending.current.clear()
      set(prev=>spin?{...prev,angle:(prev.angle+delta*.036)%360}:{...prev,camera:fly(prev.camera,held,seconds,streaming)})
      frame=requestAnimationFrame(tick)
    }
    frame=requestAnimationFrame(tick)
    return ()=>cancelAnimationFrame(frame)
  },[spin,held,streaming])
  function stop(){
    hold(new Set())
    pending.current.clear()
    drag.current=null
  }
  useEffect(()=>{
    window.addEventListener('blur',stop)
    return ()=>window.removeEventListener('blur',stop)
  },[])
  function reset(){
    stop()
    play(false)
    set(voxels?{...initialScene,camera:startCamera(stage)}:initialScene)
    if(free)cameraLine(59)
    else jump(lit?228:211)
  }
  function down(key:string){
    if(held.has(key))return
    pending.current.add(key)
    hold(prev=>new Set(prev).add(key))
    cameraLine(key==='W'||key==='S'?41:42)
  }
  function up(key:string){
    // A quick tap can end before the first animation frame.
    if(pending.current.delete(key)){
      set(prev=>({...prev,camera:fly(prev.camera,new Set([key]),1/60,streaming)}))
    }
    hold(prev=>{
      const next=new Set(prev)
      next.delete(key)
      return next
    })
  }
  function onKey(e:KeyboardEvent<HTMLCanvasElement>){
    if(!free||e.ctrlKey||e.altKey||e.metaKey)return
    const key=e.code.replace(/^Key/,'')
    if(!keys.includes(key)&&key!=='R')return
    e.preventDefault()
    if(e.type==='keyup')up(key)
    else if(!e.repeat){
      if(key==='R')reset()
      else down(key)
    }
  }
  function startDrag(e:ReactPointerEvent<HTMLCanvasElement>){
    e.currentTarget.focus({preventScroll:true})
    if(!free||drag.current||(e.button!==0&&e.button!==2))return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current={id:e.pointerId,x:e.clientX,y:e.clientY}
    cameraLine(73)
  }
  function look(e:ReactPointerEvent<HTMLCanvasElement>){
    const from=drag.current
    if(from?.id!==e.pointerId)return
    const dx=e.clientX-from.x,dy=e.clientY-from.y
    if(!dx&&!dy)return
    from.x=e.clientX
    from.y=e.clientY
    set(prev=>({...prev,camera:turn(prev.camera,dx,dy)}))
    cameraLine(Math.abs(dx)>=Math.abs(dy)?78:79)
  }
  function endDrag(e:ReactPointerEvent<HTMLCanvasElement>){
    if(drag.current?.id===e.pointerId)drag.current=null
  }
  return <div className="ff-live">
    <div className="ff-screen">
      <div><img src="./favicon.svg" alt=""/>{examples[stage].file.slice(0,-4)}
        <span>{free?(focused?'WASD активно':voxels?'WASD + мышь':'Нажми на сцену'):'960 × 600'}</span>
      </div>
      <canvas ref={canvas} className={free?'ff-camera':'ff-paint'} width={surfaceWidth} height={surfaceHeight}
        tabIndex={0} aria-label={free?'Управление камерой. WASD, обзор правой кнопкой мыши, R для сброса':'Куб с текстурой. Нажми, чтобы сменить фон'}
        onFocus={()=>focus(true)} onBlur={()=>{focus(false);stop()}}
        onKeyDown={e=>{
          if(!free&&['Enter',' '].includes(e.key)){e.preventDefault();update({warm:!scene.warm})}
          else onKey(e)
        }} onKeyUp={onKey}
        onContextMenu={e=>{if(free)e.preventDefault()}}
        onClick={()=>{if(!free)update({warm:!scene.warm})}}
        onPointerDown={startDrag} onPointerMove={look} onPointerUp={endDrag} onLostPointerCapture={endDrag} onPointerCancel={endDrag}/>
    </div>
    {streaming?<StreamControls stage={stage} line={line} canvas={canvas} camera={camera} move={camera=>update({camera})}
      settings={stream} update={patch=>setStream(prev=>({...prev,...patch}))} jump={jump}/>:model?<VoxelControls stage={stage} model={model} settings={settings} selected={selected} select={select}
      update={patch=>configure(prev=>({...prev,...patch}))} jump={jump}/>:free?<div className="ff-telemetry">
      <button onClick={()=>jump(48)}>XYZ <b>{[camera.x,camera.y,camera.z].map(x=>x.toFixed(2)).join(' · ')}</b></button>
      <button onClick={()=>jump(38)}>Yaw / Pitch <b>{Math.round(camera.yaw)}° / {Math.round(camera.pitch)}°</b></button>
    </div>:<div className="ff-metrics">
      <b>{lit?'Направленный свет':'24 вершины · 36 индексов'}</b>
      <span>{lit?'Ламберт + фон':'16 × 16 · RGBA'}</span>
    </div>}
    {stage===3&&<div className="ff-map">
      <Crate line={line} jump={jump}/>
      <div>
        <div className="eng-options">
          <button aria-pressed={!uv} onClick={()=>{update({uv:false});jump(211)}}>Текстура</button>
          <button aria-pressed={uv} onClick={()=>{update({uv:true});jump(100)}}>UV</button>
        </div>
        <label className="eng-slider">Повтор<b>{tiles} × {tiles}</b>
          <input type="range" min="1" max="4" value={tiles} aria-label="Повтор текстуры" onChange={e=>{update({tiles:+e.target.value});jump(206)}}/>
        </label>
      </div>
    </div>}
    {stage===3&&uv&&<div className="ff-metrics"><b>Красный · U →</b><b>Зелёный · V ↓</b></div>}
    {stage===4&&<>
      <label className="eng-slider">Угол света<b>{sun}°</b>
        <input aria-label="Угол света" type="range" min="-180" max="180" step="5" value={sun}
          onChange={e=>{update({sun:+e.target.value});jump(417)}}/>
      </label>
      <label className="eng-slider">Фоновый свет<b>{Math.round(ambient*100)}%</b>
        <input aria-label="Фоновый свет" type="range" min="0" max="1" step=".01" value={ambient}
          onChange={e=>{update({ambient:+e.target.value});jump(229)}}/>
      </label>
      <div className="ff-faces">
        {lighting(scene).map(({shade},i)=><button key={i} onClick={()=>jump(106+Math.floor(i/2))}>
          {['−Z','+Z','+Y','−Y','−X','+X'][i]}<b>{Math.round(shade*100)}%</b>
          <span style={{width:shade*100+'%'}}/>
        </button>)}
      </div>
    </>}
    {free?<div className="ff-pad eng-options" role="group" aria-label="Движение камеры">
      {keys.map((key,i)=><button key={key} aria-pressed={held.has(key)} title={directions[i]} aria-label={key+' · '+directions[i]}
        onPointerDown={e=>{
          e.preventDefault()
          canvas.current!.focus({preventScroll:true})
          e.currentTarget.setPointerCapture(e.pointerId)
          down(key)
        }} onPointerUp={()=>up(key)} onLostPointerCapture={()=>up(key)}
        onContextMenu={e=>e.preventDefault()}
        onClick={e=>{
          if(!e.detail){
            set(prev=>({...prev,camera:fly(prev.camera,new Set([key]),.05,streaming)}))
            cameraLine(i%2?42:41)
          }
        }}>{key}<small>{directions[i]}</small></button>)}
    </div>:<div className="ff-turn">
      <button className="secondary" onClick={()=>{play(!spin);jump(lit?406:386)}}>{spin?<Pause size={15}/>:<Play size={15}/>}{spin?'Пауза':'Вращать'}</button>
      <label className="eng-slider">Куб<b>{Math.floor(angle)}°</b>
        <input type="range" aria-label="Угол поворота куба" min="0" max="360" value={Math.floor(angle)}
          onChange={e=>{play(false);update({angle:+e.target.value});jump(lit?223:387)}}/>
      </label>
    </div>}
    <div className="ff-reset">
      {voxels&&<button className="textlink" onClick={()=>{configure(voxelDefaults);setStream(streamDefaults);select(-1);jump(stage===6?28:stage===7?29:streaming?32:31)}}>
        По умолчанию
      </button>}
      <button className="textlink" onClick={()=>{reset();if(free)canvas.current!.focus({preventScroll:true})}}>
        <RotateCcw size={14}/>{free?'Вернуть камеру · R':'Как в исходнике'}
      </button>
    </div>
  </div>
}
