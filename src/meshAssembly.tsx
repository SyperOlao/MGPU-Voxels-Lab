import {useLayoutEffect,useMemo,useRef,useState} from 'react'
import {animateVolume} from './motionScene'
import {ArrowRight,Minus,Plus,RotateCcw} from 'lucide-react'
import {assemblyCamera,assemblyCounts,assemblyStep,faces,rectangles,sliceCounts,triangles} from './assembly'
import {Code} from './codeblock'
import {range} from './model'
import {axes,Camera,Face,materials,paintVolume,pick,Quad,ScreenFace,Volume} from './volume'

import {runBinary} from './greedyTrace'
import {Result,RunnerProps,SceneSelect,TraceButtons,TraceHeader,TraceSource,usePlayback} from './traceUI'

type Props=RunnerProps & {
  model:Volume,cells:Uint8Array,initialIndex:number,openSlice:(f:Face)=>void
}

type ViewProps={
  model:Volume,camera:Camera,rotate:(c:Camera)=>void,choose:(index:number)=>void,pause:()=>void,
  only:boolean,showLines:boolean,focus:number,done:number,count:number,caption:string
}

function View({model,camera,rotate,choose,pause,only,showLines,focus,done,count,caption}:ViewProps){
  const canvas=useRef<HTMLCanvasElement>(null)
  const hits=useRef<ScreenFace[]>([])
  const drag=useRef<{x:number,y:number,cam:Camera,moved:boolean}|null>(null)
  useLayoutEffect(()=>{
    const c=canvas.current!
    const draw=(progress:number)=>{
      hits.current=paintVolume(c,model,camera,{assembly:true,done,focus,only,triangles:showLines,progress})
    }
    if(done>focus&&done>0)return animateVolume(c,model.faces.length,draw)
    const observer=new ResizeObserver(()=>draw(1))
    observer.observe(c)
    draw(1)
    return ()=>observer.disconnect()
  },[model,camera,done,focus,only,showLines])

  return <div className="card assemblyView">
    <div className="assemblyCaption"><strong>{caption}</strong>
      <span>{faces(count)} · {triangles(count*2)}</span>
    </div>
    <canvas ref={canvas} aria-label={caption+'. Перетащи для поворота или выбери грань.'} tabIndex={0}
      onPointerDown={e=>{
        pause()
        e.currentTarget.setPointerCapture(e.pointerId)
        drag.current={x:e.clientX,y:e.clientY,cam:camera,moved:false}
      }}
      onPointerMove={e=>{
        const d=drag.current
        if(!d||!e.currentTarget.hasPointerCapture(e.pointerId))return
        const dx=e.clientX-d.x,dy=e.clientY-d.y
        if(Math.hypot(dx,dy)>4)d.moved=true
        if(d.moved)rotate({...d.cam,a:d.cam.a+dx*.009,b:d.cam.b+dy*.008})
      }}
      onPointerCancel={()=>drag.current=null}
      onPointerUp={e=>{
        if(drag.current&&!drag.current.moved){
          const rect=e.currentTarget.getBoundingClientRect()
          const f=pick(hits.current,e.clientX-rect.left,e.clientY-rect.top)
          if(f)choose(f.q)
        }
        drag.current=null
      }}
      onKeyDown={e=>{
        if(!e.key.startsWith('Arrow'))return
        e.preventDefault()
        pause()
        rotate({...camera,a:camera.a+(e.key==='ArrowRight'?.2:e.key==='ArrowLeft'?-.2:0),
          b:camera.b+(e.key==='ArrowUp'?.2:e.key==='ArrowDown'?-.2:0)})
      }}/>
  </div>
}

// Keep the selected patch readable even if it is behind another block in 3D.
function Patch({q,merged=false}:{q:Quad,merged?:boolean}){
  const unit=Math.min(142/q.w,60/q.h),w=q.w*unit,h=q.h*unit
  const grid=merged?'':range(q.w-1).map(i=>'M'+(i+1)*unit+' 0V'+h).join('')+
    range(q.h-1).map(i=>'M0 '+(i+1)*unit+'H'+w).join('')
  const flip=q.axis===0&&q.sign<0
  const diag=merged?'M'+(flip?w:0)+' 0L'+(flip?0:w)+' '+h:
    range(q.w*q.h).map(i=>'M'+(i%q.w+Number(flip))*unit+' '+Math.floor(i/q.w)*unit+'l'+(flip?-unit:unit)+' '+unit).join('')
  return <div>
    <svg aria-hidden="true" viewBox="-2 -2 146 64">
      <g transform={'translate('+(142-w)/2+' '+(60-h)/2+')'} stroke={merged?'#057761':'#ac570a'} fill={merged?'#78dfc8':'#ffd491'}>
        <rect data-grow="width" width={w} height={h} strokeWidth={1.5}/>
        <path d={grid} strokeWidth={1.3}/>
        <path data-draw="" data-motion={merged?'0.61 0.93':'0.12 0.3'} d={diag} strokeWidth={.9} opacity={.8}/>
      </g>
    </svg>
    <strong>{triangles(merged?2:q.w*q.h*2)}</strong>
  </div>
}

function Geometry({q,index,total}:{q?:Quad,index:number,total:number}){
  const step={source:1,phase:q?53:294,title:'Геометрия',text:'',from:q?31:292,to:q?65:298,
    active:q?[53,54,55,56,57,58,59,61,62,63,64]:[294,295,297,298],
    values:q?['base = '+index*4,'width = '+q.w,'height = '+q.h,'key = '+q.mat*q.sign]:
      ['quads = '+total,'vertices = '+4*total,'indices = '+6*total]}
  return <Code s={step} follow={q?'AppendQuad':'BuildBinaryGreedy'}/>
}

export function MeshAssembly(props:Props){
  const {model,cells,initialIndex,openSlice}=props
  const counts=useMemo(()=>assemblyCounts(model),[model])
  const {quads,total}=useMemo(()=>runBinary(cells,-1),[cells])
  const [only,isolate]=useState(false),[showLines,setLines]=useState(false)
  const [camera,setCamera]=useState(()=>assemblyCamera(model.quads[initialIndex]))
  function orient(next:number){
    const target=model.quads[next]
    if(q?.axis!==target?.axis||q?.sign!==target?.sign)setCamera(assemblyCamera(target))
    if(next===total)isolate(false)
  }
  const player=usePlayback(total,initialIndex,orient,1900)
  const {idx:index,play,jump:go}=player
  const q=model.quads[index]
  const step=assemblyStep(counts,index)
  const {before,after,final}=step
  const {from,to}=only&&q?sliceCounts(model.quads,index):step
  const zoom=(d:number)=>setCamera(c=>({...c,z:Math.max(.5,Math.min(3,c.z+d))}))
  const shared={model,camera,only,showLines,focus:final?-1:index,choose:go,pause:()=>play(false),
    rotate:(c:Camera)=>setCamera({...c,b:Math.max(-1.54,Math.min(1.54,c.b))})}
  const area=q?q.w*q.h:0
  const saved=from-to
  const progress=final?'Итог':'Шаг '+(index+1)+' из '+total
  const showSlice=()=>{
    const f=model.faces.find(f=>f.q===index)
    if(f)openSlice(f)
  }
  return <div {...player.motion} className="greedyRunner assemblyBody">
    <TraceHeader {...props} from={model.culling*2} to={total*2} unit="треугольников во всём меше"/>
    <div className="card sliceControls assemblyBar">
      <SceneSelect {...props}/>
      <label className="only"><input type="checkbox" checked={showLines} onChange={e=>setLines(e.target.checked)}/>Треугольники</label>
      <label className="only"><input type="checkbox" disabled={final} checked={only} onChange={e=>isolate(e.target.checked)}/>Только этот срез</label>
      <div className="assemblyZoom">
        <button className="icon" title="Отдалить" aria-label="Отдалить" onClick={()=>zoom(-.2)}><Minus/></button>
        <button className="icon" title="Приблизить" aria-label="Приблизить" onClick={()=>zoom(.2)}><Plus/></button>
        <button className="icon" title="Сбросить камеру" aria-label="Сбросить камеру" onClick={()=>setCamera(assemblyCamera(q))}><RotateCcw/></button>
      </div>
    </div>
    {!total?<div className="panel"><h2>Чанк пуст</h2><p>Выбери другой пример или верни блоки в режиме Greedy.</p></div>:<>
      <div className="slicePanels assemblyPair">
        <View {...shared} done={before} count={from} caption={final?'До объединения':only?'Срез до шага':'До шага'}/>
        <View {...shared} done={after} count={to} caption={final?'Готовый меш':only?'Срез после шага':'После шага'}/>
        <Geometry q={q} index={index} total={total}/>
      </div>
      <section className="card tracePlayer">
      <div className="assemblyKey">
        <span><i/>{final?'Исходные грани':'В очереди'}</span>
        {!final&&<span title="Если участок закрыт другими блоками, включи «Только этот срез»."><i className="gold"/>Выбранный участок</span>}
        <span><i className="mint"/>{final?'Готовые прямоугольники':'Собрано'}</span>
        <span className="assemblyHint">{camera.b<0&&'Вид снизу · '}Вращай любую модель · Нажми на грань, чтобы открыть её шаг</span>
      </div>
      <TraceButtons player={player} finish="Итог" progress={progress}/>
      <div className="assemblyStory" aria-live="polite">
        {q?<><div className="assemblyDiagram"><Patch q={q}/><ArrowRight size={23}/><Patch q={q} merged/></div>
          <div className="assemblyText">
            <h2>{area===1?'Грань остаётся отдельной':faces(area)+' → 1 прямоугольник'} <small>{q.w} × {q.h} · {materials[q.mat]} · {q.sign>0?'+':'−'}{axes[q.axis]}</small></h2>
            <p>{area===1?'У этого квадрата нет подходящего свободного соседа. Оставляем его как есть. Для отрисовки по-прежнему нужны два треугольника.':
              'Оранжевые квадраты лежат в одной плоскости, смотрят в одну сторону и имеют один материал. Убираем внутренние рёбра. На весь участок хватит двух треугольников.'}</p>
          </div>
          <button className="toSlice" onClick={showSlice}>Разобрать срез <ArrowRight size={16}/></button>
        </>:<>
          <div className="assemblyResult">
            <strong>{triangles(2*from)}</strong><div><i/></div>
            <strong>{triangles(2*to)}</strong><div><i style={{width:100*to/from+'%'}}/></div>
          </div>
          <div className="assemblyText">
            <h2>{faces(from)} → {rectangles(to)}{saved>0&&<small>−{(100*saved/from).toLocaleString('ru-RU',{maximumFractionDigits:1})}% треугольников</small>}</h2>
            <p>У блоков было {faces(model.solid*6)}. После удаления внутренних осталось {model.culling.toLocaleString('ru-RU')}. {saved?
              'Greedy объединил соседние грани. Форма осталась той же, а для отрисовки нужно на '+triangles(2*saved)+' меньше.':
              'Подходящих соседей нет. Все грани остались отдельными, поэтому число треугольников не изменилось.'}</p>
          </div>
          <button className="toSlice" onClick={()=>go(0)}><RotateCcw size={16}/>К первому шагу</button>
        </>}
      </div>
      </section>
      <Result count={after} last={quads[after-1]} label="mesh"/>
      <TraceSource lines={final?'292-L298':'31-L65'}>{final?'В mesh записаны все прямоугольники чанка. На каждый приходится четыре вершины и шесть индексов.':
        'Модели показывают и готовые, и необработанные грани'+(only?' среза':' чанка')+'. В mesh записаны только готовые прямоугольники всего чанка.'}</TraceSource>
    </>}
  </div>
}
