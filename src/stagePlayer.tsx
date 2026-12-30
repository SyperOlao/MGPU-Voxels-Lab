import {useMemo,useState,type ReactNode} from 'react'
import {Code} from './codeblock'
import {TraceButtons,usePlayback} from './traceUI'
import {stageTrace} from './stageTrace'
import type {Options,Position,Stage} from './stageRunner'
import type {Point} from './volume'
import {StageScene} from './stageScene'
import {Seed} from './scene'

type Props={
  stage:Stage,options:Options,target:Position,points:string[],index:number,
  select:(n:number)=>void,setSeed:(n:number)=>void,reset:()=>void
}

export function StagePlayer({stage,options,target,points,index,select,setSeed,reset}:Props){
  const trace=useMemo(()=>stageTrace(stage,options,target),[stage,options,target])
  return <TraceView stage={stage} {...trace}>
    <div className="card stageSelection">
      <label>Пример<select aria-label="Пример" value={index} onChange={e=>select(+e.target.value)}>
        {points.map((label,i)=><option key={i} value={i}>{label}</option>)}
      </select></label>
      <Seed seed={options.seed} setSeed={setSeed}/>
      <button className="textlink" onClick={reset}>Исходный пример</button>
      <span>6.5.{stage} · C++ → WebAssembly</span>
    </div>
  </TraceView>
}

export function TraceView({stage,frames,section,children}:ReturnType<typeof stageTrace>&{stage:Stage,children:ReactNode}){
  const [picked,inspect]=useState<Point|null>(null)
  const player=usePlayback(frames.length-1,0,()=>inspect(null),2200)
  const {idx,jump}=player
  const step=frames[idx]
  const {source,active,text,values,world,title,low,high}=step
  const [x,y,z]=picked??step.point
  const s={...section,z,block:(i:number,j:number)=>world.present(i)?world.block(i,j,z):undefined}
  return <div className="traceShell stagePlayback">
    <div {...player.motion} className="greedyRunner">
      {children}
      <div className="slicePanels stagePair">
        <StageScene stage={stage} world={world} step={step} section={s} x={x} y={y}
          mode={0} low={low} high={high} front={world.front} pass={2} oreOnly={false}
          pause={()=>player.play(false)} pick={p=>inspect(p)}/>
        <Code local={source} follow={source.path} s={{source:0,title,text,values,phase:idx,
          from:source.from,to:source.to,active}}/>
      </div>
      <section className="card tracePlayer">
        {frames.length>1&&<TraceButtons player={player} finish="Итог"/>}
        <div className="stepSummary">
          <div className="stepHeading">
            {frames.length===1?<h3>{title}</h3>:<label>Шаг<select aria-label="Перейти к шагу" value={idx} onChange={e=>jump(+e.target.value)}>
              {frames.map((f,i)=><option key={i} value={i}>{i+1}. {f.title}</option>)}
            </select></label>}
            <span>Строки {active.join(', ')}</span>
          </div>
          <p aria-live="polite">{text}</p>
        </div>
      </section>
      <div className="stageLegend">
        <span><i/>Участок шага</span><span><i/>{picked?'Выбранный блок':'Текущая точка'}</span>
        {picked?<button className="textlink" onClick={()=>inspect(null)}>Вернуться к точке шага</button>:
          <span>Нажми на грань для проверки блока. Повторы циклов сгруппированы.</span>}
      </div>
    </div>
  </div>
}
