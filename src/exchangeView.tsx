import {Diagram} from './lessonView'
import {excerpt} from './traceSteps'
import snapshot from './exchangeSources.json'
export type {Experiment} from './cpuVisual'
export {Stack} from './lessonFigures'
export {num} from './renderView'
export type {LessonFrame} from './lessonView'
export type {ExchangeId} from './exchangePaths'

export function src(id:keyof typeof snapshot.parts,title:string,active:number[],hint:string){
  const {path,from,lines}=snapshot.parts[id]
  return {...excerpt(title,0,from,from+lines.length-1,active,hint),
    local:{path,lines,repoRelative:true,revision:snapshot.sha}}
}

// The two charts in an experiment always use the same time scale.
type Span=[string,number,number,('wait'|'risk'|'work'|'done')?]
export function Timeline({label,spans,max=16}:{label:string,spans:Span[],max?:number}){
  const color={work:'#2b75cc',done:'#158467',wait:'#c77b18',risk:'#c24d42'}
  const x=(t:number)=>10+t*190/max
  return <Diagram label={label}>
    {[0,max/2,max].map(t=><g key={t}>
      <path d={'M'+x(t)+' 5v124'} stroke="#8aa0b7" opacity=".45"/>
      <text className="smallLabel" x={Math.max(14,Math.min(x(t),195))} y="145">{t}</text>
    </g>)}
    {spans.map(([title,start,end,kind='work'],i)=><g key={i} transform={'translate(0 '+(i*42+2)+')'}>
      <text className="smallLabel" x="105" y="13">{title} · {start===end?end:start+'–'+end}</text>
      {start===end?<circle cx={x(end)} cy="26" r="5" fill={color[kind]}/>:<rect x={x(start)} y="19" width={x(end)-x(start)} height="14" rx="3" fill={color[kind]}/>}
    </g>)}
  </Diagram>
}
