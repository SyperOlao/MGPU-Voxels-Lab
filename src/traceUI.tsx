import {ReactNode,useEffect,useState} from 'react'
import {ArrowRight,ChevronLeft,Code2,ExternalLink,Pause,Play,RotateCcw} from 'lucide-react'
import {repo,sha} from './content'
import type {OutputQuad} from './greedyTrace'
import {axes,materials} from './volume'
import {range} from './model'

export type RunnerProps={
  scene:number, examples:string[], changeScene:(id:number)=>void, modes:ReactNode, expand:ReactNode
}

export function TraceHeader({modes,expand,from,to,unit}:{modes:ReactNode,expand:ReactNode,from:number,to:number,unit:string}){
  return <div className="runnerTop">
    {modes}
    <div className="meshTotal"><b>{from} <ArrowRight size={19}/> {to}</b> {unit}</div>
    {expand}
  </div>
}

export function SceneSelect({scene,examples,changeScene}:Pick<RunnerProps,'scene'|'examples'|'changeScene'>){
  return <label>Сцена<select aria-label="Сцена" value={scene} onChange={e=>changeScene(+e.target.value)}>
    {[5,6,0,1,2,3,4].map(i=><option key={i} value={i}>{examples[i]}</option>)}
  </select></label>
}

export function usePlayback(end:number,start=0,onStep?:(i:number)=>void,delay=1500){
  const [index,setIndex]=useState(start),[running,play]=useState(false),[speed,setSpeed]=useState(1)
  const idx=Math.min(index,end)
  const move=(i:number)=>{onStep?.(i);setIndex(i)}
  const jump=(n:number)=>{play(false);move(Math.max(0,Math.min(n,end)))}
  const toggle=()=>{
    if(idx===end)move(0)
    else onStep?.(idx)
    play(!running)
  }
  useEffect(()=>{
    if(!running)return
    if(idx===end){play(false);return}
    const timer=setTimeout(()=>move(idx+1),delay/speed)
    return ()=>clearTimeout(timer)
  },[running,idx,end,speed,delay])
  return {idx,end,running,speed,play,jump,toggle,setSpeed}
}

export function TraceButtons({player,finish,progress}:{player:ReturnType<typeof usePlayback>,finish:string,progress?:string}){
  const {idx,end,running,speed,jump,toggle,setSpeed}=player
  return <div className="traceButtons">
        <button disabled={!idx&&!running} onClick={()=>jump(0)} title="С начала" aria-label="С начала"><RotateCcw size={15}/><span>С начала</span></button>
        <button disabled={!idx} onClick={()=>jump(idx-1)} title="Предыдущий шаг" aria-label="Предыдущий шаг"><ChevronLeft size={18}/></button>
        <button className="playTrace" onClick={toggle} disabled={!end}>
          {running?<Pause size={15}/>:<Play size={15}/>}{running?'Пауза':'Пуск'}
        </button>
        <button disabled={idx===end} onClick={()=>jump(idx+1)}>Шаг <ArrowRight size={15}/></button>
        <label><input aria-label="Шаг выполнения" type="range" min={0} max={end} value={idx} disabled={!end} onChange={e=>jump(+e.target.value)}/>
          <code>{progress||((idx+1)+' / '+(end+1))}</code>
        </label>
        <select value={speed} aria-label="Скорость" onChange={e=>setSpeed(+e.target.value)}>
          {[.5,1,2,4].map(n=><option key={n} value={n}>{n}×</option>)}
        </select>
        <button disabled={idx===end} onClick={()=>jump(end)}>{finish}</button>
      </div>
}

export function TraceSource({lines,children}:{lines:string,children:ReactNode}){
  return <div className="traceSource">
    <span><Code2 size={15}/> C++ · WebAssembly</span><span>{children}</span>
    <a href={repo+'/blob/'+sha+'/MGPU-Voxels/src/Voxels/VoxelMesher.cpp#L'+lines} target="_blank" rel="noreferrer">VoxelMesher.cpp <ExternalLink size={13}/></a>
  </div>
}

function normal(axis:number,key:number) { return (key<0?'−':'+')+axes[axis] }

export function Result({count,last,label="result"}:{count:number,last?:OutputQuad,label?:string}){
  return <section className="card meshResult">
    <div className="sliceHeading">
      <h2>Что записано в <code>{label}</code></h2>
      <div className="meshCounts"><span>Квады <b>{count}</b></span><span>Вершины <b>{count*4}</b></span><span>Индексы <b>{count*6}</b></span></div>
    </div>
    {last?<div className="meshBuffers">
      <div>
        <h3>Вершины последнего квада</h3>
        <table><thead><tr><th>№</th><th>XYZ</th><th>UV</th></tr></thead>
          <tbody>{range(4).map(i=>{
            const at=i*8
            return <tr key={i}><td>{(count-1)*4+i}</td>
              <td>({last.vertices.slice(at,at+3).join(', ')})</td>
              <td>({last.vertices.slice(at+3,at+5).join(', ')})</td></tr>
          })}</tbody>
        </table>
      </div>
      <div>
        <h3>Индексы последнего квада</h3>
        <code className="triangles"><span>{last.indices.slice(0,3).join(', ')}</span><span>{last.indices.slice(3).join(', ')}</span></code>
        <p>{last.w} × {last.h} · нормаль {normal(last.axis,last.key)} · срез {last.slice} · {materials[Math.abs(last.key)]}</p>
      </div>
    </div>:<p className="noQuad">Буферы пока пусты. Первая открытая грань добавит четыре вершины и шесть индексов.</p>}
  </section>
}
