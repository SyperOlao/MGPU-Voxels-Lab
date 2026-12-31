import {type ReactNode} from 'react'
import {Diagram} from './lessonView'
import {excerpt} from './traceSteps'
import snapshot from './cpuSources.json'

export function cpp(id:keyof typeof snapshot.parts,title:string,active:number[],hint:string,...values:string[]){
  const {path,from,lines}=snapshot.parts[id]
  return {...excerpt(title,0,from,from+lines.length-1,active,hint,...values),
    local:{path,lines,repoRelative:true,revision:snapshot.sha}}
}
export type Experiment={
  value:number,option:number,
  slider:(name:string,min:number,max:number)=>ReactNode,
  choose:(name:string,options:string[])=>ReactNode
}
export function Strip({label,values,limit}:{label:string,values:number[],limit:number}){
  const dx=196/values.length
  return <Diagram label={label}>
    {values.map((v,i)=><g key={i}>
      <rect x={8+i*dx} y={128-102*v/limit} width={dx-3} height={102*v/limit} fill="#397bcd" rx={3}/>
      <text x={7+dx*(i+.5)} y={118-102*v/limit} className="smallLabel">{v}</text>
    </g>)}
    <path d="M6 130h198" stroke="#88a8cd"/>
  </Diagram>
}
