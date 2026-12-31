import {useState,type ReactNode} from 'react'
import {ArrowRight} from 'lucide-react'
import {Code,type LocalExcerpt} from './codeblock'
import {ConsoleBlock} from './codeHighlight'
import {titles} from './content'
import {ArchitectureInsight} from './architectureInsight'
import type {Insight} from './architectureReadings'
import {excerpt,type Step} from './traceSteps'
import type world from './worldSources.json'

type SourceStep=Step & {worldFile?:keyof typeof world.sources,local?:LocalExcerpt}
export function worldExcerpt(title:string,file:keyof typeof world.sources,from:number,to:number,active:number[],hint:string,...values:string[]):SourceStep {
  return {...excerpt(title,0,from,to,active,hint,...values),worldFile:file}
}

export type LessonFrame = {
  title:string,body:string,result:string,command?:string,code:SourceStep[],figures:ReactNode,controls:ReactNode,link?:number
}
export type LessonProps = {index:number,go:(page:number)=>void,extended?:boolean}

export function Diagram({label,children}:{label:string,children:ReactNode}) {
  return <figure>
    <figcaption>{label}</figcaption>
    <svg viewBox="0 0 210 154" aria-hidden="true">{children}</svg>
  </figure>
}

export function Choices({label,options,value,set}:{label:string,options:string[],value:number,set:(n:number)=>void}) {
  return <div className="lessonChoices" role="group" aria-label={label}>
    {options.map((opt,i)=><button key={opt} aria-pressed={i===value} onClick={()=>set(i)}>{opt}</button>)}
  </div>
}

export function Slider({label,value,min=0,max,set}:{label:string,value:number,min?:number,max:number,set:(n:number)=>void}) {
  return <label className="axis">{label}<input type="range" min={min} max={max} value={value}
    aria-label={label} onChange={event=>set(+event.target.value)}/><b>{value}</b></label>
}

function Sources({code,context}:{code:SourceStep[],context:string}) {
  const [part,setPart]=useState(0)
  const current=code[part]
  return <div className="gpuSource">
    <div className="gpuSourceTabs" role="group" aria-label="Фрагмент исходного кода">
      {code.map((s,i)=><button key={s.title} aria-pressed={part===i} onClick={()=>setPart(i)}>{s.title}</button>)}
    </div>
    <Code key={part} s={current} worldFile={current.worldFile} local={current.local} motionId={context}/>
    <div className="gpuLineHint"><b>Строки {current.from}–{current.to}</b> {current.text}</div>
  </div>
}

export function LessonSteps({names,index,select,step,label='Что делает код'}:{
  names:string[],index:number,select:(i:number)=>void,step:LessonFrame,label?:string
}){
  return <section className="lessonSteps">
    <div className="split"><h2>{label} · {index+1} из {names.length}</h2>
      <div className="runControls">
        <button className="nextStep" disabled={!index} onClick={()=>select(index-1)}>Назад</button>
        <button className="nextStep" disabled={index===names.length-1} onClick={()=>select(index+1)}>Шаг <ArrowRight size={14}/></button>
      </div>
    </div>
    <div className="nodeStrip">{names.map((name,i)=><button key={name} aria-pressed={i===index} onClick={()=>select(i)}>{i+1}. {name}</button>)}</div>
    <LessonView step={step}/>
  </section>
}

export function LessonView({step,go,insight}:{step:LessonFrame,go?:(page:number)=>void,insight?:Insight}) {
  const {title,body,code,figures,controls,result,command,link}=step
  return <><div className="gpuWalk">
    <div className="gpuExplain">
      <h3>{title}</h3>
      <p>{body}</p>
      <div className="gpuDemo">
        <div className="gpuFigures">
          {figures}
          <ArrowRight size={24} aria-hidden="true"/>
        </div>
        <div className="gpuAction">{controls}</div>
      </div>
      <div className="gpuResult" role="status">{result}{command&&<ConsoleBlock code={command}/>}</div>
      {link&&go&&<button className="textlink" onClick={()=>go(link)}>Открыть «{titles[link]}» <ArrowRight size={15}/></button>}
    </div>
    <Sources key={title+code.map(s=>s.title).join('/')} code={code} context={title+result+(command??'')}/>
  </div>
  {insight&&<ArchitectureInsight data={insight}/>}
  </>
}
