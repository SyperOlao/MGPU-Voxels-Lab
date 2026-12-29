import {useEffect,useMemo,useState,ReactNode} from 'react'
import {ArrowRight,ChevronLeft,Code2,ExternalLink,Pause,Play,RotateCcw} from 'lucide-react'
import {Code} from './codeblock'
import {repo,sha} from './content'
import {describe,Frame,OutputQuad,Region,runMesher,sample,Slice} from './greedyTrace'
import {range} from './model'
import {SliceScene} from './sliceScene'
import {axes,Face,materials,Point,uvAxes,Volume} from './volume'

type Props={
  model:Volume, cells:Uint8Array, scene:number, examples:string[], changeScene:(id:number)=>void,
  initial:Face|null, modes:ReactNode, expand:ReactNode
}

function planeOf(f:Face) {
  return {axis:f.axis,slice:f.p[f.axis]+Number(f.sign>0)}
}
function cellOf(f:Face) {
  const [U,V]=uvAxes[f.axis]
  return f.p[V]*16+f.p[U]
}
function normal(axis:number,key:number) { return (key<0?'−':'+')+axes[axis] }
function signed(key:number) { return key>0?'+'+key:key<0?'−'+(-key):'0' }

type MaskProps={
  cells:Uint8Array, extent:Point, target:Slice, frame:Frame, completed:Region[],
  selected:number, select:(index:number)=>void
}
function Mask({cells,extent,target,frame,completed,selected,select}:MaskProps) {
  const [full,setFull]=useState(false)
  const [U,V]=uvAxes[target.axis]
  const compact=Math.min(16,Math.max(4,extent[U]+1,extent[V]+1))
  const n=full?16:compact
  const u=selected%16,v=selected>>4
  const pair=sample(cells,target,u,v)
  const outline=(q:Region,active:boolean)=>({
    left:q.u*100/n+'%',top:q.v*100/n+'%',width:q.w*100/n+'%',height:q.h*100/n+'%',
    borderColor:active?'#127a79':'#365ce7'
  })
  return <section className="card slicePane">
    <div className="sliceHeading"><h2>Маска среза</h2>
      <label><input type="checkbox" checked={full||compact===16} disabled={compact===16} onChange={e=>{
        if(!e.target.checked&&(u>=compact||v>=compact))select(0)
        setFull(e.target.checked)
      }}/>Все 16 × 16</label>
    </div>
    <div className="maskStage">
      <div className={'maskSquare '+(n>10?'dense':'')} style={{maxWidth:n<=5?252:346}}>
        <div className="maskAxes"><span>v · {axes[V]}</span><span>u · {axes[U]}</span></div>
        <div className="maskColumns">{range(n).map(i=><span key={i}>{i}</span>)}</div>
        <div className="maskRows">{range(n).map(i=><span key={i}>{i}</span>)}</div>
        <div className="maskMatrix" style={{gridTemplateColumns:'repeat('+n+',1fr)'}}>
          {range(n*n).map(i=>{
            const x=i%n,y=Math.floor(i/n),idx=y*16+x,k=frame.mask[idx]
            const label='mask['+y+']['+x+'] = '+signed(k)
            return <button key={i} aria-label={label} title={label+(k?' · '+materials[Math.abs(k)]:'')}
              className={k>0?'positive':k<0?'negative':''} aria-pressed={idx===selected}
              onClick={()=>select(idx)}>{signed(k)}</button>
          })}
        </div>
        {completed.map((q,i)=><i key={i} className="maskOutline" style={outline(q,false)}/>)}
        {frame.key!==0&&frame.line<219&&<i className="maskOutline pending" style={outline(frame,true)}/>}
      </div>
    </div>
    <div className="sliceLegend"><span><i className="plusSwatch">+</i>Вдоль оси</span><span><i className="minusSwatch">−</i>Против оси</span><span><i className="quadSwatch"/>Квад</span></div>
    <div className="sliceReadout">
      <code>mask[{v}][{u}] = {signed(frame.mask[selected])}</code>
      <span>{pair.map(({p,material})=>'('+p.join(', ')+') '+material.toLowerCase()).join(' · ')}</span>
    </div>
  </section>
}

function Result({count,last}:{count:number,last?:OutputQuad}){
  return <section className="card meshResult">
    <div className="sliceHeading">
      <h2>Что записано в <code>result</code></h2>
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
    </div>:<p className="noQuad">Буферы пока пусты. Первый вызов AppendQuad добавит четыре вершины и шесть индексов.</p>}
  </section>
}

export function GreedyRunner({model,cells,scene,examples,changeScene,initial,modes,expand}:Props){
  const {extent}=model
  const [target,setTarget]=useState<Slice>(()=>{
    if(initial)return planeOf(initial)
    // Pick a nonempty horizontal surface even on a full chunk.
    const areas=Array(17).fill(0)
    for(const q of model.quads)if(q.axis===1&&q.sign===1)areas[q.layer+1]+=q.w*q.h
    return {axis:1,slice:scene===6?2:Math.max(1,areas.indexOf(Math.max(...areas)))}
  })
  const [index,setIndex]=useState(0),[running,play]=useState(false),[speed,setSpeed]=useState(1)
  const [inspection,inspect]=useState<number|null>(initial?cellOf(initial):null)
  const {axis,slice}=target
  const trace=useMemo(()=>runMesher(cells,target),[cells,target])
  const {frames,quads,visible,added,start}=trace
  const end=frames.length-1,idx=Math.min(index,end),frame=frames[idx]
  const completed=quads.slice(start,frame.count)
  const selected=inspection??(frame.key?frame.v*16+frame.u:Math.max(0,frame.mask.findIndex(Boolean)))
  const step=describe(frame,target,visible,added)
  const jump=(n:number)=>{play(false);inspect(null);setIndex(Math.max(0,Math.min(n,end)))}
  const move=(next:Slice)=>{setTarget(next);jump(0)}
  const toggle=()=>{
    if(idx===end)setIndex(0)
    inspect(null)
    play(!running)
  }
  useEffect(()=>{
    if(!running)return
    if(idx===end){play(false);return}
    const timer=setTimeout(()=>setIndex(idx+1),1250/speed)
    return ()=>clearTimeout(timer)
  },[running,idx,end,speed])

  return <div className="greedyRunner">
    <div className="runnerTop">
      {modes}
      <div className="meshTotal" title="Culling → Greedy Meshing">
        <b>{model.culling} <ArrowRight size={19}/> {trace.total}</b> квадов во всём меше
      </div>
      {expand}
    </div>
    <div className="card sliceControls">
      <label>Сцена<select aria-label="Сцена" value={scene} onChange={e=>changeScene(+e.target.value)}>
        {[5,6,0,1,2,3,4].map(i=><option key={i} value={i}>{examples[i]}</option>)}
      </select></label>
      <div>Ось <div className="sliceAxes">{axes.map((name,i)=>
        <button key={i} aria-pressed={i===axis} onClick={()=>move({axis:i,slice})}>{name}</button>)}</div>
      </div>
      <label className="sliceSlider">Срез
        <input type="range" min={0} max={16} aria-label="Срез" value={slice} onChange={e=>move({axis,slice:+e.target.value})}/>
        <code>slice = {slice} · {axes[axis]} = {slice-.5}</code>
      </label>
    </div>
    <div className="slicePanels">
      <SliceScene {...{model,extent,target,frame,completed}} u={selected%16} v={selected>>4}
        selectFace={f=>{move(planeOf(f));inspect(cellOf(f))}}/>
      <Mask {...{cells,extent,target,frame,completed,selected}} select={i=>{play(false);inspect(i)}}/>
      <Code s={step} follow="BuildGreedyMeshing"/>
    </div>
    <section className="card tracePlayer">
      <div className="traceButtons">
        <button disabled={!idx&&!running} onClick={()=>jump(0)} title="С начала" aria-label="С начала"><RotateCcw size={15}/><span>С начала</span></button>
        <button disabled={!idx} onClick={()=>jump(idx-1)} title="Предыдущий шаг" aria-label="Предыдущий шаг"><ChevronLeft size={18}/></button>
        <button className="playTrace" onClick={toggle} disabled={!end}>
          {running?<Pause size={15}/>:<Play size={15}/>}{running?'Пауза':'Пуск'}
        </button>
        <button disabled={idx===end} onClick={()=>jump(idx+1)}>Шаг <ArrowRight size={15}/></button>
        <label><input aria-label="Шаг выполнения" type="range" min={0} max={end} value={idx} disabled={!end} onChange={e=>jump(+e.target.value)}/>
          <code>{idx+1} / {frames.length}</code>
        </label>
        <select value={speed} aria-label="Скорость" onChange={e=>setSpeed(+e.target.value)}>
          {[.5,1,2,4].map(n=><option key={n} value={n}>{n}×</option>)}
        </select>
        <button disabled={idx===end} onClick={()=>jump(end)}>Итог среза</button>
      </div>
      <div className="stepSummary" aria-live="polite">
        <h3>{step.title}</h3>
        <p>{step.text}</p>
      </div>
    </section>
    <Result count={frame.count} last={quads[frame.count-1]}/>
    <div className="traceSource">
      <span><Code2 size={15}/> C++ · WebAssembly</span>
      <span>Шаги показаны для одного среза. В result включены предыдущие срезы по X, Y, Z.</span>
      <a href={repo+'/blob/'+sha+'/MGPU-Voxels/src/Voxels/VoxelMesher.cpp#L165-L228'} target="_blank" rel="noreferrer">VoxelMesher.cpp <ExternalLink size={13}/></a>
    </div>
  </div>
}
