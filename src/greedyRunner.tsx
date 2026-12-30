import {ReactNode,useMemo,useState} from 'react'
import {Code} from './codeblock'
import {Result,RunnerProps,SceneSelect,TraceButtons,TraceHeader,TraceSource,usePlayback} from './traceUI'
import {describe,Frame,Region,runMesher,sample,Slice} from './greedyTrace'
import {range} from './model'
import {SliceScene} from './sliceScene'
import {axes,Face,materials,Point,uvAxes,Volume} from './volume'

type Props=RunnerProps & {model:Volume,cells:Uint8Array,initial:Face|null,fromAssembly:boolean,
  manual?:{width:number,controls:ReactNode,edit:(index:number)=>void}}

function planeOf(f:Face) {
  return {axis:f.axis,slice:f.p[f.axis]+Number(f.sign>0)}
}
function cellOf(f:Face) {
  const [U,V]=uvAxes[f.axis]
  return f.p[V]*16+f.p[U]
}
function signed(key:number) { return key>0?'+'+key:key<0?'−'+(-key):'0' }

type MaskProps={
  cells:Uint8Array, extent:Point, target:Slice, frame:Frame, completed:Region[],
  selected:number, select:(index:number)=>void, minimum?:number, edit?:(index:number)=>void
}
function Mask({cells,extent,target,frame,completed,selected,select,minimum=4,edit}:MaskProps) {
  const [full,setFull]=useState(false)
  const [U,V]=uvAxes[target.axis]
  const compact=Math.min(16,Math.max(minimum,extent[U]+1,extent[V]+1))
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
              onClick={()=>{edit?.(idx);select(idx)}}>{signed(k)}</button>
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

export function GreedyRunner({model,cells,scene,examples,changeScene,initial,fromAssembly,modes,expand,manual}:Props){
  const {extent}=model
  const [target,setTarget]=useState<Slice>(()=>{
    if(manual)return {axis:1,slice:1}
    if(initial)return planeOf(initial)
    // Pick a nonempty horizontal surface even on a full chunk.
    const areas=Array(17).fill(0)
    for(const q of model.quads)if(q.axis===1&&q.sign===1)areas[q.layer+1]+=q.w*q.h
    return {axis:1,slice:scene===6?2:Math.max(1,areas.indexOf(Math.max(...areas)))}
  })
  const [inspection,inspect]=useState<number|null>(initial?cellOf(initial):null)
  const {axis,slice}=target
  const trace=useMemo(()=>runMesher(cells,target),[cells,target])
  const {frames,quads,visible,added,start}=trace
  const [startIndex]=useState(()=>{
    // The binary and scalar meshers visit faces in different orders.
    // Match the region in this slice immediately before AppendQuad.
    if(!fromAssembly||!initial)return 0
    const q=model.quads[initial.q]
    return Math.max(0,frames.findIndex(f=>f.line===217&&f.u===q.u&&f.v===q.v&&f.key===q.mat*q.sign))
  })
  const player=usePlayback(frames.length-1,startIndex,()=>inspect(null),1250)
  const {idx,play,jump}=player
  const frame=frames[idx]
  const completed=quads.slice(start,frame.count)
  const selected=inspection??(frame.key?frame.v*16+frame.u:Math.max(0,frame.mask.findIndex(Boolean)))
  const step=describe(frame,target,visible,added)
  if(manual&&frame.line===197)step.text='Между нижним и верхним слоями открыто '+visible+' из 256 граней. Знак показывает направление. Выбери блок в 3D для проверки или нажми на ячейку маски, чтобы изменить её.'
  if(manual&&frame.line===166)step.text='Нажми на пустую ячейку маски, чтобы добавить блок. Для готового примера выбери один из вариантов вверху.'
  const move=(next:Slice)=>{setTarget(next);jump(0)}

  return <div {...player.motion} className="greedyRunner">
    <TraceHeader modes={modes} expand={expand} from={model.culling} to={trace.total} unit="квадов во всём меше"/>
    {manual?<div className="card manualControls">{manual.controls}</div>:<div className="card sliceControls">
      <SceneSelect {...{scene,examples,changeScene}}/>
      <div>Ось <div className="sliceAxes">{axes.map((name,i)=>
        <button key={i} aria-pressed={i===axis} onClick={()=>move({axis:i,slice})}>{name}</button>)}</div>
      </div>
      <label className="sliceSlider">Срез
        <input type="range" min={0} max={16} aria-label="Срез" value={slice} onChange={e=>move({axis,slice:+e.target.value})}/>
        <code>slice = {slice} · {axes[axis]} = {slice-.5}</code>
      </label>
    </div>}
    <div className="slicePanels">
      <SliceScene {...{model,extent,target,frame,completed}} manual={!!manual} u={selected%16} v={selected>>4}
        selectFace={f=>{if(manual){play(false);inspect(f.p[2]*16+f.p[0])}else{move(planeOf(f));inspect(cellOf(f))}}}/>
      <Mask {...{cells,extent,target,frame,completed,selected}} minimum={manual?.width}
        edit={manual?i=>{jump(0);manual.edit(i)}:undefined} select={i=>{play(false);inspect(i)}}/>
      <Code s={step} follow="BuildGreedyMeshing"/>
    </div>
    <section className="card tracePlayer">
      <TraceButtons player={player} finish="Итог среза"/>
      <div className="stepSummary" aria-live="polite">
        <h3>{step.title}</h3>
        <p>{step.text}</p>
      </div>
    </section>
    <Result count={frame.count} last={quads[frame.count-1]}/>
    <TraceSource lines="165-L228">Шаги показаны для одного среза. В result включены предыдущие срезы по X, Y, Z.</TraceSource>
  </div>
}
